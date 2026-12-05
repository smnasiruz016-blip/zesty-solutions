// RR-431 · LIVE ADAPTER PROOF against real public job boards (spec §3: "CC must confirm each endpoint live").
// Per provider: two well-known real boards (jobs read, IT jobs by the default keyword list), an unknown board name (must come
// back BROKEN / not found — or, for SmartRecruiters, EMPTY and flagged unverified), and a forced timeout (must come back
// BROKEN / timeout). Polite: one request per board, the Zesty Radar user-agent, run by hand once.
// Writes scripts/proof/adapters-live-result.txt (counts only).   npx tsx scripts/proof/adapters-live.mts
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { ADAPTERS } from "../../src/lib/radar/adapters.ts";
import { DEFAULT_IT_KEYWORDS, itMatcher } from "../../src/lib/radar/keywords.ts";
import { looksPersonal, safeSummary } from "../../src/lib/radar/summary.ts";
import type { BoardResult } from "../../src/lib/radar/types.ts";

const REAL: Record<keyof typeof ADAPTERS, [string, string][]> = {
  GREENHOUSE: [["Stripe", "stripe"], ["GitLab", "gitlab"]],
  LEVER: [["Palantir", "palantir"], ["Spotify", "spotify"]],
  LEVER_EU: [["Siteimprove", "siteimprove"], ["TomTom", "tomtom"]],
  ASHBY: [["OpenAI", "openai"], ["Linear", "linear"]],
  WORKABLE: [["Hugging Face", "huggingface"], ["Blueground", "blueground"]],
  SMARTRECRUITERS: [["Bosch Group", "BoschGroup"], ["SmartRecruiters", "smartrecruiters"]],
  // RR-434 · the seven new systems (boards confirmed live on 5 Dec 2026)
  MANATAL: [["Manatal", "manatal"]],
  RECRUITEE: [["bunq", "bunq"]],
  BREEZY: [["Zameen.com", "zameen"]],
  PERSONIO: [["Personio", "personio"]],
  BAMBOOHR: [["Konfío", "konfio"]],
  TEAMTAILOR: [["Tibber", "tibber"]],
  HIREHIVE: [["HireHive", "hirehive"]],
};
const UNKNOWN = "zz-no-such-board-rr431";
// BambooHR sends an unknown board to its home page (HTML): BROKEN as bad_answer, never "0 jobs"
const UNKNOWN_KIND: Partial<Record<keyof typeof ADAPTERS, string>> = { BAMBOOHR: "bad_answer" };
const isIT = itMatcher(DEFAULT_IT_KEYWORDS);
const show = (r: BoardResult) =>
  r.ok ? (r.jobs.length ? `OK ${r.jobs.length} jobs${r.partial ? ` (first ${r.jobs.length} of ${r.total})` : ""}` : `EMPTY${r.emptyIsUnverified ? " (unverified: this provider answers a wrong name the same way)" : ""}`) : `BROKEN ${r.kind}: ${r.detail}`;

const lines = [`RR-431/434 live adapter proof · ${new Date().toISOString()} · one board at a time (big boards page by page, with a pause)`];
let bad = 0;
for (const [ats, boards] of Object.entries(REAL) as [keyof typeof ADAPTERS, [string, string][]][]) {
  const a = ADAPTERS[ats];
  lines.push(`\n${a.label} — ${a.endpoint("{board}")}`);
  for (const [name, token] of boards) {
    const t = Date.now();
    const r = await a.fetchBoard(token);
    const ms = Date.now() - t;
    const good = r.ok && r.jobs.length > 0 && r.jobs.every((j) => j.externalId && j.title);
    const summaries = r.ok ? r.jobs.map((j) => safeSummary(j.descriptionText)).filter((s): s is string => !!s) : [];
    const personal = summaries.filter(looksPersonal).length;
    if (!good || personal) bad++;
    lines.push(`  ${good && !personal ? "PASS" : "FAIL"} ${name} («${token}»): ${show(r)}${r.ok ? `, ${r.jobs.filter((j) => isIT(j.title)).length} IT by the default keywords, ${r.jobs.filter((j) => j.remote).length} remote, ${summaries.length} summaries (${personal} with personal data)` : ""} · ${ms} ms`);
  }
  const u = await a.fetchBoard(UNKNOWN);
  const uGood = ats === "SMARTRECRUITERS" ? u.ok && u.jobs.length === 0 && u.emptyIsUnverified === true : !u.ok && u.kind === (UNKNOWN_KIND[ats] ?? "not_found");
  if (!uGood) bad++;
  lines.push(`  ${uGood ? "PASS" : "FAIL"} unknown board «${UNKNOWN}»: ${show(u)}`);
  const to = await a.fetchBoard(boards[0][1], { timeoutMs: 1 });
  const toGood = !to.ok && to.kind === "timeout";
  if (!toGood) bad++;
  lines.push(`  ${toGood ? "PASS" : "FAIL"} forced timeout (1 ms) on «${boards[0][1]}»: ${show(to)}`);
}
lines.push(`\n${bad ? `${bad} check(s) FAILED` : "all live checks PASS"} · empty boards and HTTP 500/429/non-JSON answers: tests/unit/adapters.test.mts (recorded shapes)`);
writeFileSync(join(import.meta.dirname, "adapters-live-result.txt"), lines.join("\n") + "\n");
console.log(lines.join("\n"));
process.exitCode = bad ? 1 : 0; // not process.exit(): on Windows it can abort while fetch connections close
