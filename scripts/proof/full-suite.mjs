// RR-431/431b · the full local suite, run once at the end: the three gates, unit tests, database tests, typecheck, a production
// build WITHOUT a database (as a Vercel preview builds it), then the built site served locally against a throwaway database for
// the live HTTP proof and the promo word check, and finally the gate sabotage (RED once, then GREEN).
//   env: SUITE_DATABASE_URL=postgresql://postgres@127.0.0.1:PORT/zesty_test  SUITE_PROOF_DATABASE_URL=…/zesty_proof
//   node scripts/proof/full-suite.mjs    → scripts/proof/full-suite-result.txt
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..", "..");
const TSX = join(ROOT, "node_modules", "tsx", "dist", "cli.mjs");
const NEXT = join(ROOT, "node_modules", "next", "dist", "bin", "next");
const TSC = join(ROOT, "node_modules", "typescript", "bin", "tsc");
const PRISMA = join(ROOT, "node_modules", "prisma", "build", "index.js");
const TEST_DB = process.env.SUITE_DATABASE_URL ?? "";
const PROOF_DB = process.env.SUITE_PROOF_DATABASE_URL ?? "";
const local = (u) => /@(127\.0\.0\.1|localhost)(:\d+)?\//.test(u);
if (!local(TEST_DB) || !local(PROOF_DB)) throw new Error("SUITE_DATABASE_URL and SUITE_PROOF_DATABASE_URL must be local throwaway databases");
const PORT = 3433;
const BASE = `http://127.0.0.1:${PORT}`;
const CRON = randomBytes(24).toString("base64url"); // throwaway, for the local server only; never printed
const clean = { ...process.env, NEXT_TELEMETRY_DISABLED: "1" };
for (const k of ["DATABASE_URL", "DATABASE_URL_UNPOOLED", "CRON_SECRET"]) delete clean[k];

const lines = [`RR-431/432/433 full suite · ${new Date().toISOString()} · node ${process.version}`];
let failed = 0;
function step(name, cmd, env = clean) {
  const t = Date.now();
  const r = spawnSync(process.execPath, cmd, { cwd: ROOT, env, encoding: "utf8", windowsHide: true, maxBuffer: 64 * 1024 * 1024 });
  const out = `${r.stdout ?? ""}\n${r.stderr ?? ""}`.split("\n").map((l) => l.trim()).filter(Boolean);
  const ok = r.status === 0;
  if (!ok) failed++;
  const last = out.filter((l) => /✓|✗|PASS|FAIL|^ℹ (pass|fail)|planted|checks\)|Compiled|Route|error/i.test(l)).slice(-2).join(" | ") || out.slice(-1)[0] || "";
  lines.push(`${ok ? "PASS" : "FAIL"} ${name} (exit ${r.status}, ${Math.round((Date.now() - t) / 1000)} s) ${last.slice(0, 260)}`);
  if (!ok) lines.push(...out.filter((l) => /^FAIL|^✗|^not ok/.test(l)).slice(0, 15).map((l) => `   ✗ ${l.slice(0, 400)}`), ...out.slice(-20).map((l) => `     ${l.slice(0, 220)}`)); // RR-435: the reason, not only the tail
  console.log(lines[lines.length - 1]);
  return ok;
}

step("gate: public repo", [join(ROOT, "scripts", "gates", "public-repo-gate.mjs")]);
step("gate: radar isolation", [TSX, join(ROOT, "scripts", "gates", "radar-isolation-gate.mts")]);
step("gate: admin auth", [TSX, join(ROOT, "scripts", "gates", "admin-auth-gate.mts")]);
step("gate: private files (RR-432)", [TSX, join(ROOT, "scripts", "gates", "private-files-gate.mts")]);
step("gate: form text = Content Pack (RR-432)", [TSX, join(ROOT, "scripts", "gates", "form-text-gate.mts")]);
step("gate: publish needs a closing date (RR-432a)", [TSX, join(ROOT, "scripts", "gates", "publish-gate.mts")]);
step("gate: RR-433 texts = the owner's command (RR-433)", [TSX, join(ROOT, "scripts", "gates", "rr433-text-gate.mts")]);
step("gate: RR-434 texts = the owner's command (RR-434)", [TSX, join(ROOT, "scripts", "gates", "rr434-text-gate.mts")]);
step("gate: RR-435 texts = the owner's command (RR-435)", [TSX, join(ROOT, "scripts", "gates", "rr435-text-gate.mts")]);
step("unit tests",["--import", "tsx", "--test", "tests/unit/*.test.mts"]);
step("colour contrast (every text pair ≥ 4.5:1)", [TSX, join(ROOT, "scripts", "proof", "contrast.mts")]);
step("database tests (local throwaway)", ["--import", "tsx", "--test", "--test-concurrency=1", "tests/db/radar.test.mts", "tests/db/intake.test.mts", "tests/db/owner-loads.test.mts", "tests/db/supply.test.mts", "tests/db/import.test.mts", "tests/db/stale.test.mts"], { ...clean, DATABASE_URL: TEST_DB });
step("typecheck (tsc --noEmit)", [TSC, "--noEmit"]);
step("prisma generate", [PRISMA, "generate"]);
const built = step("next build (no database, as a preview)", [NEXT, "build"]);

if (built) {
  const env = { ...clean, DATABASE_URL: PROOF_DB, DATABASE_URL_UNPOOLED: PROOF_DB, CRON_SECRET: CRON };
  const server = spawn(process.execPath, [NEXT, "start", "-H", "127.0.0.1", "-p", String(PORT)], { cwd: ROOT, env, windowsHide: true, stdio: "ignore" });
  let up = false;
  for (let i = 0; i < 60 && !up; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    up = await fetch(`${BASE}/admin/login`).then((r) => r.status === 200, () => false);
  }
  if (!up) { failed++; lines.push("FAIL next start did not answer within 60 s"); }
  else {
    step("live site proof (next start + local database)", [TSX, join(ROOT, "scripts", "proof", "site-proof.mts")], { ...env, BASE_URL: BASE });
    if (existsSync("C:\\Projects\\zesty-promo\\index.html") || process.env.PROMO_HTML) step("promo words (only the agreed changes)", [TSX, join(ROOT, "scripts", "proof", "promo-words.mts")], { ...clean, BASE_URL: BASE });
    else lines.push("SKIP promo words: the approved promo file is not on this machine");
  }
  // stop the server we started, by its PID (never by name)
  if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(server.pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" });
  else server.kill("SIGTERM");
}
step("gate sabotage (each gate RED once, then GREEN)", [TSX, join(ROOT, "scripts", "proof", "gate-sabotage.mts")], { ...clean, SABOTAGE_DATABASE_URL: TEST_DB });

lines.push(failed ? `${failed} step(s) FAILED` : "all steps PASS");
writeFileSync(join(import.meta.dirname, "full-suite-result.txt"), lines.join("\n") + "\n");
console.log(lines[lines.length - 1]);
process.exit(failed ? 1 : 0);
