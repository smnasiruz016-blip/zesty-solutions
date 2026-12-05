// RR-433 · one worker: details, status and notes, "Remove" (deletes the person's data completely), and the openings that fit
// (simple rules: src/lib/supply/match.ts), each with the contact buttons. The system never sends anything.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { SITE_URL } from "@/lib/site";
import { mailto, toHnWorker, toWorkerAboutJob } from "@/lib/supply/contact";
import { fits, RULES_TEXT } from "@/lib/supply/match";
import { OPEN_TO_LABEL, SOURCE_LABEL, WORKER_STATUS_LABEL, WORKER_STATUSES } from "@/lib/supply/text";
import { getWorker, listDemand } from "@/lib/supply/workers";
import { removeWorker, updateWorker } from "../../_actions/supply";
import { ContactButtons } from "../../_contact";
import { AdminShell, Flash, one, pkt, type SP } from "../../_ui";

export default async function WorkerPage({ params, searchParams }: { params: Promise<{ key: string }>; searchParams: SP }) {
  const me = await requireAdmin();
  const { key } = await params;
  const sp = await searchParams;
  const w = await getWorker(key);
  if (!w) notFound();
  const matches = (await listDemand()).filter((d) => fits(w, d));
  const first = w.source === "HACKER_NEWS" ? toHnWorker(w, matches[0] ?? null, `${SITE_URL}/apply`) : null;
  const facts: [string, string][] = [
    ["Source", SOURCE_LABEL[w.source]], ["Country", w.country || "—"], ["Location", w.location || "—"], ["Category / skill", w.category],
    ["Skills", w.skills.join(", ") || "—"], ["Experience", w.experience || "—"], ["Open to", w.openTo.map((o) => OPEN_TO_LABEL[o] ?? o).join(", ") || "—"],
    ["Remote", w.remote === null ? "—" : w.remote ? "yes" : "no"], ["Email", w.email ?? "—"], ["WhatsApp", w.phone ?? "—"], ["Added", pkt(w.createdAt)],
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
          {w.kind === "application" ? [<dt key="at" className="muted">Application</dt>, <dd key="ad" style={{ margin: 0 }}><Link href={`/admin/applications/${w.id}`}>open the application and CV</Link></dd>] : null}
        </dl>
      </div>
      {first ? <div className="panel"><strong>First contact (Hacker News)</strong><p style={{ whiteSpace: "pre-wrap" }}>{first.subject}{"\n\n"}{first.body}</p><ContactButtons href={mailto(first)} text={first.body} label="hn-first" /></div> : null}
      <form className="panel" action={updateWorker}>
        <input type="hidden" name="key" value={w.key} />
        <label>Status<select name="status" defaultValue={w.status}>{WORKER_STATUSES.map((s) => <option key={s} value={s}>{WORKER_STATUS_LABEL[s]}</option>)}</select></label>
        <label>Notes<textarea name="notes" rows={3} defaultValue={w.notes} /></label>
        <button className="z" type="submit">Save</button>
      </form>
      <h2>Openings that fit ({matches.length})</h2>
      <ul className="muted" style={{ fontSize: 13 }}>{RULES_TEXT.slice(0, 2).map((r) => <li key={r}>{r}</li>)}</ul>
      <table>
        <thead><tr><th>Opening</th><th>Company</th><th>Where</th><th></th></tr></thead>
        <tbody>
          {matches.slice(0, 50).map((d) => {
            const m = toWorkerAboutJob(w, d);
            return (
              <tr key={d.key}>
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
