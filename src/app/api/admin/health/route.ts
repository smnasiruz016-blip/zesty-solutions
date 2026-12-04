// Staff only: the radar's health as JSON (for a quick check, or a later monitor). 401 without a signed-in staff member.
import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const me = await requireAdminApi();
  if (!me) return NextResponse.json({ error: "sign in required" }, { status: 401 });
  const [byHealth, lastRun] = await Promise.all([
    prisma.company.groupBy({ by: ["lastFetchHealth"], where: { active: true, ats: { not: "MANUAL" } }, _count: true }),
    prisma.fetchRun.findFirst({ orderBy: { startedAt: "desc" }, select: { startedAt: true, finishedAt: true, trigger: true, companies: true, ok: true, empty: true, broken: true, newOpenings: true } }),
  ]);
  return NextResponse.json({ boards: Object.fromEntries(byHealth.map((h) => [h.lastFetchHealth, h._count])), lastRun });
}
