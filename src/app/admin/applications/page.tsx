// RR-432 · candidate applications, newest first, filtered by category, status and job.
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/auth/session";
import { CATEGORIES, STATUSES, statusLabel, type Status } from "@/lib/forms-text";
import { prisma } from "@/lib/prisma";
import { AdminShell, Flash, one, pkt, pktDay, type SP } from "../_ui";

export default async function Applications({ searchParams }: { searchParams: SP }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const category = one(sp.category), status = one(sp.status), job = one(sp.job);
  const where: Prisma.ApplicationWhereInput = {
    ...((CATEGORIES as readonly string[]).includes(category) ? { category } : {}),
    ...((STATUSES as readonly string[]).includes(status) ? { status: status as Status } : {}),
    ...(job === "general" ? { jobId: null } : job ? { jobId: job } : {}),
  };
  const [rows, jobs] = await Promise.all([
    prisma.application.findMany({ where, orderBy: { createdAt: "desc" }, take: 500, select: { id: true, createdAt: true, expiresAt: true, fullName: true, category: true, experience: true, location: true, status: true, jobTitle: true, talentPool: true, file: { select: { id: true } } } }),
    prisma.job.findMany({ where: { applications: { some: {} } }, select: { id: true, title: true }, orderBy: { title: "asc" }, take: 300 }),
  ]);
  return (
    <AdminShell name={me.name} active="/admin/applications">
      <h1>Applications</h1>
      <Flash msg={one(sp.msg).slice(0, 300)} />
      <form className="panel row" method="get" style={{ alignItems: "flex-end" }}>
        <label>Category<select name="category" defaultValue={category}><option value="">All</option>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
        <label>Status<select name="status" defaultValue={status}><option value="">All</option>{STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s, "application")}</option>)}</select></label>
        <label>Job<select name="job" defaultValue={job}><option value="">All</option><option value="general">General CV (no job)</option>{jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}</select></label>
        <button className="z" type="submit">Filter</button>
        <Link className="b g" href="/admin/applications">Clear</Link>
      </form>
      <p className="muted" style={{ margin: 0 }}>{rows.length} application{rows.length === 1 ? "" : "s"}. Each is deleted automatically with its CV on its «deleted on» date.</p>
      <table>
        <thead><tr><th>Candidate</th><th>Category</th><th>Job</th><th>Status</th><th>Sent</th><th>Deleted on</th></tr></thead>
        <tbody>
          {rows.map((a) => (
            <tr key={a.id} data-application={a.id}>
              <td><strong><Link href={`/admin/applications/${a.id}`}>{a.fullName}</Link></strong><div className="muted" style={{ fontSize: 13 }}>{a.location} · {a.experience} years{a.file ? " · CV" : ""}</div></td>
              <td>{a.category}</td>
              <td>{a.jobTitle ?? <span className="muted">General CV</span>}</td>
              <td><span className="chip">{statusLabel(a.status, "application")}</span></td>
              <td style={{ fontSize: 13 }}>{pkt(a.createdAt)}</td>
              <td style={{ fontSize: 13 }}>{pktDay(a.expiresAt)}{a.talentPool ? " (talent pool)" : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </AdminShell>
  );
}
