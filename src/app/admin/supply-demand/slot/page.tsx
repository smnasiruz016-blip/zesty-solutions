// RR-435 · one country × category slot (the "View" of a Supply & Demand row), e.g. "United States · Tech & IT":
//   a) "Jobs available" grouped by company (number of jobs, newest job date; each company opens to its jobs with title, city,
//      date first seen and the workers who fit — score 60+). One email button and one WhatsApp copy per company: the RR-433
//      company text, [Job title] = up to 3 role titles, the top matching first;
//   b) "Workers available": the workers counted in this row, with their best score and top 3 matching jobs.
// Side by side on a desktop, stacked on a phone. The numbers come from src/lib/supply/slot-view.ts, which uses the same rules
// as the country table, so the heading always equals the row.
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { mailto } from "@/lib/supply/contact";
import { SCORE_TEXT } from "@/lib/supply/score";
import { slotView } from "@/lib/supply/slot-view";
import { SOURCE_LABEL, WORKER_STATUS_LABEL } from "@/lib/supply/text";
import { SLOT, slotHeading } from "@/lib/supply/text-rr435";
import { listDemand, listWorkers } from "@/lib/supply/workers";
import { ContactButtons } from "../../_contact";
import { AdminShell, one, type SP } from "../../_ui";

const day = (d: Date | null | undefined) => (d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" }) : "—");

export default async function SlotPage({ searchParams }: { searchParams: SP }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const country = one(sp.country).slice(0, 80), category = one(sp.category).slice(0, 60);
  const [demand, workers] = await Promise.all([listDemand(), listWorkers()]);
  const v = slotView(demand, workers, country, category);
  return (
    <AdminShell name={me.name} active="/admin/supply-demand">
      <p><Link href="/admin/supply-demand">← Supply &amp; Demand</Link></p>
      <h1 data-slot-heading="" data-jobs={v.jobs} data-workers={v.workers}>{slotHeading(country || "unknown", category || "—", v.jobs, v.workers)}</h1>
      <details className="muted" style={{ fontSize: 13 }}><summary>How the match score works</summary><ul>{SCORE_TEXT.map((t) => <li key={t}>{t}</li>)}</ul></details>
      <div className="slot">
        <section className="panel" data-slot-jobs="">
          <h2 style={{ margin: 0 }}>{SLOT.jobs} ({v.jobs})</h2>
          <div className="slot-co-head" aria-hidden="true"><span>Company</span><span>Jobs</span><span>Newest job</span></div>
          {v.companies.map((c, i) => (
            <div key={c.company} className="slot-co" data-company={c.company} data-company-jobs={c.jobs.length}>
              <div className="slot-co-row">
                <strong>{c.company}</strong>
                <span>{c.jobs.length}</span>
                <span>{day(c.newest)}</span>
              </div>
              <div className="slot-contact"><span className="muted">{SLOT.contact}</span><ContactButtons href={mailto(c.msg)} text={c.msg.body} label={`company:${c.company}`} emailLabel={SLOT.emailCompany} /></div>
              <details open={i === 0}>
              <summary>Show the {c.jobs.length} {c.jobs.length === 1 ? "job" : "jobs"}</summary>
              <table>
                <thead><tr><th>Title</th><th>City</th><th>First seen</th><th>{SLOT.whoFit}</th></tr></thead>
                <tbody>
                  {c.jobs.map((j) => (
                    <tr key={j.d.key}>
                      <td><Link href={`/admin/match/${j.d.key}`}>{j.d.title}</Link>{j.d.kind === "job" ? <span className="chip" style={{ marginLeft: 6 }}>Zesty job</span> : null}</td>
                      <td>{j.city}</td>
                      <td>{day(j.d.firstSeenAt)}</td>
                      <td data-fit={j.fit.length}>{j.fit.length ? <Link href={`/admin/match/${j.d.key}`}>{j.fit.length}</Link> : 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </details>
            </div>
          ))}
          {v.companies.length === 0 ? <p className="muted">No open jobs in this row.</p> : null}
        </section>
        <section className="panel" data-slot-workers="">
          <h2 style={{ margin: 0 }}>{SLOT.workers} ({v.workers})</h2>
          <table>
            <thead><tr><th>Name or handle</th><th>Skills · experience</th><th>Best match score</th><th>Top 3 matching jobs</th></tr></thead>
            <tbody>
              {v.workerRows.slice(0, 300).map(({ w, best, top }) => (
                <tr key={w.key}>
                  <td><Link href={`/admin/workers/${w.key}`}><strong>{w.name}</strong></Link><div className="muted" style={{ fontSize: 12 }}>{SOURCE_LABEL[w.source]} · <span className="chip">{WORKER_STATUS_LABEL[w.status]}</span></div></td>
                  <td>{w.skills.slice(0, 8).join(", ") || "—"}<div className="muted" style={{ fontSize: 12 }}>{w.experience || "experience not given"}</div></td>
                  <td data-score={best}><strong>{best}</strong></td>
                  <td>{top.length ? <ol style={{ margin: 0, paddingLeft: 18 }}>{top.map((t) => <li key={t.key}><Link href={`/admin/match/${t.key}`}>{t.title}</Link> — {t.company}, {t.city} ({t.score})</li>)}</ol> : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {v.workers === 0 ? <p className="muted">No workers in this row yet.</p> : null}
          {v.workers > 300 ? <p className="muted">First 300 of {v.workers}.</p> : null}
        </section>
      </div>
    </AdminShell>
  );
}
