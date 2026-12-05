import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { ADAPTERS, ATS_LABEL } from "@/lib/radar/adapters";
import { deleteCompanyAction, fetchNowCompany, updateCompanyAction } from "../../_actions/radar";
import { AdminShell, Flash, Health, one, pkt, pktDay, STATUS_LABEL, type SP } from "../../_ui";

export default async function CompanyPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const me = await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const c = await prisma.company.findUnique({ where: { id }, include: { openings: { orderBy: [{ closedAt: { sort: "desc", nulls: "first" } }, { firstSeenAt: "desc" }], take: 300 } } });
  if (!c) notFound();
  const from = `/admin/companies/${c.id}`;
  return (
    <AdminShell name={me.name} active="/admin/companies">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>{c.name}</h1>
        {c.ats !== "MANUAL" ? <form action={fetchNowCompany}><input type="hidden" name="companyId" value={c.id} /><input type="hidden" name="from" value={from} /><button className="z" type="submit">Fetch now</button></form> : null}
      </div>
      <Flash msg={one(sp.msg).slice(0, 600)} />
      <div className="panel">
        <div className="row"><Health c={c} /></div>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>
          Board: {ATS_LABEL[c.ats]}{c.boardToken ? <> «{c.boardToken}» — reads <code>{ADAPTERS[c.ats as keyof typeof ADAPTERS]?.endpoint(c.boardToken)}</code></> : null}. Added {pktDay(c.createdAt)}.
        </p>
      </div>
      <form action={updateCompanyAction} className="panel">
        <input type="hidden" name="companyId" value={c.id} />
        <div className="grid2">
          <label>Name<input type="text" name="name" defaultValue={c.name} required maxLength={200} /></label>
          <label>Careers page link<input type="text" name="careersUrl" defaultValue={c.careersUrl ?? ""} maxLength={1000} /></label>
          <label>Country<input type="text" name="country" defaultValue={c.country ?? ""} maxLength={80} /></label>
          <label>Tags (comma-separated)<input type="text" name="tags" defaultValue={c.tags.join(", ")} /></label>
          <label>Sales status<select name="status" defaultValue={c.status}>{(["PROSPECT", "CONTACTED", "CLIENT", "NOT_NOW"] as const).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></label>
          <label className="inline" style={{ alignSelf: "end" }}><input type="checkbox" name="active" defaultChecked={c.active} /> Read this board in the daily fetch</label>
        </div>
        <label>Notes (company facts and your sales notes — no personal contact details)<textarea name="notes" defaultValue={c.notes} maxLength={20000} /></label>
        <button type="submit">Save</button>
      </form>
      <h2 id="openings">Openings ({c.openings.filter((o) => !o.closedAt).length} open)</h2>
      <table>
        <thead><tr><th>Opening</th><th>First seen</th><th>Last seen</th><th>Closed</th></tr></thead>
        <tbody>
          {c.openings.map((o) => (
            <tr key={o.id}>
              <td><strong>{o.url ? <a href={o.url} target="_blank" rel="noopener noreferrer nofollow">{o.title}</a> : o.title}</strong><div className="muted" style={{ fontSize: 13 }}>{[o.location, o.remote ? "Remote" : null, o.source === "MANUAL" ? "Manual lead" : null, o.baseline ? "open when added" : null].filter(Boolean).join(" · ")}</div></td>
              <td style={{ fontSize: 13 }}>{pkt(o.firstSeenAt)}</td>
              <td style={{ fontSize: 13 }}>{pkt(o.lastSeenAt)}</td>
              <td style={{ fontSize: 13 }}>{o.closedAt ? pktDay(o.closedAt) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <form action={deleteCompanyAction} className="panel">
        <input type="hidden" name="companyId" value={c.id} />
        <h2>Remove this company</h2>
        <p className="muted" style={{ margin: 0 }}>Removes the company and all its openings. Draft or published jobs stay, without the link. Type DELETE to confirm.</p>
        <div className="row"><input type="text" name="confirm" placeholder="DELETE" /><button className="danger" type="submit">Remove</button></div>
      </form>
      <p><Link href="/admin/companies">← All companies</Link></p>
    </AdminShell>
  );
}
