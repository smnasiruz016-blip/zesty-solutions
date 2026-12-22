// Password reset for an EXISTING staff account (22 Dec 2026).
// - Only the owner makes a reset link (createReset refuses anyone else; the Team action also calls requireOwner()).
// - The link carries the token after "#", so it never reaches a server log; only its sha256 is stored.
// - It works once, for RESET_HOURS. A new link for the same person cancels her older unused ones.
// - Using it: the person chooses her OWN password (same rule as the invite page); the hash is replaced, the failed-login
//   counter and lock are cleared, every session she has is ended, and the link is marked used — all in one transaction.
// - "Forgot password?" (/admin/forgot) emails a one-time link to the person's OWN address (owner rule change, 22 Dec 2026:
//   reset emails only — reset-mail.ts). The link is built on SITE_URL, never on the request's Host header. The request is also
//   recorded so the owner sees it on Team; when email is not set up, that is all that happens. The reply is the same whether
//   or not the account exists, and an account gets at most one link per REQUEST_EVERY_MINUTES.
// - The owner's Team "Reset password" also emails the link to the person, and still shows it to the owner.
// Nothing here logs a token, a password or a hash. scripts/gates/admin-auth-gate.mts checks that.
import type { AdminUser } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/site";
import { hashPassword, passwordProblem } from "./password";
import { mailReady, sendResetEmail } from "./reset-mail";
import { hashToken, newToken } from "./tokens";

export const RESET_HOURS = 2;
/** a person's own "Forgot password?" request is recorded at most once in this many minutes */
export const REQUEST_EVERY_MINUTES = 15;
export const RESET_PATH = "/admin/reset";
export const BAD_LINK = "This reset link is not valid any more. Ask for a new one with «Forgot password?» on the sign-in page, or ask the owner.";
/** carries a fresh link from the owner's action to the Team page for 2 minutes (httpOnly, path /admin/team only) */
export const RESET_LINK_COOKIE = "zesty_reset_link";
/** the reply to "Forgot password?" — the same whether or not the account exists */
export const FORGOT_SENT = "Thank you. If an account exists for this email, we have sent it a reset link. It works once, for 2 hours. Nothing in your inbox after a few minutes? Check spam, or ask the owner.";

/** the cookie's value (token.emailed.name) back into { token, emailed, name }, or null when it is not one of ours */
export function readResetCookie(v: string | undefined): { token: string; emailed: boolean; name: string } | null {
  const m = /^([A-Za-z0-9_-]{20,100})\.([01])\.(.{1,400})$/.exec(v ?? "");
  if (!m) return null;
  try {
    return { token: m[1], emailed: m[2] === "1", name: decodeURIComponent(m[3]).slice(0, 120) };
  } catch {
    return null;
  }
}

/** The link to give the person. The token sits after "#": browsers never send that part to the server. */
export function resetLink(origin: string, token: string): string {
  return `${origin}${RESET_PATH}#${token}`;
}

type By = Pick<AdminUser, "id" | "role">;
export type CreateResult = { ok: true; token: string; name: string; email: string; expiresAt: Date } | { ok: false; error: string };

export async function createReset(by: By, userId: string, now = new Date()): Promise<CreateResult> {
  if (by.role !== "OWNER") return { ok: false, error: "Only the owner can make a reset link." };
  if (userId === by.id) return { ok: false, error: "You cannot make a reset link for your own account." };
  const u = await prisma.adminUser.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, disabledAt: true } });
  if (!u) return { ok: false, error: "That account does not exist." };
  if (u.disabledAt) return { ok: false, error: "This account is disabled. Enable it first, then make the reset link." };
  const token = newToken();
  const expiresAt = new Date(now.getTime() + RESET_HOURS * 3_600_000);
  await prisma.$transaction([
    prisma.adminPasswordReset.updateMany({ where: { userId: u.id, usedAt: null }, data: { usedAt: now } }),
    prisma.adminPasswordReset.create({ data: { userId: u.id, tokenHash: hashToken(token), createdById: by.id, expiresAt } }),
  ]);
  return { ok: true, token, name: u.name, email: u.email, expiresAt };
}

function wellFormed(token: string): boolean {
  return /^[A-Za-z0-9_-]{20,100}$/.test(token);
}

export type UseResult = { ok: true; userId: string } | { ok: false; error: string };

export async function applyReset(token: string, password: string, again: string, now = new Date()): Promise<UseResult> {
  if (!wellFormed(token)) return { ok: false, error: BAD_LINK };
  const r = await prisma.adminPasswordReset.findUnique({ where: { tokenHash: hashToken(token) }, select: { id: true, userId: true, usedAt: true, expiresAt: true, user: { select: { disabledAt: true } } } });
  if (!r || r.usedAt || r.expiresAt <= now || r.user.disabledAt) return { ok: false, error: BAD_LINK };
  const problem = passwordProblem(password);
  if (problem) return { ok: false, error: problem };
  if (password !== again) return { ok: false, error: "The two passwords are not the same." };
  const passwordHash = await hashPassword(password);
  const done = await prisma.$transaction(async (tx) => {
    // single use: only one request can flip usedAt from null, even when two arrive at once
    const used = await tx.adminPasswordReset.updateMany({ where: { id: r.id, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } });
    if (used.count !== 1) return false;
    await tx.adminUser.update({ where: { id: r.userId }, data: { passwordHash, failedLogins: 0, lockedUntil: null, resetRequestedAt: null } });
    await tx.adminSession.deleteMany({ where: { userId: r.userId } });
    await tx.adminPasswordReset.updateMany({ where: { userId: r.userId, usedAt: null }, data: { usedAt: now } });
    return true;
  });
  return done ? { ok: true, userId: r.userId } : { ok: false, error: BAD_LINK };
}

/** "Forgot password?": emails a one-time link to the account's own address. Says nothing about whether the account exists. */
export async function requestReset(email: string, now = new Date()): Promise<void> {
  const e = email.trim().toLowerCase().slice(0, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return;
  const u = await prisma.adminUser.findUnique({ where: { email: e }, select: { id: true, name: true, email: true, disabledAt: true } });
  if (!u || u.disabledAt) return;
  const since = new Date(now.getTime() - REQUEST_EVERY_MINUTES * 60_000);
  // one request per account per REQUEST_EVERY_MINUTES, even when two arrive at once
  const claimed = await prisma.adminUser.updateMany({
    where: { id: u.id, disabledAt: null, OR: [{ resetRequestedAt: null }, { resetRequestedAt: { lt: since } }] },
    data: { resetRequestedAt: now },
  });
  if (claimed.count !== 1 || !mailReady()) return;
  const token = newToken();
  await prisma.$transaction([
    prisma.adminPasswordReset.updateMany({ where: { userId: u.id, usedAt: null }, data: { usedAt: now } }),
    prisma.adminPasswordReset.create({ data: { userId: u.id, tokenHash: hashToken(token), createdById: u.id, expiresAt: new Date(now.getTime() + RESET_HOURS * 3_600_000) } }),
  ]);
  await emailResetLink(u.email, u.name, token);
}

/** Emails the link to the person's own address, built on SITE_URL (never on a request's Host header). True when accepted. */
export async function emailResetLink(to: string, name: string, token: string): Promise<boolean> {
  return sendResetEmail(to, name, resetLink(SITE_URL, token), RESET_HOURS);
}
