// RR-433 · "Live job market": aggregated counts only, straight from the database (never rounded up, never invented).
// Openings come from src/lib/public-worldwide.ts, worker numbers from src/lib/public-stats.ts (null below 25: not shown at all).
// No names, no personal data, no per-company numbers. RR-436: the logo's magenta/purple (no green); bars are plain HTML, so the
// section works at 430 px.
import type { MarketNumbers } from "@/lib/public-worldwide";
import type { WorkerNumbers } from "@/lib/public-stats";
import { css } from "@/lib/css";
import { LIVE } from "@/lib/supply/text";

const fmt = (n: number) => n.toLocaleString("en-US");

function Bars({ title, rows, color, label }: { title: string; rows: [string, number][]; color: string; label: string }) {
  const max = Math.max(1, ...rows.map(([, n]) => n));
  return (
    <div className="card" data-live={label} style={css("padding:20px;display:flex;flex-direction:column;gap:12px;min-width:0")}>
      <h3 style={css("margin:0;font-size:18px")}>{title}</h3>
      <ul style={css("margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:9px")}>
        {rows.map(([k, n], i) => (
          <li key={k} style={css("display:grid;grid-template-columns:minmax(0,9.5em) 1fr auto;gap:10px;align-items:center;font-size:14px")}>
            <span style={css("overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--ink2)")} title={k}>{k}</span>
            <span aria-hidden="true" style={css("height:12px;background:#F4ECFA;border-radius:6px;overflow:hidden")}><span className="livebar" style={{ display: "block", height: "100%", width: `${Math.max(3, (n / max) * 100)}%`, background: color, borderRadius: 6, animationDelay: `${i * 0.06}s` }} /></span>
            <strong style={css("font-variant-numeric:tabular-nums")}>{fmt(n)}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function LiveMarket({ market, workers, full = false }: { market: MarketNumbers | null; workers: WorkerNumbers | null; full?: boolean }) {
  const Heading = full ? "h1" : "h2"; // the full page needs its own main heading; on the home page this is one section
  return (
    <section id="live" aria-labelledby="live-h" data-live-market="" className="wrap sec" style={css("padding-top:64px;padding-bottom:24px;display:flex;flex-direction:column;gap:22px")}>
      <div style={css("display:flex;flex-direction:column;gap:8px")}>
        <span className="pill" style={css("align-self:flex-start")}><span className="livedot" aria-hidden="true" />Live</span>
        <Heading id="live-h" className="h2">{LIVE.heading}</Heading>
        <p style={css("margin:0;color:var(--muted);font-size:16px")}>{LIVE.note}</p>
      </div>
      {market ? (
        <>
          <div style={css("display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px")}>
            <div className="card" style={css("padding:20px;background:linear-gradient(135deg,#C717A2,#4D0B6F);border:0;color:#FFFFFF")}><span style={css("font-size:14px;color:#FFFFFF")}>Openings tracked today</span><p className="disp" data-live-number="openings" style={css("margin:4px 0 0;font-size:40px;font-weight:700")}>{fmt(market.openings)}</p></div>
            <div className="card" style={css("padding:20px;background:#FCEFF9;border-color:#F3D3EC")}><span style={css("font-size:14px;color:#4D0B6F")}>New openings this week</span><p className="disp" data-live-number="new-week" style={css("margin:4px 0 0;font-size:40px;font-weight:700;color:#4D0B6F")}>{fmt(market.newThisWeek)}</p></div>
            {workers ? <div className="card" style={css("padding:20px")}><span style={css("font-size:14px;color:var(--muted)")}>Candidates registered with us</span><p className="disp" data-live-number="workers" style={css("margin:4px 0 0;font-size:40px;font-weight:700;color:var(--purple)")}>{fmt(workers.total)}</p></div> : null}
          </div>
          <div style={css("display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px")}>
            <Bars title="Openings by country (top 10)" rows={market.byCountry} color="#C717A2" label="openings-country" />
            <Bars title="Openings by category" rows={full ? market.byCategory : market.byCategory.slice(0, 6)} color="#4D0B6F" label="openings-category" />
            {workers ? <Bars title="Candidates by country" rows={workers.byCountry} color="#8E1289" label="workers-country" /> : null}
            {workers ? <Bars title="Candidates by category" rows={workers.byCategory} color="#6B2A8F" label="workers-category" /> : null}
          </div>
        </>
      ) : (
        <p style={css("margin:0;color:var(--muted)")}>The numbers are not available right now.</p>
      )}
      {!full ? <a href="/live-job-market" className="btn btn-ghost" style={css("align-self:flex-start")}>See the full numbers →</a> : null}
    </section>
  );
}
