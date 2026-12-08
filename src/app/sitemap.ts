// RR-433 · the sitemap: Zesty's own pages and its own published jobs whose closing date has not passed (read through
// src/lib/public-jobs.ts, so an expired job leaves the sitemap the same day it leaves the site). "Jobs worldwide" is never
// listed here: those pages are noindex (scripts/gates/radar-isolation-gate.mts).
import type { MetadataRoute } from "next";
import { publicJobIdsForSitemap } from "@/lib/public-jobs";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ["/", "/live-job-market", "/apply", "/request-talent", "/privacy", "/contact", "/how-to-spot-a-fake-job-offer"].map((p) => ({ url: `${SITE_URL}${p === "/" ? "" : p}` }));
  const jobs = (await publicJobIdsForSitemap()).map((j) => ({ url: `${SITE_URL}/jobs/${encodeURIComponent(j.id)}`, lastModified: j.updatedAt }));
  return [...pages, ...jobs];
}
