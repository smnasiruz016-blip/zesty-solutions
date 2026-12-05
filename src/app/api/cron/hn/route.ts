// RR-433 · the daily Hacker News "Who wants to be hired?" feed (src/lib/supply/hn.ts), called by Vercel Cron 40 minutes after
// the radar (vercel.json), with its own time budget. The same CRON_SECRET rule as the radar's cron route: without the
// variable it refuses every call (503), a wrong secret gets 401, and the secret is never logged or echoed.
import { NextResponse } from "next/server";
import { safeEqual } from "@/lib/auth/tokens";
import { runHnFeed } from "@/lib/supply/hn";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  if (!secret) return NextResponse.json({ error: "cron not configured" }, { status: 503 });
  const auth = req.headers.get("authorization") ?? "";
  if (!safeEqual(auth, `Bearer ${secret}`)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const r = await runHnFeed();
    return NextResponse.json({ month: r.month, posts: r.posts, read: r.read, added: r.added, noContact: r.noContact, alreadyRead: r.alreadyRead, leftForNextRun: r.leftForNextRun });
  } catch (e) {
    console.error(`cron/hn: failed (${(e as { name?: string }).name ?? "Error"})`);
    return NextResponse.json({ error: "feed failed" }, { status: 500 });
  }
}
