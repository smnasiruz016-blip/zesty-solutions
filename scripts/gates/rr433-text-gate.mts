// RR-433 · TEXT GATE: every new text of this round is the owner's command, WORD FOR WORD (docs/rr-433-command.md, a copy of
// C:\Projects\_handoffs\RR-433_zesty_supply_demand.md). Fails when:
//   - a constant in src/lib/supply/text.ts is not found in the command exactly (the Jobs worldwide label, button and line under
//     the list; the licence note; the Live job market heading and note; the contact buttons; the three subjects and texts; the
//     privacy paragraph; the worker statuses in their order);
//   - the privacy notice does not carry that paragraph right after "What we collect";
//   - a page types its own copy of one of these texts instead of printing the constant, or the line under the list does not
//     link to the Apply form.
//   tsx scripts/gates/rr433-text-gate.mts
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { PRIVACY_MARKDOWN } from "../../src/lib/privacy-text.ts";
import { CONTACT, LICENCE_NOTE, LIVE, PRIVACY_PUBLIC_POSTS, WORKER_STATUS_LABEL, WORLDWIDE } from "../../src/lib/supply/text.ts";

const ROOT = join(import.meta.dirname, "..", "..");
const read = (r: string) => readFileSync(join(ROOT, r), "utf8").replace(/\r\n/g, "\n");
const cmd = read("docs/rr-433-command.md");
const v: string[] = [];
let checked = 0;
const has = (what: string, needle: string) => { checked++; if (!cmd.includes(needle)) v.push(`${what}: «${needle.slice(0, 90)}» is not in the command word for word`); };

// the repo copy is the command itself (when the handoff file is on this machine)
const HANDOFF = "C:\\Projects\\_handoffs\\RR-433_zesty_supply_demand.md";
if (existsSync(HANDOFF)) { checked++; if (readFileSync(HANDOFF, "utf8").replace(/\r\n/g, "\n") !== cmd) v.push("docs/rr-433-command.md differs from the owner's command file"); }

has("Jobs worldwide label", `word for word: "${WORLDWIDE.label}"`);
has("Jobs worldwide button", `a button "${WORLDWIDE.button}"`);
has("line under the list", `word for word: "${WORLDWIDE.under}" linking to the Apply form`);
has("section name", `Public "${WORLDWIDE.name}"`);
has("Zesty jobs name", `"${WORLDWIDE.zestyName}"`);
has("licence note", `word for word: "${LICENCE_NOTE}"`);
has("Live heading and note", `word for word: "${LIVE.heading}" / "${LIVE.note}"`);
has("contact buttons", `"${CONTACT.email}" (opens the user's email program with subject and text filled in) and "${CONTACT.whatsapp}"`);
for (const k of ["toCompany", "toHnWorker", "toWorkerAboutJob"] as const) {
  has(`${k} subject`, `Subject: ${CONTACT[k].subject}\n`);
  has(`${k} text`, `"${CONTACT[k].body}"\n`);
}
has("privacy paragraph", `"${PRIVACY_PUBLIC_POSTS}"`);
has("worker statuses", `Statuses: ${Object.values(WORKER_STATUS_LABEL).slice(0, 4).join(" → ")} → ${WORKER_STATUS_LABEL.PLACED} / ${WORKER_STATUS_LABEL.NOT_INTERESTED}.`);

// the privacy notice carries the paragraph right after "What we collect"
checked++;
const collect = PRIVACY_MARKDOWN.indexOf("**What we collect.**");
const why = PRIVACY_MARKDOWN.indexOf("**Why we use it.**");
const at = PRIVACY_MARKDOWN.indexOf(PRIVACY_PUBLIC_POSTS);
if (collect < 0 || at < collect || at > why) v.push("src/lib/privacy-text.ts: the paragraph «Public 'available for hire' posts» must come right after «What we collect», word for word");
checked++;
if (/\[date of launch\]/.test(PRIVACY_MARKDOWN)) v.push("src/lib/privacy-text.ts: «Last updated» still says [date of launch]");

// the pages print the constants, never their own copy
const USES: [string, string[]][] = [
  ["src/app/jobs-worldwide/page.tsx", ["WORLDWIDE.label", "WORLDWIDE.button", "WORLDWIDE.under", "WORLDWIDE.name"]],
  ["src/components/site/LiveMarket.tsx", ["LIVE.heading", "LIVE.note"]],
  ["src/app/admin/supply-demand/page.tsx", ["LICENCE_NOTE"]],
  ["src/app/admin/_contact.tsx", ["CONTACT.email", "CONTACT.whatsapp"]],
  ["src/lib/supply/contact.ts", ["CONTACT[kind]"]],
];
for (const [f, consts] of USES) for (const c of consts) { checked++; if (!read(f).includes(c)) v.push(`${f}: does not print ${c} from src/lib/supply/text.ts`); }
checked++;
if (!/<a href="\/apply">\{WORLDWIDE\.under\}<\/a>/.test(read("src/app/jobs-worldwide/page.tsx"))) v.push("src/app/jobs-worldwide/page.tsx: the line under the list must link to the Apply form (/apply)");
const TEXTS = [WORLDWIDE.label, WORLDWIDE.button, WORLDWIDE.under, LICENCE_NOTE, LIVE.note, ...Object.values(CONTACT).flatMap((x) => (typeof x === "string" ? [] : [x.subject, x.body])), PRIVACY_PUBLIC_POSTS];
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|mts)$/.test(f) ? [p] : []; });
for (const p of walk(join(ROOT, "src"))) {
  const r = relative(ROOT, p).split("\\").join("/");
  if (r === "src/lib/supply/text.ts" || r === "src/lib/privacy-text.ts") continue;
  const s = readFileSync(p, "utf8");
  for (const t of TEXTS) if (s.includes(t.slice(0, 40))) v.push(`${r}: types an RR-433 text itself («${t.slice(0, 40)}…») — print the constant from src/lib/supply/text.ts`);
}

if (v.length) {
  console.error(`\n✗ RR-433 TEXT GATE FAILED — ${v.length} text(s) differ from the owner's command (docs/rr-433-command.md):\n`);
  for (const x of v) console.error(`  ${x}`);
  console.error("");
  process.exit(1);
}
console.log(`✓ RR-433 TEXT GATE: ${checked} checks — every new text matches the owner's command word for word, the privacy paragraph follows «What we collect», and the pages print the constants.`);
