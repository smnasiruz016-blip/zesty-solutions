"use server";
// The only admin actions a signed-out person may call: signing in, accepting an invite with its one-time token, choosing a
// new password with a one-time reset token, and asking for a reset ("Forgot password?").
// (scripts/gates/admin-auth-gate.mts allows exactly these; every other admin action must call requireAdmin().)
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { checkPassword, hashPassword, passwordProblem } from "@/lib/auth/password";
import { applyReset, requestReset } from "@/lib/auth/reset";
import { endSession, startSession } from "@/lib/auth/session";
import { hashToken } from "@/lib/auth/tokens";
import { clientIp, overLimit } from "@/lib/intake/rate-limit";

const LOCK_AFTER = 5;
const LOCK_MINUTES = 15;
// compared against when the email is unknown, so a wrong email and a wrong password take the same time
let dummyHash: Promise<string> | null = null;
const DUMMY = () => (dummyHash ??= hashPassword("zesty-no-such-account-placeholder"));

export async function login(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const password = String(formData.get("password") ?? "").slice(0, 200);
  const fail = (why = "Wrong email or password.") => redirect(`/admin/login?error=${encodeURIComponent(why)}`);
  if (!email || !password) fail();
  const u = await prisma.adminUser.findUnique({ where: { email } });
  if (!u) {
    await checkPassword(password, await DUMMY());
    fail();
    return;
  }
  if (u.lockedUntil && u.lockedUntil > new Date()) fail(`Too many tries. Wait ${LOCK_MINUTES} minutes and try again.`);
  const good = await checkPassword(password, u.passwordHash);
  if (!good || u.disabledAt) {
    const failed = u.failedLogins + 1;
    await prisma.adminUser.update({ where: { id: u.id }, data: { failedLogins: failed >= LOCK_AFTER ? 0 : failed, lockedUntil: failed >= LOCK_AFTER ? new Date(Date.now() + LOCK_MINUTES * 60_000) : u.lockedUntil } });
    fail();
  }
  await prisma.adminUser.update({ where: { id: u.id }, data: { failedLogins: 0, lockedUntil: null } });
  await startSession(u.id);
  redirect("/admin");
}

export async function logout() {
  await endSession();
  redirect("/admin/login");
}

export async function acceptInvite(formData: FormData) {
  const token = String(formData.get("token") ?? "").slice(0, 200);
  const name = String(formData.get("name") ?? "").trim().slice(0, 120);
  const password = String(formData.get("password") ?? "");
  const again = String(formData.get("password2") ?? "");
  const back = (why: string) => redirect(`/admin/invite/${encodeURIComponent(token)}?error=${encodeURIComponent(why)}`);
  const inv = token ? await prisma.adminInvite.findUnique({ where: { tokenHash: hashToken(token) } }) : null;
  if (!inv || inv.usedAt || inv.expiresAt <= new Date()) redirect("/admin/login?error=" + encodeURIComponent("This invite link is not valid any more. Ask for a new one."));
  if (!name) back("Please type your name.");
  const problem = passwordProblem(password);
  if (problem) back(problem);
  if (password !== again) back("The two passwords are not the same.");
  if (await prisma.adminUser.findUnique({ where: { email: inv!.email } })) back("An account with this email already exists. Sign in instead.");
  const passwordHash = await hashPassword(password);
  const user = await prisma.$transaction(async (tx) => {
    const used = await tx.adminInvite.updateMany({ where: { id: inv!.id, usedAt: null }, data: { usedAt: new Date() } });
    if (used.count !== 1) return null;
    return tx.adminUser.create({ data: { email: inv!.email, name, passwordHash, role: inv!.role } });
  });
  if (!user) back("This invite was just used.");
  await startSession(user!.id);
  redirect("/admin");
}

/** The reset page's form (useActionState). The token comes in the form body, never in a URL. */
export async function resetPassword(_prev: { error: string } | null, formData: FormData) {
  const token = String(formData.get("token") ?? "").slice(0, 200);
  const r = await applyReset(token, String(formData.get("password") ?? "").slice(0, 300), String(formData.get("password2") ?? "").slice(0, 300));
  if (!r.ok) return { error: r.error };
  redirect("/admin/login?msg=" + encodeURIComponent("Your password is changed. Sign in with your new password."));
}

/** "Forgot password?": the same reply whether or not the account exists; limited per IP (per hour) and per account. */
export async function requestPasswordReset(formData: FormData) {
  const email = String(formData.get("email") ?? "").slice(0, 200);
  if (!(await overLimit("forgot", clientIp(await headers())))) await requestReset(email);
  redirect("/admin/forgot?sent=1");
}
