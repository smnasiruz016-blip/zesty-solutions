// RR-433 · Supply & Demand: country × category, openings (radar + Zesty jobs) next to workers; the cells where demand is high
// and supply is low are highlighted. Choosing a cell lists its openings with the number of workers who fit each, and the
// contact buttons for the company. The matching rules are explained on the page (src/lib/supply/match.ts RULES_TEXT).
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { CATEGORIES } from "@/lib/forms-text";
import { mailto, toCompany } from "@/lib/supply/contact";
import { fits, isGap, RULES_TEXT, supplyDemand } from "@/lib/supply/match";
import { SCORE_TEXT } from "@/lib/supply/score";
import { LICENCE_NOTE } from "@/lib/supply/text";
import { listDemand, listWorkers } from "@/lib/supply/workers";
import { ContactButtons } from "../_contact";
import { AdminShell, one, type SP } from "../_ui";

export default async function SupplyDemand({ searchParams }: { searchParams: SP }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const [demand, workers] = await Promise.all([listDemand(), listWorkers()]);
  const cells = supplyDemand(demand, workers);
  const category = (CATEGORIES as readonly string[]).includes(one(sp.category)) ? one(sp.category) : "";
  const gapsOnly = one(sp.gaps) === "1";
  const shown = cells.filter((c) => (!category || c.category === category) && (!gapsOnly || isGap(c.openings, c.workers)));
  const country = one(sp.country).slice(0, 80), cellCat = one(sp.cell).slice(0, 60);
  const inCell = country && cellCat ? demand.filter((d) => (d.country || "unknown") === country && d.category === cellCat) : [];
  const q = (o: Record<string, string>) => `/admin/supply-demand?${new URLSearchParams(Object.entries({ category, gaps: gapsOnly ? "1" : "", ...o }).filter(([, x]) => x)).toString()}`;
  return (
    <AdminShell name={me.name} active="/admin/supply-demand">
      <h1>Supply &amp; Demand</h1>
      <p className="panel" data-licence-note="" style={{ margin: 0, borderLeft: "5px solid #6D28D9" }}>{LICENCE_NOTE}</p>
      <div className="panel">
        <strong>How matching works</strong>
        <ul style={{ margin: "6px 0 0" }}>{[...RULES_TEXT, ...SCORE_TEXT].map((r) => <li key={r}>{r}</li>)}</ul>
      </div>
      <p className="muted" style={{ margin: 0 }}>{demand.length} openings ({demand.filter((d) => d.kind === "job").length} Zesty jobs) · {workers.length} workers · {cells.filter((c) => isGap(c.openings, c.workers)).length} high-demand, low-supply cells.</p>
      <form className="panel filters" method="get">
        <label>Category<select name="category" defaultValue={category}><option value="">All</option>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
        <label className="inline"><input type="checkbox" name="gaps" value="1" defaultChecked={gapsOnly} /> High demand, low supply only</label>
        <div className="filter-buttons"><button className="z" type="submit">Filter</button><Link className="b g" href="/admin/supply-demand">Clear</Link></div>
      </form>
      {inCell.length ? (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>{country} · {cellCat} — {inCell.length} openings</h2>
          <table>
            <thead><tr><th>Opening</th><th>Company</th><th>Workers who fit</th><th>Company</th></tr></thead>
            <tbody>
              {inCell.slice(0, 100).map((d) => {
                const n = workers.filter((w) => fits(w, d)).length;
                const m = toCompany(d, n);
                return (
                  <tr key={d.key}>
                    <td><Link href={`/admin/match/${d.key}`}>{d.title}</Link><div className="muted" style={{ fontSize: 12 }}>{d.kind === "job" ? "Zesty job" : "Radar"}{d.remote ? " · Remote" : ""}</div></td>
                    <td>{d.company}</td>
                    <td>{n}</td>
                    <td><ContactButtons href={mailto(m)} text={m.body} label={d.key} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {inCell.length > 100 ? <p className="muted">First 100 of {inCell.length}.</p> : null}
        </div>
      ) : null}
      <table data-supply-demand="">
        <thead><tr><th>Country</th><th>Category</th><th>Openings</th><th>Workers</th><th></th></tr></thead>
        <tbody>
          {shown.slice(0, 400).map((c) => {
            const gap = isGap(c.openings, c.workers);
            return (
              <tr key={`${c.country}-${c.category}`} data-gap={gap ? "1" : undefined} style={gap ? { background: "#FDECEA" } : undefined}>
                <td>{c.country}</td>
                <td>{c.category}</td>
                <td><strong>{c.openings}</strong></td>
                <td>{c.workers}</td>
                <td>{gap ? <span className="chip" style={{ background: "#FDECEA", color: "#8A2A1E" }}>High demand, low supply</span> : null} {c.openings ? <Link href={q({ country: c.country, cell: c.category })}>openings</Link> : null}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {shown.length > 400 ? <p className="muted">First 400 of {shown.length}.</p> : null}
    </AdminShell>
  );
}
