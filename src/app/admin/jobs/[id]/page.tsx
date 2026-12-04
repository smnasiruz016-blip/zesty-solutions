import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { publishJobAction, saveJobAction, unpublishJobAction } from "../../_actions/radar";
import { AdminShell, Flash, one, pkt, type SP } from "../../_ui";

const MODES = ["On-site", "Remote", "Hybrid", "Visa sponsored"];

export default async function JobPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const me = await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const j = await prisma.job.findUnique({ where: { id }, include: { company: { select: { id: true, name: true } }, opening: { select: { url: true, title: true } } } });
  if (!j) notFound();
  const closing = j.closingDate ? j.closingDate.toISOString().slice(0, 10) : "";
  return (
    <AdminShell name={me.name} active="/admin/jobs">
      <h1>{j.title}</h1>
      <Flash msg={one(sp.msg).slice(0, 300)} />
      <div className="panel">
        <span className="chip" style={{ alignSelf: "flex-start" }}>{j.status === "PUBLISHED" ? "Published" : j.status === "DRAFT" ? "Draft — not public" : "Closed"}</span>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>
          {j.company ? <>From <Link href={`/admin/companies/${j.company.id}`}>{j.company.name}</Link>. </> : null}
          {j.opening?.url ? <>Original posting: <a href={j.opening.url} target="_blank" rel="noopener noreferrer nofollow">{j.opening.title}</a>. </> : null}
          Employer confirmed {pkt(j.confirmedAt)}.{j.publishedAt ? ` Published ${pkt(j.publishedAt)}.` : ""}
        </p>
      </div>
      <form className="panel">
        <input type="hidden" name="jobId" value={j.id} />
        <div className="grid2">
          <label>Title<input type="text" name="title" defaultValue={j.title} required maxLength={300} /></label>
          <label>Employer as shown publicly<input type="text" name="employer" defaultValue={j.employer} maxLength={200} /></label>
          <label>Location<input type="text" name="location" defaultValue={j.location} maxLength={300} placeholder="e.g. Lahore, Pakistan" /></label>
          <label>Work mode<select name="workMode" defaultValue={j.workMode}>{MODES.map((m) => <option key={m}>{m}</option>)}</select></label>
          <label>Skills (comma-separated, up to 8)<input type="text" name="skills" defaultValue={j.skills.join(", ")} /></label>
          <label>Closing date (required to publish)<input type="date" name="closingDate" defaultValue={closing} /></label>
        </div>
        <label>Description (shown to applicants later; no personal contact details)<textarea name="description" defaultValue={j.description} maxLength={10000} /></label>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>Keep «[Employer]» until the employer agrees to be named.</p>
        <label className="inline"><input type="checkbox" name="employerConfirmed" /> The employer confirmed this job to us (needed to publish)</label>
        <div className="row">
          <button formAction={saveJobAction} type="submit">Save draft</button>
          <button formAction={publishJobAction} className="z" type="submit">{j.status === "PUBLISHED" ? "Save and keep published" : "Publish"}</button>
          {j.status === "PUBLISHED" ? (
            <>
              <button formAction={unpublishJobAction} name="to" value="DRAFT" className="g" type="submit">Back to draft</button>
              <button formAction={unpublishJobAction} name="to" value="CLOSED" className="danger" type="submit">Close now</button>
            </>
          ) : null}
        </div>
      </form>
      <p><Link href="/admin/jobs">← All jobs</Link></p>
    </AdminShell>
  );
}
