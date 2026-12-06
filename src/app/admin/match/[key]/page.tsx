// RR-433 · one opening (radar) or Zesty job: the workers who fit it (src/lib/supply/match.ts), the message to the company, and
// the message to each worker. The system never sends anything.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { mailto, toCompany, toWorkerAboutJob } from "@/lib/supply/contact";
import { anonCard } from "@/lib/supply/anon";
import { SCORE_TEXT, scoreParts, workersWhoFit } from "@/lib/supply/score";
import { SLOT } from "@/lib/supply/text-rr435";
import { SOURCE_LABEL, WORKER_STATUS_LABEL } from "@/lib/supply/text";
import { listDemand, listWorkers } from "@/lib/supply/workers";
import { AnonCard } from "../../_anon";
import { ContactButtons } from "../../_contact";
import { MarkContacted } from "../../_mark";
import { AdminShell } from "../../_ui";

/** RR-435 · the parts of the score in plain words */
const why = (p: ReturnType<typeof scoreParts>) => `skills ${p.skills}${p.shared.length ? ` (${p.shared.join(", ")})` : ""} · category ${p.category} · place ${p.place} · experience ${p.experience}`;

export default async function MatchPage({ params }: { params: Promise<{ key: string }> }) {
  const me = await requireAdmin();
  const { key } = await params;
  const d = (await listDemand()).find((x) => x.key === key);
  if (!d) notFound();
  const workers = workersWhoFit(await listWorkers(), d); // RR-435: only workers scoring 60 or more, highest first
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
      <h2>{SLOT.whoFit} ({workers.length})</h2>
      <ul className="muted" style={{ fontSize: 13 }}>{SCORE_TEXT.map((r) => <li key={r}>{r}</li>)}</ul>
      <table>
        <thead><tr><th>Score</th><th>Worker</th><th>Why</th><th>Country</th><th>Source</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {workers.slice(0, 200).map(({ item: w, score }) => {
            const m = toWorkerAboutJob(w, d);
            const card = anonCard({ ...w, experience: w.experience || null });
            return (
              <tr key={w.key}>
                <td data-score={score}><strong>{score}</strong></td>
                <td><strong><Link href={`/admin/workers/${w.key}`}>{w.name}</Link></strong></td>
                <td className="muted" style={{ fontSize: 12 }}>{why(scoreParts(w, d))}</td>
                <td>{w.country || "—"}</td>
                <td>{SOURCE_LABEL[w.source]}</td>
                <td><span className="chip">{WORKER_STATUS_LABEL[w.status]}</span></td>
                <td><div className="acts"><ContactButtons href={mailto(m)} text={m.body} label={w.key} /><MarkContacted workerKey={w.key} from={`/admin/match/${d.key}`} />{card ? <AnonCard card={card} companySubject={c.subject} companyBody={c.body} /> : null}</div></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {workers.length === 0 ? <p className="muted">No worker shares a skill with this job title yet.</p> : null}
    </AdminShell>
  );
}
