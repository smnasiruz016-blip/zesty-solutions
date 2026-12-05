// RR-434 · "Follow up": workers and companies marked contacted 5 or more days ago with no reply; and "Will be deleted soon":
// Hacker News workers still at "new" whose 30-day limit ends within 7 days, with the date (src/lib/supply/follow-up.ts).
// Reminders only: nothing is sent.
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { companyNeedsFollowUp, daysAgo, deletedSoon, FOLLOW_UP_DAYS, needsFollowUp } from "@/lib/supply/follow-up";
import { SOURCE_LABEL, WORKER_STATUS_LABEL } from "@/lib/supply/text";
import { FOLLOW } from "@/lib/supply/text-rr434";
import { listWorkers } from "@/lib/supply/workers";
import { MarkContacted } from "../_mark";
import { AdminShell, Flash, one, pktDay, type SP } from "../_ui";

export default async function FollowUp({ searchParams }: { searchParams: SP }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const now = new Date();
  const [workers, companies] = await Promise.all([
    listWorkers(),
    prisma.company.findMany({ where: { status: "CONTACTED", contactedAt: { not: null } }, select: { id: true, name: true, status: true, contactedAt: true, country: true }, orderBy: { contactedAt: "asc" } }),
  ]);
  const ws = workers.filter((w) => needsFollowUp(w, now)).sort((a, b) => a.contactedAt!.getTime() - b.contactedAt!.getTime());
  const cs = companies.filter((c) => companyNeedsFollowUp(c, now));
  const soon = deletedSoon(workers, now);
  return (
    <AdminShell name={me.name} active="/admin/follow-up">
      <h1>{FOLLOW.followUp}</h1>
      <Flash msg={one(sp.msg).slice(0, 300)} />
      <p className="muted" style={{ margin: 0 }}>Marked contacted {FOLLOW_UP_DAYS} or more days ago, with no reply since. Reminders only: nothing is sent.</p>
      <h2>Workers ({ws.length})</h2>
      <table data-follow="workers">
        <thead><tr><th>Worker</th><th>Source</th><th>Contacted</th><th></th></tr></thead>
        <tbody>
          {ws.map((w) => (
            <tr key={w.key}>
              <td><strong><Link href={`/admin/workers/${w.key}`}>{w.name}</Link></strong><div className="muted" style={{ fontSize: 12 }}>{w.category}{w.country ? ` · ${w.country}` : ""}</div></td>
              <td>{SOURCE_LABEL[w.source]}</td>
              <td>{pktDay(w.contactedAt)} ({daysAgo(w.contactedAt!, now)} days ago)</td>
              <td><MarkContacted workerKey={w.key} from="/admin/follow-up" contactedOn={pktDay(w.contactedAt)} /></td>
            </tr>
          ))}
          {ws.length === 0 ? <tr><td colSpan={4} className="muted">Nobody to follow up.</td></tr> : null}
        </tbody>
      </table>
      <h2>Companies ({cs.length})</h2>
      <table data-follow="companies">
        <thead><tr><th>Company</th><th>Country</th><th>Contacted</th></tr></thead>
        <tbody>
          {cs.map((c) => (
            <tr key={c.id}>
              <td><strong><Link href={`/admin/companies/${c.id}`}>{c.name}</Link></strong></td>
              <td>{c.country ?? "—"}</td>
              <td>{pktDay(c.contactedAt)} ({daysAgo(c.contactedAt!, now)} days ago)</td>
            </tr>
          ))}
          {cs.length === 0 ? <tr><td colSpan={3} className="muted">No company to follow up.</td></tr> : null}
        </tbody>
      </table>
      <h2>{FOLLOW.deletedSoon} ({soon.length})</h2>
      <p className="muted" style={{ margin: 0 }}>Hacker News workers still at &quot;{WORKER_STATUS_LABEL.NEW}&quot; are deleted 30 days after they were added. Mark them contacted to keep them.</p>
      <table data-follow="deleted-soon">
        <thead><tr><th>Worker</th><th>Added</th><th>Deleted on</th><th></th></tr></thead>
        <tbody>
          {soon.map(({ item: w, deleteOn }) => (
            <tr key={w.key}>
              <td><strong><Link href={`/admin/workers/${w.key}`}>{w.name}</Link></strong><div className="muted" style={{ fontSize: 12 }}>{w.category}</div></td>
              <td>{pktDay(w.createdAt)}</td>
              <td><strong>{pktDay(deleteOn)}</strong></td>
              <td><MarkContacted workerKey={w.key} from="/admin/follow-up" /></td>
            </tr>
          ))}
          {soon.length === 0 ? <tr><td colSpan={4} className="muted">Nobody in the next 7 days.</td></tr> : null}
        </tbody>
      </table>
    </AdminShell>
  );
}
