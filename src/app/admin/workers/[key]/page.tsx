// RR-433 · one worker: details, status and notes, "Remove" (deletes the person's data completely), and the openings that fit
// (simple rules: src/lib/supply/match.ts), each with the contact buttons. The system never sends anything.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/site";
import { anonCard } from "@/lib/supply/anon";
import { mailto, toCompany, toHnWorker, toWorkerAboutJob } from "@/lib/supply/contact";
import { RULES_TEXT } from "@/lib/supply/match";
import { byScore, matchScore, SCORE_TEXT } from "@/lib/supply/score";
import { OPEN_TO_LABEL, SOURCE_LABEL, WORKER_STATUS_LABEL, WORKER_STATUSES } from "@/lib/supply/text";
import { getWorker, listDemand, listWorkers } from "@/lib/supply/workers";
import { removeWorker, updateWorker } from "../../_actions/supply";
import { AnonCard } from "../../_anon";
import { ContactButtons } from "../../_contact";
import { MarkContacted } from "../../_mark";
import { AdminShell, Flash, one, pkt, type SP } from "../../_ui";

export default async function WorkerPage({ params, searchParams }: { params: Promise<{ key: string }>; searchParams: SP }) {
  const me = await requireAdmin();
  const { key } = await params;
  const sp = await searchParams;
  const w = await getWorker(key);
  if (!w) notFound();
  // RR-434: the openings that fit, by match score (highest first)
  const matches = byScore(await listDemand(), (d) => matchScore(w, d));
  const top = matches[0]?.item ?? null;
  const first = w.source === "HACKER_NEWS" ? toHnWorker(w, top, `${SITE_URL}/apply`) : null;
  const cv = w.kind === "worker" ? (await prisma.worker.findUnique({ where: { id: w.id }, select: { cvFile: { select: { id: true, name: true } } } }))?.cvFile ?? null : null; // RR-434 bulk CV (name and id only)
  const card = anonCard({ ...w, experience: w.experience || null });
  const co = top ? toCompany(top, (await listWorkers()).filter((x) => matchScore(x, top) > 0).length) : null;
  const facts: [string, string][] = [
    ["Source", SOURCE_LABEL[w.source]], ["Country", w.country || "—"], ["Location", w.location || "—"], ["Category / skill", w.category],
    ["Skills", w.skills.join(", ") || "—"], ["Experience", w.experience || "—"], ["Open to", w.openTo.map((o) => OPEN_TO_LABEL[o] ?? o).join(", ") || "—"],
    ["Remote", w.remote === null ? "—" : w.remote ? "yes" : "no"], ["Email", w.email ?? "—"], ["WhatsApp", w.phone ?? "—"], ["Added", pkt(w.createdAt)], ["Marked contacted", pkt(w.contactedAt)],
    ...(w.hnMonth ? [["Hacker News thread", w.hnMonth] as [string, string]] : []),
  ];
  return (
    <AdminShell name={me.name} active="/admin/workers">
      <p><Link href="/admin/workers">← Workers</Link></p>
      <h1>{w.name}</h1>
      <Flash msg={one(sp.msg).slice(0, 300)} />
      <div className="panel">
        <dl style={{ display: "grid", gridTemplateColumns: "max-content 1fr", gap: "6px 16px", margin: 0 }}>
          {facts.map(([k, v]) => [<dt key={`${k}t`} className="muted">{k}</dt>, <dd key={`${k}d`} style={{ margin: 0, overflowWrap: "anywhere" }}>{v}</dd>])}
          {w.link ? [<dt key="lt" className="muted">Link</dt>, <dd key="ld" style={{ margin: 0 }}><a href={w.link} target="_blank" rel="noopener noreferrer nofollow">{w.link}</a></dd>] : null}
          {cv ? [<dt key="cvt" className="muted">CV</dt>, <dd key="cvd" style={{ margin: 0 }}><a href={`/api/admin/files/${cv.id}`}>{cv.name}</a></dd>] : null}
          {w.kind === "application" ? [<dt key="at" className="muted">Application</dt>, <dd key="ad" style={{ margin: 0 }}><Link href={`/admin/applications/${w.id}`}>open the application and CV</Link></dd>] : null}
        </dl>
      </div>
      {first ? <div className="panel"><strong>First contact (Hacker News)</strong><p style={{ whiteSpace: "pre-wrap" }}>{first.subject}{"\n\n"}{first.body}</p><ContactButtons href={mailto(first)} text={first.body} label="hn-first" /></div> : null}
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <MarkContacted workerKey={w.key} from={`/admin/workers/${w.key}`} contactedOn={w.contactedAt ? pkt(w.contactedAt) : null} />
        {card ? <AnonCard card={card} companySubject={co?.subject ?? ""} companyBody={co?.body ?? ""} /> : null}
      </div>
      <form className="panel" action={updateWorker}>
        <input type="hidden" name="key" value={w.key} />
        <label>Status<select name="status" defaultValue={w.status}>{WORKER_STATUSES.map((s) => <option key={s} value={s}>{WORKER_STATUS_LABEL[s]}</option>)}</select></label>
        <label>Notes<textarea name="notes" rows={3} defaultValue={w.notes} /></label>
        <button className="z" type="submit">Save</button>
      </form>
      <h2>Openings that fit ({matches.length})</h2>
      <ul className="muted" style={{ fontSize: 13 }}>{[...RULES_TEXT.slice(0, 2), ...SCORE_TEXT].map((r) => <li key={r}>{r}</li>)}</ul>
      <table>
        <thead><tr><th>Score</th><th>Opening</th><th>Company</th><th>Where</th><th></th></tr></thead>
        <tbody>
          {matches.slice(0, 50).map(({ item: d, score }) => {
            const m = toWorkerAboutJob(w, d);
            return (
              <tr key={d.key}>
                <td data-score={score}><strong>{score}</strong></td>
                <td><strong><Link href={`/admin/match/${d.key}`}>{d.title}</Link></strong><div className="muted" style={{ fontSize: 12 }}>{d.kind === "job" ? "Zesty job" : "Radar"} · {d.category}</div></td>
                <td>{d.company}</td>
                <td>{d.location}{d.remote ? " · Remote" : ""}</td>
                <td><ContactButtons href={mailto(m)} text={m.body} label={d.key} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {matches.length > 50 ? <p className="muted">First 50 of {matches.length}.</p> : null}
      <form className="panel" action={removeWorker}>
        <input type="hidden" name="key" value={w.key} />
        <p style={{ marginTop: 0 }}><strong>Remove</strong> — deletes this person&apos;s data completely{w.kind === "application" ? " (the application and the CV)" : ""}. It cannot be undone.</p>
        <label className="inline"><input type="checkbox" name="confirm" value="yes" /> Yes, remove</label>
        <button className="danger" type="submit">Remove</button>
      </form>
    </AdminShell>
  );
}
