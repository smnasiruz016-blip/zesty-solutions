// RR-436 · a Zesty job's own page: title, employer, place, work mode, closing date, the job's own requirements, the pay only
// where the post stated one, its own how-to-apply text, "Apply with Zesty" (the candidate form with this job), and the share
// buttons (point 6: links only). Only a published job whose closing date has not passed is shown (src/lib/public-jobs.ts);
// any other id is a 404. Lines of the description other than the three public labels never print (src/lib/job-text.ts).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Icon } from "@/components/site/Icon";
import { Labels } from "@/components/site/Labels";
import { ShareButtons } from "@/components/site/ShareButtons";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { jobSections, shortDate } from "@/lib/job-text";
import { jobPageTitle, jobPostingLabels } from "@/lib/labels";
import { getPublicJobPage } from "@/lib/public-jobs";
import { JOB_PAGE } from "@/lib/rr436-text";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

type P = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { id } = await params;
  const job = await getPublicJobPage(id).catch(() => null);
  return job ? { title: jobPageTitle(job.title), alternates: { canonical: `/jobs/${job.id}` } } : { title: "The Zesty Solutions" };
}

export default async function JobPage({ params }: P) {
  const { id } = await params;
  const job = await getPublicJobPage(id.slice(0, 40)).catch(() => null);
  if (!job) notFound();
  const s = jobSections(job.description);
  const url = `${SITE_URL}/jobs/${job.id}`;
  const block = { padding: 24, display: "flex", flexDirection: "column", gap: 8 } as const;
  return (
    <>
      <Labels data={jobPostingLabels(job)} />
      <SiteHeader />
      <main className="wrap" data-job-page={job.id} style={{ paddingTop: 32, paddingBottom: 80, display: "flex", flexDirection: "column", gap: 22, maxWidth: 880 }}>
        <a href="/#jobs" style={{ fontWeight: 600 }}>{JOB_PAGE.back}</a>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><span className="pill">{job.category}</span><span className="pill" style={{ background: "var(--lilac)" }}>{job.workMode}</span></div>
          <h1 style={{ margin: 0, fontSize: 44, lineHeight: 1.08 }}>{job.title}</h1>
          <p style={{ margin: 0, fontSize: 18, color: "var(--ink2)", display: "flex", flexWrap: "wrap", gap: "6px 18px" }}><span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><Icon name="briefcase" size={18} />{job.employer}</span><span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><Icon name="pin" size={18} />{job.location}</span></p>
          <p style={{ margin: 0, color: "var(--muted)", fontWeight: 600 }}>{JOB_PAGE.closes} {shortDate(job.closingDate)}</p>
        </div>
        {s.requirements ? <section className="card" style={block} data-job-requirements=""><h2 style={{ margin: 0, fontSize: 20 }}>{JOB_PAGE.requirements}</h2><p style={{ margin: 0, lineHeight: 1.65, color: "var(--ink2)" }}>{s.requirements}</p></section> : null}
        {s.pay ? <section className="card" style={block} data-job-pay=""><h2 style={{ margin: 0, fontSize: 20 }}>{JOB_PAGE.pay}</h2><p style={{ margin: 0, lineHeight: 1.65, color: "var(--ink2)" }}>{s.pay}</p></section> : null}
        {s.howToApply ? <section className="card" style={block} data-job-how=""><h2 style={{ margin: 0, fontSize: 20 }}>{JOB_PAGE.howToApply}</h2><p style={{ margin: 0, lineHeight: 1.65, color: "var(--ink2)", overflowWrap: "anywhere" }}>{s.howToApply}</p></section> : null}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
          <a className="btn btn-zest" href={`/apply?job=${encodeURIComponent(job.id)}`}>{JOB_PAGE.apply}</a>
        </div>
        <section style={{ display: "flex", flexDirection: "column", gap: 10 }} aria-label={JOB_PAGE.share}>
          <h2 style={{ margin: 0, fontSize: 18 }}>{JOB_PAGE.share}</h2>
          <ShareButtons url={url} title={job.title} />
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
