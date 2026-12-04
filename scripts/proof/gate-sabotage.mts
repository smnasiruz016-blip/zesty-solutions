// RR-431 · every gate added in this round is proven RED once, then GREEN. Each case plants one real failure, runs the gate,
// requires a RED exit FOR THAT REASON, restores the file byte for byte (sha256 checked) or deletes the planted file, and
// requires GREEN again.   npx tsx scripts/proof/gate-sabotage.mts   → scripts/proof/gate-sabotage-result.txt
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const ROOT = join(import.meta.dirname, "..", "..");
const TSX = join(ROOT, "node_modules", "tsx", "dist", "cli.mjs");
const GATES = {
  "public-repo": [join(ROOT, "scripts", "gates", "public-repo-gate.mjs")],
  isolation: [TSX, join(ROOT, "scripts", "gates", "radar-isolation-gate.mts")],
  "admin-auth": [TSX, join(ROOT, "scripts", "gates", "admin-auth-gate.mts")],
} as const;
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const run = (g: keyof typeof GATES) => { const r = spawnSync(process.execPath, [...GATES[g]], { cwd: ROOT, encoding: "utf8", windowsHide: true }); return { code: r.status ?? -1, out: `${r.stdout}\n${r.stderr}` }; };
const swap = (s: string, a: string, b: string) => { if (s.split(a).length !== 2) throw new Error(`anchor not found exactly once: ${a.slice(0, 60)}`); return s.replace(a, b); };
const nl = (s: string) => (s.includes("\r\n") ? "\r\n" : "\n");

type Case = { gate: keyof typeof GATES; what: string; expect: RegExp } & ({ file: string; mutate: (s: string) => string } | { plant: string; content: string });
// built from parts so this file never carries the literal it plants
const FAKE_DB = ["postgresql://zesty", ":not-a-real-pass", "word@db.invalid.example/zesty"].join("");
const FAKE_MAIL = ["jane.doe", "@", "gmail.com"].join("");
const LI = ["https://www.", "linked", "in.com"].join("");
const CASES: Case[] = [
  { gate: "isolation", what: "the public home page lists radar openings (prisma.opening)", expect: /src\/app\/page\.tsx:\d+ .*reads a radar\/admin table/,
    file: "src/app/page.tsx", mutate: (s) => swap(swap(s, 'import { css } from "@/lib/css";', 'import { css } from "@/lib/css";' + nl(s) + 'import { prisma } from "@/lib/prisma";'), "  const { jobs: all, source } = await readPublicJobs();", "  const leak = await prisma.opening.findMany({ take: 3 });" + nl(s) + "  const { jobs: all, source } = leak.length ? await readPublicJobs() : await readPublicJobs();") },
  { gate: "isolation", what: "the public home page imports the radar", expect: /reaches src\/lib\/radar\/.*must never read the radar/,
    file: "src/app/page.tsx", mutate: (s) => swap(s, 'import { css } from "@/lib/css";', 'import { css } from "@/lib/css";' + nl(s) + 'import "@/lib/radar/run";') },
  { gate: "isolation", what: "public-jobs.ts stops filtering on PUBLISHED (drafts would go public)", expect: /does not limit jobs to status PUBLISHED/,
    file: "src/lib/public-jobs.ts", mutate: (s) => swap(s, 'where: { status: "PUBLISHED", closingDate: { gte: startOfToday } }', "where: { closingDate: { gte: startOfToday } }") },
  { gate: "admin-auth", what: "an admin page without requireAdmin() (Openings)", expect: /src\/app\/admin\/openings\/page\.tsx: an admin page without await requireAdmin\(\)/,
    file: "src/app/admin/openings/page.tsx", mutate: (s) => swap(s, "const me = await requireAdmin();", 'const me = { name: "anyone" };') },
  { gate: "admin-auth", what: "a server action without requireAdmin() (Fetch now)", expect: /action fetchNowAll\(\) does not call requireAdmin\(\)/,
    file: "src/app/admin/_actions/radar.ts", mutate: (s) => swap(s, "export async function fetchNowAll(formData: FormData) {" + nl(s) + "  await requireAdmin();", "export async function fetchNowAll(formData: FormData) {") },
  { gate: "admin-auth", what: "an admin API route without requireAdminApi()", expect: /src\/app\/api\/admin\/health\/route\.ts: an admin API route without requireAdminApi\(\)/,
    file: "src/app/api/admin/health/route.ts", mutate: (s) => swap(s, "const me = await requireAdminApi();", "const me = { id: \"anyone\" };") },
  { gate: "admin-auth", what: "a public sign-up page appears", expect: /src\/app\/admin\/signup\/page\.tsx: a sign-up page/,
    plant: "src/app/admin/signup/page.tsx", content: "export default function Signup() { return null; }\n" },
  { gate: "public-repo", what: "a database address with a password in a source file", expect: /src\/lib\/db-config\.ts:1: a database address with a password/,
    plant: "src/lib/db-config.ts", content: `export const DB = "${FAKE_DB}";\n` },
  { gate: "public-repo", what: "a CSV of contacts (a real-looking personal email) dropped in the repo", expect: /leads\/contacts\.csv: a data file/,
    plant: "leads/contacts.csv", content: `name,email\nJane Doe,${FAKE_MAIL}\n` },
  { gate: "public-repo", what: "a CV document added", expect: /docs\/candidate-cv\.pdf: a document/,
    plant: "docs/candidate-cv.pdf", content: "%PDF-1.4 fake\n" },
  // RR-431b: the two narrow exemptions (the agency's business email domain, the founder's profile link in site.ts) stay narrow
  { gate: "public-repo", what: "a LinkedIn jobs URL in the radar code (the profile-link exemption does not reach it)", expect: /src\/lib\/radar\/extra-source\.ts:1: a URL of a source the radar must not read/,
    plant: "src/lib/radar/extra-source.ts", content: `export const SOURCE = "${LI}/jobs/search?keywords=developer";\n` },
  { gate: "public-repo", what: "site.ts's LinkedIn link turned from a profile into a jobs page", expect: /src\/lib\/site\.ts:\d+: a URL of a source the radar must not read/,
    file: "src/lib/site.ts", mutate: (s) => swap(s, `${LI}/in/saniha-nadeem-157117186`, `${LI}/jobs/view/123456`) },
  { gate: "public-repo", what: "a personal email in place of the business mailbox", expect: /src\/lib\/site\.ts:\d+: an email address/,
    file: "src/lib/site.ts", mutate: (s) => swap(s, '"hiring@thezestysolutions.com"', `"${FAKE_MAIL}"`) },
  { gate: "public-repo", what: "an email-sending package added to package.json", expect: /«nodemailer» sends email/,
    file: "package.json", mutate: (s) => swap(s, '"bcryptjs": "^3.0.3",', '"bcryptjs": "^3.0.3",' + nl(s) + '    "nodemailer": "^6.9.0",') },
];

const lines = [`RR-431 gate sabotage · ${new Date().toISOString()}`];
let bad = 0;
for (const c of CASES) {
  let red: { code: number; out: string };
  let restored = "";
  if ("file" in c) {
    const p = join(ROOT, c.file);
    const before = readFileSync(p);
    const h0 = sha(before);
    try { writeFileSync(p, c.mutate(before.toString("utf8"))); red = run(c.gate); } finally { writeFileSync(p, before); }
    if (sha(readFileSync(p)) !== h0) throw new Error(`${c.file} NOT restored byte for byte — stop`);
    restored = `restored (sha256 ${h0.slice(0, 12)}…)`;
  } else {
    const p = join(ROOT, c.plant);
    if (existsSync(p)) throw new Error(`${c.plant} already exists — stop`);
    const madeDir = !existsSync(dirname(p));
    try { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, c.content); red = run(c.gate); } finally { rmSync(p, { force: true }); if (madeDir) rmSync(dirname(p), { recursive: true, force: true }); }
    if (existsSync(p)) throw new Error(`${c.plant} NOT removed — stop`);
    restored = "planted file removed";
  }
  const green = run(c.gate);
  const why = red.out.split("\n").find((l) => c.expect.test(l))?.trim() ?? "(expected reason not printed)";
  const ok = red.code === 1 && c.expect.test(red.out) && green.code === 0;
  if (!ok) bad++;
  lines.push(`${ok ? "PASS" : "FAIL"} [${c.gate}] ${c.what}`, `   RED exit ${red.code}: ${why.slice(0, 220)}`, `   ${restored} · GREEN exit ${green.code}`);
}
lines.push(`${CASES.length - bad}/${CASES.length} planted failures RED for the right reason, then GREEN`);
writeFileSync(join(import.meta.dirname, "gate-sabotage-result.txt"), lines.join("\n") + "\n");
console.log(lines.join("\n"));
process.exit(bad ? 1 : 0);
