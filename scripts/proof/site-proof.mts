// RR-431/432 · LIVE SITE PROOF over HTTP, against a local server and a local throwaway database (refuses anything else).
// Proves on the running site: admin pages and the admin API refuse a signed-out request and a forged cookie; a disabled
// account is refused; the cron route needs CRON_SECRET; signed-in staff see the radar; and the PUBLIC page never shows a radar
// opening or a draft, shows a published job, and shows the labelled sample cards when no job is published.
//   env: BASE_URL=http://127.0.0.1:PORT  DATABASE_URL=postgresql://postgres@127.0.0.1:PORT/db  CRON_SECRET=<the server's>
//   npx tsx scripts/proof/site-proof.mts        → writes scripts/proof/site-proof-result.txt
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const BASE = process.env.BASE_URL ?? "";
const DB = process.env.DATABASE_URL ?? "";
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(BASE)) throw new Error("BASE_URL must be a local server");
if (!/@(127\.0\.0\.1|localhost)(:\d+)?\//.test(DB)) throw new Error("DATABASE_URL must be a local database");
process.env.DATABASE_URL_UNPOOLED = DB;
const ROOT = join(import.meta.dirname, "..", "..");
const { prisma } = await import("../../src/lib/prisma.ts");
const { hashToken, newToken } = await import("../../src/lib/auth/tokens.ts");
const { hashPassword } = await import("../../src/lib/auth/password.ts");

const lines = [`RR-431 site proof · ${new Date().toISOString()} · ${BASE}`];
let bad = 0;
const check = (ok: boolean, what: string, got: string) => { if (!ok) bad++; lines.push(`${ok ? "PASS" : "FAIL"} ${what} — ${got}`); };
const get = (path: string, init: RequestInit = {}) => fetch(BASE + path, { redirect: "manual", ...init });
// what a visitor sees: Next repeats text in its data scripts (dropped), and React separates text pieces with <!-- --> (dropped)
const visible = async (r: Response) => (await r.text()).replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<!-- -->/g, "");

// ── seed ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const m = spawnSync(process.execPath, [join(ROOT, "node_modules", "prisma", "build", "index.js"), "migrate", "deploy"], { cwd: ROOT, env: process.env, encoding: "utf8", windowsHide: true });
if (m.status !== 0) throw new Error(`migrate deploy failed: ${m.stderr}`);
await prisma.$executeRawUnsafe(`TRUNCATE "Worker","HnSeen","StoredFile","Application","TalentRequest","PendingUpload","RateHit","Job","Opening","Company","FetchRun","Setting","AdminSession","AdminInvite","AdminUser" CASCADE`);
const pw = randomBytes(18).toString("base64url"); // throwaway, never printed
const owner = await prisma.adminUser.create({ data: { email: "owner@example.test", name: "Proof Owner", role: "OWNER", passwordHash: await hashPassword(pw) } });
const off = await prisma.adminUser.create({ data: { email: "gone@example.test", name: "Disabled Staff", role: "STAFF", passwordHash: await hashPassword(pw), disabledAt: new Date() } });
const token = newToken();
const offToken = newToken();
await prisma.adminSession.createMany({ data: [
  { tokenHash: hashToken(token), userId: owner.id, expiresAt: new Date(Date.now() + 3_600_000) },
  { tokenHash: hashToken(offToken), userId: off.id, expiresAt: new Date(Date.now() + 3_600_000) },
] });
const company = await prisma.company.create({ data: { name: "Canary Co", ats: "LEVER", boardToken: "zz-no-such-board-rr431", careersUrl: "https://jobs.lever.co/zz-no-such-board-rr431", baselineDoneAt: new Date(Date.now() - 86_400_000) } });
const canary = await prisma.opening.create({ data: { companyId: company.id, externalId: "c1", title: "RADAR-CANARY Software Engineer", location: "Lahore", country: "Pakistan", url: "https://jobs.lever.co/x/c1", summary: "SUMMARY-CANARY description text" } });
// RR-433 · what must NOT reach a public page: a closed opening, a manual lead with Saniha's note, the company's notes, a worker
await prisma.company.update({ where: { id: company.id }, data: { notes: "NOTES-CANARY", status: "CLIENT" } });
await prisma.opening.create({ data: { companyId: company.id, externalId: "c2", title: "CLOSED-CANARY Tester", url: "https://jobs.lever.co/x/c2", closedAt: new Date() } });
// RR-435: still marked open, but not seen for 8 days (a board cut off by the page limit) → shown nowhere
await prisma.opening.create({ data: { companyId: company.id, externalId: "c3", title: "STALE-CANARY Analyst", url: "https://jobs.lever.co/x/c3", lastSeenAt: new Date(Date.now() - 8 * 86_400_000) } });
await prisma.opening.create({ data: { companyId: company.id, externalId: "m1", source: "MANUAL", title: "MANUAL-CANARY Lead", sourceNote: "SOURCENOTE-CANARY", url: "https://example.test/m1" } });
const hnWorker = await prisma.worker.create({ data: { source: "HACKER_NEWS", name: "WORKER-CANARY", category: "Tech & IT", country: "Pakistan", skills: ["Canary deployments"], /* RR-435b: a worker fits only with a shared skill */ contactEmail: "worker.canary@example.test", hnItemId: 1, hnMonth: "December 2026", postUrl: "https://news.ycombinator.com/item?id=1", expiresAt: new Date(Date.now() + 86_400_000) } });
await prisma.job.create({ data: { title: "EXPIRED-CANARY Developer", employer: "[Employer]", location: "Lahore, Pakistan", status: "PUBLISHED", publishedAt: new Date(), closingDate: new Date(Date.now() - 2 * 86_400_000) } });
await prisma.job.create({ data: { title: "DRAFT-CANARY Developer", employer: "[Employer]", location: "Lahore, Pakistan", status: "DRAFT", closingDate: new Date(Date.now() + 9 * 86_400_000) } });
const live = await prisma.job.create({ data: { title: "LIVE-PROOF Flutter Developer", employer: "Proof Employer Co", location: "Dubai, UAE", workMode: "Visa sponsored", skills: ["Flutter"], status: "PUBLISHED", publishedAt: new Date(), closingDate: new Date(Date.now() + 9 * 86_400_000),
  // RR-436: a published job's labelled lines (only these three print on its page) and one admin-only line that must not
  description: ["Key requirements: PROOF-REQ Flutter, 2 years", "Pay: PROOF-PAY 1000 USD a month", "How to apply: PROOF-HOW Apply with Zesty", "Source ref: SOURCEREF-CANARY#1"].join("\n") } });
const COOKIE = { cookie: `zesty_admin=${token}` };

// ── 1. signed out: every admin page and API is refused ────────────────────────────────────────────────────────────────────
const PAGES = ["/admin", "/admin/radar", "/admin/applications", "/admin/requests", "/admin/openings", "/admin/companies", `/admin/companies/${company.id}`, "/admin/leads", "/admin/jobs", `/admin/jobs/${live.id}`, "/admin/runs", "/admin/settings", "/admin/team",
  "/admin/workers", `/admin/workers/w_${hnWorker.id}`, "/admin/supply-demand", `/admin/match/opening_${canary.id}`, // RR-433
  "/admin/supply-demand/slot?country=Pakistan&category=Tech%20%26%20IT", // RR-435
  "/admin/call-first", "/admin/follow-up", "/admin/import"]; // RR-434
for (const p of PAGES) {
  const r = await get(p);
  check([307, 308].includes(r.status) && /\/admin\/login$/.test(r.headers.get("location") ?? ""), `signed out GET ${p} → sign-in`, `${r.status} ${r.headers.get("location") ?? ""}`);
}
for (const p of PAGES.slice(0, 4)) {
  const r = await get(p, { headers: { cookie: `zesty_admin=${newToken()}` } });
  const loc = r.headers.get("location") ?? "";
  check([303, 307, 308].includes(r.status) && /\/admin\/login/.test(loc), `forged cookie GET ${p} → sign-in (the database check, past the proxy)`, `${r.status} ${loc}`);
}
for (const p of PAGES.slice(0, 2)) {
  const r = await get(p, { headers: { cookie: `zesty_admin=${offToken}` } });
  check([303, 307, 308].includes(r.status), `disabled account GET ${p} → refused`, `${r.status} ${r.headers.get("location") ?? ""}`);
}
const api = await get("/api/admin/health");
check(api.status === 401, "signed out GET /api/admin/health → 401", String(api.status));
const apiForged = await get("/api/admin/health", { headers: { cookie: `zesty_admin=${newToken()}` } });
// RR-434: the bulk-CV routes are for signed-in staff only
for (const p of ["/api/admin/cv-upload", "/api/admin/cv-read"]) {
  const r = await fetch(BASE + p, { method: "POST", headers: { cookie: `zesty_admin=${newToken()}`, "content-type": "application/json" }, body: "{}", redirect: "manual" });
  check(r.status === 401, `forged cookie POST ${p} → 401`, String(r.status));
}
check(apiForged.status === 401, "forged cookie GET /api/admin/health → 401", String(apiForged.status));
const login = await get("/admin/login");
check(login.status === 200 && /Zesty staff sign-in/.test(await visible(login)), "the sign-in page opens (and offers no sign-up)", String(login.status));
const signup = await get("/admin/signup");
check([307, 308, 404].includes(signup.status), "there is no sign-up page", String(signup.status));

// ── 2. the cron route needs its secret ─────────────────────────────────────────────────────────────────────────────────────
const c0 = await get("/api/cron/radar");
check([401, 503].includes(c0.status), "cron without a secret → refused", String(c0.status));
const c1 = await get("/api/cron/radar", { headers: { authorization: "Bearer wrong-secret" } });
check([401, 503].includes(c1.status), "cron with a wrong secret → refused", String(c1.status));
if (process.env.CRON_SECRET) {
  const c2 = await get("/api/cron/radar", { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
  const body = c2.status === 200 ? ((await c2.json()) as { companies: number; broken: number }) : null;
  check(c2.status === 200 && body?.companies === 1 && body?.broken === 1, "cron with the right secret runs the fetch (the canary board is unknown → BROKEN, not 0 jobs)", `${c2.status} ${JSON.stringify(body)}`);
  const co = await prisma.company.findUniqueOrThrow({ where: { id: company.id } });
  check(co.lastFetchHealth === "BROKEN" && /404/.test(co.lastFetchDetail ?? ""), "the canary company's health line says BROKEN with the 404", `${co.lastFetchHealth} · ${co.lastFetchDetail}`);
  const still = await prisma.opening.count({ where: { companyId: company.id, closedAt: null, source: "BOARD" } }); // RR-433: the manual-lead canary is not the board's
  check(still === 1, "the broken fetch closed no opening", `${still} open`);
}

for (const [what, init] of [["without a secret", {}], ["with a wrong secret", { headers: { authorization: "Bearer wrong-secret" } }]] as const) {
  const r = await get("/api/cron/hn", init); // RR-433: never called with the right secret here (it would read Hacker News)
  check([401, 503].includes(r.status), `the Hacker News cron ${what} → refused`, String(r.status));
}

// ── 3. signed in: the radar works ──────────────────────────────────────────────────────────────────────────────────────────
for (const p of PAGES) {
  const r = await get(p, { headers: COOKIE });
  check(r.status === 200, `signed in GET ${p} → 200`, String(r.status));
}
const radar = await visible(await get("/admin/radar", { headers: COOKIE }));
check(radar.includes("RADAR-CANARY Software Engineer") && radar.includes("Contact company") && radar.includes("Employer confirmed"), "«New today» lists the new opening with both buttons", radar.includes("RADAR-CANARY") ? "listed" : "missing");
const companies = await visible(await get("/admin/companies", { headers: COOKIE }));
check(/BROKEN — HTTP 404/.test(companies) && !/\b0 jobs\b/.test(companies), "the companies page shows BROKEN with the reason, never «0 jobs»", /BROKEN — HTTP 404/.test(companies) ? "BROKEN — HTTP 404 …" : "no broken line");
const apiIn = await get("/api/admin/health", { headers: COOKIE });
check(apiIn.status === 200, "signed in GET /api/admin/health → 200", String(apiIn.status));
const adminHeaders = await get("/admin/radar", { headers: COOKIE });
const cc = adminHeaders.headers.get("cache-control") ?? "";
check(/no-store|no-cache/.test(cc) && !/public|s-maxage/.test(cc) && /noindex/.test(adminHeaders.headers.get("x-robots-tag") ?? ""), "admin pages are never cached for reuse (no-store / no-cache, never public) and noindex", `${adminHeaders.headers.get("cache-control")} · ${adminHeaders.headers.get("x-robots-tag")}`);

// ── 4. the public page never shows the radar ───────────────────────────────────────────────────────────────────────────────
const home = await get("/");
const h = await visible(home);
check(home.status === 200, "GET / → 200", String(home.status));
check(/data-jobs-source="db"/.test(h), "the home page read its jobs from the database (not the sample fallback)", (h.match(/data-jobs-source="(\w+)"/) ?? [])[1] ?? "missing");
check(!h.includes("RADAR-CANARY") && !(await (await get("/")).text()).includes("RADAR-CANARY"), "the public page does not show the radar opening (not even in its data scripts)", h.includes("RADAR-CANARY") ? "LEAKED" : "absent");
check(!h.includes("DRAFT-CANARY"), "the public page does not show a draft job", h.includes("DRAFT-CANARY") ? "LEAKED" : "absent");
check(h.includes("LIVE-PROOF Flutter Developer") && !h.includes("Sample listing"), "a published job is shown, and the sample cards step aside", h.includes("LIVE-PROOF") ? "shown" : "missing");
const t = h.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#x27;|&apos;/g, "'"); // the words alone, without tags
check(/<a[^>]*href="\/apply"[^>]*>Send your CV<\/a>/.test(h) && !t.includes("Coming soon — email us your CV"), "RR-432/436: «Send your CV» opens the real form (/apply); «Coming soon» is gone", /href="\/apply"/.test(h) ? "linked" : "missing");
check(!h.includes("Concept preview"), "the concept banner is gone", h.includes("Concept preview") ? "still there" : "gone");
{
  const { HERO, ABOUT, CTA } = await import("../../src/lib/rr436-text.ts");
  const { OFFICE_ADDRESS, PHONE } = await import("../../src/lib/site.ts");
  check(!t.includes("OEP Licence No") && t.includes(OFFICE_ADDRESS) && t.includes(PHONE), "RR-436: no licence line (licence OFF); the real address and WhatsApp number are shown", "shown");
  check(t.includes(HERO.subLine) && t.includes(ABOUT.heading) && t.includes(ABOUT.founderName) && t.includes(CTA.heading) && /data-founder-photo="photo"/.test(h) && h.includes("/images/saniha-nadeem-640.jpg"), "RR-436: the new hero, About with Saniha's photo, and the final call to action are shown", "shown");
}
check(/<meta name="robots" content="noindex, nofollow"/.test(h), "not indexed until the owner launches", /noindex/.test(h) ? "noindex" : "indexable");
const canon = (h.match(/<link rel="canonical" href="([^"]+)"/) ?? [])[1] ?? "missing";
check(canon === "https://thezestysolutions.almiworld.com", "the canonical URL is the live address (SITE_URL in src/lib/site.ts)", canon);
const search = await visible(await get("/?q=flutter&country=Pakistan"));
check(!search.includes("LIVE-PROOF") && search.includes("No open job matches that search"), "the job search filters published jobs (Dubai job, Pakistan filter → no match)", search.includes("No open job matches") ? "no match shown" : "?");

// ── 4b. RR-433 · Jobs worldwide, X open jobs, Live job market, sitemap, workers — over real HTTP ─────────────────────────────
{
  const { WORLDWIDE, LIVE, LICENCE_NOTE, CONTACT } = await import("../../src/lib/supply/text.ts");
  const flat = (html: string) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;|&apos;/g, "'").replace(/\s+/g, " ");
  const PRIVATE = /SUMMARY-CANARY|NOTES-CANARY|SOURCENOTE-CANARY|MANUAL-CANARY|CLOSED-CANARY|STALE-CANARY|WORKER-CANARY|worker\.canary|EXPIRED-CANARY/;
  check(/data-open-jobs="1"/.test(h) && t.includes("1 open job"), "the home page counts ONLY published, unexpired Zesty jobs (1: the expired and the draft are not counted)", (h.match(/data-open-jobs="(\d+)"/) ?? [])[1] ?? "no number");
  check(t.includes(WORLDWIDE.zestyName) && h.indexOf(WORLDWIDE.zestyName) < h.indexOf('data-worldwide-teaser'), "«Zesty jobs» comes first, «Jobs worldwide» after it", "order kept");
  const wwRes = await get("/jobs-worldwide");
  const ww = await wwRes.text();
  const wwt = flat(ww);
  check(wwRes.status === 200 && wwt.includes(WORLDWIDE.label) && wwt.indexOf(WORLDWIDE.label) < wwt.indexOf("RADAR-CANARY"), "GET /jobs-worldwide → 200, the label word for word above the list", String(wwRes.status));
  check(/<a href="https:\/\/jobs\.lever\.co\/x\/c1" target="_blank" rel="noopener noreferrer nofollow"[^>]*>Apply on company site<\/a>/.test(ww), "each opening: «Apply on company site» opens the company's own link in a new tab", "link-out");
  check(wwt.includes("RADAR-CANARY Software Engineer") && wwt.includes("Canary Co") && wwt.includes("Tech & IT"), "an opening shows its title, company, place and category", "shown");
  check(!PRIVATE.test(ww), "no description, no note, no manual lead, no closed opening, no worker reaches Jobs worldwide (not even in data scripts)", (ww.match(PRIVATE) ?? ["none"])[0]);
  check(/<a href="\/apply">Want help with your CV or other jobs\? Send your CV to Zesty →<\/a>/.test(ww), "under the list: «Want help with your CV or other jobs? Send your CV to Zesty →» → the Apply form", "linked");
  check(/<meta name="robots" content="noindex, follow"/.test(ww) && /noindex/.test(wwRes.headers.get("x-robots-tag") ?? ""), "Jobs worldwide is noindex (meta and X-Robots-Tag)", `${wwRes.headers.get("x-robots-tag")}`);
  const wwF = flat(await (await get("/jobs-worldwide?category=Marketing")).text());
  check(!wwF.includes("RADAR-CANARY") && /0 openings/.test(wwF), "the category filter works (Marketing → none)", /0 openings/.test(wwF) ? "0" : "?");
  const wwC = flat(await (await get("/jobs-worldwide?country=Pakistan&category=Tech%20%26%20IT")).text());
  check(wwC.includes("RADAR-CANARY"), "the country and category filters keep a matching opening", "kept");
  const liveRes = await get("/live-job-market");
  const lv = await liveRes.text();
  const lvt = flat(lv);
  const tracked = await prisma.opening.count({ where: { source: "BOARD", closedAt: null, url: { not: null }, lastSeenAt: { gte: new Date(Date.now() - 7 * 86_400_000) } } }); // RR-435: not the STALE-CANARY
  check(liveRes.status === 200 && lvt.includes(LIVE.heading) && lvt.includes(LIVE.note), "GET /live-job-market → 200 with the heading and note word for word", String(liveRes.status));
  check(new RegExp(`data-live-number="openings"[^>]*>${tracked}<`).test(lv), "openings tracked today = the database count, not rounded", `${tracked} in the database`);
  check(!/data-live-number="workers"/.test(lv) && !/data-live="workers-/.test(lv), "fewer than 25 candidates: no worker number or graph is shown", "hidden");
  check(!PRIVATE.test(lv) && !PRIVATE.test(await (await get("/")).text()), "no personal data, notes or descriptions on the live numbers or the home page", "none");
  check(/data-live-market/.test(h) && h.includes(LIVE.heading), "the home page has the «Live job market» section", "shown");
  const sm = await (await get("/sitemap.xml")).text();
  check(sm.includes(`/jobs/${live.id}`) && sm.includes("/contact") && sm.includes("/how-to-spot-a-fake-job-offer") && !/jobs-worldwide/.test(sm) && !sm.includes("EXPIRED") && (sm.match(/<loc>/g) ?? []).length === 8, "the sitemap lists Zesty's pages (with Contact and the fake-job page) and its one open job's page — never Jobs worldwide, never the expired job", `${(sm.match(/<loc>/g) ?? []).length} entries`);
  const wk = await (await get("/admin/workers", { headers: COOKIE })).text();
  check(flat(wk).includes("WORKER-CANARY") && wk.includes(CONTACT.whatsapp) && /href="mailto:worker\.canary@example\.test\?subject=Your%20%22available%20for%20hire%22%20post%20on%20Hacker%20News/.test(wk), "admin Workers: the Hacker News worker with «Email» (first-contact text) and «Copy for WhatsApp»", "shown");
  const sd = flat(await (await get("/admin/supply-demand", { headers: COOKIE })).text());
  check(sd.includes(LICENCE_NOTE) && sd.includes("Pakistan") && sd.includes("How matching works"), "admin Supply & Demand: the table, the matching rules and the licence note word for word", "shown");
  // RR-435: the category summary, the clearer country table, and a slot page whose heading equals its row
  const sdHtml = await (await get("/admin/supply-demand", { headers: COOKIE })).text();
  const row = /data-cell="Pakistan\|Tech &amp; IT" data-jobs="(\d+)" data-workers="(\d+)"/.exec(sdHtml);
  check(/data-category-summary/.test(sdHtml) && sd.includes("Gap (jobs per worker)") && sdHtml.includes('href="/admin/supply-demand/slot?country=Pakistan&amp;category=Tech+%26+IT">View</a>') && !!row && !sd.includes("STALE-CANARY"), "admin Supply & Demand: the category summary, the country table with Status and View, no stale opening", row ? `Pakistan · Tech & IT: ${row[1]} jobs, ${row[2]} workers` : "row missing");
  const slotHtml = await (await get("/admin/supply-demand/slot?country=Pakistan&category=Tech%20%26%20IT", { headers: COOKIE })).text();
  const head = /data-slot-heading="" data-jobs="(\d+)" data-workers="(\d+)"/.exec(slotHtml);
  check(!!row && !!head && head[1] === row[1] && head[2] === row[2] && flat(slotHtml).includes(`Pakistan · Tech & IT: ${row[1]} jobs available · ${row[2]} workers available`) && flat(slotHtml).includes("WORKER-CANARY") && slotHtml.includes("Email company"), "the slot page: heading = its row, the jobs by company and the workers side by side, «Email company»", head ? `${head[1]} jobs · ${head[2]} workers` : "no heading");
  const mt = await (await get(`/admin/match/opening_${canary.id}`, { headers: COOKIE })).text();
  check(flat(mt).includes("WORKER-CANARY") && /mailto:\?subject=Candidates%20for%20your%20RADAR-CANARY%20Software%20Engineer%20role/.test(mt), "an opening lists the worker who fits (same category and country) and the text to the company", "shown");
}

// ── 4c. RR-436 · the lively site over real HTTP ───────────────────────────────────────────────────────────────────────────
{
  const { SHARE, WHATSAPP, JOB_PAGE, CONTACT_PAGE, FAKE_JOB_TITLE, HERO } = await import("../../src/lib/rr436-text.ts");
  const { FAKE_JOB } = await import("../../src/lib/fake-job-text.ts");
  const { STATS } = await import("../../src/lib/site-settings.ts");
  const { CONTACT_EMAIL, OFFICE_ADDRESS, WHATSAPP_NUMBER } = await import("../../src/lib/site.ts");
  const txt = (html: string) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ");
  const jp = await get(`/jobs/${live.id}`);
  const jh = await jp.text();
  const jt = txt(jh);
  check(jp.status === 200 && jt.includes("LIVE-PROOF Flutter Developer") && jt.includes("PROOF-REQ Flutter, 2 years") && jt.includes("PROOF-PAY 1000 USD a month") && jt.includes("PROOF-HOW Apply with Zesty") && !jh.includes("SOURCEREF-CANARY"), "GET /jobs/<id> → 200: requirements, pay and how-to-apply shown; the admin-only source line never (not even in data scripts)", `${jp.status}${jh.includes("SOURCEREF-CANARY") ? " LEAKED" : ""}`);
  const enc = encodeURIComponent(`https://thezestysolutions.almiworld.com/jobs/${live.id}`);
  check(jt.includes(SHARE.linkedin) && jt.includes(SHARE.whatsapp) && jt.includes(SHARE.copy) && jh.includes(`https://www.linkedin.com/sharing/share-offsite/?url=${enc}`) && jh.includes(`href="/apply?job=${live.id}"`) && jt.includes(JOB_PAGE.apply), "the job page: «Share on LinkedIn», «Share on WhatsApp», «Copy link» (links only) and «Apply with Zesty» → the form with this job", "shown");
  const draftJob = await prisma.job.findFirstOrThrow({ where: { status: "DRAFT" } });
  const expiredJob = await prisma.job.findFirstOrThrow({ where: { title: { startsWith: "EXPIRED-CANARY" } } });
  check((await get(`/jobs/${draftJob.id}`)).status === 404 && (await get(`/jobs/${expiredJob.id}`)).status === 404 && (await get("/jobs/no-such-job")).status === 404, "a draft, an expired or an unknown job's page → 404", "404");
  const ct = txt(await (await get("/contact")).text());
  const ch = await (await get("/contact")).text();
  check(ct.includes(CONTACT_PAGE.heading) && ct.includes(OFFICE_ADDRESS) && ct.includes(CONTACT_EMAIL) && ch.includes(`https://wa.me/${WHATSAPP_NUMBER}?text=`) && ch.includes('href="/request-talent"') && !/<iframe/i.test(ch), "GET /contact: address, WhatsApp button, email, Request talent link, no map", "shown");
  const fk = txt(await (await get("/how-to-spot-a-fake-job-offer")).text());
  check(fk.includes(FAKE_JOB.title) && fk.includes(FAKE_JOB.intro) && FAKE_JOB.points.every((x) => fk.includes(x.replace(/\*\*/g, ""))) && !fk.includes("Ours is"), "the fake-job page (Content Pack §4) with the licence sentence dropped", "shown");
  check(/href="\/how-to-spot-a-fake-job-offer"/.test(await (await get("/")).text()) && txt(await (await get("/")).text()).includes(FAKE_JOB_TITLE), "the footer links «How to spot a fake job offer»", "linked");
  const hh = await (await get("/")).text();
  const ht = txt(hh);
  check(/data-wa-float/.test(hh) && hh.includes(`https://wa.me/${WHATSAPP_NUMBER}?text=`) && ht.includes(WHATSAPP.button), "the floating «Chat on WhatsApp» is on public pages", "shown");
  const off = STATS.filter((x) => !x.on);
  check(off.length === 2 && off.every((x) => !ht.includes(x.label.replace(/\[N\] /, ""))) && STATS.filter((x) => x.on).every((x) => ht.includes(x.label)), "the stat strip shows the four confirmed items and never «Reply within 48 hours» or «people placed»", `${STATS.filter((x) => x.on).length} shown, ${off.length} off`);
  check(ht.indexOf(HERO.findTalent) > -1 && ht.indexOf(HERO.findJob) > -1, "the hero's «Find Talent» and «Find a Job» buttons", "shown");
  const lp = await (await get("/admin/linkedin-post", { headers: COOKIE })).text();
  check(/data-linkedin-post/.test(lp) && txt(lp).includes("We're hiring! 1 new role at The Zesty Solutions:") && txt(lp).includes("LIVE-PROOF Flutter Developer") && />Copy</.test(lp), "admin «LinkedIn post»: the §5 post filled with the open job, with «Copy»", "shown");
  const adminPages = await Promise.all(["/admin", "/admin/jobs", "/admin/linkedin-post"].map(async (p0) => (await get(p0, { headers: COOKIE })).text()));
  check(adminPages.every((x) => !/data-wa-float/.test(x) && !x.includes("wa.me/" + WHATSAPP_NUMBER)), "the floating WhatsApp button is hidden in the admin", "hidden");

  // the crawl: every public page's visible words — no "[", no demo placeholders, no "100%", and (licence OFF) no licence words.
  // Proven RED here once: a published job carrying every forbidden string is planted, the crawl must find each one; then it is
  // removed and the crawl must be clean (GREEN).
  const FORBIDDEN = ["[", ["123", "Business"].join(" "), "555", ["hello", "zesty.com"].join("@"), ["100", "%"].join(""), "OEP licence number", "On-site abroad", "OEP Licence No"];
  const crawl = async () => {
    const jobIds = (await prisma.job.findMany({ where: { status: "PUBLISHED", closingDate: { gte: new Date(new Date().toISOString().slice(0, 10)) } }, select: { id: true } })).map((j) => j.id);
    const pages = ["/", "/contact", "/request-talent", "/apply", "/privacy", "/how-to-spot-a-fake-job-offer", "/jobs-worldwide", "/live-job-market", "/my-application", ...jobIds.map((id) => `/jobs/${id}`), ...jobIds.map((id) => `/apply?job=${id}`)];
    const found: string[] = [];
    for (const p0 of pages) { const w = txt(await (await get(p0)).text()); for (const f of FORBIDDEN) if (w.toLowerCase().includes(f.toLowerCase())) found.push(`${p0}: «${f}»`); }
    return { pages: pages.length, found };
  };
  const plant = await prisma.job.create({ data: { title: `PLANT [x] ${FORBIDDEN[1]} 555 ${FORBIDDEN[3]} 100% OEP licence number`, employer: "Plant Co", location: "On-site abroad", status: "PUBLISHED", publishedAt: new Date(), closingDate: new Date(Date.now() + 9 * 86_400_000),
    description: "Key requirements: OEP Licence No 1" } });
  const red = await crawl();
  const missed = FORBIDDEN.filter((f) => !red.found.some((x) => x.endsWith(`«${f}»`)));
  check(missed.length === 0, "RED once: a planted public job with every forbidden string — the crawl finds each one", missed.length ? `missed: ${missed.join(", ")}` : `${red.found.length} hits on ${red.pages} pages`);
  await prisma.job.delete({ where: { id: plant.id } });
  const green = await crawl();
  check(green.found.length === 0, "GREEN: no public page shows «[», «123 Business», «555», the demo email, «100%», «OEP licence number», «On-site abroad» or a licence line", green.found.length ? green.found.slice(0, 6).join(" | ") : `${green.pages} pages clean`);
}

await prisma.job.update({ where: { id: live.id }, data: { status: "CLOSED" } });
const h2 = await visible(await get("/"));
check(/data-no-jobs=""/.test(h2) && !h2.includes("Sample listing") && !h2.includes("LIVE-PROOF") && !/data-open-jobs=/.test(h2), "RR-436: with no published job, the page says so and offers «Send your CV» (no sample cards, no «0 open jobs»)", /data-no-jobs/.test(h2) ? "message shown" : "missing");
const robots = await (await get("/robots.txt")).text();
check(/Disallow: \/\s*$/m.test(robots), "robots.txt disallows everything until launch", robots.replace(/\s+/g, " ").trim());

// ── 5. RR-432 · the two forms, the privacy notice, the family bar, and CV privacy over real HTTP ──────────────────────────────
const { APPLY, REQUEST, NAMES } = await import("../../src/lib/forms-text.ts");
const { PRIVACY_MARKDOWN } = await import("../../src/lib/privacy-text.ts");
const { FAKE_CV_PDF } = await import("../../tests/helpers/fake-cv-pdf.mts");
const words = (html: string) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ")
  .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ");
await prisma.job.update({ where: { id: live.id }, data: { status: "PUBLISHED" } });
const homeAgain = await (await get("/")).text();
check(/data-almiworld-bar/.test(homeAgain) && /<a class="awb-home" href="https:\/\/www\.almiworld\.com\/">Home<\/a>/.test(homeAgain), "the AlmiWorld family bar with «Home» to almiworld.com tops the home page", /data-almiworld-bar/.test(homeAgain) ? "bar shown" : "missing");
check(/<a[^>]*href="https:\/\/www\.almiworld\.com\/"[^>]*>Part of the AlmiWorld family<\/a>/.test(homeAgain), "the footer says «Part of the AlmiWorld family», linked to almiworld.com", "linked");
check(/<a[^>]*href="\/privacy"[^>]*>Privacy notice<\/a>/.test(homeAgain) && !/\(coming soon\)/.test(homeAgain), "the footer links the privacy notice; no «(coming soon)» is left", "linked");
check(homeAgain.includes(`href="/jobs/${live.id}"`) && /href="\/request-talent"/.test(homeAgain), "RR-436: a job row opens the job's own page; «Request talent» opens the company form", "links present");
const applyHtml = await (await get("/apply")).text();
const applyText = words(applyHtml);
const missingA = [APPLY.heading, APPLY.subLine, ...Object.values(APPLY.fields).map((f) => f.label), ...Object.values(APPLY.fields).flatMap((f) => ("options" in f ? [...f.options] : [])), APPLY.noCvLead, APPLY.noCvLink, APPLY.button].filter((t) => !applyText.includes(t));
check(missingA.length === 0, "GET /apply shows every Content Pack §2B text (heading, sub-line, labels, choices, consent lines, AlmiCV line, button)", missingA.length ? `missing: ${missingA.join(" | ")}` : "all shown");
check(/<a[^>]*href="https:\/\/almicv\.almiworld\.com\/"[^>]*target="_blank"[^>]*>Make one free on AlmiCV →<\/a>/.test(applyHtml), "«Make one free on AlmiCV →» opens AlmiCV in a new tab", "new tab");
check(/data-almiworld-bar/.test(applyHtml) && /href="\/privacy"/.test(applyHtml), "the candidate form has the family bar and links the privacy notice", "yes");
const reqHtml = await (await get("/request-talent")).text();
const reqText = words(reqHtml);
const missingR = [REQUEST.heading, REQUEST.subLine, ...Object.values(REQUEST.fields).map((f) => f.label).filter((l) => l !== REQUEST.fields.jobLocation.label), ...Object.values(REQUEST.fields).flatMap((f) => ("options" in f ? [...f.options] : [])), REQUEST.button].filter((t) => !reqText.includes(t));
check(missingR.length === 0, "GET /request-talent shows every Content Pack §2A text (the job location appears only for on-site work)", missingR.length ? `missing: ${missingR.join(" | ")}` : "all shown");
check(/href="\/privacy"/.test(reqHtml), "the company form links the privacy notice", "yes");
const squash = (x: string) => x.replace(/\s+/g, ""); // a link inside "(…)" adds spaces around it in the flattened text
const prText = squash(words(await (await get("/privacy")).text()));
const prMissing = PRIVACY_MARKDOWN.split("\n").map((l) => l.replace(/^- /, "").replace(/\*\*|\*/g, "").trim()).filter(Boolean).filter((l) => !prText.includes(squash(l)));
const { DEPLOY_DATE } = await import("../../src/lib/deploy-date.ts");
const prMissing2 = prMissing.filter((l) => !l.includes("[deploy date]"));
check(prMissing2.length === 0 && prText.includes(squash(`Last updated: `)) && !prText.includes("[deploydate]"), "GET /privacy shows the approved notice line for line; «Last updated» is the deploy date (no bracket)", prMissing2.length ? `missing: ${prMissing2.join(" | ").slice(0, 200)}` : `all lines (local build date ${DEPLOY_DATE})`);
const withJob = words(await (await get(`/apply?job=${live.id}`)).text());
check(withJob.includes("Applying for: LIVE-PROOF Flutter Developer"), "from a job card, the job is filled in", withJob.includes("Applying for") ? "filled in" : "missing");
const draft = await prisma.job.findFirstOrThrow({ where: { status: "DRAFT" } });
check(!words(await (await get(`/apply?job=${draft.id}`)).text()).includes("Applying for"), "a draft job's id is not filled in (general CV drop)", "general");

const IP = { "x-forwarded-for": "203.0.113.50" };
const upload = async (bytes: Uint8Array, purpose = "cv", ip = IP) => fetch(`${BASE}/api/intake/upload`, { method: "POST", headers: { ...ip, "content-type": "application/octet-stream", "x-purpose": purpose, "x-chunk": "0", "x-file-name": "Fake%20CV.pdf" }, body: new Uint8Array(bytes) });
const post = (path: string, body: unknown, ip = IP) => fetch(BASE + path, { method: "POST", headers: { ...ip, "content-type": "application/json" }, body: JSON.stringify(body) });
const fake = { fullName: "Testa Candidate", phone: ["+92 300 ", "000", "0000"].join(""), email: "testa.candidate@example.test", location: "Lahore, Pakistan", category: "Tech & IT", experience: "1–3", openTo: ["Remote jobs"], talentPool: false };
const badUp = await upload(new TextEncoder().encode("plain text named cv.pdf"));
check(badUp.status === 415, "a text file named .pdf is refused by its content (415)", String(badUp.status));
const up = await upload(FAKE_CV_PDF);
const key = up.status === 200 ? ((await up.json()) as { key: string }).key : "";
check(!!key, "the fake CV PDF uploads (one piece)", String(up.status));
const rd = await post("/api/intake/read", { key });
const rj = rd.status === 200 ? ((await rd.json()) as { fields: { fullName: string; email: string } | null }) : null;
check(rj?.fields?.fullName === "Testa Candidate" && rj.fields.email === "testa.candidate@example.test", "AlmiJob's CV reader runs in the BUILT server and reads the fake CV's name and email", rj?.fields ? `name ${rj.fields.fullName} · email ${rj.fields.email} · phone ${(rj.fields as { phone?: string }).phone ? "read" : "not read"}` : String(rd.status));
const noConsent = await post("/api/intake/apply", { ...fake, uploadKey: key, consentKeep: false });
check(noConsent.status === 400 && (await prisma.application.count()) === 0, "an application without the required consent is refused (400) and nothing is stored", `${noConsent.status}, ${await prisma.application.count()} rows`);
const okApply = await post("/api/intake/apply", { ...fake, uploadKey: key, consentKeep: true, jobId: live.id });
const tok = okApply.status === 200 ? ((await okApply.json()) as { manageToken: string }).manageToken : "";
const app = await prisma.application.findFirst({ include: { file: { select: { id: true, size: true } } } });
check(!!tok && app?.jobTitle === "LIVE-PROOF Flutter Developer" && app.file?.size === FAKE_CV_PDF.length, "a full application is stored with its job, its CV, and a private manage secret answered once", `${okApply.status} ${app?.jobTitle} ${app?.file?.size}`);
const fileId = app?.file?.id ?? "none";
for (const [what, headers] of [["signed out", {}], ["forged cookie", { cookie: `zesty_admin=${newToken()}` }], ["disabled account", { cookie: `zesty_admin=${offToken}` }]] as const) {
  const r = await get(`/api/admin/files/${fileId}`, { headers });
  const body = await r.arrayBuffer();
  check(r.status === 401 && body.byteLength < 200, `${what}: the CV download is refused (401), no bytes`, `${r.status}, ${body.byteLength} bytes`);
}
const guess = await get(`/api/intake/files/${fileId}`);
check([404, 405].includes(guess.status), "no public path serves a stored file", String(guess.status));
const dl = await get(`/api/admin/files/${fileId}`, { headers: COOKIE });
const dlBytes = new Uint8Array(await dl.arrayBuffer());
check(dl.status === 200 && dlBytes.length === FAKE_CV_PDF.length && dlBytes.every((b, i) => b === FAKE_CV_PDF[i]) && /^attachment;/.test(dl.headers.get("content-disposition") ?? "") && /no-store/.test(dl.headers.get("cache-control") ?? ""), "signed in: the CV downloads byte for byte, as a no-store attachment", `${dl.status} ${dl.headers.get("content-disposition")} ${dl.headers.get("cache-control")}`);
const adminList = words(await (await get("/admin/applications", { headers: COOKIE })).text());
check(adminList.includes("Testa Candidate") && adminList.includes("LIVE-PROOF Flutter Developer"), "the admin lists the application with its job", "listed");
const appPage = await (await get(`/admin/applications/${app?.id}`, { headers: COOKIE })).text();
check(/data-reply="Received"/.test(appPage) && words(appPage).includes("thank you for applying for [Job title] at The Zesty Solutions") && />Copy</.test(appPage), "the application page has the ready-made replies (§6) with a «Copy» button", "shown");
const signedOutApp = await get(`/admin/applications/${app?.id}`);
check([307, 308].includes(signedOutApp.status), "signed out, an application page → sign-in", String(signedOutApp.status));
const view = await post("/api/intake/manage", { token: tok, action: "view" });
check(view.status === 200, "the private link shows what we hold", String(view.status));
const del = await post("/api/intake/manage", { token: tok, action: "delete" });
const delJ = del.status === 200 ? ((await del.json()) as { deleted: boolean }) : null;
const left = { apps: await prisma.application.count(), files: await prisma.storedFile.count() };
check(delJ?.deleted === true && left.apps === 0 && left.files === 0, "«Delete my data» on the private link deletes the application AND the CV", `${del.status} ${JSON.stringify(left)}`);
const gone = await get(`/api/admin/files/${fileId}`, { headers: COOKIE });
check(gone.status === 404, "after deletion even staff find no CV (404)", String(gone.status));
const bot = await post("/api/intake/request", { website: "spam", companyName: "x" });
check(bot.status === 200 && (await prisma.talentRequest.count()) === 0, "the honeypot: a bot gets 200 and nothing is stored", `${bot.status}`);
const rq = await post("/api/intake/request", { companyName: "Example Co", contactName: "Ex Ample", workEmail: "ex@example.test", phone: fake.phone, companyCountry: "UAE", roles: "2 React developers", category: "Marketing", headcount: "1", workType: "Remote", consent: true });
const lead = await prisma.talentRequest.findFirst();
check(rq.status === 200 && lead?.status === "NEW", "a company request becomes a lead with the status «New request»", `${rq.status} ${lead?.status}`);
const reqList = words(await (await get("/admin/requests?category=Marketing", { headers: COOKIE })).text());
check(reqList.includes("Example Co") && reqList.includes("New request"), "the admin's request list filters by category and shows «New request»", "listed");
let limited = 0;
for (let i = 0; i < 32; i++) { const r = await post("/api/intake/manage", { token: "x".repeat(30), action: "view" }, { "x-forwarded-for": "203.0.113.99" }); if (r.status === 429) limited++; }
check(limited >= 1, "rate limit: one IP is refused (429) after its hourly limit", `${limited} of 32 refused`);

lines.push(`${bad ? `${bad} FAILED` : "all PASS"} (${lines.length - 1} checks)`);
writeFileSync(join(import.meta.dirname, "site-proof-result.txt"), lines.join("\n") + "\n");
console.log(lines.join("\n"));
await prisma.$disconnect();
process.exitCode = bad ? 1 : 0; // not process.exit(): on Windows it can abort while fetch connections close
