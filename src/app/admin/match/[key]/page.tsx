// RR-433 · one opening (radar) or Zesty job: the workers who fit it (src/lib/supply/match.ts), the message to the company, and
// the message to each worker. The system never sends anything.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { mailto, toCompany, toWorkerAboutJob } from "@/lib/supply/contact";
import { fits, RULES_TEXT } from "@/lib/supply/match";
import { SOURCE_LABEL, WORKER_STATUS_LABEL } from "@/lib/supply/text";
import { listDemand, listWorkers } from "@/lib/supply/workers";
import { ContactButtons } from "../../_contact";
import { AdminShell } from "../../_ui";

export default async function MatchPage({ params }: { params: Promise<{ key: string }> }) {
  const me = await requireAdmin();
  const { key } = await params;
  const d = (await listDemand()).find((x) => x.key === key);
  if (!d) notFound();
  const workers = (await listWorkers()).filter((w) => fits(w, d));
  const c = toCompany(d, workers.length);
  return (
    <AdminShell name={me.name} active="/admin/supply-demand">
      <p><Link href="/admin/supply-demand">← Supply &amp; Demand</Link></p>
      <h1>{d.title}</h1>
      <p>{d.company} · {d.location}{d.remote ? " · Remote" : ""} · <span className="chip">{d.category}</span> · {d.kind === "job" ? "Zesty job" : "Radar opening"}{d.url ? <> · <a href={d.url} target="_blank" rel="noopener noreferrer nofollow">posting</a></> : null}</p>
      <div className="panel">
        <strong>To the company</strong>
        <p style={{ whiteSpace: "pre-wrap" }}>{c.subject}{"\n\n"}{c.body}</p>
        <ContactButtons href={mailto(c)} text={c.body} label="company" />
      </div>
      <h2>Workers who fit ({workers.length})</h2>
      <ul className="muted" style={{ fontSize: 13 }}>{RULES_TEXT.slice(0, 2).map((r) => <li key={r}>{r}</li>)}</ul>
      <table>
        <thead><tr><th>Worker</th><th>Country</th><th>Source</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {workers.slice(0, 200).map((w) => {
            const m = toWorkerAboutJob(w, d);
            return (
              <tr key={w.key}>
                <td><strong><Link href={`/admin/workers/${w.key}`}>{w.name}</Link></strong></td>
                <td>{w.country || "—"}</td>
                <td>{SOURCE_LABEL[w.source]}</td>
                <td><span className="chip">{WORKER_STATUS_LABEL[w.status]}</span></td>
                <td><ContactButtons href={mailto(m)} text={m.body} label={w.key} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </AdminShell>
  );
}
