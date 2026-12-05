// The per-company health line (spec §4.6): when it was last fetched and whether it worked. A broken link reads as BROKEN with
// the reason, never as "0 jobs"; an empty board reads as empty, with a hint to check the link.
import type { Company } from "@prisma/client";
import { PAUSED } from "@/lib/supply/text-rr435";

export type HealthTone = "ok" | "warn" | "bad" | "idle";

const fmt = (d: Date) => d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" }) + " PKT";

export function healthLine(c: Pick<Company, "ats" | "lastFetchAt" | "lastFetchHealth" | "lastFetchDetail" | "consecutiveFailures" | "nextFetchAfter"> & { pausedAt?: Date | null }): { tone: HealthTone; text: string } {
  if (c.ats === "MANUAL") return { tone: "idle", text: "No public board — leads are added by hand" };
  if (c.lastFetchHealth === "NEVER" || !c.lastFetchAt) return { tone: "idle", text: "Not fetched yet — the next daily run (or «Fetch now») reads it" };
  const when = fmt(c.lastFetchAt);
  // RR-435: broken on 3 daily runs in a row → paused (kept, with its reason, tried again weekly)
  if (c.lastFetchHealth === "BROKEN" && c.pausedAt) {
    const again = c.nextFetchAfter ? ` · next try ${fmt(c.nextFetchAfter)}` : "";
    return { tone: "bad", text: `${PAUSED.toUpperCase()} — ${c.lastFetchDetail ?? "the board could not be read"} (${c.consecutiveFailures} daily runs failed in a row; kept, tried again weekly${again})` };
  }
  if (c.lastFetchHealth === "BROKEN") {
    const again = c.nextFetchAfter ? ` · next try ${fmt(c.nextFetchAfter)}` : " · tried again on the next run";
    return { tone: "bad", text: `BROKEN — ${c.lastFetchDetail ?? "the board could not be read"} (${when}; ${c.consecutiveFailures} failed in a row${again})` };
  }
  if (c.lastFetchHealth === "EMPTY") return { tone: "warn", text: `Board empty — ${c.lastFetchDetail ?? "no open jobs"} (${when})` };
  return { tone: "ok", text: `Working — ${c.lastFetchDetail ?? "jobs read"} (${when})` };
}
