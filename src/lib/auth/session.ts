// The ONE door to the admin. Every admin page and every server action calls requireAdmin(); every admin API route calls
// requireAdminApi() and answers 401 without a user. scripts/gates/admin-auth-gate.mts fails the build if one does not.
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { AdminUser } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashToken, newToken } from "./tokens";

export const SESSION_COOKIE = "zesty_admin";
export const SESSION_DAYS = 7;
export const LOGIN_PATH = "/admin/login";

export type Admin = Pick<AdminUser, "id" | "email" | "name" | "role" | "radarVisitAt" | "radarPrevVisitAt">;

async function userFromCookie(): Promise<Admin | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 200) return null;
  const s = await prisma.adminSession.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { expiresAt: true, user: { select: { id: true, email: true, name: true, role: true, disabledAt: true, radarVisitAt: true, radarPrevVisitAt: true } } },
  });
  if (!s || s.expiresAt <= new Date() || s.user.disabledAt) return null;
  const { disabledAt: _d, ...user } = s.user;
  return user;
}

/** Pages and server actions: the signed-in staff member, or a redirect to the login page. */
export async function requireAdmin(): Promise<Admin> {
  const u = await userFromCookie();
  if (!u) redirect(LOGIN_PATH);
  return u;
}

/** Pages and actions only the owner may use (inviting and disabling staff). */
export async function requireOwner(): Promise<Admin> {
  const u = await requireAdmin();
  if (u.role !== "OWNER") redirect("/admin?denied=owner");
  return u;
}

/** API routes: the signed-in staff member, or null (the route answers 401). */
export async function requireAdminApi(): Promise<Admin | null> {
  return userFromCookie();
}

/** Used only by the login page, to skip the form when already signed in. */
export async function currentAdmin(): Promise<Admin | null> {
  return userFromCookie();
}

export async function startSession(userId: string): Promise<void> {
  const token = newToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await prisma.adminSession.create({ data: { tokenHash: hashToken(token), userId, expiresAt } });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await prisma.adminSession.deleteMany({ where: { tokenHash: hashToken(token) } });
  jar.delete(SESSION_COOKIE);
}
