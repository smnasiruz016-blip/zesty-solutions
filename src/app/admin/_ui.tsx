import Link from "next/link";
import type { Company } from "@prisma/client";
import { healthLine } from "@/lib/radar/health";
import { CALL_FIRST, FOLLOW, IMPORT } from "@/lib/supply/text-rr434";
import { logout } from "./_actions/public-auth";

export function Flash({ msg, error }: { msg?: string; error?: string }) {
  return (
    <>
      {msg ? <p className="msg" role="status">{msg}</p> : null}
      {error ? <p className="err" role="alert">{error}</p> : null}
    </>
  );
}

export function Health({ c }: { c: Pick<Company, "ats" | "lastFetchAt" | "lastFetchHealth" | "lastFetchDetail" | "consecutiveFailures" | "nextFetchAfter"> & { pausedAt?: Date | null } }) {
  const h = healthLine(c);
  return <span className={`health ${h.tone}`} data-health={c.lastFetchHealth}>{h.text}</span>;
}

export const STATUS_LABEL = { PROSPECT: "Prospect", CONTACTED: "Contacted", CLIENT: "Client", NOT_NOW: "Not now" } as const;

const NAV = [
  ["/admin", "Overview"],
  ["/admin/radar", "New today"],
  ["/admin/applications", "Applications"],
  ["/admin/requests", "Requests"],
  ["/admin/workers", "Workers"],
  ["/admin/supply-demand", "Supply & Demand"],
  ["/admin/call-first", CALL_FIRST.title],
  ["/admin/follow-up", FOLLOW.followUp],
  ["/admin/import", IMPORT.title],
  ["/admin/openings", "Openings"],
  ["/admin/companies", "Companies"],
  ["/admin/leads", "Manual leads"],
  ["/admin/jobs", "Jobs"],
  ["/admin/linkedin-post", "LinkedIn post"], // RR-436
  ["/admin/runs", "Fetch log"],
  ["/admin/settings", "IT keywords"],
  ["/admin/team", "Team"],
] as const;

export function AdminShell({ name, active, children }: { name: string; active: string; children: React.ReactNode }) {
  return (
    <>
      <header className="adm-top">
        <div className="wrap">
          <Link href="/admin" className="adm-brand">Zesty <span>Radar</span></Link>
          <nav className="adm-nav" aria-label="Admin">
            {NAV.map(([href, label]) => (
              <Link key={href} href={href} aria-current={active === href ? "page" : undefined}>{label}</Link>
            ))}
            <form action={logout} style={{ display: "inline" }}>
              <button className="g" type="submit" title={`Signed in as ${name}`}>Sign out</button>
            </form>
          </nav>
        </div>
      </header>
      <main className="wrap adm-main">{children}</main>
    </>
  );
}

/** a short date in Pakistan time */
export const pkt = (d: Date | null | undefined) =>
  d ? d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" }) : "—";
export const pktDay = (d: Date | null | undefined) => (d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" }) : "—");

/** the start of today in Pakistan (PKT = UTC+5, no daylight saving) */
export function startOfTodayPkt(now = new Date()): Date {
  const pk = new Date(now.getTime() + 5 * 3_600_000);
  pk.setUTCHours(0, 0, 0, 0);
  return new Date(pk.getTime() - 5 * 3_600_000);
}

export type SP = Promise<Record<string, string | string[] | undefined>>;
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
