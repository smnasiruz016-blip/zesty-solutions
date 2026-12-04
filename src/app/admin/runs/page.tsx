import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { USER_AGENT } from "@/lib/radar/http";
import { AdminShell, pkt } from "../_ui";

export default async function Runs() {
  const me = await requireAdmin();
  const runs = await prisma.fetchRun.findMany({ orderBy: { startedAt: "desc" }, take: 60 });
  return (
    <AdminShell name={me.name} active="/admin/runs">
      <h1>Fetch log</h1>
      <p className="muted" style={{ margin: 0 }}>Each run reads each due company&apos;s public board once, as «{USER_AGENT}», with a 20-second limit. A broken board waits 1, 3, then 7 days before the next try.</p>
      <table>
        <thead><tr><th>Started</th><th>How</th><th>Boards</th><th>With jobs</th><th>Empty</th><th>Broken</th><th>New</th><th>Closed</th><th>Note</th></tr></thead>
        <tbody>
          {runs.map((r) => (
            <tr key={r.id}>
              <td>{pkt(r.startedAt)}{!r.finishedAt ? " (running)" : ""}</td>
              <td>{r.trigger === "CRON" ? "Daily" : "By hand"}</td>
              <td>{r.companies}</td><td>{r.ok}</td><td>{r.empty}</td><td>{r.broken}</td><td>{r.newOpenings}</td><td>{r.closed}</td>
              <td className="muted">{r.note ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </AdminShell>
  );
}
