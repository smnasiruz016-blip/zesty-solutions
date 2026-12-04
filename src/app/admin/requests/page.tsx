// RR-432 · employer requests ("Request talent"), newest first, filtered by category, status and work type. Requests are not tied to a
// published job, so "job" here is the work type and the role text.
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/auth/session";
import { CATEGORIES, REQUEST, STATUSES, statusLabel, type Status } from "@/lib/forms-text";
import { prisma } from "@/lib/prisma";
import { AdminShell, Flash, one, pkt, type SP } from "../_ui";

export default async function Requests({ searchParams }: { searchParams: SP }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const category = one(sp.category), status = one(sp.status), workType = one(sp.workType), q = one(sp.q).slice(0, 100);
  const where: Prisma.TalentRequestWhereInput = {
    ...((CATEGORIES as readonly string[]).includes(category) ? { category } : {}),
    ...((STATUSES as readonly string[]).includes(status) ? { status: status as Status } : {}),
    ...((REQUEST.fields.workType.options as readonly string[]).includes(workType) ? { workType } : {}),
    ...(q ? { roles: { contains: q, mode: "insensitive" } } : {}),
  };
  const rows = await prisma.talentRequest.findMany({ where, orderBy: { createdAt: "desc" }, take: 500, select: { id: true, createdAt: true, companyName: true, companyCountry: true, roles: true, category: true, headcount: true, workType: true, status: true } });
  return (
    <AdminShell name={me.name} active="/admin/requests">
      <h1>Requests</h1>
      <Flash msg={one(sp.msg).slice(0, 300)} />
      <form className="panel row" method="get" style={{ alignItems: "flex-end" }}>
        <label>Category<select name="category" defaultValue={category}><option value="">All</option>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
        <label>Status<select name="status" defaultValue={status}><option value="">All</option>{STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s, "request")}</option>)}</select></label>
        <label>Work type<select name="workType" defaultValue={workType}><option value="">All</option>{REQUEST.fields.workType.options.map((w) => <option key={w} value={w}>{w}</option>)}</select></label>
        <label>Role contains<input type="text" name="q" defaultValue={q} maxLength={100} /></label>
        <button className="z" type="submit">Filter</button>
        <Link className="b g" href="/admin/requests">Clear</Link>
      </form>
      <p className="muted" style={{ margin: 0 }}>{rows.length} request{rows.length === 1 ? "" : "s"}.</p>
      <table>
        <thead><tr><th>Company</th><th>Role(s)</th><th>Category</th><th>Status</th><th>Sent</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} data-request={r.id}>
              <td><strong><Link href={`/admin/requests/${r.id}`}>{r.companyName}</Link></strong><div className="muted" style={{ fontSize: 13 }}>{r.companyCountry}</div></td>
              <td>{r.roles}<div className="muted" style={{ fontSize: 13 }}>{r.headcount} · {r.workType}</div></td>
              <td>{r.category}</td>
              <td><span className="chip">{statusLabel(r.status, "request")}</span></td>
              <td style={{ fontSize: 13 }}>{pkt(r.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </AdminShell>
  );
}
