// All tracked openings, with the spec §4.4 filters: IT roles (the editable keyword list), country, remote, company status.
import Link from "next/link";
import type { Prisma, SalesStatus } from "@prisma/client";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { CATEGORIES, categoryOf } from "@/lib/radar/category";
import { itMatcher } from "@/lib/radar/keywords";
import { getItKeywords } from "@/lib/radar/settings";
import { contactCompanyAction, employerConfirmedAction } from "../_actions/radar";
import { AdminShell, Flash, one, pkt, pktDay, STATUS_LABEL, type SP } from "../_ui";

const STATUSES = ["PROSPECT", "CONTACTED", "CLIENT", "NOT_NOW"] as const;

export default async function Openings({ searchParams }: { searchParams: SP }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const country = one(sp.country).slice(0, 80);
  const remote = one(sp.remote);
  const status = one(sp.status) as SalesStatus | "";
  const state = one(sp.state) === "closed" ? "closed" : "open";
  const all = one(sp.all) === "1";
  const text = one(sp.q).slice(0, 100);
  const cat = (CATEGORIES as readonly string[]).includes(one(sp.cat)) ? one(sp.cat) : "";

  const where: Prisma.OpeningWhereInput = {
    closedAt: state === "open" ? null : { not: null },
    ...(remote === "yes" ? { remote: true } : remote === "no" ? { remote: false } : {}),
    ...(status && STATUSES.includes(status as never) ? { company: { status } } : {}),
    ...(country ? { OR: [{ country: { contains: country, mode: "insensitive" } }, { location: { contains: country, mode: "insensitive" } }, { company: { country: { contains: country, mode: "insensitive" } } }] } : {}),
    ...(text ? { title: { contains: text, mode: "insensitive" } } : {}),
  };
  const [rows, keywords] = await Promise.all([
    prisma.opening.findMany({ where, orderBy: { firstSeenAt: "desc" }, take: 2000, include: { company: { select: { id: true, name: true, status: true } } } }),
    getItKeywords(),
  ]);
  const isIT = itMatcher(keywords);
  // RR-432a: a chosen category (Content Pack §1, read from the title) replaces the IT-only default
  const shown = (cat ? rows.filter((o) => categoryOf(o.title) === cat) : all ? rows : rows.filter((o) => isIT(o.title))).slice(0, 500);
  const from = `/admin/openings?${new URLSearchParams(Object.entries({ country, remote, status, state, all: all ? "1" : "", q: text, cat }).filter(([, v]) => v)).toString()}`;

  return (
    <AdminShell name={me.name} active="/admin/openings">
      <h1>Openings</h1>
      <Flash msg={one(sp.msg).slice(0, 600)} />
      <form className="panel" method="get">
        <div className="grid2">
          <label>Title contains<input type="search" name="q" defaultValue={text} /></label>
          <label>Country<input type="text" name="country" defaultValue={country} placeholder="e.g. Germany, Pakistan" /></label>
          <label>Category<select name="cat" defaultValue={cat}><option value="">Any (IT roles unless ticked below)</option>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
          <label>Remote<select name="remote" defaultValue={remote}><option value="">Any</option><option value="yes">Remote only</option><option value="no">Not remote</option></select></label>
          <label>Company status<select name="status" defaultValue={status}><option value="">Any</option>{STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></label>
          <label>Openings<select name="state" defaultValue={state}><option value="open">Open now</option><option value="closed">Closed (gone from the board)</option></select></label>
          <label className="inline" style={{ alignSelf: "end" }}><input type="checkbox" name="all" value="1" defaultChecked={all} /> Show non-IT roles too</label>
        </div>
        <div className="row"><button type="submit">Filter</button><Link href="/admin/openings" className="b g">Clear</Link><span className="muted">{shown.length} shown{shown.length === 500 ? " (first 500)" : ""}</span></div>
      </form>
      <table>
        <thead><tr><th>Opening</th><th>Company</th><th>Seen</th><th></th></tr></thead>
        <tbody>
          {shown.map((o) => (
            <tr key={o.id}>
              <td>
                <strong>{o.url ? <a href={o.url} target="_blank" rel="noopener noreferrer nofollow">{o.title}</a> : o.title}</strong>
                <div className="muted" style={{ fontSize: 13 }}><span className="chip" data-category={categoryOf(o.title)}>{categoryOf(o.title)}</span> {[o.location, o.remote ? "Remote" : null, o.source === "MANUAL" ? "Manual lead" : null].filter(Boolean).join(" · ")}</div>
              </td>
              <td><Link href={`/admin/companies/${o.company.id}`}>{o.company.name}</Link><div><span className="chip">{STATUS_LABEL[o.company.status]}</span></div></td>
              <td style={{ fontSize: 13 }}>first {pkt(o.firstSeenAt)}<br />last {pkt(o.lastSeenAt)}{o.closedAt ? <><br />closed {pktDay(o.closedAt)}</> : null}{o.baseline ? <><br /><span className="muted">open when added</span></> : null}</td>
              <td>
                {!o.closedAt ? (
                  <div className="row">
                    <Link className="b g" href={`/admin/match/opening_${o.id}`}>Workers who fit</Link>
                    <form action={contactCompanyAction}><input type="hidden" name="openingId" value={o.id} /><input type="hidden" name="from" value={from} /><button className="g" type="submit">Contact company</button></form>
                    <form action={employerConfirmedAction}><input type="hidden" name="openingId" value={o.id} /><button className="v" type="submit">Employer confirmed</button></form>
                  </div>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </AdminShell>
  );
}
