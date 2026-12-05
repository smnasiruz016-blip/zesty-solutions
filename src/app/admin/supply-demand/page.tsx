// RR-433/435 · Supply & Demand. RR-435 (the owner's view): at a glance, per category and per country, how many jobs are available
// and how many workers we have for them; one click ("View") opens the slot page with the jobs and the workers side by side.
//   1. the category summary for all countries together (src/lib/supply/match.ts categorySummary: its totals ARE the sums of the
//      country table), sorted by jobs, with a simple bar chart; each category opens the country table filtered to it;
//   2. the country × category table: Country · Category · Jobs available · Workers available · Status · View.
// Only open openings are counted (src/lib/radar/open.ts). Texts: src/lib/supply/text-rr435.ts.
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { CATEGORIES } from "@/lib/forms-text";
import { categorySummary, isGap, RULES_TEXT, supplyDemand } from "@/lib/supply/match";
import { SCORE_TEXT } from "@/lib/supply/score";
import { slotHref } from "@/lib/supply/slot-view";
import { LICENCE_NOTE } from "@/lib/supply/text";
import { COUNTRY_COLUMNS, COUNTRY_FILTER, STATUS, SUMMARY_COLUMNS } from "@/lib/supply/text-rr435";
import { listDemand, listWorkers } from "@/lib/supply/workers";
import { AdminShell, one, type SP } from "../_ui";

export default async function SupplyDemand({ searchParams }: { searchParams: SP }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const [demand, workers] = await Promise.all([listDemand(), listWorkers()]);
  const cells = supplyDemand(demand, workers);
  const summary = categorySummary(cells);
  const countries = [...new Set(cells.map((c) => c.country))].sort((a, b) => a.localeCompare(b));
  const category = (CATEGORIES as readonly string[]).includes(one(sp.category)) ? one(sp.category) : "";
  const country = countries.includes(one(sp.country)) ? one(sp.country) : "";
  const gapsOnly = one(sp.gaps) === "1";
  const shown = cells.filter((c) => (!category || c.category === category) && (!country || c.country === country) && (!gapsOnly || isGap(c.openings, c.workers)) && (c.openings || c.workers));
  const max = Math.max(1, ...summary.map((r) => Math.max(r.jobs, r.workers)));
  const pct = (n: number) => `${Math.max(n ? 0.5 : 0, (100 * n) / max).toFixed(1)}%`;
  return (
    <AdminShell name={me.name} active="/admin/supply-demand">
      <h1>Supply &amp; Demand</h1>
      <p className="panel" data-licence-note="" style={{ margin: 0, borderLeft: "5px solid #6D28D9" }}>{LICENCE_NOTE}</p>

      <div className="sd-summary" data-category-summary="">
        <table>
          <thead><tr>{SUMMARY_COLUMNS.map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {summary.map((r) => (
              <tr key={r.category} data-summary-row={r.category} data-jobs={r.jobs} data-workers={r.workers}>
                <td><Link href={`/admin/supply-demand?${new URLSearchParams({ category: r.category }).toString()}#country-table`}>{r.category}</Link></td>
                <td><strong>{r.jobs}</strong></td>
                <td>{r.workers}</td>
                <td>{r.gap === null ? <span className="muted">no workers</span> : r.gap}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="panel bars" aria-label="Jobs and workers per category">
          <div className="bar-key"><span><i className="bar-j" /> {SUMMARY_COLUMNS[1]}</span><span><i className="bar-w" /> {SUMMARY_COLUMNS[2]}</span></div>
          {summary.map((r) => (
            <div key={r.category} className="bar-row">
              <div className="bar-label">{r.category}</div>
              <div className="bar-track"><i className="bar-j" style={{ width: pct(r.jobs) }} /><span>{r.jobs}</span></div>
              <div className="bar-track"><i className="bar-w" style={{ width: pct(r.workers) }} /><span>{r.workers}</span></div>
            </div>
          ))}
        </div>
      </div>
      <p className="muted" style={{ margin: 0, fontSize: 13 }}>Workers open to remote work also appear in the Remote row of their category below, so that table&apos;s worker column can add up to more than these totals.</p>

      <details className="panel">
        <summary><strong>How matching works</strong></summary>
        <ul style={{ margin: "6px 0 0" }}>{[...RULES_TEXT.slice(2), ...SCORE_TEXT].map((r) => <li key={r}>{r}</li>)}</ul>
      </details>

      <form className="panel filters" method="get" id="country-table">
        <label>{COUNTRY_FILTER}<select name="country" defaultValue={country}><option value="">All</option>{countries.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
        <label>Category<select name="category" defaultValue={category}><option value="">All</option>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
        <label className="inline"><input type="checkbox" name="gaps" value="1" defaultChecked={gapsOnly} /> {STATUS.gap} only</label>
        <div className="filter-buttons"><button className="z" type="submit">Filter</button><Link className="b g" href="/admin/supply-demand">Clear</Link></div>
      </form>
      <table data-supply-demand="">
        <thead><tr>{COUNTRY_COLUMNS.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {shown.slice(0, 400).map((c) => {
            const gap = isGap(c.openings, c.workers);
            return (
              <tr key={`${c.country}-${c.category}`} data-gap={gap ? "1" : undefined} data-cell={`${c.country}|${c.category}`} data-jobs={c.openings} data-workers={c.workers} style={gap ? { background: "#FDECEA" } : undefined}>
                <td>{c.country}</td>
                <td>{c.category}</td>
                <td><strong>{c.openings}</strong></td>
                <td>{c.workers}</td>
                <td>{gap ? <span className="chip" style={{ background: "#FDECEA", color: "#8A2A1E" }}>{STATUS.gap}</span> : <span className="chip">{STATUS.balanced}</span>}</td>
                <td><Link href={slotHref(c.country, c.category)}>{COUNTRY_COLUMNS[5]}</Link></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {shown.length > 400 ? <p className="muted">First 400 of {shown.length}.</p> : null}
    </AdminShell>
  );
}
