// RR-434 · TEXT GATE: every new text of this round that the owner's command gives is printed WORD FOR WORD (docs/rr-434-command.md,
// a copy of C:\Projects\_handoffs\RR-434_zesty_radar_supply_plus.md). Fails when:
//   - a constant in src/lib/supply/text-rr434.ts is not found in the command exactly (the anonymous card's five lines and its
//     buttons; Import workers, its columns, the template button, Import, Save and the note above the button; the referral line
//     and its two buttons; Call first and its three signals; Mark contacted, Follow up, Will be deleted soon; the weekly words);
//   - a page types its own copy of one of these texts instead of printing the constant, or a place the command names does not
//     print it (the card on the worker pages, the note on the Import page, the referral line on the Apply success screen and
//     on every Zesty job page, ...).
//   tsx scripts/gates/rr434-text-gate.mts
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { ANON, ANON_CARD_LINES, CALL_FIRST, FOLLOW, IMPORT, REFERRAL, WEEKLY } from "../../src/lib/supply/text-rr434.ts";

const ROOT = join(import.meta.dirname, "..", "..");
const read = (r: string) => readFileSync(join(ROOT, r), "utf8").replace(/\r\n/g, "\n");
const cmd = read("docs/rr-434-command.md");
const v: string[] = [];
let checked = 0;
const has = (what: string, needle: string) => { checked++; if (!cmd.includes(needle)) v.push(`${what}: «${needle.slice(0, 90)}» is not in the command word for word`); };

const HANDOFF = "C:\\Projects\\_handoffs\\RR-434_zesty_radar_supply_plus.md";
if (existsSync(HANDOFF)) { checked++; if (readFileSync(HANDOFF, "utf8").replace(/\r\n/g, "\n") !== cmd) v.push("docs/rr-434-command.md differs from the owner's command file"); }

// the card: the five lines, in order, as the command quotes them
has("anonymous card", `"${ANON_CARD_LINES[0]}\n${ANON_CARD_LINES.slice(1).map((l) => `     ${l}`).join("\n")}"`);
has("card button", `On every worker: "${ANON.make}".`);
has("card buttons", `Buttons: "${ANON.copy}" and "${ANON.useInEmail}"`);
has("Import workers", `"${IMPORT.title}" accepts Excel (.xlsx) and CSV.`);
has("import columns", `the file's columns to: ${IMPORT.columns.join(" · ")}.`);
has("Import button", `until the user presses "${IMPORT.importButton}".`);
has("template", `"${IMPORT.template}" gives an .xlsx`);
has("Save", `presses "${IMPORT.save}".`);
has("import note", `Above the button, word for word: "${IMPORT.note}"`);
has("referral", `word for word: "${REFERRAL.line}" with "${REFERRAL.copy}" and "${REFERRAL.whatsapp}"`);
has("Call first", `"${CALL_FIRST.title}" list (admin)`);
has("signals", `(a) ${CALL_FIRST.hardToFill} — openings still open after 30 days; (b) ${CALL_FIRST.burst} — 5 or more new openings in the last 7 days; (c) ${CALL_FIRST.fits} — openings`);
has("Mark contacted", `a one-click "${FOLLOW.markContacted}" button`);
has("Follow up", `A "${FOLLOW.followUp}" list`);
has("Will be deleted soon", `A "${FOLLOW.deletedSoon}" list`);
has("weekly summary", `on Overview: ${WEEKLY.join(", ")} (last 7 days)`);

// the places the command names print the constants
const USES: [string, string[]][] = [
  ["src/lib/supply/anon.ts", ["ANON_CARD_LINES"]],
  ["src/app/admin/_anon.tsx", ["ANON.make", "ANON.copy", "ANON.useInEmail"]],
  ["src/app/admin/workers/page.tsx", ["<AnonCard", "<MarkContacted"]],
  ["src/app/admin/workers/[key]/page.tsx", ["<AnonCard", "<MarkContacted"]],
  ["src/app/admin/_mark.tsx", ["FOLLOW.markContacted"]],
  ["src/app/admin/import/page.tsx", ["IMPORT.title"]],
  ["src/app/admin/import/ImportClient.tsx", ["IMPORT.template", "IMPORT.importButton", "IMPORT.save", "IMPORT.note", "IMPORT.columns"]],
  ["src/components/site/ReferralLine.tsx", ["REFERRAL.line", "REFERRAL.copy", "REFERRAL.whatsapp", "https://wa.me/?text="]],
  ["src/app/apply/ApplyForm.tsx", ["<ReferralLine"]],
  ["src/app/apply/page.tsx", ["<ReferralLine"]],
  ["src/app/admin/call-first/page.tsx", ["CALL_FIRST.title", "CALL_FIRST.hardToFill", "CALL_FIRST.burst", "CALL_FIRST.fits"]],
  ["src/app/admin/follow-up/page.tsx", ["FOLLOW.followUp", "FOLLOW.deletedSoon"]],
  ["src/app/admin/page.tsx", ["WEEKLY.map"]],
];
for (const [f, consts] of USES) for (const c of consts) { checked++; if (!read(f).includes(c)) v.push(`${f}: does not print ${c} (src/lib/supply/text-rr434.ts)`); }

// the note sits right above the Import button
checked++;
const ic = read("src/app/admin/import/ImportClient.tsx");
const note = ic.indexOf("{IMPORT.note}"), btn = ic.indexOf("IMPORT.importButton}");
if (note < 0 || btn < 0 || note > btn) v.push("src/app/admin/import/ImportClient.tsx: the note must come above the Import button");

// nobody types their own copy
const TEXTS = [...ANON_CARD_LINES, IMPORT.note, REFERRAL.line];
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|mts)$/.test(f) ? [p] : []; });
for (const p of walk(join(ROOT, "src"))) {
  const r = relative(ROOT, p).split("\\").join("/");
  if (r === "src/lib/supply/text-rr434.ts") continue;
  const s = readFileSync(p, "utf8");
  for (const t of TEXTS) { const k = t.replace(/\[[^\]]*\]/g, "").slice(0, 30); if (k.trim().length > 12 && s.includes(k)) v.push(`${r}: types an RR-434 text itself («${k}…») — print the constant from src/lib/supply/text-rr434.ts`); }
}

if (v.length) {
  console.error(`\n✗ RR-434 TEXT GATE FAILED — ${v.length} problem(s) (docs/rr-434-command.md):\n`);
  for (const x of v) console.error(`  ${x}`);
  console.error("");
  process.exit(1);
}
console.log(`✓ RR-434 TEXT GATE: ${checked} checks — every new text matches the owner's command word for word, and the pages print the constants.`);
