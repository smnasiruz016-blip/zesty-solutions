// RR-434 · seven more public job feeds. Each was confirmed live on 5 Dec 2026, with one request to a real board and one to a
// made-up name (RR-434 report). Same rules as the first five (adapters.ts): public feeds only, a named user-agent, one board at
// a time, and a failure is a failure kind (the radar shows BROKEN), never an empty list. A board name the provider does not
// know answers 404 (Manatal, Recruitee, Breezy, Personio, Teamtailor, HireHive) or sends us to the provider's home page
// (BambooHR: an HTML page, so "not JSON" → BROKEN). Workday and Zoho Recruit are NOT read: they have no documented public feed.
//   Manatal     GET https://core.api.manatal.com/open/v3/career-page/{slug}/jobs/      (JSON, pages of 10, "next")
//   Recruitee   GET https://{slug}.recruitee.com/api/offers/                            (JSON)
//   Breezy HR   GET https://{slug}.breezy.hr/json                                        (JSON list)
//   Personio    GET https://{slug}.jobs.personio.de/xml                                  (XML)
//   BambooHR    GET https://{slug}.bamboohr.com/careers/list                             (JSON)
//   Teamtailor  GET https://{slug}.teamtailor.com/jobs.rss                               (RSS)
//   HireHive    GET https://{slug}.hirehive.com/api/v1/jobs                              (JSON, "nextPage")
import { getJson, getXml, obj, pause, str } from "./http";
import { plainText } from "./summary";
import type { Adapter, AdapterOptions, BoardJob, BoardResult } from "./types";

const enc = encodeURIComponent;
/** at most this many openings are read from one company's board in one run (RR-434) */
export const MAX_PER_COMPANY = 1_000;
const bad = (detail: string): BoardResult => ({ ok: false, kind: "bad_answer", detail });
const isRemoteText = (s: string | null | undefined) => !!s && /\bremote\b|\banywhere\b|work from home/i.test(s);
const join = (...p: (string | null | undefined)[]) => [...new Set(p.filter((x): x is string => !!x && !!x.trim()).map((x) => x.trim()))].join(", ") || null;

export function dedupe(jobs: BoardJob[]): BoardJob[] {
  const seen = new Set<string>();
  return jobs.filter((j) => (j.externalId && j.title && !seen.has(j.externalId) ? (seen.add(j.externalId), true) : false));
}

// ── tiny XML reader for two known feed shapes (no library: the feeds are flat) ────────────────────────────────────────────
const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
export function xmlText(s: string | null | undefined): string | null {
  if (s == null) return null;
  const t = s
    .replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e: string) => (e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENT[e.toLowerCase()] ?? all))
    .trim();
  return t || null;
}
export const xmlBlocks = (xml: string, tag: string) => [...xml.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "g"))].map((m) => m[1]);
export const xmlOne = (xml: string, tag: string) => xmlText(xmlBlocks(xml, tag)[0]);

/** read pages until there is no next page, MAX_PER_COMPANY jobs, or a page fails (then partial: nothing is closed) */
async function pages(first: string, o: AdapterOptions | undefined, read: (json: unknown) => { jobs: BoardJob[]; next: string | null; total?: number } | null): Promise<BoardResult> {
  const r = await getJson(first, o);
  if (!r.ok) return r;
  const p = read(r.json);
  if (!p) return bad("the answer has no job list");
  const jobs = [...p.jobs];
  let next = p.next;
  let partial = false;
  for (let i = 0; next && i < 100; i++) {
    if (jobs.length >= MAX_PER_COMPANY) { partial = true; break; }
    await pause(o);
    const rn = await getJson(next, o);
    const pn = rn.ok ? read(rn.json) : null;
    if (!pn) { partial = true; break; }
    jobs.push(...pn.jobs);
    next = pn.next;
  }
  const all = dedupe(jobs).slice(0, MAX_PER_COMPANY);
  return { ok: true, jobs: all, total: p.total, partial: partial || (p.total !== undefined && p.total > all.length) };
}

// ── Manatal (careers-page.com) ─────────────────────────────────────────────────────────────────────────────────────────────
const MANATAL_API = "https://core.api.manatal.com/open/v3/career-page/";
export const manatal: Adapter = {
  ats: "MANATAL",
  label: "Manatal",
  endpoint: (t) => `${MANATAL_API}${enc(t)}/jobs/`,
  fetchBoard(t, o) {
    return pages(this.endpoint(t), o, (json) => {
      const b = obj(json);
      if (!b || !Array.isArray(b.results)) return null;
      const next = str(b.next);
      return {
        total: typeof b.count === "number" ? b.count : undefined,
        next: next && next.startsWith(`${MANATAL_API}${enc(t)}/`) ? next : null, // follow the provider's own next page only
        jobs: b.results.map((x): BoardJob => {
          const j = obj(x) ?? {};
          const hash = str(j.hash);
          const loc = str(j.location_display) ?? join(str(j.city), str(j.country));
          return {
            externalId: str(j.id) ?? "",
            title: str(j.position_name) ?? "",
            location: loc,
            country: str(j.country),
            remote: j.is_remote === true || isRemoteText(loc),
            url: hash ? `https://www.careers-page.com/${enc(t)}/job/${enc(hash)}` : `https://www.careers-page.com/${enc(t)}`,
            descriptionText: str(j.description) ? plainText(str(j.description)!) : null,
            department: null,
          };
        }),
      };
    });
  },
};

// ── Recruitee ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const recruitee: Adapter = {
  ats: "RECRUITEE",
  label: "Recruitee",
  endpoint: (t) => `https://${enc(t)}.recruitee.com/api/offers/`,
  async fetchBoard(t, o) {
    const r = await getJson(this.endpoint(t), o);
    if (!r.ok) return r;
    const offers = obj(r.json)?.offers;
    if (!Array.isArray(offers)) return bad("the answer has no job list");
    return {
      ok: true,
      jobs: dedupe(
        offers
          .map((x) => obj(x) ?? {})
          .filter((j) => !str(j.status) || str(j.status) === "published")
          .slice(0, MAX_PER_COMPANY)
          .map((j): BoardJob => {
            const loc = str(j.location) ?? join(str(j.city), str(j.country));
            return {
              externalId: str(j.id) ?? "",
              title: str(j.title) ?? "",
              location: loc,
              country: str(j.country) ?? str(j.country_code),
              remote: j.remote === true || isRemoteText(loc),
              url: str(j.careers_url) ?? `https://${enc(t)}.recruitee.com/o/${enc(str(j.slug) ?? "")}`,
              descriptionText: str(j.description) ? plainText(str(j.description)!) : null,
              department: str(j.department),
            };
          }),
      ),
    };
  },
};

// ── Breezy HR ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const breezy: Adapter = {
  ats: "BREEZY",
  label: "Breezy HR",
  endpoint: (t) => `https://${enc(t)}.breezy.hr/json`,
  async fetchBoard(t, o) {
    const r = await getJson(this.endpoint(t), o);
    if (!r.ok) return r;
    if (!Array.isArray(r.json)) return bad("the answer is not a job list");
    return {
      ok: true,
      jobs: dedupe(
        r.json.slice(0, MAX_PER_COMPANY).map((x): BoardJob => {
          const j = obj(x) ?? {};
          const l = obj(j.location) ?? {};
          const country = str(obj(l.country)?.name) ?? str(l.country);
          const loc = str(l.name) ?? join(str(l.city), country);
          return {
            externalId: str(j.id) ?? str(j.friendly_id) ?? "",
            title: str(j.name) ?? "",
            location: loc,
            country,
            remote: l.is_remote === true || isRemoteText(loc),
            url: str(j.url),
            descriptionText: null,
            department: str(j.department),
          };
        }),
      ),
    };
  },
};

// ── Personio (XML) ─────────────────────────────────────────────────────────────────────────────────────────────────────────
export const personio: Adapter = {
  ats: "PERSONIO",
  label: "Personio",
  endpoint: (t) => `https://${enc(t)}.jobs.personio.de/xml`,
  async fetchBoard(t, o) {
    const r = await getXml(this.endpoint(t), o);
    if (!r.ok) return r;
    if (!/<workzag-jobs[\s>/]/.test(r.text)) return bad("the answer has no job list");
    return {
      ok: true,
      jobs: dedupe(
        xmlBlocks(r.text, "position").slice(0, MAX_PER_COMPANY).map((p): BoardJob => {
          const id = xmlOne(p, "id") ?? "";
          const office = xmlOne(p, "office");
          return {
            externalId: id,
            title: xmlOne(p, "name") ?? "",
            location: office,
            country: null, // Personio gives the office (a city); the radar takes the country from the location or the company
            remote: isRemoteText(office),
            url: xmlOne(p, "applyUrl") ?? (id ? `https://${enc(t)}.jobs.personio.de/job/${enc(id)}` : null),
            descriptionText: null,
            department: xmlOne(p, "department"),
          };
        }),
      ),
    };
  },
};

// ── BambooHR ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const bamboohr: Adapter = {
  ats: "BAMBOOHR",
  label: "BambooHR",
  endpoint: (t) => `https://${enc(t)}.bamboohr.com/careers/list`,
  async fetchBoard(t, o) {
    const r = await getJson(this.endpoint(t), o);
    if (!r.ok) return r;
    const result = obj(r.json)?.result;
    if (!Array.isArray(result)) return bad("the answer has no job list");
    return {
      ok: true,
      jobs: dedupe(
        result.slice(0, MAX_PER_COMPANY).map((x): BoardJob => {
          const j = obj(x) ?? {};
          const a = obj(j.atsLocation) ?? {};
          const l = obj(j.location) ?? {};
          const country = str(a.country);
          const loc = join(str(a.city) ?? str(l.city), str(a.state) ?? str(a.province) ?? str(l.state), country);
          const id = str(j.id) ?? "";
          return {
            externalId: id,
            title: str(j.jobOpeningName) ?? "",
            location: loc,
            country,
            remote: j.isRemote === true || str(j.locationType) === "1" || isRemoteText(loc),
            url: id ? `https://${enc(t)}.bamboohr.com/careers/${enc(id)}` : null,
            descriptionText: null,
            department: str(j.departmentLabel),
          };
        }),
      ),
    };
  },
};

// ── Teamtailor (RSS) ───────────────────────────────────────────────────────────────────────────────────────────────────────
export const teamtailor: Adapter = {
  ats: "TEAMTAILOR",
  label: "Teamtailor",
  endpoint: (t) => `https://${enc(t)}.teamtailor.com/jobs.rss`,
  async fetchBoard(t, o) {
    const r = await getXml(this.endpoint(t), o);
    if (!r.ok) return r;
    if (!/<channel[\s>]/.test(r.text)) return bad("the answer has no job list");
    const items = xmlBlocks(r.text, "item");
    return {
      ok: true,
      partial: items.length >= 100, // one feed page holds at most 100 jobs: a full page may not be the whole board
      jobs: dedupe(
        items.slice(0, MAX_PER_COMPANY).map((it): BoardJob => {
          const places = xmlBlocks(it, "tt:location").map((l) => ({ city: xmlOne(l, "tt:city") ?? xmlOne(l, "tt:name"), country: xmlOne(l, "tt:country") }));
          const first = places[0];
          const loc = places.length ? [...new Set(places.map((p) => join(p.city, p.country)).filter(Boolean))].join("; ") : null;
          const status = (xmlOne(it, "remoteStatus") ?? "").toLowerCase();
          return {
            externalId: xmlOne(it, "guid") ?? xmlOne(it, "link") ?? "",
            title: xmlOne(it, "title") ?? "",
            location: loc,
            country: places.length === 1 ? first?.country ?? null : null, // several countries: decided by the country rules
            remote: status === "fully" || status === "remote" || (!places.length && isRemoteText(xmlOne(it, "title"))),
            url: xmlOne(it, "link"),
            descriptionText: null,
            department: xmlOne(it, "tt:department"),
          };
        }),
      ),
    };
  },
};

// ── HireHive ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const hirehive: Adapter = {
  ats: "HIREHIVE",
  label: "HireHive",
  endpoint: (t) => `https://${enc(t)}.hirehive.com/api/v1/jobs`,
  fetchBoard(t, o) {
    const base = this.endpoint(t);
    return pages(base, o, (json) => {
      const b = obj(json);
      if (!b || !Array.isArray(b.jobs)) return null;
      const n = b.nextPage;
      const next = typeof n === "number" && n > 0 ? `${base}?page=${n}` : typeof n === "string" && n.startsWith(`https://${enc(t)}.hirehive.com/`) ? n : null;
      return {
        total: typeof b.publishedJobsCount === "number" ? b.publishedJobsCount : undefined,
        next,
        jobs: b.jobs.map((x): BoardJob => {
          const j = obj(x) ?? {};
          const country = str(obj(j.country)?.name);
          const loc = join(str(j.location), country);
          return {
            externalId: str(j.id) ?? "",
            title: str(j.title) ?? "",
            location: loc,
            country,
            remote: isRemoteText(loc),
            url: str(j.hostedUrl),
            descriptionText: str(obj(j.description)?.html) ? plainText(str(obj(j.description)?.html)!) : null,
            department: str(obj(j.category)?.name),
          };
        }),
      };
    });
  },
};

export const MORE_ADAPTERS = { MANATAL: manatal, RECRUITEE: recruitee, BREEZY: breezy, PERSONIO: personio, BAMBOOHR: bamboohr, TEAMTAILOR: teamtailor, HIREHIVE: hirehive } as const;
