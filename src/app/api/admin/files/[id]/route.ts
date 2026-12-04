// RR-432 · the ONE way a stored CV or job-description file leaves the database: a signed-in admin's download. No session → 401
// (the proxy turns away a request without the cookie first; requireAdminApi() checks the session in the database). Never cached,
// always a download (never shown inline), and its type follows the content that was checked when it came in.
import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/session";
import { MIME } from "@/lib/intake/files";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await requireAdminApi();
  if (!me) return NextResponse.json({ error: "sign in required" }, { status: 401 });
  const { id } = await ctx.params;
  const f = await prisma.storedFile.findUnique({ where: { id }, select: { kind: true, name: true, data: true } });
  if (!f) return NextResponse.json({ error: "not found" }, { status: 404 });
  return new Response(new Uint8Array(f.data), {
    headers: {
      "Content-Type": MIME[f.kind],
      "Content-Disposition": `attachment; filename="${f.name.replace(/["\\]/g, "")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
