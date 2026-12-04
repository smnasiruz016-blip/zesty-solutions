// RR-431 · LIVE SITE PROOF over HTTP, against a local server and a local throwaway database (refuses anything else).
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
await prisma.$executeRawUnsafe(`TRUNCATE "Job","Opening","Company","FetchRun","Setting","AdminSession","AdminInvite","AdminUser" CASCADE`);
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
await prisma.opening.create({ data: { companyId: company.id, externalId: "c1", title: "RADAR-CANARY Software Engineer", location: "Lahore", url: "https://jobs.lever.co/x/c1" } });
await prisma.job.create({ data: { title: "DRAFT-CANARY Developer", employer: "[Employer]", location: "Lahore, Pakistan", status: "DRAFT", closingDate: new Date(Date.now() + 9 * 86_400_000) } });
const live = await prisma.job.create({ data: { title: "LIVE-PROOF Flutter Developer", employer: "[Employer]", location: "Dubai, UAE", workMode: "Visa sponsored", skills: ["Flutter"], status: "PUBLISHED", publishedAt: new Date(), closingDate: new Date(Date.now() + 9 * 86_400_000) } });
const COOKIE = { cookie: `zesty_admin=${token}` };

// ── 1. signed out: every admin page and API is refused ────────────────────────────────────────────────────────────────────
const PAGES = ["/admin", "/admin/radar", "/admin/openings", "/admin/companies", `/admin/companies/${company.id}`, "/admin/leads", "/admin/jobs", `/admin/jobs/${live.id}`, "/admin/runs", "/admin/settings", "/admin/team"];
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
  const still = await prisma.opening.count({ where: { companyId: company.id, closedAt: null } });
  check(still === 1, "the broken fetch closed no opening", `${still} open`);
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
check(t.includes("Coming soon — email us your CV at hiring@thezestysolutions.com") && !/<form[^>]*>[\s\S]*type="file"/.test(h), "the CV form is «Coming soon — email us your CV at hiring@thezestysolutions.com», no upload form", t.includes("Coming soon — email us your CV") ? "coming soon" : "missing");
check(!h.includes("Concept preview"), "the concept banner is gone", h.includes("Concept preview") ? "still there" : "gone");
check(t.includes("OEP Licence No. [number]") && t.includes("[Full address], DHA Phase 8, Lahore · [Phone]"), "the [bracket] details still to come stay visible (licence, full address, phone)", "brackets kept");
check(t.includes("Top Talent, Zero Hassle. That's Zesty.") && t.includes("About the founder") && /data-founder-photo="placeholder"/.test(h), "the new hero, the founder section and the photo placeholder are shown", "shown");
check(/<meta name="robots" content="noindex, nofollow"/.test(h), "not indexed until the owner launches", /noindex/.test(h) ? "noindex" : "indexable");
const canon = (h.match(/<link rel="canonical" href="([^"]+)"/) ?? [])[1] ?? "missing";
check(canon === "https://thezestysolutions.almiworld.com", "the canonical URL is the live address (SITE_URL in src/lib/site.ts)", canon);
const search = await visible(await get("/?q=flutter&country=Pakistan"));
check(!search.includes("LIVE-PROOF") && search.includes("No open job matches that search"), "the job search filters published jobs (Dubai job, Pakistan filter → no match)", search.includes("No open job matches") ? "no match shown" : "?");
await prisma.job.update({ where: { id: live.id }, data: { status: "CLOSED" } });
const h2 = await visible(await get("/"));
check((h2.match(/Sample listing/g) ?? []).length === 3 && !h2.includes("LIVE-PROOF"), "with no published job, the three labelled sample cards are back", `${(h2.match(/Sample listing/g) ?? []).length} sample cards`);
const robots = await (await get("/robots.txt")).text();
check(/Disallow: \/\s*$/m.test(robots), "robots.txt disallows everything until launch", robots.replace(/\s+/g, " ").trim());

lines.push(`${bad ? `${bad} FAILED` : "all PASS"} (${lines.length - 1} checks)`);
writeFileSync(join(import.meta.dirname, "site-proof-result.txt"), lines.join("\n") + "\n");
console.log(lines.join("\n"));
await prisma.$disconnect();
process.exitCode = bad ? 1 : 0; // not process.exit(): on Windows it can abort while fetch connections close
