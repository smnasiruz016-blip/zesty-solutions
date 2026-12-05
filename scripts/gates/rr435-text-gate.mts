// RR-435 · TEXT GATE: every new text of this round that the owner's command gives is printed WORD FOR WORD (docs/rr-435-command.md,
// a copy of C:\Projects\_handoffs\RR-435_zesty_supply_demand_v2.md). Fails when:
//   - a constant in src/lib/supply/text-rr435.ts is not found in the command exactly (the summary's and the country table's
//     columns, the two status words, the Country filter, the slot heading line, its two sections, "Workers who fit",
//     "Email company" and "Copy for WhatsApp", the "Contact" column, "paused");
//   - a page types its own copy of one of these texts instead of printing the constant, or a place the command names does not
//     print it.
//   tsx scripts/gates/rr435-text-gate.mts
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { CONTACT } from "../../src/lib/supply/text.ts";
import { COUNTRY_COLUMNS, COUNTRY_FILTER, PAUSED, SLOT, SLOT_HEADING, STATUS, SUMMARY_COLUMNS, slotHeading } from "../../src/lib/supply/text-rr435.ts";

const ROOT = join(import.meta.dirname, "..", "..");
const read = (r: string) => readFileSync(join(ROOT, r), "utf8").replace(/\r\n/g, "\n");
const cmd = read("docs/rr-435-command.md");
const v: string[] = [];
let checked = 0;
const has = (what: string, needle: string) => { checked++; if (!cmd.includes(needle)) v.push(`${what}: «${needle.slice(0, 90)}» is not in the command word for word`); };

const HANDOFF = "C:\\Projects\\_handoffs\\RR-435_zesty_supply_demand_v2.md";
if (existsSync(HANDOFF)) { checked++; if (readFileSync(HANDOFF, "utf8").replace(/\r\n/g, "\n") !== cmd) v.push("docs/rr-435-command.md differs from the owner's command file"); }

has("summary columns", `A table for all countries together: ${SUMMARY_COLUMNS.join(" · ")}.`);
has("country table columns", `Columns: ${COUNTRY_COLUMNS.join(" · ")}.`);
has("status words", `Status reads "${STATUS.gap}" or "${STATUS.balanced}"`);
has("Country filter", `Optional filter "${COUNTRY_FILTER}" next to the existing "Category" filter.`);
has("slot heading", `Heading line: "${SLOT_HEADING}".`);
has("jobs section", `a) "${SLOT.jobs}" — grouped by company`);
has("workers section", `b) "${SLOT.workers}" — the workers in this slot`);
has("Workers who fit", `and "${SLOT.whoFit}" (point 4)`);
has("company buttons", `One "${SLOT.emailCompany}" and "${SLOT.whatsapp}" per company`);
has("Contact column", `the last column is "${SLOT.contact}", not "Company"`);
has("paused", `is set to "${PAUSED}" (kept, not deleted, shown in admin with its reason)`);
checked++;
if (SLOT.whatsapp !== CONTACT.whatsapp) v.push(`the company buttons print CONTACT.whatsapp («${CONTACT.whatsapp}»), which must equal «${SLOT.whatsapp}»`);
checked++;
if (slotHeading("United States", "Tech & IT", 12, 3) !== "United States · Tech & IT: 12 jobs available · 3 workers available") v.push("slotHeading() does not fill the heading line as the command writes it");

// the places the command names print the constants
const USES: [string, string[]][] = [
  ["src/app/admin/supply-demand/page.tsx", ["SUMMARY_COLUMNS.map", "COUNTRY_COLUMNS.map", "STATUS.gap", "STATUS.balanced", "COUNTRY_FILTER", "slotHref(", "categorySummary("]],
  ["src/app/admin/supply-demand/slot/page.tsx", ["slotHeading(", "SLOT.jobs", "SLOT.workers", "SLOT.whoFit", "emailLabel={SLOT.emailCompany}", "SLOT.contact", "<ContactButtons"]],
  ["src/app/admin/match/[key]/page.tsx", ["SLOT.whoFit", "workersWhoFit("]],
  ["src/lib/radar/health.ts", ["PAUSED"]],
];
for (const [f, consts] of USES) for (const c of consts) { checked++; if (!read(f).includes(c)) v.push(`${f}: does not print ${c} (src/lib/supply/text-rr435.ts)`); }

// nobody types their own copy
const TEXTS = [SUMMARY_COLUMNS[3], SLOT.emailCompany, " jobs available · ", " workers available", `>${STATUS.gap}<`, `>${STATUS.balanced}<`];
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|mts)$/.test(f) ? [p] : []; });
for (const p of walk(join(ROOT, "src"))) {
  const r = relative(ROOT, p).split("\\").join("/");
  if (r === "src/lib/supply/text-rr435.ts") continue;
  const s = readFileSync(p, "utf8");
  for (const t of TEXTS) if (s.includes(t)) v.push(`${r}: types an RR-435 text itself («${t.trim()}») — print the constant from src/lib/supply/text-rr435.ts`);
}

if (v.length) {
  console.error(`\n✗ RR-435 TEXT GATE FAILED — ${v.length} problem(s) (docs/rr-435-command.md):\n`);
  for (const x of v) console.error(`  ${x}`);
  console.error("");
  process.exit(1);
}
console.log(`✓ RR-435 TEXT GATE: ${checked} checks — every new text matches the owner's command word for word, and the pages print the constants.`);
