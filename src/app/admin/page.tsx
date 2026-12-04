import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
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
      <div className="panel">
        <h2>Daily fetch</h2>
        <p className="muted" style={{ margin: 0 }}>
          The radar reads every company&apos;s public job board once a day (about 09:00 Pakistan time), one request per company.{" "}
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
