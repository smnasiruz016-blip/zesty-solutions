// RR-432 · FORM TEXT GATE: every text of the two forms, the privacy notice and the ready-made replies is the owner's Content Pack
// v1, word for word (docs/content-pack-v1.md, a copy of §1, §2, §3 and §6). Fails when:
//   - a category, heading, sub-line, field label, choice, button, success line, CV-field line or reply differs from the pack;
//   - the privacy notice text differs from §3 by one character;
//   - a form component prints a label of its own instead of the constant (each label must be used as F.<field>.label).
// How the pack's lines become texts (fixed here, nothing else is removed):
//   - "☐ *(required)* " / "☐ *(optional)* " before a checkbox line are markers: the checkbox is required / optional;
//   - ", shown only for on-site" and ", with a currency selector" describe behaviour, built in the form, not printed;
//   - "Label: A · B · C" is a label with its choices; "**Make one free on AlmiCV →** (opens …)" is the link text, the brackets
//     describe the link.
//   tsx scripts/gates/form-text-gate.mts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { APPLY, CATEGORIES, REPLIES, REQUEST, workTypes } from "../../src/lib/forms-text.ts";
import { PRIVACY_MARKDOWN } from "../../src/lib/privacy-text.ts";

const ROOT = join(import.meta.dirname, "..", "..");
const read = (r: string) => readFileSync(join(ROOT, r), "utf8").replace(/\r\n/g, "\n");
const pack = read("docs/content-pack-v1.md");
const v: string[] = [];
let checked = 0;
const eq = (what: string, got: unknown, want: unknown) => {
  checked++;
  if (JSON.stringify(got) !== JSON.stringify(want)) v.push(`${what}: the site says ${JSON.stringify(got)} — the Content Pack says ${JSON.stringify(want)}`);
};
const section = (re: RegExp) => { const m = pack.match(re); if (!m) throw new Error(`section not found in docs/content-pack-v1.md: ${re}`); return m[1]; };
const line = (sec: string, key: string) => { const m = sec.match(new RegExp(`^\\*\\*${key}:\\*\\* (.+)$`, "m")); if (!m) throw new Error(`«${key}» not found`); return m[1].trim(); };

const categories = section(/^# 1 · [^\n]*\n\n([^\n]+)/m).split(" · ");
const BEHAVIOUR = [", shown only for on-site", ", with a currency selector"];
function field(raw: string): { label: string; options?: string[] } {
  let t = raw.replace(/^☐ \*\((required|optional)\)\* /, "");
  for (const b of BEHAVIOUR) if (t.endsWith(b)) t = t.slice(0, -b.length);
  const i = t.indexOf(": ");
  if (i > 0 && t.includes(" · ")) return { label: t.slice(0, i), options: t.slice(i + 2).split(" · ") };
  return { label: t };
}
// the category fields name no choices in §2: their choices are §1 ("all roles, not only IT")
const CATEGORY_FIELDS = new Set(["Category", "Main skill / category"]);
const fields = (sec: string) => [...sec.matchAll(/^\d+\. (.+)$/gm)].map((m) => field(m[1].trim())).map((x) => (CATEGORY_FIELDS.has(x.label) && !x.options ? { ...x, options: categories } : x));
const site = (f: Record<string, { label: string; options?: readonly string[] }>) => Object.values(f).map((x) => (x.options ? { label: x.label, options: [...x.options] } : { label: x.label }));

// §1
eq("§1 categories", [...CATEGORIES], categories);

// §2A
const a = section(/^## 2A · [^\n]*\n([\s\S]*?)^## 2B/m);
eq("§2A heading", REQUEST.heading, line(a, "Heading"));
eq("§2A sub-line", REQUEST.subLine, line(a, "Sub-line"));
// RR-436 point 7: with the licence OFF (src/lib/site-settings.ts) the company form drops "On-site abroad" — the Content Pack list through the same switch
eq("§2A fields (label and choices, in order)", site(REQUEST.fields), fields(a).map((x) => (x.label === "Work type" && x.options ? { ...x, options: [...workTypes(x.options)] } : x)));
eq("§2A button", REQUEST.button, line(a, "Button"));
eq("§2A success message", REQUEST.success, line(a, "Success message"));

// §2B
const b = section(/^## 2B · [^\n]*\n([\s\S]*?)^# 3 · /m);
eq("§2B heading", APPLY.heading, line(b, "Heading"));
eq("§2B sub-line", APPLY.subLine, line(b, "Sub-line"));
eq("§2B fields (label and choices, in order)", site(APPLY.fields), fields(b));
const under = line(b, "Under the CV field").match(/^(.+?) \*\*(.+?)\*\* \(.+\)$/);
eq("§2B under the CV field", [APPLY.noCvLead, APPLY.noCvLink], under ? [under[1], under[2]] : ["(not found)"]);
eq("§2B after a CV is read", APPLY.afterRead, line(b, "After a CV is read"));
eq("§2B button", APPLY.button, line(b, "Button"));
eq("§2B success message", APPLY.success, line(b, "Success message"));

// §3 — the privacy notice, character for character
eq("§3 privacy notice", PRIVACY_MARKDOWN, section(/^# 3 · [^\n]*\n\n([\s\S]*?)\n*(?=^# \d+ · )/m).trim());

// §6
const r = section(/^# 6 · [^\n]*\n\n([\s\S]*?)\n*(?=^# \d+ · |(?![\s\S]))/m); // RR-432a: §7 follows §6 now
eq("§6 ready-made replies", REPLIES.map((x) => ({ label: x.label, text: x.text })), [...r.matchAll(/^- \*\*(.+?):\*\* (.+)$/gm)].map((m) => ({ label: m[1], text: m[2].trim() })));

// the forms print the constants, never their own copy of a label
const uses: [string, string, readonly string[], readonly string[]][] = [
  ["src/app/apply/ApplyForm.tsx", "F", Object.keys(APPLY.fields), ["APPLY.button", "APPLY.success", "APPLY.noCvLead", "APPLY.noCvLink", "APPLY.afterRead"]],
  ["src/app/request-talent/RequestForm.tsx", "F", Object.keys(REQUEST.fields), ["REQUEST.button", "REQUEST.success"]],
  ["src/app/apply/page.tsx", "", [], ["APPLY.heading", "APPLY.subLine"]],
  ["src/app/request-talent/page.tsx", "", [], ["REQUEST.heading", "REQUEST.subLine"]],
];
const allLabels = [...Object.values(APPLY.fields), ...Object.values(REQUEST.fields)].map((x) => x.label);
for (const [file, alias, keys, consts] of uses) {
  const s = read(file);
  for (const k of keys) { checked++; if (!s.includes(`${alias}.${k}.label`)) v.push(`${file}: the field «${k}» does not print its label from forms-text.ts (${alias}.${k}.label)`); }
  for (const c of consts) { checked++; if (!s.includes(c)) v.push(`${file}: does not print ${c} from forms-text.ts`); }
  for (const l of allLabels) if (l.length > 12 && s.includes(l)) v.push(`${file}: a label is typed into the component («${l.slice(0, 50)}») — print the constant`);
}
checked++;
if (!read("src/app/privacy/page.tsx").includes("PRIVACY_MARKDOWN")) v.push("src/app/privacy/page.tsx: does not render PRIVACY_MARKDOWN");

if (v.length) {
  console.error(`\n✗ FORM TEXT GATE FAILED — ${v.length} text(s) differ from the Content Pack (docs/content-pack-v1.md):\n`);
  for (const x of v) console.error(`  ${x}`);
  console.error("");
  process.exit(1);
}
console.log(`✓ FORM TEXT GATE: ${checked} checks — both forms, the privacy notice and the replies match the Content Pack word for word, and the forms print them from forms-text.ts.`);
