// RR-432 · the candidate's private "Manage or delete my application" link. Its secret is shown ONCE on the success screen and
// lives after "#" in the link, so it never reaches a server log; the page sends it in a POST body. Only its sha256 is stored.
// Deleting removes the application AND its CV in one statement (StoredFile is ON DELETE CASCADE).
import { hashToken } from "@/lib/auth/tokens";
import { prisma } from "@/lib/prisma";

export type MyApplication = { fullName: string; jobTitle: string | null; createdAt: Date; expiresAt: Date; hasCv: boolean };

const valid = (token: unknown): token is string => typeof token === "string" && token.length >= 20 && token.length <= 100;

export async function viewByToken(token: unknown): Promise<MyApplication | null> {
  if (!valid(token)) return null;
  const a = await prisma.application.findUnique({
    where: { manageTokenHash: hashToken(token) },
    select: { fullName: true, jobTitle: true, createdAt: true, expiresAt: true, file: { select: { id: true } } },
  });
  return a ? { fullName: a.fullName, jobTitle: a.jobTitle, createdAt: a.createdAt, expiresAt: a.expiresAt, hasCv: !!a.file } : null;
}

/** true when something was deleted */
export async function deleteByToken(token: unknown): Promise<boolean> {
  if (!valid(token)) return false;
  const r = await prisma.application.deleteMany({ where: { manageTokenHash: hashToken(token) } });
  return r.count > 0;
}
