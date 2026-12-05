// Recognise the job-board provider and the board name from a pasted careers link (spec §4.1).
import type { Ats } from "@prisma/client";

export type Detected = { ats: Exclude<Ats, "MANUAL">; token: string } | { ats: null; reason: string };

const TOKEN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;
const RESERVED = new Set(["embed", "api", "v0", "v1", "jobs", "job", "careers", "apply", "postings", "job-board", "j", "boards", "companies", "accounts", "widget", "www"]);

function ok(ats: Exclude<Ats, "MANUAL">, token: string | undefined | null): Detected {
  const t = (token ?? "").trim();
  if (!TOKEN.test(t) || RESERVED.has(t.toLowerCase())) return { ats: null, reason: "the link does not name a company board" };
  return { ats, token: t };
}

export function detectBoard(input: string): Detected {
  let raw = input.trim();
  if (!raw) return { ats: null, reason: "empty link" };
  if (!/^https?:\/\//i.test(raw)) raw = `https://${raw}`;
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return { ats: null, reason: "not a web address" };
  }
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  const seg = u.pathname.split("/").filter(Boolean);
  const q = (k: string) => u.searchParams.get(k);

  // Greenhouse: boards.greenhouse.io/acme · job-boards.greenhouse.io/acme · boards.greenhouse.io/embed/job_board?for=acme ·
  // boards-api.greenhouse.io/v1/boards/acme/jobs (EU-hosted boards use the same public API)
  if (/(^|\.)greenhouse\.io$/.test(host)) {
    if (q("for")) return ok("GREENHOUSE", q("for"));
    if (host.startsWith("boards-api")) return ok("GREENHOUSE", seg[0] === "v1" && seg[1] === "boards" ? seg[2] : undefined);
    return ok("GREENHOUSE", seg[0]);
  }
  // Lever: jobs.lever.co/acme · jobs.eu.lever.co/acme · api.(eu.)lever.co/v0/postings/acme
  if (/(^|\.)lever\.co$/.test(host)) {
    const eu = /(^|\.)eu\.lever\.co$/.test(host);
    const token = host.startsWith("api.") ? (seg[0] === "v0" && seg[1] === "postings" ? seg[2] : undefined) : seg[0];
    return ok(eu ? "LEVER_EU" : "LEVER", token);
  }
  // Ashby: jobs.ashbyhq.com/acme · api.ashbyhq.com/posting-api/job-board/acme
  if (/(^|\.)ashbyhq\.com$/.test(host)) {
    if (host.startsWith("api.")) return ok("ASHBY", seg[0] === "posting-api" && seg[1] === "job-board" ? seg[2] : undefined);
    return ok("ASHBY", seg[0]);
  }
  // Workable: apply.workable.com/acme · acme.workable.com · workable.com/api/accounts/acme
  if (/(^|\.)workable\.com$/.test(host)) {
    if (host === "apply.workable.com") return ok("WORKABLE", seg[0]);
    if (host === "workable.com") return ok("WORKABLE", seg[0] === "api" && seg[1] === "accounts" ? seg[2] : undefined);
    const sub = host.slice(0, -".workable.com".length);
    if (sub && !sub.includes(".") && sub !== "apply") return ok("WORKABLE", sub);
    return { ats: null, reason: "a Workable link without a company name" };
  }
  // SmartRecruiters: careers.smartrecruiters.com/Acme · jobs.smartrecruiters.com/Acme/123 · api.smartrecruiters.com/v1/companies/Acme/postings
  if (/(^|\.)smartrecruiters\.com$/.test(host)) {
    if (host.startsWith("api.")) return ok("SMARTRECRUITERS", seg[0] === "v1" && seg[1] === "companies" ? seg[2] : undefined);
    return ok("SMARTRECRUITERS", seg[0]);
  }
  // RR-434 · Manatal: careers-page.com/acme · api.careers-page.com/open/v1/career-pages/acme · core.api.manatal.com/open/v3/career-page/acme
  if (host === "careers-page.com") return ok("MANATAL", seg[0]);
  if (host === "api.careers-page.com") return ok("MANATAL", seg[0] === "open" && seg[2] === "career-pages" ? seg[3] : undefined);
  if (host === "core.api.manatal.com") return ok("MANATAL", seg[0] === "open" && seg[2] === "career-page" ? seg[3] : undefined);
  // Recruitee, Breezy HR, BambooHR, Teamtailor, HireHive: the board is the sub-domain (acme.recruitee.com …)
  const SUB: [RegExp, Exclude<Ats, "MANUAL">][] = [[/^([^.]+)\.recruitee\.com$/, "RECRUITEE"], [/^([^.]+)\.breezy\.hr$/, "BREEZY"], [/^([^.]+)\.bamboohr\.com$/, "BAMBOOHR"], [/^([^.]+)\.teamtailor\.com$/, "TEAMTAILOR"], [/^([^.]+)\.hirehive\.com$/, "HIREHIVE"]];
  for (const [re, ats] of SUB) {
    const m = re.exec(host);
    if (m && !["app", "api", "help", "support", "career", "marketing", "jobs", "www"].includes(m[1])) return ok(ats, m[1]);
  }
  // Personio: acme.jobs.personio.de · acme.jobs.personio.com
  { const m = /^([^.]+)\.jobs\.personio\.(de|com)$/.exec(host); if (m) return ok("PERSONIO", m[1]); }
  if (/(^|\.)(myworkdayjobs|workday)\.com$/.test(host)) return { ats: null, reason: "Workday has no documented public job feed, so the radar does not read it — the company is kept for manual leads" };
  if (/(^|\.)zohorecruit\.(com|eu|in)$/.test(host)) return { ats: null, reason: "Zoho Recruit has no clean public job feed, so the radar does not read it — the company is kept for manual leads" };
  if (/linkedin\.com$/.test(host)) return { ats: null, reason: "LinkedIn is never read by the radar (its terms forbid it) — add the lead by hand" };
  return { ats: null, reason: "not a job board the radar can read (Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Manatal, Recruitee, Breezy HR, Personio, BambooHR, Teamtailor, HireHive) — the company is kept for manual leads" };
}
