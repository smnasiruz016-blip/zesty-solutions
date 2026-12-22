// RR-431 · ADMIN AUTH GATE (spec §5: "Admin pages are private: only Zesty staff can open them, through invited accounts").
// Fails the build when:
//   - an admin page (src/app/admin/**/page.tsx) does not call requireAdmin()/requireOwner() before it reads anything —
//     except the two doors a signed-out person needs: the sign-in page and the invite page;
//   - a server action does not call requireAdmin()/requireOwner() first — except login, logout and acceptInvite
//     (src/app/admin/_actions/public-auth.ts, which may hold nothing else); or "use server" appears outside src/app/admin/_actions;
//   - an admin API route does not call requireAdminApi() and answer 401;
//   - a cron route (RR-433: every one under src/app/api/cron) does not check CRON_SECRET in constant time and refuse (401/503) without it;
//   - a public sign-up or register page exists; or the proxy does not cover /admin and /api/admin;
//   - PASSWORD RESET (22 Dec 2026): only the owner can make a reset link (requireOwner() AND a role check in the library); the
//     token is stored only as its sha256 and travels after "#" or in an httpOnly cookie, never in a URL; using it ends the
//     person's sessions, clears the lock and is single-use; "Forgot password?" is rate-limited and answers the same either
//     way; and nothing in the sign-in, invite or reset code logs (no console.*), nor does any log line anywhere name a
//     token or a password; Prisma never logs queries.
//   - RR-432: a public form route (src/app/api/intake/*) is not one of the five known ones, or does not go through guarded()
//     (the per-IP rate limit), or reads staff sessions or stored files.
//   tsx scripts/gates/admin-auth-gate.mts
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = join(import.meta.dirname, "..", "..");
const rel = (p: string) => relative(ROOT, p).split("\\").join("/");
const read = (r: string) => readFileSync(join(ROOT, r), "utf8");
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const v: string[] = [];
const all = walk(join(ROOT, "src")).map(rel).filter((f) => /\.(tsx?|mts)$/.test(f));

// 1. admin pages
const OPEN_PAGES = new Set(["src/app/admin/login/page.tsx", "src/app/admin/invite/[token]/page.tsx", "src/app/admin/reset/page.tsx", "src/app/admin/forgot/page.tsx"]);
const GUARD = /await\s+require(Admin|Owner)\(\)/;
const pages = all.filter((f) => f.startsWith("src/app/admin/") && /\/page\.tsx$/.test(f));
for (const f of pages) {
  if (OPEN_PAGES.has(f)) continue;
  const s = read(f);
  const g = s.search(GUARD);
  if (g < 0) { v.push(`${f}: an admin page without await requireAdmin() — a signed-out visitor could open it`); continue; }
  const firstRead = s.search(/\bprisma\s*\.|\brunRadar\(|\bgetItKeywords\(/);
  if (firstRead >= 0 && firstRead < g) v.push(`${f}: reads data before requireAdmin()`);
}

// 2. server actions
const PUBLIC_ACTIONS = "src/app/admin/_actions/public-auth.ts";
for (const f of all) {
  const s = read(f);
  if (!/^\s*["']use server["']/m.test(s)) continue;
  if (!f.startsWith("src/app/admin/_actions/")) { v.push(`${f}: "use server" outside src/app/admin/_actions — every server action lives there and is checked`); continue; }
  const fns = [...s.matchAll(/export\s+async\s+function\s+(\w+)\s*\([^)]*\)\s*\{/g)];
  if (f === PUBLIC_ACTIONS) {
    const names = fns.map((m) => m[1]).sort().join(",");
    if (names !== "acceptInvite,login,logout,requestPasswordReset,resetPassword") v.push(`${f}: may export only login, logout, acceptInvite, resetPassword and requestPasswordReset (found: ${names})`);
    continue;
  }
  fns.forEach((m, k) => {
    const body = s.slice(m.index! + m[0].length, k + 1 < fns.length ? fns[k + 1].index : s.length);
    const g = body.search(/await\s+require(Admin|Owner)\(\)/);
    if (g < 0) v.push(`${f}: action ${m[1]}() does not call requireAdmin() — anyone could call it`);
    else if (body.slice(0, g).trim().length > 0 && !/^const\s+\w+\s*=\s*$/.test(body.slice(0, g).trim())) v.push(`${f}: action ${m[1]}() does work before requireAdmin()`);
  });
  if (/export\s+(const|let|default)\b/.test(s)) v.push(`${f}: exports something other than async functions — keep actions as plain async functions so the gate can check them`);
}

// 3. admin API routes and the cron route
for (const f of all.filter((x) => x.startsWith("src/app/api/admin/") && /\/route\.ts$/.test(x))) {
  const s = read(f);
  if (!/await\s+requireAdminApi\(\)/.test(s) || !/status:\s*401/.test(s)) v.push(`${f}: an admin API route without requireAdminApi() and a 401 answer`);
}
// RR-433: EVERY cron route (the radar's and the Hacker News feed's), not only the first one
const CRONS = all.filter((x) => x.startsWith("src/app/api/cron/") && /\/route\.ts$/.test(x));
if (!CRONS.includes("src/app/api/cron/radar/route.ts")) v.push("src/app/api/cron/radar/route.ts: the daily cron route is gone");
for (const f of CRONS) {
  const cron = read(f);
  if (!/process\.env\.CRON_SECRET/.test(cron) || !/safeEqual\(/.test(cron) || !/status:\s*401/.test(cron) || !/status:\s*503/.test(cron)) v.push(`${f}: must refuse without CRON_SECRET (503) and on a wrong secret (401), compared in constant time`);
}
// RR-432: the public form routes — each named here, each rate-limited per IP, none can reach staff data or a stored file
const INTAKE: Record<string, RegExp> = {
  "src/app/api/intake/upload/route.ts": /guarded\("upload", req,[\s\S]*receiveChunk\(/,
  "src/app/api/intake/read/route.ts": /guarded\("read", req,[\s\S]*readUpload\(/,
  "src/app/api/intake/apply/route.ts": /guarded\("apply", req,[\s\S]*submitApplication\(/,
  "src/app/api/intake/request/route.ts": /guarded\("request", req,[\s\S]*submitRequest\(/,
  "src/app/api/intake/manage/route.ts": /guarded\("manage", req,[\s\S]*(viewByToken|deleteByToken)\(/,
};
for (const f of all.filter((x) => x.startsWith("src/app/api/") && /\/route\.ts$/.test(x))) {
  if (f.startsWith("src/app/api/admin/") || CRONS.includes(f)) continue;
  if (!(f in INTAKE)) { v.push(`${f}: an API route outside /api/admin, the cron route and the five form routes — add it to this gate with its own check`); continue; }
  const s = read(f);
  if (!INTAKE[f].test(s)) v.push(`${f}: a public form route that does not go through guarded() (the per-IP rate limit) before its work`);
  if (/requireAdmin|adminSession|storedFile|@\/lib\/auth\/session/.test(s)) v.push(`${f}: a public form route that touches staff sessions or stored files`);
}

// 4. no public sign-up; the proxy covers the admin
for (const f of all) if (/^src\/app\/(.*\/)?(signup|sign-up|register)(\/|$)/.test(f)) v.push(`${f}: a sign-up page — admin accounts come only from the owner's script or an invite`);
const proxy = read("src/proxy.ts");
if (!/["']\/admin\/:path\*["']/.test(proxy) || !/["']\/api\/admin\/:path\*["']/.test(proxy)) v.push("src/proxy.ts: the matcher must cover /admin/:path* and /api/admin/:path*");

// 5. password reset (22 Dec 2026)
{
  const readIf = (r: string) => (existsSync(join(ROOT, r)) ? read(r) : (v.push(`${r}: missing — the password reset is not built`), ""));
  const lib = readIf("src/lib/auth/reset.ts");
  const acts = read("src/app/admin/_actions/radar.ts");
  const pub = read(PUBLIC_ACTIONS);
  const fnBody = (src: string, name: string) => {
    const i = src.search(new RegExp(`export\\s+async\\s+function\\s+${name}\\s*\\(`));
    if (i < 0) return "";
    const j = src.slice(i + 10).search(/\nexport\s/);
    return j < 0 ? src.slice(i) : src.slice(i, i + 10 + j);
  };
  const make = fnBody(acts, "createResetAction");
  if (!make) v.push("src/app/admin/_actions/radar.ts: createResetAction() is gone — the owner has no way to reset a staff password");
  else {
    if (!/^export\s+async\s+function\s+createResetAction\s*\([^)]*\)\s*\{\s*const\s+me\s*=\s*await\s+requireOwner\(\)/.test(make)) v.push("src/app/admin/_actions/radar.ts: createResetAction() must start with await requireOwner() — only the owner may make a reset link");
    if (!/createReset\(me,/.test(make)) v.push("src/app/admin/_actions/radar.ts: createResetAction() must make the link through createReset(me, …) (the library checks the role too)");
    if (/redirect\([^)]*(token|reset=)/i.test(make)) v.push("src/app/admin/_actions/radar.ts: createResetAction() puts the reset token in a URL — it goes in the httpOnly cookie only");
    if (!/httpOnly:\s*true/.test(make) || !/path:\s*"\/admin\/team"/.test(make) || !/maxAge:\s*\d{1,3}\b/.test(make)) v.push("src/app/admin/_actions/radar.ts: the reset-link cookie must be httpOnly, path /admin/team, and short-lived (maxAge)");
  }
  if (!/if\s*\(by\.role\s*!==\s*"OWNER"\)\s*return\s*\{\s*ok:\s*false/.test(lib)) v.push("src/lib/auth/reset.ts: createReset() must refuse anyone who is not the owner");
  if (!/adminPasswordReset\.create\(\{\s*data:\s*\{[^}]*tokenHash:\s*hashToken\(token\)/.test(lib) || /data:\s*\{[^}]*\btoken\s*[,}]/.test(lib)) v.push("src/lib/auth/reset.ts: a reset token must be stored only as hashToken(token)");
  if (!/\$\{RESET_PATH\}#\$\{token\}/.test(lib)) v.push("src/lib/auth/reset.ts: the reset link must carry the token after \"#\" (never sent to the server, never in a request log)");
  const use = fnBody(lib, "applyReset");
  if (!/updateMany\(\{\s*where:\s*\{\s*id:\s*r\.id,\s*usedAt:\s*null,\s*expiresAt:\s*\{\s*gt:\s*now\s*\}\s*\}/.test(use) || !/used\.count\s*!==\s*1/.test(use)) v.push("src/lib/auth/reset.ts: applyReset() must claim the link once (updateMany where usedAt null and not expired, count === 1)");
  if (!/adminSession\.deleteMany\(\{\s*where:\s*\{\s*userId:\s*r\.userId\s*\}\s*\}\)/.test(use)) v.push("src/lib/auth/reset.ts: applyReset() must end every session of the person");
  if (!/failedLogins:\s*0,\s*lockedUntil:\s*null/.test(use)) v.push("src/lib/auth/reset.ts: applyReset() must clear the failed-login counter and the lock");
  if (!/passwordProblem\(password\)/.test(use)) v.push("src/lib/auth/reset.ts: applyReset() must apply the same password rule as the invite page (passwordProblem)");
  const ask = fnBody(pub, "requestPasswordReset");
  if (!/overLimit\("forgot",/.test(ask)) v.push(`${PUBLIC_ACTIONS}: requestPasswordReset() must be rate-limited per IP (overLimit("forgot", …))`);
  if ((ask.match(/redirect\(/g) ?? []).length !== 1 || !/redirect\("\/admin\/forgot\?sent=1"\)/.test(ask)) v.push(`${PUBLIC_ACTIONS}: requestPasswordReset() must give one and the same reply whether or not the account exists`);
  // reset emails (owner, 22 Dec 2026): the link goes to the account's own address, built on SITE_URL (a forged Host header
  // must never pick the link's site), at most once per account per REQUEST_EVERY_MINUTES; the owner's link is emailed too.
  const forgot = fnBody(lib, "requestReset");
  if (!/claimed\.count\s*!==\s*1/.test(forgot) || forgot.indexOf("claimed.count") > forgot.indexOf("newToken()")) v.push("src/lib/auth/reset.ts: requestReset() must claim the per-account limit (claimed.count !== 1) before it makes a link");
  if (!/emailResetLink\(u\.email,/.test(forgot) || /\bheaders\s*\(|get\("host"\)|x-forwarded-host/i.test(forgot)) v.push("src/lib/auth/reset.ts: requestReset() must email the link to the account's own address (emailResetLink(u.email, …)) and never read the request's Host");
  if (!/tokenHash:\s*hashToken\(token\)/.test(forgot)) v.push("src/lib/auth/reset.ts: requestReset() must store the emailed link only as hashToken(token)");
  const mailFn = fnBody(lib, "emailResetLink");
  if (!/resetLink\(SITE_URL,\s*token\)/.test(mailFn)) v.push("src/lib/auth/reset.ts: emailResetLink() must build the link on SITE_URL (resetLink(SITE_URL, token)), never on a request header");
  if (make && !/emailResetLink\(r\.email,/.test(make)) v.push("src/app/admin/_actions/radar.ts: createResetAction() must also email the link to the person (emailResetLink(r.email, …))");
  const reset = fnBody(pub, "resetPassword");
  if (!/applyReset\(/.test(reset) || /redirect\([^)]*token/.test(reset)) v.push(`${PUBLIC_ACTIONS}: resetPassword() must go through applyReset() and never put the token in a URL`);
  if (!/"\/admin\/reset"/.test(proxy) || !/"\/admin\/forgot"/.test(proxy)) v.push("src/proxy.ts: /admin/reset and /admin/forgot must be open to a signed-out person");
  // no logs in the sign-in / invite / reset code at all, and no log line anywhere that names a token or a password
  const QUIET = ["src/lib/auth/reset.ts", "src/lib/auth/session.ts", "src/lib/auth/tokens.ts", "src/lib/auth/password.ts", PUBLIC_ACTIONS, "src/app/admin/reset/page.tsx", "src/app/admin/reset/ResetForm.tsx", "src/app/admin/forgot/page.tsx", "src/app/admin/team/page.tsx"];
  for (const f of QUIET) if (/\bconsole\s*\.\s*\w+\s*\(/.test(readIf(f))) v.push(`${f}: logs (console.*) — sign-in, invite and reset code must log nothing`);
  if (/\bconsole\s*\.\s*\w+\s*\(/.test(make)) v.push("src/app/admin/_actions/radar.ts: createResetAction() logs (console.*) — it must log nothing");
  for (const f of all) {
    const src = read(f);
    for (const m of src.matchAll(/\bconsole\s*\.\s*\w+\s*\(([^;]*)/g)) if (/\b(token|password|passwordHash|tokenHash)\b/i.test(m[1])) v.push(`${f}: a log line names a token or a password`);
  }
  if (/log:\s*\[[^\]]*"query"/.test(read("src/lib/prisma.ts"))) v.push("src/lib/prisma.ts: Prisma must not log queries (they carry token hashes and password hashes)");
}

if (v.length) {
  console.error(`\n✗ ADMIN AUTH GATE FAILED — ${v.length} problem(s):\n`);
  for (const x of v) console.error(`  ${x}`);
  console.error("");
  process.exit(1);
}
console.log(`✓ ADMIN AUTH GATE: ${pages.length - OPEN_PAGES.size} admin pages, every server action and every admin API route check the staff session first; the cron route needs CRON_SECRET; no sign-up page; password reset: owner only, hashed single-use token never in a URL, sessions ended, forgot rate-limited, nothing logged.`);
