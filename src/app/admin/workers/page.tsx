// RR-433 · Workers (supply): ONE list from every source — Apply form, Manual, Hacker News — with filters, and the form to add a
// worker by hand. Each row has the contact buttons (the system never sends anything).
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { APPLY, CATEGORIES } from "@/lib/forms-text";
import { SITE_URL } from "@/lib/site";
import { mailto, toHnWorker, toWorkerAboutJob } from "@/lib/supply/contact";
import { fits } from "@/lib/supply/match";
import { OPEN_TO_LABEL, SOURCE_LABEL, WORKER_STATUS_LABEL, WORKER_STATUSES } from "@/lib/supply/text";
import { listDemand, listWorkers, type SourceKey } from "@/lib/supply/workers";
import { addWorker } from "../_actions/supply";
import { ContactButtons } from "../_contact";
import { AdminShell, Flash, one, pktDay, type SP } from "../_ui";

export default async function Workers({ searchParams }: { searchParams: SP }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const [all, demand] = await Promise.all([listWorkers(), listDemand()]);
  const countries = [...new Set(all.map((w) => w.country).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const country = one(sp.country), category = one(sp.category), source = one(sp.source), status = one(sp.status);
  const rows = all.filter((w) => (!country || w.country === country) && (!category || w.category === category) && (!source || w.source === source) && (!status || w.status === status));
  const bySource = (k: SourceKey) => all.filter((w) => w.source === k).length;
  const apply = `${SITE_URL}/apply`;
  return (
    <AdminShell name={me.name} active="/admin/workers">
      <h1>Workers</h1>
      <Flash msg={one(sp.msg).slice(0, 300)} />
      <p className="muted" style={{ margin: 0 }}>{all.length} workers · {SOURCE_LABEL.APPLY} {bySource("APPLY")} · {SOURCE_LABEL.MANUAL} {bySource("MANUAL")} · {SOURCE_LABEL.HACKER_NEWS} {bySource("HACKER_NEWS")}. Manual and Hacker News workers are deleted automatically after 6 months; a Hacker News worker not marked contacted within 30 days of being added is deleted then.</p>
      <form className="panel row" method="get" style={{ alignItems: "flex-end" }}>
        <label>Country<select name="country" defaultValue={country}><option value="">All</option>{countries.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
        <label>Category<select name="category" defaultValue={category}><option value="">All</option>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
        <label>Source<select name="source" defaultValue={source}><option value="">All</option>{(Object.keys(SOURCE_LABEL) as SourceKey[]).map((k) => <option key={k} value={k}>{SOURCE_LABEL[k]}</option>)}</select></label>
        <label>Status<select name="status" defaultValue={status}><option value="">All</option>{WORKER_STATUSES.map((s) => <option key={s} value={s}>{WORKER_STATUS_LABEL[s]}</option>)}</select></label>
        <button className="z" type="submit">Filter</button>
        <Link className="b g" href="/admin/workers">Clear</Link>
      </form>
      <p className="muted" style={{ margin: 0 }}>{rows.length} shown{rows.length > 500 ? " (first 500)" : ""}.</p>
      <div style={{ overflowX: "auto" }}>
      <table>
        <thead><tr><th>Name or handle</th><th>Country</th><th>Category / skill</th><th>Experience</th><th>Open to</th><th>Source</th><th>Contact</th><th>Status</th><th>Notes</th><th>Added</th><th></th></tr></thead>
        <tbody>
          {rows.slice(0, 500).map((w) => {
            const best = demand.find((d) => fits(w, d)) ?? null;
            const m = w.source === "HACKER_NEWS" && w.status === "NEW" ? toHnWorker(w, best, apply) : toWorkerAboutJob(w, best);
            return (
              <tr key={w.key} data-worker={w.key}>
                <td><strong><Link href={`/admin/workers/${w.key}`}>{w.name}</Link></strong></td>
                <td>{w.country || <span className="muted">—</span>}</td>
                <td>{w.category}{w.skills.length ? <div className="muted" style={{ fontSize: 12 }}>{w.skills.slice(0, 6).join(", ")}</div> : null}</td>
                <td>{w.experience || "—"}</td>
                <td>{w.openTo.map((o) => OPEN_TO_LABEL[o] ?? o).join(", ") || "—"}</td>
                <td><span className="chip">{SOURCE_LABEL[w.source]}</span></td>
                <td style={{ fontSize: 13, overflowWrap: "anywhere" }}>{[w.email, w.phone].filter(Boolean).join(" · ")}{w.link ? <div><a href={w.link} target="_blank" rel="noopener noreferrer nofollow">link</a></div> : null}</td>
                <td><span className="chip">{WORKER_STATUS_LABEL[w.status]}</span></td>
                <td style={{ fontSize: 13, maxWidth: 220 }}>{w.notes.slice(0, 140)}</td>
                <td style={{ fontSize: 13 }}>{pktDay(w.createdAt)}</td>
                <td><ContactButtons href={mailto(m)} text={m.body} label={w.key} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
      <form className="panel" action={addWorker}>
        <h2 style={{ marginTop: 0 }}>Add a worker by hand</h2>
        <div className="grid2">
          <label>Name<input name="name" required maxLength={120} /></label>
          <label>Country<input name="country" maxLength={80} placeholder="e.g. Pakistan" /></label>
          <label>Category / skill<select name="category" required defaultValue=""><option value="" disabled>Choose one</option>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
          <label>Experience (years)<select name="experience" defaultValue=""><option value="">—</option>{APPLY.fields.experience.options.map((o) => <option key={o} value={`${o} years`}>{o}</option>)}</select></label>
          <label>Email<input name="email" type="email" maxLength={200} /></label>
          <label>WhatsApp<input name="phone" maxLength={40} /></label>
          <label>Link<input name="link" type="url" maxLength={300} /></label>
          <fieldset><legend>Open to</legend>{APPLY.fields.openTo.options.map((o) => <label key={o} className="inline"><input type="checkbox" name="openTo" value={o} /> {OPEN_TO_LABEL[o]}</label>)}</fieldset>
        </div>
        <label>Notes<textarea name="notes" rows={2} maxLength={5000} /></label>
        <button className="z" type="submit">Add worker</button>
      </form>
    </AdminShell>
  );
}
