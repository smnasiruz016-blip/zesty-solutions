// RR-432 · rate limiting per IP with no paid service: a counter row per (route, IP, hour) in the database. The IP itself is never
// stored, only a sha256 of it; the daily cron deletes rows older than 2 days.
import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";

/** per IP, per hour */
export const LIMITS = { upload: 40, read: 20, apply: 8, request: 8, manage: 30, forgot: 5 } as const;
export type Route = keyof typeof LIMITS;

export function clientIp(h: Headers): string {
  const fwd = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (fwd || h.get("x-real-ip") || "unknown").slice(0, 64);
}

/** Counts this request; true when the IP is over its hourly limit for the route. */
export async function overLimit(route: Route, ip: string, now = new Date()): Promise<boolean> {
  const hour = Math.floor(now.getTime() / 3_600_000);
  const key = `${route}:${createHash("sha256").update(`zesty-rl:${ip}`).digest("hex").slice(0, 32)}:${hour}`;
  const row = await prisma.rateHit.upsert({ where: { key }, create: { key }, update: { count: { increment: 1 } }, select: { count: true } });
  return row.count > LIMITS[route];
}
