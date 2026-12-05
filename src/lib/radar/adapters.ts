// The public job-board readers (spec §3; RR-434: twelve systems, seven in adapters-more.ts). Each reads one board — one request,
// or (RR-434) page by page with a pause, up to 1,000 openings — and returns either the jobs or a
// failure kind. A failure is never turned into "0 jobs": the caller marks the company BROKEN and keeps its openings as they were.
// Endpoints confirmed live on 4 Dec 2026 (RR-431 report): a known board answers 200 with jobs; an unknown board answers 404 —
// except SmartRecruiters, which answers a wrong name with an empty list (so its empty answer is flagged as unverified).
import type { Ats } from "@prisma/client";
import { MAX_PER_COMPANY, MORE_ADAPTERS } from "./adapters-more";
import { getJson, obj, pause, str } from "./http";
import { plainText } from "./summary";
import type { Adapter, AdapterOptions, BoardJob, BoardResult } from "./types";

const enc = encodeURIComponent;
const bad = (detail: string): BoardResult => ({ ok: false, kind: "bad_answer", detail });
const isRemoteText = (s: string | null | undefined) => !!s && /\bremote\b|\banywhere\b|work from home/i.test(s);

function dedupe(jobs: BoardJob[]): BoardJob[] {
  const seen = new Set<string>();
  return jobs.filter((j) => (j.externalId && j.title && !seen.has(j.externalId) ? (seen.add(j.externalId), true) : false));
}

// ── Greenhouse: GET https://boards-api.greenhouse.io/v1/boards/{token}/jobs ─────────────────────────────────────────────────
const greenhouse: Adapter = {
  ats: "GREENHOUSE",
  label: "Greenhouse",
  endpoint: (t) => `https://boards-api.greenhouse.io/v1/boards/${enc(t)}/jobs`,
  async fetchBoard(t, o) {
    const r = await getJson(this.endpoint(t), o);
    if (!r.ok) return r;
    const jobs = obj(r.json)?.jobs;
    if (!Array.isArray(jobs)) return bad("the answer has no job list");
    return {
      ok: true,
      jobs: dedupe(
        jobs.map((x): BoardJob => {
          const j = obj(x) ?? {};
          const loc = str(obj(j.location)?.name);
          return { externalId: str(j.id) ?? "", title: str(j.title) ?? "", location: loc, country: null, remote: isRemoteText(loc), url: str(j.absolute_url), descriptionText: null, department: null };
        }),
      ),
    };
  },
};

// ── Lever: GET https://api.lever.co/v0/postings/{slug}?mode=json (EU accounts: api.eu.lever.co) ──────────────────────────────
function leverAdapter(ats: "LEVER" | "LEVER_EU", host: string, label: string): Adapter {
  return {
    ats,
    label,
    endpoint: (t) => `https://${host}/v0/postings/${enc(t)}?mode=json`,
    async fetchBoard(t, o) {
      const r = await getJson(this.endpoint(t), o);
      if (!r.ok) return r;
      if (!Array.isArray(r.json)) return bad("the answer is not a job list");
      return {
        ok: true,
        jobs: dedupe(
          r.json.map((x): BoardJob => {
            const j = obj(x) ?? {};
            const cat = obj(j.categories) ?? {};
            const loc = str(cat.location);
            return {
              externalId: str(j.id) ?? "",
              title: str(j.text) ?? "",
              location: loc,
              country: str(j.country),
              remote: str(j.workplaceType) === "remote" || isRemoteText(loc),
              url: str(j.hostedUrl),
              descriptionText: str(j.descriptionPlain),
              department: str(cat.team) ?? str(cat.department),
            };
          }),
        ),
      };
    },
  };
}

// ── Ashby: GET https://api.ashbyhq.com/posting-api/job-board/{name} ─────────────────────────────────────────────────────────
const ashby: Adapter = {
  ats: "ASHBY",
  label: "Ashby",
  endpoint: (t) => `https://api.ashbyhq.com/posting-api/job-board/${enc(t)}`,
  async fetchBoard(t, o) {
    const r = await getJson(this.endpoint(t), o);
    if (!r.ok) return r;
    const jobs = obj(r.json)?.jobs;
    if (!Array.isArray(jobs)) return bad("the answer has no job list");
    return {
      ok: true,
      jobs: dedupe(
        jobs
          .map((x) => obj(x) ?? {})
          .filter((j) => j.isListed !== false)
          .map((j): BoardJob => {
            const loc = str(j.location);
            const country = str(obj(obj(j.address)?.postalAddress)?.addressCountry);
            return {
              externalId: str(j.id) ?? "",
              title: str(j.title) ?? "",
              location: loc,
              country,
              remote: j.isRemote === true || str(j.workplaceType) === "Remote" || isRemoteText(loc),
              url: str(j.jobUrl),
              descriptionText: str(j.descriptionPlain),
              department: str(j.department) ?? str(j.team),
            };
          }),
      ),
    };
  },
};

// ── Workable: GET https://www.workable.com/api/accounts/{slug}?details=true ────────────────────────────────────────────────
const workable: Adapter = {
  ats: "WORKABLE",
  label: "Workable",
  endpoint: (t) => `https://www.workable.com/api/accounts/${enc(t)}?details=true`,
  async fetchBoard(t, o) {
    const r = await getJson(this.endpoint(t), o);
    if (!r.ok) return r;
    const jobs = obj(r.json)?.jobs;
    if (!Array.isArray(jobs)) return bad("the answer has no job list");
    return {
      ok: true,
      jobs: dedupe(
        jobs.map((x): BoardJob => {
          const j = obj(x) ?? {};
          const parts = [str(j.city), str(j.state), str(j.country)].filter(Boolean) as string[];
          const loc = parts.length ? [...new Set(parts)].join(", ") : null;
          const desc = str(j.description);
          return {
            externalId: str(j.shortcode) ?? str(j.code) ?? "",
            title: str(j.title) ?? "",
            location: loc,
            country: str(j.country),
            remote: j.telecommuting === true || isRemoteText(loc),
            url: str(j.url) ?? str(j.shortlink),
            descriptionText: desc ? plainText(desc) : null,
            department: str(j.department),
          };
        }),
      ),
    };
  },
};

// ── SmartRecruiters: GET https://api.smartrecruiters.com/v1/companies/{id}/postings?limit=100[&offset=N] ─────────────────────
// RR-434: every page of a board is read, 100 postings a page, up to 1,000 per company, with a pause between pages. A bigger
// board, or a page that fails, is marked partial (openings not seen are not closed). An empty answer is unverified, because
// the API answers a wrong company name with an empty list too.
export const SR_PAGE = 100;
const smartrecruiters: Adapter = {
  ats: "SMARTRECRUITERS",
  label: "SmartRecruiters",
  endpoint: (t) => `https://api.smartrecruiters.com/v1/companies/${enc(t)}/postings?limit=${SR_PAGE}`,
  async fetchBoard(t, o) {
    const r = await getJson(this.endpoint(t), o);
    if (!r.ok) return r;
    const body = obj(r.json);
    const first = body?.content;
    if (!Array.isArray(first)) return bad("the answer has no posting list");
    const total = typeof body?.totalFound === "number" ? body.totalFound : first.length;
    const content: unknown[] = [...first];
    let failed = false;
    for (let offset = SR_PAGE; offset < Math.min(total, MAX_PER_COMPANY) && content.length >= offset; offset += SR_PAGE) {
      await pause(o);
      const rn = await getJson(`${this.endpoint(t)}&offset=${offset}`, o);
      const page = rn.ok ? obj(rn.json)?.content : null;
      if (!Array.isArray(page)) { failed = true; break; }
      if (!page.length) break;
      content.push(...page);
    }
    const jobs = dedupe(
        content.slice(0, MAX_PER_COMPANY).map((x): BoardJob => {
          const j = obj(x) ?? {};
          const l = obj(j.location) ?? {};
          const loc = str(l.fullLocation) ?? ([str(l.city), str(l.region), str(l.country)].filter(Boolean).join(", ") || null);
          const id = str(j.id) ?? "";
          return {
            externalId: id,
            title: str(j.name) ?? "",
            location: loc,
            country: str(l.country),
            remote: l.remote === true || isRemoteText(loc),
            url: id ? `https://jobs.smartrecruiters.com/${enc(t)}/${enc(id)}` : null,
            descriptionText: null,
            department: str(obj(j.department)?.label),
          };
        }),
    );
    return { ok: true, total, partial: failed || total > jobs.length, emptyIsUnverified: true, jobs };
  },
};

export const ADAPTERS: Record<Exclude<Ats, "MANUAL">, Adapter> = {
  GREENHOUSE: greenhouse,
  LEVER: leverAdapter("LEVER", "api.lever.co", "Lever"),
  LEVER_EU: leverAdapter("LEVER_EU", "api.eu.lever.co", "Lever (EU)"),
  ASHBY: ashby,
  WORKABLE: workable,
  SMARTRECRUITERS: smartrecruiters,
  ...MORE_ADAPTERS, // RR-434: Manatal, Recruitee, Breezy HR, Personio, BambooHR, Teamtailor, HireHive
};

export const ATS_LABEL: Record<Ats, string> = {
  GREENHOUSE: "Greenhouse",
  LEVER: "Lever",
  LEVER_EU: "Lever (EU)",
  ASHBY: "Ashby",
  WORKABLE: "Workable",
  SMARTRECRUITERS: "SmartRecruiters",
  MANATAL: "Manatal",
  RECRUITEE: "Recruitee",
  BREEZY: "Breezy HR",
  PERSONIO: "Personio",
  BAMBOOHR: "BambooHR",
  TEAMTAILOR: "Teamtailor",
  HIREHIVE: "HireHive",
  MANUAL: "Manual (no public board)",
};

export function fetchBoard(ats: Ats, token: string, opts?: AdapterOptions): Promise<BoardResult> {
  if (ats === "MANUAL") return Promise.resolve({ ok: false, kind: "bad_answer", detail: "no public board to read" });
  return ADAPTERS[ats].fetchBoard(token, opts);
}
