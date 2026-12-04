// Manual leads (spec §3): a job Saniha saw herself — on LinkedIn by hand (the radar never reads LinkedIn), in a newspaper, on a
// phone call. It joins the same "New today" view as the board openings.
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { addLeadAction, closeLeadAction } from "../_actions/radar";
import { AdminShell, Flash, one, pkt, type SP } from "../_ui";

export default async function Leads({ searchParams }: { searchParams: SP }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const [companies, leads] = await Promise.all([
    prisma.company.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true }, take: 2000 }),
    prisma.opening.findMany({ where: { source: "MANUAL" }, orderBy: [{ closedAt: { sort: "desc", nulls: "first" } }, { firstSeenAt: "desc" }], take: 300, include: { company: { select: { name: true } } } }),
  ]);
  return (
    <AdminShell name={me.name} active="/admin/leads">
      <h1>Manual leads</h1>
      <Flash msg={one(sp.msg).slice(0, 600)} />
      <form action={addLeadAction} className="panel">
        <h2>Add a lead you saw yourself</h2>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>Job facts only (title, place, link). Do not type a recruiter&apos;s name, email or phone here — keep contacts in your own address book.</p>
        <div className="grid2">
          <label>Company<select name="companyId" defaultValue=""><option value="">— a new company (type its name) —</option>{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label>…or new company name<input type="text" name="companyName" maxLength={200} /></label>
          <label>Job title<input type="text" name="title" required maxLength={300} /></label>
          <label>Location<input type="text" name="location" maxLength={300} /></label>
          <label>Country<input type="text" name="country" maxLength={80} /></label>
          <label>Link to the posting (optional)<input type="url" name="url" maxLength={1000} /></label>
          <label>Where you saw it<input type="text" name="sourceNote" placeholder="LinkedIn job alert, Dawn newspaper, phone call…" maxLength={300} /></label>
          <label className="inline" style={{ alignSelf: "end" }}><input type="checkbox" name="remote" /> Remote</label>
        </div>
        <label>Short summary (optional)<textarea name="summary" maxLength={280} style={{ minHeight: 70 }} /></label>
        <button className="z" type="submit">Add lead</button>
      </form>
      <table>
        <thead><tr><th>Lead</th><th>Company</th><th>Added</th><th></th></tr></thead>
        <tbody>
          {leads.map((o) => (
            <tr key={o.id}>
              <td><strong>{o.url ? <a href={o.url} target="_blank" rel="noopener noreferrer nofollow">{o.title}</a> : o.title}</strong><div className="muted" style={{ fontSize: 13 }}>{[o.location, o.remote ? "Remote" : null, o.sourceNote].filter(Boolean).join(" · ")}</div></td>
              <td>{o.company.name}</td>
              <td style={{ fontSize: 13 }}>{pkt(o.firstSeenAt)}{o.closedAt ? <><br />closed {pkt(o.closedAt)}</> : null}</td>
              <td>{!o.closedAt ? <form action={closeLeadAction}><input type="hidden" name="openingId" value={o.id} /><button className="g" type="submit">Close</button></form> : null}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </AdminShell>
  );
}
