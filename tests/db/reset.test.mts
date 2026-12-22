// Password reset (22 Dec 2026) · behaviour on a real Postgres (a throwaway local database or the CI service — refuses any other
// address). Fake accounts only. Each test name starts with "reset:" so scripts/proof/gate-sabotage.mts can prove it RED.
import { test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { join } from "node:path";

const url = process.env.DATABASE_URL ?? "";
if (!/@(127\.0\.0\.1|localhost)(:\d+)?\//.test(url)) throw new Error("tests/db refuse to run: DATABASE_URL must be a local database (127.0.0.1 or localhost)");
process.env.DATABASE_URL_UNPOOLED = url;

const { prisma } = await import("../../src/lib/prisma.ts");
const { applyReset, createReset, emailResetLink, requestReset, resetLink, readResetCookie, BAD_LINK, RESET_HOURS } = await import("../../src/lib/auth/reset.ts");
const { setMailTransportForTests } = await import("../../src/lib/auth/reset-mail.ts");
const { SITE_URL } = await import("../../src/lib/site.ts");
const { checkPassword, hashPassword } = await import("../../src/lib/auth/password.ts");
const { hashToken, newToken } = await import("../../src/lib/auth/tokens.ts");
const { overLimit, LIMITS } = await import("../../src/lib/intake/rate-limit.ts");

const ROOT = join(import.meta.dirname, "..", "..");
before(() => {
  const r = spawnSync(process.execPath, [join(ROOT, "node_modules", "prisma", "build", "index.js"), "migrate", "deploy"], { cwd: ROOT, env: process.env, encoding: "utf8", windowsHide: true });
  if (r.status !== 0) throw new Error(`migrate deploy failed: ${r.stdout}\n${r.stderr}`);
});
beforeEach(async () => {
  await prisma.$executeRawUnsafe(`TRUNCATE "AdminUser","AdminSession","AdminInvite","AdminPasswordReset","RateHit" CASCADE`);
  setMailTransportForTests(null);
  delete process.env.RESEND_API_KEY;
  delete process.env.EMAIL_FROM;
});
after(async () => prisma.$disconnect());

const OLD = "old-password-RESET-TEST-1";
const NEW = "new-password-RESET-TEST-2";
let hashes: Record<string, string> = {};
async function hashed(pw: string) {
  return (hashes[pw] ??= await hashPassword(pw));
}
async function people() {
  const owner = await prisma.adminUser.create({ data: { email: "owner@reset-test.invalid", name: "Test Owner", role: "OWNER", passwordHash: await hashed(OLD) } });
  const staff = await prisma.adminUser.create({ data: { email: "staff@reset-test.invalid", name: "Test Staff", role: "STAFF", passwordHash: await hashed(OLD), failedLogins: 4, lockedUntil: new Date(Date.now() + 15 * 60_000) } });
  const other = await prisma.adminUser.create({ data: { email: "other@reset-test.invalid", name: "Other Staff", role: "STAFF", passwordHash: await hashed(OLD) } });
  return { owner, staff, other };
}
async function session(userId: string) {
  return prisma.adminSession.create({ data: { userId, tokenHash: hashToken(newToken()), expiresAt: new Date(Date.now() + 86_400_000) } });
}
async function link(byId: string, userId: string, now?: Date) {
  const by = await prisma.adminUser.findUniqueOrThrow({ where: { id: byId } });
  const r = await createReset(by, userId, now);
  assert.equal(r.ok, true, r.ok ? "" : r.error);
  return r.ok ? r.token : "";
}

test("reset: single use — a link works once, a second use is refused and changes nothing", async () => {
  const { owner, staff } = await people();
  const token = await link(owner.id, staff.id);
  assert.deepEqual((await applyReset(token, NEW, NEW)).ok, true);
  const second = await applyReset(token, "third-password-RESET-3", "third-password-RESET-3");
  assert.deepEqual(second, { ok: false, error: BAD_LINK });
  const u = await prisma.adminUser.findUniqueOrThrow({ where: { id: staff.id } });
  assert.equal(await checkPassword(NEW, u.passwordHash), true, "the first use set the new password");
  assert.equal(await checkPassword("third-password-RESET-3", u.passwordHash), false, "the second use changed nothing");
  const row = await prisma.adminPasswordReset.findUniqueOrThrow({ where: { tokenHash: hashToken(token) } });
  assert.ok(row.usedAt, "the link is marked used");
});

test("reset: single use — two uses at the same moment: exactly one wins", async () => {
  const { owner, staff } = await people();
  const token = await link(owner.id, staff.id);
  const both = await Promise.all([applyReset(token, NEW, NEW), applyReset(token, "rival-password-RESET-4", "rival-password-RESET-4")]);
  assert.equal(both.filter((r) => r.ok).length, 1);
});

test("reset: expiry — a link older than RESET_HOURS is refused; one inside the window works", async () => {
  const { owner, staff } = await people();
  const made = new Date(Date.now() - (RESET_HOURS * 3_600_000 + 60_000));
  const old = await link(owner.id, staff.id, made);
  assert.deepEqual(await applyReset(old, NEW, NEW), { ok: false, error: BAD_LINK });
  const u = await prisma.adminUser.findUniqueOrThrow({ where: { id: staff.id } });
  assert.equal(await checkPassword(OLD, u.passwordHash), true, "an expired link changed nothing");
  const fresh = await link(owner.id, staff.id, new Date(Date.now() - (RESET_HOURS * 3_600_000 - 60_000)));
  assert.equal((await applyReset(fresh, NEW, NEW)).ok, true);
});

test("reset: wrong token — a random, a malformed or an empty token is refused and changes nothing", async () => {
  const { owner, staff } = await people();
  await link(owner.id, staff.id);
  for (const t of [newToken(), "short", "", "x".repeat(300), "../../admin"]) assert.deepEqual(await applyReset(t, NEW, NEW), { ok: false, error: BAD_LINK }, t.slice(0, 20));
  const u = await prisma.adminUser.findUniqueOrThrow({ where: { id: staff.id } });
  assert.equal(await checkPassword(OLD, u.passwordHash), true);
  assert.equal(await prisma.adminPasswordReset.count({ where: { usedAt: { not: null } } }), 0, "the real link is still unused");
});

test("reset: sessions revoked — all her sessions end, the lock and counter clear; nobody else is touched", async () => {
  const { owner, staff, other } = await people();
  await session(staff.id);
  await session(staff.id);
  const keepOwner = await session(owner.id);
  const keepOther = await session(other.id);
  await prisma.adminUser.update({ where: { id: staff.id }, data: { resetRequestedAt: new Date() } });
  const token = await link(owner.id, staff.id);
  assert.equal((await applyReset(token, NEW, NEW)).ok, true);
  assert.equal(await prisma.adminSession.count({ where: { userId: staff.id } }), 0, "every session of hers is gone");
  assert.ok(await prisma.adminSession.findUnique({ where: { id: keepOwner.id } }), "the owner's session stays");
  assert.ok(await prisma.adminSession.findUnique({ where: { id: keepOther.id } }), "another staff member's session stays");
  const u = await prisma.adminUser.findUniqueOrThrow({ where: { id: staff.id } });
  assert.equal(u.failedLogins, 0);
  assert.equal(u.lockedUntil, null);
  assert.equal(u.resetRequestedAt, null);
  assert.equal(await checkPassword(NEW, u.passwordHash), true);
  assert.equal(await checkPassword(OLD, u.passwordHash), false);
});

test("reset: password rule — the invite page's rule applies; a refused password uses up nothing", async () => {
  const { owner, staff } = await people();
  const token = await link(owner.id, staff.id);
  assert.equal((await applyReset(token, "short", "short")).ok, false);
  assert.equal((await applyReset(token, NEW, "different-password-X")).ok, false);
  assert.equal((await applyReset(token, NEW, NEW)).ok, true, "the link still works after a refused password");
});

test("reset: non-admin cannot create — a staff member cannot make a link, for anyone; nothing is stored", async () => {
  const { owner, staff, other } = await people();
  const asStaff = await prisma.adminUser.findUniqueOrThrow({ where: { id: staff.id } });
  for (const target of [other.id, owner.id, staff.id]) {
    const r = await createReset(asStaff, target);
    assert.equal(r.ok, false);
  }
  assert.equal(await prisma.adminPasswordReset.count(), 0);
  const self = await createReset(await prisma.adminUser.findUniqueOrThrow({ where: { id: owner.id } }), owner.id);
  assert.equal(self.ok, false, "the owner cannot make one for their own account either");
});

test("reset: disabled — no link for a disabled account, and an open link stops working once it is disabled", async () => {
  const { owner, staff } = await people();
  const token = await link(owner.id, staff.id);
  await prisma.adminUser.update({ where: { id: staff.id }, data: { disabledAt: new Date() } });
  assert.deepEqual(await applyReset(token, NEW, NEW), { ok: false, error: BAD_LINK });
  const r = await createReset(await prisma.adminUser.findUniqueOrThrow({ where: { id: owner.id } }), staff.id);
  assert.equal(r.ok, false);
});

test("reset: a new link cancels the older one", async () => {
  const { owner, staff } = await people();
  const first = await link(owner.id, staff.id);
  const second = await link(owner.id, staff.id);
  assert.deepEqual(await applyReset(first, NEW, NEW), { ok: false, error: BAD_LINK });
  assert.equal((await applyReset(second, NEW, NEW)).ok, true);
});

test("reset: stored hashed — only sha256(token) is in the database; the link carries it after #", async () => {
  const { owner, staff } = await people();
  const token = await link(owner.id, staff.id);
  const rows = await prisma.$queryRawUnsafe<Record<string, unknown>[]>(`SELECT * FROM "AdminPasswordReset"`);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].tokenHash, createHash("sha256").update(token).digest("hex"));
  assert.equal(JSON.stringify(rows).includes(token), false, "the raw token is in no column");
  const l = resetLink("https://example.test", token);
  assert.equal(l, `https://example.test/admin/reset#${token}`);
  assert.equal(new URL(l).pathname + new URL(l).search, "/admin/reset", "the token is not in the part a server receives");
  assert.deepEqual(readResetCookie(`${token}.1.${encodeURIComponent("Test Staff")}`), { token, emailed: true, name: "Test Staff" });
  assert.deepEqual(readResetCookie(`${token}.0.${encodeURIComponent("Test Staff")}`), { token, emailed: false, name: "Test Staff" });
  assert.equal(readResetCookie("not-ours"), null);
});

test("reset: no password or token ever logged — create, use and forgot print nothing that names them", async () => {
  const { owner, staff } = await people();
  const seen: string[] = [];
  const names = ["log", "info", "warn", "error", "debug", "trace"] as const;
  const saved = names.map((k) => console[k]);
  const out = process.stdout.write.bind(process.stdout);
  const err = process.stderr.write.bind(process.stderr);
  names.forEach((k) => (console[k] = (...a: unknown[]) => void seen.push(a.map(String).join(" "))));
  process.stdout.write = ((c: string | Uint8Array) => (seen.push(String(c)), true)) as typeof process.stdout.write;
  process.stderr.write = ((c: string | Uint8Array) => (seen.push(String(c)), true)) as typeof process.stderr.write;
  let token = "";
  try {
    const by = await prisma.adminUser.findUniqueOrThrow({ where: { id: owner.id } });
    const r = await createReset(by, staff.id);
    token = r.ok ? r.token : "";
    await applyReset(token, "short", "short");
    await applyReset(token, NEW, NEW);
    await applyReset(token, NEW, NEW);
    await requestReset("staff@reset-test.invalid");
  } finally {
    names.forEach((k, i) => (console[k] = saved[i]));
    process.stdout.write = out;
    process.stderr.write = err;
  }
  assert.ok(token);
  const all = seen.join("\n");
  for (const secret of [token, hashToken(token), NEW, "short"]) assert.equal(all.includes(secret), false, "a token or password reached the output");
  const u = await prisma.adminUser.findUniqueOrThrow({ where: { id: staff.id } });
  assert.equal(all.includes(u.passwordHash), false, "a password hash reached the output");
});

test("reset: forgot without email set up — the account is flagged for the owner, at most once per 15 minutes; unknown or disabled: nothing", async () => {
  const { staff, other } = await people();
  await prisma.adminUser.update({ where: { id: other.id }, data: { disabledAt: new Date() } });
  const t0 = new Date();
  await requestReset("  STAFF@reset-test.invalid ", t0);
  const a = await prisma.adminUser.findUniqueOrThrow({ where: { id: staff.id } });
  assert.equal(a.resetRequestedAt?.getTime(), t0.getTime());
  await requestReset("staff@reset-test.invalid", new Date(t0.getTime() + 5 * 60_000));
  const b = await prisma.adminUser.findUniqueOrThrow({ where: { id: staff.id } });
  assert.equal(b.resetRequestedAt?.getTime(), t0.getTime(), "a second request inside 15 minutes changes nothing");
  await requestReset("nobody@reset-test.invalid");
  await requestReset("other@reset-test.invalid");
  await requestReset("not an email");
  assert.equal((await prisma.adminUser.findUniqueOrThrow({ where: { id: other.id } })).resetRequestedAt, null, "a disabled account is not flagged");
  assert.equal(await prisma.adminPasswordReset.count(), 0, "with no email set up, asking makes no link nobody could receive");
});

test("reset: forgot is rate-limited — the 6th request from one IP in an hour is over the limit", async () => {
  assert.equal(LIMITS.forgot, 5);
  const now = new Date();
  const res: boolean[] = [];
  for (let i = 0; i < 6; i++) res.push(await overLimit("forgot", "203.0.113.9", now));
  assert.deepEqual(res, [false, false, false, false, false, true]);
  assert.equal(await overLimit("forgot", "203.0.113.10", now), false, "another IP is counted apart");
});

// ── reset emails (owner rule change, 22 Dec 2026: reset emails only) ──────────────────────────────────────────────────────
type Sent = { from: string; to: string; subject: string; text: string; html: string };
function capture(status = 200) {
  const sent: Sent[] = [];
  setMailTransportForTests(async (m) => (sent.push(m), { ok: status < 300, status }));
  return sent;
}
const linkIn = (m: Sent) => {
  const found = /(https:\/\/\S+\/admin\/reset)#([A-Za-z0-9_-]{20,100})/.exec(m.text);
  assert.ok(found, "the mail carries a reset link");
  assert.ok(m.html.includes(`${found[1]}#${found[2]}`), "the HTML part carries the same link");
  return { origin: found[1].replace(/\/admin\/reset$/, ""), token: found[2] };
};

test("reset: forgot email — the account's own address gets one working link on SITE_URL; it works once and ends her sessions", async () => {
  const { staff } = await people();
  await session(staff.id);
  const sent = capture();
  await requestReset("  STAFF@reset-test.invalid ");
  assert.equal(sent.length, 1, "one mail");
  assert.equal(sent[0].to, "staff@reset-test.invalid", "to the account's own address");
  assert.equal(sent[0].subject, "Your Zesty Solutions password reset link");
  const { origin, token } = linkIn(sent[0]);
  assert.equal(origin, SITE_URL, "the link is on the site's own address, never a request's Host");
  assert.equal(await prisma.adminPasswordReset.count({ where: { tokenHash: hashToken(token), usedAt: null } }), 1, "stored hashed, open");
  assert.equal((await applyReset(token, NEW, NEW)).ok, true, "the emailed link works");
  assert.equal(await prisma.adminSession.count({ where: { userId: staff.id } }), 0, "her sessions are ended");
  assert.deepEqual(await applyReset(token, "third-password-RESET-3", "third-password-RESET-3"), { ok: false, error: BAD_LINK }, "single use");
  const u = await prisma.adminUser.findUniqueOrThrow({ where: { id: staff.id } });
  assert.equal(await checkPassword(NEW, u.passwordHash), true);
  assert.equal(u.failedLogins, 0);
  assert.equal(u.lockedUntil, null);
});

test("reset: forgot email — an unknown, disabled or malformed address sends nothing and stores nothing (same reply)", async () => {
  const { other } = await people();
  await prisma.adminUser.update({ where: { id: other.id }, data: { disabledAt: new Date() } });
  const sent = capture();
  for (const e of ["nobody@reset-test.invalid", "other@reset-test.invalid", "not an email", ""]) await requestReset(e);
  assert.equal(sent.length, 0, "no mail");
  assert.equal(await prisma.adminPasswordReset.count(), 0, "no link");
});

test("reset: forgot email — at most one mail per account per 15 minutes; a later one cancels the earlier link", async () => {
  const { staff } = await people();
  const sent = capture();
  const t0 = new Date();
  await requestReset("staff@reset-test.invalid", t0);
  await requestReset("staff@reset-test.invalid", new Date(t0.getTime() + 5 * 60_000));
  await Promise.all([requestReset("staff@reset-test.invalid", new Date(t0.getTime() + 6 * 60_000)), requestReset("staff@reset-test.invalid", new Date(t0.getTime() + 6 * 60_000))]);
  assert.equal(sent.length, 1, "one mail inside 15 minutes, even with requests at the same moment");
  await requestReset("staff@reset-test.invalid", new Date(t0.getTime() + 16 * 60_000));
  assert.equal(sent.length, 2, "a new mail after 15 minutes");
  assert.deepEqual(await applyReset(linkIn(sent[0]).token, NEW, NEW), { ok: false, error: BAD_LINK }, "the earlier link is cancelled");
  assert.equal((await applyReset(linkIn(sent[1]).token, NEW, NEW)).ok, true);
  assert.equal(await prisma.adminUser.count({ where: { id: staff.id, resetRequestedAt: null } }), 1, "the request flag clears on reset");
});

test("reset: forgot email — expiry: the emailed link stops working after RESET_HOURS", async () => {
  await people();
  const sent = capture();
  await requestReset("staff@reset-test.invalid", new Date(Date.now() - (RESET_HOURS * 3_600_000 + 60_000)));
  assert.equal(sent.length, 1);
  assert.deepEqual(await applyReset(linkIn(sent[0]).token, NEW, NEW), { ok: false, error: BAD_LINK });
});

test("reset: owner's link is emailed too — Team's reset mails the member's own address; the owner still has the link", async () => {
  const { owner, staff } = await people();
  const sent = capture();
  const r = await createReset(await prisma.adminUser.findUniqueOrThrow({ where: { id: owner.id } }), staff.id);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.email, "staff@reset-test.invalid");
  assert.equal(await emailResetLink(r.email, r.name, r.token), true, "accepted");
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, "staff@reset-test.invalid");
  assert.equal(linkIn(sent[0]).token, r.token, "the mailed link is the owner's link");
  assert.equal((await applyReset(r.token, NEW, NEW)).ok, true);
});

test("reset: email not set up — nothing is sent, and the owner's fallback says so", async () => {
  const { owner, staff } = await people();
  const r = await createReset(await prisma.adminUser.findUniqueOrThrow({ where: { id: owner.id } }), staff.id);
  assert.ok(r.ok);
  if (r.ok) assert.equal(await emailResetLink(r.email, r.name, r.token), false, "no RESEND_API_KEY/EMAIL_FROM: not sent");
});

test("reset: email logs nothing secret — a failed or accepted send prints no link, token, address or password", async () => {
  const { owner, staff } = await people();
  const seen: string[] = [];
  const names = ["log", "info", "warn", "error", "debug", "trace"] as const;
  const saved = names.map((k) => console[k]);
  const out = process.stdout.write.bind(process.stdout);
  const err = process.stderr.write.bind(process.stderr);
  names.forEach((k) => (console[k] = (...a: unknown[]) => void seen.push(a.map(String).join(" "))));
  process.stdout.write = ((c: string | Uint8Array) => (seen.push(String(c)), true)) as typeof process.stdout.write;
  process.stderr.write = ((c: string | Uint8Array) => (seen.push(String(c)), true)) as typeof process.stderr.write;
  const sent: Sent[] = [];
  let token = "";
  try {
    setMailTransportForTests(async (m) => (sent.push(m), { ok: false, status: 500 }));
    await requestReset("staff@reset-test.invalid");
    const r = await createReset(await prisma.adminUser.findUniqueOrThrow({ where: { id: owner.id } }), staff.id);
    token = r.ok ? r.token : "";
    if (r.ok) await emailResetLink(r.email, r.name, r.token);
    setMailTransportForTests(async () => { throw new Error("network down " + token); });
    if (r.ok) await emailResetLink(r.email, r.name, r.token);
    await applyReset(token, NEW, NEW);
  } finally {
    names.forEach((k, i) => (console[k] = saved[i]));
    process.stdout.write = out;
    process.stderr.write = err;
  }
  assert.equal(sent.length, 2);
  const all = seen.join("\n");
  assert.ok(/reset email not sent \(HTTP 500\)/.test(all), "a failed send says so, with the status only");
  for (const secret of [token, linkIn(sent[0]).token, "staff@reset-test.invalid", "/admin/reset#", NEW]) assert.equal(all.includes(secret), false, "a link, token, address or password reached the output");
});
