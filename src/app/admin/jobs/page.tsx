import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { AdminShell, Flash, one, pktDay, type SP } from "../_ui";

export default async function Jobs({ searchParams }: { searchParams: SP }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const jobs = await prisma.job.findMany({ orderBy: [{ status: "asc" }, { updatedAt: "desc" }], take: 500, include: { company: { select: { name: true } } } });
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  return (
    <AdminShell name={me.name} active="/admin/jobs">
      <h1>Jobs for the Zesty site</h1>
      <Flash msg={one(sp.msg).slice(0, 300)} />
      <p className="muted" style={{ margin: 0 }}>
        A job is made from an opening only when the employer confirms it to you («Employer confirmed»). It stays a draft until you
        publish it, and every published job has a closing date: after that date it leaves the public site by itself. Until a job is
        published, the public page shows its sample cards, labelled «Sample listing».
      </p>
      <table>
        <thead><tr><th>Job</th><th>Status</th><th>Closes</th><th>From</th></tr></thead>
        <tbody>
          {jobs.map((j) => {
            const live = j.status === "PUBLISHED" && j.closingDate && j.closingDate >= today;
            return (
              <tr key={j.id}>
                <td><Link href={`/admin/jobs/${j.id}`}><strong>{j.title}</strong></Link><div className="muted" style={{ fontSize: 13 }}>{j.employer} · {j.location}</div></td>
                <td><span className="chip">{j.status === "PUBLISHED" ? (live ? "Published (public)" : "Published, past closing date (not shown)") : j.status === "DRAFT" ? "Draft (not public)" : "Closed"}</span></td>
                <td>{pktDay(j.closingDate)}</td>
                <td>{j.company?.name ?? "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {jobs.length === 0 ? <p className="panel muted">No jobs yet. Use «Employer confirmed» on an opening to make a draft.</p> : null}
    </AdminShell>
  );
}
