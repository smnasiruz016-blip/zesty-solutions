// "New today" (spec §4.5): new IT openings grouped by company, each with "Contact company" and "Employer confirmed".
// "Since my last visit" uses the visit before this one. Openings already open when a company was added (its first fetch) are
// not new, so adding a big company does not flood the morning view.
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { itMatcher } from "@/lib/radar/keywords";
import { getItKeywords } from "@/lib/radar/settings";
import { contactCompanyAction, employerConfirmedAction, fetchNowAll } from "../_actions/radar";
import { AdminShell, Flash, Health, one, pkt, startOfTodayPkt, STATUS_LABEL, type SP } from "../_ui";

const VISIT_GAP_MS = 30 * 60_000;

export default async function NewToday({ searchParams }: { searchParams: SP }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const view = one(sp.view) === "since" ? "since" : "today";
  const showAll = one(sp.all) === "1";

  // remember the visit (a new visit = more than 30 minutes after the last one)
  const now = new Date();
  let prev = me.radarPrevVisitAt;
  if (!me.radarVisitAt || now.getTime() - me.radarVisitAt.getTime() > VISIT_GAP_MS) {
    prev = me.radarVisitAt;
    await prisma.adminUser.update({ where: { id: me.id }, data: { radarPrevVisitAt: me.radarVisitAt, radarVisitAt: now } });
  }
  const since = view === "since" && prev ? prev : startOfTodayPkt(now);

  const [rows, keywords] = await Promise.all([
    prisma.opening.findMany({
      where: { closedAt: null, baseline: false, firstSeenAt: { gte: since } },
      orderBy: [{ firstSeenAt: "desc" }],
      take: 1000,
      include: { company: { select: { id: true, name: true, status: true, country: true, ats: true, lastFetchAt: true, lastFetchHealth: true, lastFetchDetail: true, consecutiveFailures: true, nextFetchAfter: true, pausedAt: true } } },
    }),
    getItKeywords(),
  ]);
  const isIT = itMatcher(keywords);
  const shown = showAll ? rows : rows.filter((o) => isIT(o.title));
  const groups = new Map<string, typeof shown>();
  for (const o of shown) groups.set(o.companyId, [...(groups.get(o.companyId) ?? []), o]);

  const q = (v: string, a: boolean) => `/admin/radar?view=${v}${a ? "&all=1" : ""}`;
  const from = q(view, showAll);
  return (
    <AdminShell name={me.name} active="/admin/radar">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>{view === "since" ? "New since my last visit" : "New today"}</h1>
        <form action={fetchNowAll}><input type="hidden" name="from" value={from} /><button className="z" type="submit">Fetch now</button></form>
      </div>
      <Flash msg={one(sp.msg).slice(0, 600)} />
      <div className="row">
        <Link className={`b ${view === "today" ? "" : "g"}`} href={q("today", showAll)}>Today</Link>
        <Link className={`b ${view === "since" ? "" : "g"}`} href={q("since", showAll)}>Since my last visit{prev ? ` (${pkt(prev)})` : ""}</Link>
        <Link className="b g" href={q(view, !showAll)}>{showAll ? "IT roles only" : "Show all roles"}</Link>
        <span className="muted">{shown.length} {showAll ? "openings" : "IT openings"} at {groups.size} companies{!showAll && rows.length > shown.length ? ` (${rows.length - shown.length} non-IT hidden)` : ""}</span>
      </div>
      {groups.size === 0 ? (
        <p className="panel muted">Nothing new {view === "since" ? "since your last visit" : "today"} yet. The radar reads the boards once a day; a broken board shows on the Companies page.</p>
      ) : (
        [...groups.values()].map((list) => {
          const c = list[0].company;
          return (
            <section key={c.id} className="co" data-company={c.id}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <h2><Link href={`/admin/companies/${c.id}`}>{c.name}</Link></h2>
                <span className="row"><span className="chip">{STATUS_LABEL[c.status]}</span>{c.country ? <span className="chip">{c.country}</span> : null}<Health c={c} /></span>
              </div>
              {list.map((o) => (
                <div key={o.id} className="op" data-opening={o.id}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0, flex: "1 1 320px" }}>
                    <strong>{o.url ? <a href={o.url} target="_blank" rel="noopener noreferrer nofollow">{o.title}</a> : o.title}</strong>
                    <span className="muted" style={{ fontSize: 13 }}>
                      {[o.location, o.remote ? "Remote" : null, o.source === "MANUAL" ? `Manual lead${o.sourceNote ? `: ${o.sourceNote}` : ""}` : null].filter(Boolean).join(" · ")} · first seen {pkt(o.firstSeenAt)}
                    </span>
                    {o.summary ? <span style={{ fontSize: 13 }}>{o.summary}</span> : null}
                  </div>
                  <div className="row">
                    <form action={contactCompanyAction}><input type="hidden" name="openingId" value={o.id} /><input type="hidden" name="from" value={from} /><button className="g" type="submit">Contact company</button></form>
                    <form action={employerConfirmedAction}><input type="hidden" name="openingId" value={o.id} /><button className="v" type="submit">Employer confirmed</button></form>
                  </div>
                </div>
              ))}
            </section>
          );
        })
      )}
    </AdminShell>
  );
}
