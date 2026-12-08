// RR-436 · TEXT, SETTINGS AND BRAND GATE for the lively public site (docs/rr-436-command.md, a copy of
// C:\Projects\_handoffs\RR-436_zesty_lively_site.md). Fails when:
//   1. a text the command gives is not printed word for word (src/lib/rr436-text.ts, src/lib/site.ts, the forms' "get back to
//      you soon" lines), or the demo's wording (docs/rr-436-demo-wording.md) or Content Pack §4/§5 (docs/content-pack-v1.md)
//      differs by one character;
//   2. a page types its own copy, or the home page leaves the command's order, or reads the stat strip other than through
//      visibleStats() (a stat switched off in src/lib/site-settings.ts must never render), or the two unconfirmed stats are on;
//   3. a public text contains "[", "123 Business", "555", the demo's placeholder email or "100%" — or, with the licence OFF,
//      "OEP licence number", "On-site abroad" or a licence claim;
//   4. globals.css does not declare the brand palette of src/lib/brand.ts, or a public file still uses the old green accent;
//   5. the floating WhatsApp button can reach the admin, or the footer links a social network other than LinkedIn.
// The live site proof checks the same forbidden words on every served public page (scripts/proof/site-proof.mts).
//   tsx scripts/gates/rr436-text-gate.mts
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { BRAND, CSS_VAR, type BrandKey } from "../../src/lib/brand.ts";
import { FAKE_JOB, fakeJobPoints } from "../../src/lib/fake-job-text.ts";
import { APPLY, CATEGORIES, NAMES, REQUEST } from "../../src/lib/forms-text.ts";
import { ALMIWORLD_FIRST_LINE, LINKEDIN_TEMPLATE } from "../../src/lib/linkedin-post.ts";
import { PRIVACY_MARKDOWN } from "../../src/lib/privacy-text.ts";
import * as T from "../../src/lib/rr436-text.ts";
import { LICENCE, STATS, visibleStats } from "../../src/lib/site-settings.ts";
import * as SITE from "../../src/lib/site.ts";
import { LIVE, WORLDWIDE } from "../../src/lib/supply/text.ts";

const ROOT = join(import.meta.dirname, "..", "..");
const read = (r: string) => readFileSync(join(ROOT, r), "utf8").replace(/\r\n/g, "\n");
const cmd = read("docs/rr-436-command.md");
const demo = read("docs/rr-436-demo-wording.md");
const pack = read("docs/content-pack-v1.md");
const v: string[] = [];
let checked = 0;
const inDoc = (doc: string, name: string, what: string, needle: string) => { checked++; if (!doc.includes(needle)) v.push(`${what}: «${needle.trim().slice(0, 100)}» is not in ${name} word for word`); };
const has = (what: string, needle: string) => inDoc(cmd, "the command", what, needle);
const eq = (what: string, got: unknown, want: unknown) => { checked++; if (JSON.stringify(got) !== JSON.stringify(want)) v.push(`${what}: ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`); };

const HANDOFF = "C:\\Projects\\_handoffs\\RR-436_zesty_lively_site.md";
if (existsSync(HANDOFF)) { checked++; if (readFileSync(HANDOFF, "utf8").replace(/\r\n/g, "\n") !== cmd) v.push("docs/rr-436-command.md differs from the owner's command file"); }

// ── 1 · the command's texts, word for word ────────────────────────────────────────────────────────────────────────────────
has("hero heading", `heading "${T.HERO.heading}"`);
eq("the hero heading is three sentences, one per line", T.HERO.heading.split(/(?<=\.) /).length, 3);
has("hero sub-line", `sub-line "${T.HERO.subLine}"`);
has("hero buttons", `buttons "${T.HERO.findTalent}" (→ Request talent form) and "${T.HERO.findJob}" (→ Zesty jobs / Apply)`);
const [filled, ...restStats] = STATS;
has("stat 1 and its note", `"${filled.label}" (small note: "${filled.note}")`);
for (const s of restStats) has(`stat «${s.id}»`, `"${s.label}"`);
has("the two stats that stay off", `Two more items exist in settings but are OFF until the owner confirms them: "${STATS.find((s) => s.id === "reply")?.label}" and "${STATS.find((s) => s.id === "placed")?.label}".`);
eq("«Reply within 48 hours» and «[N] people placed» are OFF", STATS.filter((s) => s.id === "reply" || s.id === "placed").map((s) => s.on), [false, false]);
eq("the four confirmed stats are ON", visibleStats().map((s) => s.id), ["filled", "replacement", "first-week", "no-fee"]);
has("service titles", `wording from the demo: ${T.SERVICES.map((s) => s.title).join(" · ")} (one or two plain lines each`);
has("employers track", `${T.HOW.employers.title} (${T.HOW.employers.steps.join(" → ")}; ${T.HOW.employers.note})`);
has("job seekers track", `${T.HOW.seekers.title} (${T.HOW.seekers.steps.join(" → ")}; ${T.HOW.seekers.note})`);
has("about heading", `heading "${T.ABOUT.heading}" with the demo's three points (${T.ABOUT.points.map((p) => p.title).join(" · ")})`);
has("founder name and title", `her name "${T.ABOUT.founderName}" and title "${T.ABOUT.founderTitle}"`);
eq("site.ts founder = the About text", [SITE.FOUNDER_NAME, SITE.FOUNDER_TITLE], [T.ABOUT.founderName, T.ABOUT.founderTitle]);
has("where line (licence off)", `Add one line on Home/About: "${T.ABOUT.where}"`);
has("final call to action", `Final call to action: "${T.CTA.heading}" → Request talent; second button "${T.CTA.whatsapp}"`);
eq("«Request talent» button name", NAMES.requestTalent, "Request talent");
has("menu", `Menu: ${T.MENU.join(" · ")}.`);
has("floating WhatsApp button", `a floating "${T.WHATSAPP.button}" button on public pages (wa.me/${SITE.WHATSAPP_NUMBER} with a short prefilled greeting); hidden in admin.`);
has("share buttons", `"${T.SHARE.linkedin}", "${T.SHARE.whatsapp}", "${T.SHARE.copy}" (links only; nothing sent by the system)`);
has("candidate form note", `with the small note "${T.ABROAD_NOTE}"`);
has("no time promise", `→ "${T.REPLY_SOON}" (no time promise until the owner confirms one)`);
eq("company form sub-line ends with it", REQUEST.subLine.endsWith(` ${T.REPLY_SOON}`), true);
eq("company form success ends with it", REQUEST.success.endsWith(` ${T.REPLY_SOON}`), true);
has("address", `Address: ${SITE.OFFICE_ADDRESS}.`);
has("phone", `WhatsApp/phone: ${SITE.PHONE}.`);
has("email", `Email: ${SITE.CONTACT_EMAIL}.`);
eq("WhatsApp number = the phone's digits", SITE.WHATSAPP_NUMBER, SITE.PHONE.replace(/\D/g, ""));
has("LinkedIn (the only social link)", `Footer social: LinkedIn only → ${SITE.FOUNDER_LINKEDIN}`);
has("the fake-job page", `"${T.FAKE_JOB_TITLE}" page from Content Pack §4`);
eq("fake-job title", FAKE_JOB.title, T.FAKE_JOB_TITLE);
has("the admin page name", `Admin: a "LinkedIn post" page`);
has("proven figure", `"Since 2024, 98% of the roles our team took on were filled."`); // the stat's source; the stat itself is the command's own words

// ── the demo's wording and the Content Pack (§4, §5) ─────────────────────────────────────────────────────────────────────────
inDoc(demo, "the demo wording", "services heading", `\n${T.SERVICES_HEADING}\n${T.SERVICES_SUB}\n`);
for (const s of T.SERVICES) inDoc(demo, "the demo wording", `service «${s.title}»`, `- ${s.title}: ${s.text}\n`);
for (const p of T.ABOUT.points) inDoc(demo, "the demo wording", `about point «${p.title}»`, `- ${p.title}: ${p.text}\n`);
inDoc(pack, "Content Pack §4", "fake-job title", `**Title:** ${FAKE_JOB.title}\n`);
inDoc(pack, "Content Pack §4", "fake-job intro", `**Intro:** ${FAKE_JOB.intro}\n`);
FAKE_JOB.points.forEach((p, i) => inDoc(pack, "Content Pack §4", `fake-job point ${i + 1}`, `\n${i + 1}. ${i === 1 ? `${p} ${FAKE_JOB.ours}` : p}\n`));
inDoc(pack, "Content Pack §4", "fake-job footer line", `**Footer line:** ${FAKE_JOB.footer}\n`);
inDoc(pack, "Content Pack §5", "LinkedIn template", `\`\`\`\n${LINKEDIN_TEMPLATE}\n\`\`\``);
inDoc(pack, "Content Pack §5", "AlmiWorld first line", `add this first line: "${ALMIWORLD_FIRST_LINE}"`);
has("point 8: point 2 keeps the advice, drops the sentence", `drops the sentence "${FAKE_JOB.ours}"`);

// ── 2 · the pages print the constants, in the command's order ────────────────────────────────────────────────────────────
const code = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const home = code(read("src/app/page.tsx"));
const ORDER = ["HERO.subLine", "stats.map(", "SERVICES.map(", "{WORLDWIDE.zestyName}</h2>", "HOW.employers.steps", "CHIPS_HEADING}</h2>", "<LiveMarket", "ABOUT.heading", "CTA.heading"];
let last = -1;
for (const m of ORDER) {
  checked++;
  const at = home.indexOf(m);
  if (at < 0) v.push(`src/app/page.tsx: does not print ${m}`);
  else if (at < last) v.push(`src/app/page.tsx: ${m} is out of the command's order (hero · stats · services · Zesty jobs · how it works · chips · live market · about · call to action)`);
  last = Math.max(last, at);
}
checked++;
if (!/const stats = visibleStats\(\);/.test(home) || /\bSTATS\b/.test(home)) v.push("src/app/page.tsx: the stat strip must be read ONLY through visibleStats() — never STATS itself (a stat switched off must never render)");
const USES: [string, string[]][] = [
  ["src/app/page.tsx", ["HERO.findTalent", "HERO.findJob", "HERO.heading.split(", 'className="slash"',"HOW.seekers.steps", "HOW.employers.note", "HOW.seekers.note", "CATEGORIES.map(", "ABOUT.points.map(", "ABOUT.where", "CTA.whatsapp", "ABOUT.founderName", "ABOUT.founderTitle", "/images/saniha-nadeem-640.jpg"]],
  ["src/components/site/SiteHeader.tsx", ["MENU.map(", "/images/zesty-mark-96.png", "<AlmiWorldBar />"]],
  ["src/components/site/SiteFooter.tsx", ["WHATSAPP.button", "whatsappLink(WHATSAPP.greeting)", "FOUNDER_LINKEDIN", "/how-to-spot-a-fake-job-offer", "FAKE_JOB_TITLE", "zesty-logo-white-512.png"]],
  ["src/components/site/ShareButtons.tsx", ["SHARE.linkedin", "SHARE.whatsapp", "SHARE.copy", "LINKEDIN_SHARE"]],
  ["src/app/jobs/[id]/page.tsx", ["<ShareButtons", "jobSections("]],
  ["src/app/contact/page.tsx", ["OFFICE_ADDRESS", "whatsappLink(WHATSAPP.greeting)", "CONTACT_EMAIL", 'href="/request-talent"']],
  ["src/app/apply/ApplyForm.tsx", ["ABROAD_NOTE"]],
  ["src/app/how-to-spot-a-fake-job-offer/page.tsx", ["fakeJobPoints()", "FAKE_JOB.intro", "FAKE_JOB.footer"]],
  ["src/app/admin/linkedin-post/page.tsx", ["<h1>LinkedIn post</h1>", "linkedinPost(", "<CopyReply"]],
];
for (const [f, needles] of USES) for (const n of needles) { checked++; if (!read(f).includes(n)) v.push(`${f}: does not print ${n}`); }
checked++;
if (/<iframe|maps\.google|google\.com\/maps/i.test(read("src/app/contact/page.tsx"))) v.push("src/app/contact/page.tsx: no map embed (command point 4)");

const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|mts|css)$/.test(f) ? [p] : []; });
const rel = (p: string) => relative(ROOT, p).split("\\").join("/");
const srcFiles = walk(join(ROOT, "src")).map(rel);
const OWN = new Set(["src/lib/rr436-text.ts", "src/lib/fake-job-text.ts", "src/lib/linkedin-post.ts", "src/lib/site-settings.ts"]);
const TYPED = [T.HERO.subLine, T.ABOUT.heading, T.CTA.heading, T.WHATSAPP.button, T.SHARE.linkedin, T.ABROAD_NOTE, T.HOW.employers.steps[1], FAKE_JOB.intro];
for (const f of srcFiles) { if (OWN.has(f)) continue; const s = code(read(f)); for (const t of TYPED) { checked++; if (s.includes(t)) v.push(`${f}: types an RR-436 text itself («${t.slice(0, 50)}») — print the constant`); } }

// ── 3 · forbidden words on public texts (the licence switch applied) ─────────────────────────────────────────────────────────
const FORBIDDEN = ["[", ["123", "Business"].join(" "), "555", ["hello", "zesty.com"].join("@"), ["100", "%"].join("")];
const LICENCE_OFF: [string, RegExp][] = [
  ["OEP licence number", /OEP licen[cs]e number/i],
  ["On-site abroad", /On-site abroad/i],
  ["a licence claim", /\b(we are|we're|our|this) licen[cs]ed\b|licensed (it )?recruitment|licensed for overseas|licensed (emigration|process)|OEP Licen[cs]e No|Ours is/i],
];
const strings = (x: unknown, at: string, out: [string, string][] = []): [string, string][] => {
  if (typeof x === "string") out.push([at, x]);
  else if (Array.isArray(x)) x.forEach((y, i) => strings(y, `${at}[${i}]`, out));
  else if (x && typeof x === "object") for (const [k, y] of Object.entries(x)) strings(y, `${at}.${k}`, out);
  return out;
};
const PUBLIC_TEXTS: [string, string][] = [
  ...strings(T, "rr436-text"),
  ...strings(Object.fromEntries(Object.entries(SITE).filter(([, x]) => typeof x === "string")), "site"),
  ...strings(visibleStats(), "visible stats"),
  ...strings({ REQUEST, APPLY, NAMES, CATEGORIES }, "forms-text"),
  ["privacy notice (filled)", PRIVACY_MARKDOWN.replace("[deploy date]", "8 December 2026")],
  ...strings(fakeJobPoints(), "fake-job points"),
  ...strings([FAKE_JOB.title, FAKE_JOB.intro, FAKE_JOB.footer], "fake-job"),
  ...strings({ WORLDWIDE, LIVE }, "supply/text"),
];
for (const [at, s] of PUBLIC_TEXTS) {
  for (const f of FORBIDDEN) { checked++; if (s.includes(f)) v.push(`${at}: a public text contains «${f}»: «${s.slice(0, 90)}»`); }
  if (!LICENCE.on) for (const [name, re] of LICENCE_OFF) { checked++; if (re.test(s)) v.push(`${at}: with the licence OFF a public text contains ${name}: «${s.slice(0, 90)}»`); }
}
checked++;
if (!LICENCE.on && (REQUEST.fields.workType.options as readonly string[]).includes("On-site abroad")) v.push("forms-text: with the licence OFF the company form still offers «On-site abroad»");
checked++;
if (!/\{LICENCE\.on && LICENCE\.number \?/.test(read("src/components/site/SiteFooter.tsx"))) v.push("src/components/site/SiteFooter.tsx: the licence number must print only when LICENCE.on (and a number is set)");

// ── 4 · brand: the palette in globals.css, no green accent ───────────────────────────────────────────────────────────────────
const css = read("src/app/globals.css");
for (const k of Object.keys(BRAND) as BrandKey[]) { checked++; if (!new RegExp(`${CSS_VAR[k]}:${BRAND[k]}[;}]`, "i").test(css)) v.push(`src/app/globals.css: ${CSS_VAR[k]} is not ${BRAND[k]} (src/lib/brand.ts)`); }
const GREENS = /#(22C55E|4ADE80|16A34A|DCFCE7|166534|BBF7D0|14532D|3BB273|F0FDF4)\b/i;
for (const f of srcFiles.filter((x) => !x.startsWith("src/app/admin/") && !x.startsWith("src/components/almiworld/"))) { checked++; const m = read(f).match(GREENS); if (m) v.push(`${f}: still uses the green accent ${m[0]}`); }

// ── 4b · the owner's design update (point 1, 8 Dec 22:54): ONE orchestrated moment, none of the generic tells ──────────────
const cssCode = css.replace(/\/\*[\s\S]*?\*\//g, "");
const frames = [...cssCode.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]);
checked++;
if (frames.join(",") !== "slashIn,lineUp") v.push(`src/app/globals.css: only the hero's page-load moment may animate (keyframes slashIn, lineUp) — found: ${frames.join(", ") || "none"}`);
const animated = [...cssCode.matchAll(/([^{}]+)\{[^}]*\banimation(?:-name)?\s*:\s*(?!none)[^;}]+/g)].map((m) => m[1].trim()).filter((sel) => !/^(from|to|\d+%)/.test(sel) && !/prefers-reduced-motion/.test(sel));
for (const sel of animated) { checked++; if (!sel.split(",").every((x) => /^\.(slash|hero)\b/.test(x.trim()))) v.push(`src/app/globals.css: «${sel}» animates outside the hero moment`); }
checked++;
const rm = cssCode.match(/@media \(prefers-reduced-motion:reduce\)\{([^]*?\})\}/)?.[1] ?? "";
if (!/\.slash/.test(rm) || !/\.hero h1 span/.test(rm) || !/animation:none/.test(rm)) v.push("src/app/globals.css: prefers-reduced-motion must stop the hero moment");
checked++;
if (/text-transform:\s*uppercase/.test(cssCode.replace(/[^{}]*::first-letter\{[^}]*\}/g, ""))) v.push("src/app/globals.css: no all-caps labels");
for (const f of srcFiles.filter((x) => !x.startsWith("src/app/admin/") && /\.tsx$/.test(x))) {
  const s = code(read(f));
  checked++;
  if (/\bdata-reveal\b|\bdata-count\b|className="[^"]*\b(lift|eyebrow|grad-text)\b/.test(s)) v.push(`${f}: no scroll reveals, counters, hover-lift cards, eyebrow labels or gradient words (the owner's design update)`);
  checked++;
  if (/textTransform:\s*["']uppercase/.test(s)) v.push(`${f}: no all-caps labels`);
}
for (const [at, s] of strings(T, "rr436-text")) { checked++; if (/[→←]/.test(s)) v.push(`${at}: no "→" on new texts («${s}»)`); }

// ── 5 · WhatsApp only on public pages; LinkedIn the only social link ─────────────────────────────────────────────────────────
for (const f of srcFiles.filter((x) => x.startsWith("src/app/admin/"))) { checked++; if (/SiteFooter|wa-float|whatsappLink\(/.test(read(f))) v.push(`${f}: the floating WhatsApp button (SiteFooter) must stay off the admin`); }
checked++;
if (/facebook|twitter|instagram|youtube|tiktok|x\.com\//i.test(read("src/components/site/SiteFooter.tsx"))) v.push("src/components/site/SiteFooter.tsx: the only social link is LinkedIn");

if (v.length) {
  console.error(`\n✗ RR-436 TEXT GATE FAILED — ${v.length} problem(s) (docs/rr-436-command.md):\n`);
  for (const x of v.slice(0, 60)) console.error(`  ${x}`);
  console.error("");
  process.exit(1);
}
console.log(`✓ RR-436 TEXT GATE: ${checked} checks — the command's texts word for word, the demo's and the Content Pack's wording, the home order, stats only through visibleStats(), no [ / demo placeholders / 100% on public texts, licence OFF respected, the brand palette, WhatsApp off the admin.`);
