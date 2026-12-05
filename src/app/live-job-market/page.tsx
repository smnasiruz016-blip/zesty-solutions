// RR-433 · the fuller "Live job market" page: the same aggregated counts as the home page section, every category shown.
import type { Metadata } from "next";
import { LiveMarket } from "@/components/site/LiveMarket";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { css } from "@/lib/css";
import { readWorkerNumbers } from "@/lib/public-stats";
import { readWorldwide } from "@/lib/public-worldwide";
import { LIVE, WORLDWIDE } from "@/lib/supply/text";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: `${LIVE.heading} — The Zesty Solutions`, alternates: { canonical: "/live-job-market" } };

export default async function LiveJobMarket() {
  const [ww, workers] = await Promise.all([readWorldwide(), readWorkerNumbers()]);
  return (
    <>
      <SiteHeader />
      <main>
        <LiveMarket market={ww?.numbers ?? null} workers={workers} full />
        <div className="wrap" style={css("padding-bottom:64px;display:flex;flex-wrap:wrap;gap:12px")}>
          <a href="/jobs-worldwide" className="btn btn-zest">{WORLDWIDE.name} →</a>
          <a href="/#jobs" className="btn btn-ghost">{WORLDWIDE.zestyName} →</a>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
