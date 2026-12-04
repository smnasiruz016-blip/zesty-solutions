// The daily job (RR-432: retention, then the radar fetch), called by Vercel Cron (vercel.json: 04:00 UTC = 09:00 Pakistan). Vercel sends
// "Authorization: Bearer <CRON_SECRET>" when the CRON_SECRET variable is set on the project. Without that variable this route
// refuses every call (it never runs open), and the secret is never logged or echoed.
import { NextResponse } from "next/server";
import { safeEqual } from "@/lib/auth/tokens";
import { runRadar } from "@/lib/radar/run";
import { runRetention } from "@/lib/intake/retention";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  if (!secret) return NextResponse.json({ error: "cron not configured" }, { status: 503 });
  const auth = req.headers.get("authorization") ?? "";
  if (!safeEqual(auth, `Bearer ${secret}`)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  // RR-432: retention first (the privacy notice's promise must not wait on a slow job board): expired applications and their CVs,
  // employer requests 2 years after the last contact, unsent uploads, old rate-limit counters.
  const retention = await runRetention();
  const r = await runRadar({ trigger: "CRON" });
  if (r.refused) return NextResponse.json({ retention, refused: r.refused }, { status: 409 });
  return NextResponse.json({
    retention,
    companies: r.outcomes.length,
    ok: r.outcomes.filter((o) => o.health === "OK").length,
    empty: r.outcomes.filter((o) => o.health === "EMPTY").length,
    broken: r.outcomes.filter((o) => o.health === "BROKEN").length,
    newOpenings: r.outcomes.reduce((a, o) => a + o.newOpenings, 0),
    skipped: r.skipped,
  });
}
