// RR-434 · "Call first": the companies to call first, ranked by three signals, each shown (src/lib/supply/call-first.ts):
// hard to fill (openings still open 30+ days after we first saw them), hiring burst (5+ new openings in the last 7 days), and fits
// our supply (openings where we already have matching workers). Each row links to the company's openings and has the existing
// contact buttons (the RR-433 company text for its best-fitting opening). Nothing is sent.
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { categoryOf } from "@/lib/radar/category";
import { openingCountry } from "@/lib/radar/country-name";
import { BURST_DAYS, BURST_MIN, callFirst, HARD_DAYS } from "@/lib/supply/call-first";
import { mailto, toCompany } from "@/lib/supply/contact";
import { fitsJob } from "@/lib/supply/score";
import { openWhere } from "@/lib/radar/open";
import { CALL_FIRST } from "@/lib/supply/text-rr434";
import { listWorkers } from "@/lib/supply/workers";
import { ContactButtons } from "../_contact";
import { AdminShell, STATUS_LABEL } from "../_ui";

export default async function CallFirst() {
  const me = await requireAdmin();
  const now = new Date();
  const [openings, workers] = await Promise.all([
    prisma.opening.findMany({
      where: { ...openWhere(now), company: { active: true } }, // RR-435: open = src/lib/radar/open.ts
      select: { id: true, title: true, location: true, country: true, remote: true, firstSeenAt: true, baseline: true, companyId: true, company: { select: { name: true, country: true, status: true } } },
    }),
    listWorkers(),
  ]);
  const scored = openings.map((o) => {
    const country = openingCountry({ country: o.country, location: o.location, remote: o.remote, companyCountry: o.company.country });
    const d = { title: o.title, category: categoryOf(o.title), country, remote: o.remote };
    const fitting = workers.filter((w) => fitsJob(w, d)).length; // RR-435: score 60+
    return { o, fitting, d: { title: o.title, company: o.company.name, location: o.location ?? (o.remote ? "Remote" : country) } };
  });
  const rows = callFirst(scored.map((x) => ({ companyId: x.o.companyId, firstSeenAt: x.o.firstSeenAt, baseline: x.o.baseline, fitting: x.fitting })), now);
  const byCompany = new Map<string, typeof scored>();
  for (const x of scored) { const l = byCompany.get(x.o.companyId) ?? []; l.push(x); byCompany.set(x.o.companyId, l); }
  return (
    <AdminShell name={me.name} active="/admin/call-first">
      <h1>{CALL_FIRST.title}</h1>
      <div className="panel">
        <strong>How the list is ranked</strong>
        <ul style={{ margin: "6px 0 0" }}>
          <li><span className="chip sig">{CALL_FIRST.hardToFill}</span> openings still open {HARD_DAYS} days or more after we first saw them.</li>
          <li><span className="chip sig">{CALL_FIRST.burst}</span> {BURST_MIN} or more new openings in the last {BURST_DAYS} days.</li>
          <li><span className="chip sig">{CALL_FIRST.fits}</span> openings where we already have at least one matching worker.</li>
          <li>More signals first; then more openings that fit our supply, the bigger burst, and more hard-to-fill openings.</li>
        </ul>
      </div>
      <p className="muted" style={{ margin: 0 }}>{rows.length} companies with at least one signal.</p>
      <div style={{ overflowX: "auto" }}>
        <table data-call-first="">
          <thead><tr><th>Company</th><th>Signals</th><th>{CALL_FIRST.hardToFill}</th><th>{CALL_FIRST.burst}</th><th>{CALL_FIRST.fits}</th><th>Open</th><th></th></tr></thead>
          <tbody>
            {rows.slice(0, 200).map((r) => {
              const list = byCompany.get(r.companyId) ?? [];
              const c = list[0]?.o.company;
              const best = [...list].sort((a, b) => b.fitting - a.fitting)[0];
              const m = best ? toCompany(best.d, best.fitting) : null;
              return (
                <tr key={r.companyId} data-company={r.companyId}>
                  <td><strong><Link href={`/admin/companies/${r.companyId}`}>{c?.name}</Link></strong><div className="muted" style={{ fontSize: 12 }}>{c ? STATUS_LABEL[c.status] : ""}</div></td>
                  <td><span className="signals">{r.signals.map((s) => <span key={s} className="chip sig">{s === "hard" ? CALL_FIRST.hardToFill : s === "burst" ? CALL_FIRST.burst : CALL_FIRST.fits}</span>)}</span></td>
                  <td>{r.hardToFill}</td>
                  <td>{r.burst}</td>
                  <td>{r.fits}</td>
                  <td><Link href={`/admin/companies/${r.companyId}#openings`}>{r.open} openings</Link></td>
                  <td>{m ? <ContactButtons href={mailto(m)} text={m.body} label={r.companyId} /> : null}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
