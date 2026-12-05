import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { WEEKLY } from "@/lib/supply/text-rr434";
import { weekAgo } from "@/lib/supply/follow-up";
import { fetchNowAll } from "./_actions/radar";
import { AdminShell, Flash, one, pkt, startOfTodayPkt, type SP } from "./_ui";

export default async function Overview({ searchParams }: { searchParams: SP }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const since = startOfTodayPkt();
  const [companies, broken, newToday, open, drafts, published, lastRun] = await Promise.all([
    prisma.company.count({ where: { active: true } }),
    prisma.company.count({ where: { active: true, lastFetchHealth: "BROKEN" } }),
    prisma.opening.count({ where: { closedAt: null, baseline: false, firstSeenAt: { gte: since } } }),
    prisma.opening.count({ where: { closedAt: null } }),
    prisma.job.count({ where: { status: "DRAFT" } }),
    prisma.job.count({ where: { status: "PUBLISHED" } }),
    prisma.fetchRun.findFirst({ orderBy: { startedAt: "desc" } }),
  ]);
  // RR-434 · the weekly summary (last 7 days), admin only; nothing is sent
  const wk = weekAgo();
  const since7 = { gte: wk };
  const weekly = await Promise.all([
    prisma.opening.count({ where: { baseline: false, firstSeenAt: since7 } }),
    Promise.all([prisma.application.count({ where: { createdAt: since7 } }), prisma.worker.count({ where: { createdAt: since7 } })]).then(([a, b]) => a + b),
    Promise.all([prisma.application.count({ where: { contactedAt: since7 } }), prisma.worker.count({ where: { contactedAt: since7 } }), prisma.company.count({ where: { contactedAt: since7 } })]).then(([a, b, c]) => a + b + c),
    Promise.all([prisma.application.count({ where: { repliedAt: since7 } }), prisma.worker.count({ where: { repliedAt: since7 } })]).then(([a, b]) => a + b),
    Promise.all([prisma.application.count({ where: { placedAt: since7 } }), prisma.worker.count({ where: { placedAt: since7 } })]).then(([a, b]) => a + b),
  ]);
  return (
    <AdminShell name={me.name} active="/admin">
      <h1>Good day, {me.name.split(" ")[0]}</h1>
      <Flash msg={one(sp.msg).slice(0, 600)} error={one(sp.denied) ? "Only the owner can do that." : undefined} />
      <div className="grid2">
        <Link href="/admin/radar" className="panel" style={{ textDecoration: "none", color: "inherit" }}><span className="muted">New openings today (all roles)</span><span className="stat">{newToday}</span></Link>
        <Link href="/admin/openings" className="panel" style={{ textDecoration: "none", color: "inherit" }}><span className="muted">Open openings tracked</span><span className="stat">{open}</span></Link>
        <Link href="/admin/companies" className="panel" style={{ textDecoration: "none", color: "inherit" }}><span className="muted">Companies followed · broken boards</span><span className="stat">{companies} · <span style={{ color: broken ? "#B42318" : "inherit" }}>{broken}</span></span></Link>
        <Link href="/admin/jobs" className="panel" style={{ textDecoration: "none", color: "inherit" }}><span className="muted">Jobs: drafts · published</span><span className="stat">{drafts} · {published}</span></Link>
      </div>
      <div className="panel" data-weekly="">
        <h2>Last 7 days</h2>
        <div className="row" style={{ gap: "10px 28px" }}>
          {WEEKLY.map((label, i) => <span key={label}><span className="stat">{weekly[i]}</span> <span className="muted">{label}</span></span>)}
        </div>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>Contacts made: workers and companies marked contacted. Replies and placements: workers whose status reached replied or placed. <Link href="/admin/follow-up">Follow up →</Link> · <Link href="/admin/call-first">Call first →</Link></p>
      </div>
      <div className="panel">
        <h2>Daily fetch</h2>
        <p className="muted" style={{ margin: 0 }}>
          The radar reads every company&apos;s public job board once a day (about 09:00 Pakistan time), one company at a time (a large board is read page by page, up to 1,000 openings).{" "}
          {lastRun ? <>Last run: {pkt(lastRun.startedAt)} ({lastRun.trigger === "CRON" ? "daily" : "by hand"}) — {lastRun.companies} boards, {lastRun.ok} with jobs, {lastRun.empty} empty, {lastRun.broken} broken, {lastRun.newOpenings} new.</> : "No run yet."}
        </p>
        <form action={fetchNowAll}>
          <input type="hidden" name="from" value="/admin" />
          <button className="z" type="submit">Fetch now</button>
        </form>
      </div>
    </AdminShell>
  );
}
