// RR-432 · "Apply / Send your CV". From a job card (/apply?job=<id>) the job is filled in — only a published, not-yet-closed job;
// without one it is a general CV drop. Reads jobs only through src/lib/public-jobs.ts.
import type { Metadata } from "next";
import "../forms.css";
import { SiteFooter } from "@/components/site/SiteFooter";
import { ReferralLine } from "@/components/site/ReferralLine";
import { SiteHeader } from "@/components/site/SiteHeader";
import { APPLY } from "@/lib/forms-text";
import { getPublicJob } from "@/lib/public-jobs";
import { ApplyForm } from "./ApplyForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Send your CV — The Zesty Solutions", alternates: { canonical: "/apply" } };

export default async function ApplyPage({ searchParams }: { searchParams: Promise<{ job?: string }> }) {
  const sp = await searchParams;
  const job = typeof sp.job === "string" ? await getPublicJob(sp.job.slice(0, 40)).catch(() => null) : null;
  return (
    <>
      <SiteHeader />
      <main className="wrap zf-page">
        <h1>{APPLY.heading}</h1>
        <p className="zf-sub">{APPLY.subLine}</p>
        <ApplyForm job={job} />
        {job ? <ReferralLine path={`/apply?job=${encodeURIComponent(job.id)}`} /> : null}
      </main>
      <SiteFooter />
    </>
  );
}
