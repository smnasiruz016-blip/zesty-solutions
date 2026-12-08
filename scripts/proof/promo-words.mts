// RR-436 · the served home page says what the owner's command says, in the command's order (replaces the RR-431b promo-words
// check, whose approved wording RR-436 replaced). Against the served home page (BASE_URL, one job published) this checks that:
//   1. every home text the command gives is on the page word for word, in the order: hero · stat strip · services · Zesty jobs ·
//      how it works · category chips · live job market · about · final call to action;
//   2. the replaced or forbidden words are gone (the old hero, sample cards, the concept banner, the demo's "100% Commitment"
//      and placeholders, the old founder section, the licence line while the licence is OFF);
//   3. the menu is the command's seven items, in order.
//   BASE_URL=http://127.0.0.1:PORT npx tsx scripts/proof/promo-words.mts   → scripts/proof/promo-words-result.txt
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { CATEGORIES } from "../../src/lib/forms-text.ts";
import { LIVE, WORLDWIDE } from "../../src/lib/supply/text.ts";
import { ABOUT, CTA, HERO, HOW, MENU, SERVICES, SERVICES_HEADING } from "../../src/lib/rr436-text.ts";
import { visibleStats } from "../../src/lib/site-settings.ts";

const BASE = process.env.BASE_URL ?? "";
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(BASE)) throw new Error("BASE_URL must be a local server");
const html = await (await fetch(`${BASE}/`)).text();

const decode = (s: string) => s
  .replace(/&amp;/g, "&").replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const body = html.replace(/^[\s\S]*?<body[^>]*>/i, "").replace(/<\/body>[\s\S]*$/i, "");
const main = body.replace(/^[\s\S]*?<main[^>]*>/i, "").replace(/<\/main>[\s\S]*$/i, "");
const flat = (h: string) => decode(h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<!-- -->/g, "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " "))
  .replace(/\s+/g, " ").trim();
const visible = flat(main);
const all = flat(body);

const lines = [`RR-436 home words · ${new Date().toISOString()} · ${BASE}`];
let bad = 0;
const check = (ok: boolean, what: string, got: string) => { if (!ok) bad++; lines.push(`${ok ? "PASS" : "FAIL"} ${what} — ${got}`); };

// 1 · in order (each must appear after the one before it)
const ORDERED: [string, string][] = [
  ["hero heading", HERO.heading.split(/(?<=\.) /).join(" ")],
  ["hero sub-line", HERO.subLine],
  ["Find Talent", HERO.findTalent],
  ["Find a Job", HERO.findJob],
  ...visibleStats().map((s) => [`stat «${s.id}»`, s.label] as [string, string]),
  ["services heading", SERVICES_HEADING],
  ...SERVICES.map((s) => [`service «${s.title}»`, `${s.title} ${s.text}`] as [string, string]),
  ["Zesty jobs", WORLDWIDE.zestyName],
  ["How it works", HOW.heading],
  ...HOW.employers.steps.map((s) => [`employer step`, s] as [string, string]),
  ["employer note", HOW.employers.note],
  ...HOW.seekers.steps.map((s) => [`job-seeker step`, s] as [string, string]),
  ["job-seeker note", HOW.seekers.note],
  ...CATEGORIES.map((c) => [`chip «${c}»`, c] as [string, string]),
  ["Live job market", LIVE.heading],
  ["About heading", ABOUT.heading],
  ...ABOUT.points.map((p) => [`about point «${p.title}»`, `${p.title}: ${p.text}`] as [string, string]),
  ["where we recruit", ABOUT.where],
  ["call to action", CTA.heading],
  ["Talk on WhatsApp", CTA.whatsapp],
];
let at = -1;
for (const [what, text] of ORDERED) {
  const i = visible.indexOf(text, at + 1);
  check(i > at, `${what}: on the page, in the command's order`, i < 0 ? `missing «${text.slice(0, 70)}»` : i <= at ? "out of order" : "shown");
  if (i > at) at = i;
}

// 2 · gone
const GONE: [string, string][] = [
  ["the old hero", "Top Talent, Zero Hassle. That's Zesty."],
  ["sample cards", "Sample listing"],
  ["the concept banner", "Concept preview"],
  ["the old founder heading", "About the founder"],
  ["the demo's commitment figure", ["100%", "Commitment"].join(" ")],
  ["the demo's address", ["123", "Business"].join(" ")],
  ["the demo's email", ["hello", "zesty.com"].join("@")],
  ["the licence line (licence OFF)", "OEP Licence No"],
  ["the unconfirmed reply promise", "Reply within 48 hours"],
  ["the unconfirmed placements number", "people placed"],
];
for (const [what, text] of GONE) check(!all.includes(text), `${what}: not on the page`, all.includes(text) ? "STILL THERE" : "gone");

// 3 · the menu, in order
const nav = (body.match(/<nav class="zh-nav"[^>]*>([\s\S]*?)<\/nav>/) ?? [])[1] ?? "";
const items = [...nav.matchAll(/<a[^>]*>([\s\S]*?)<\/a>/g)].map((m) => flat(m[1]));
check(JSON.stringify(items) === JSON.stringify([...MENU]), "the menu: the command's seven items in order", items.join(" · "));

lines.push(bad ? `${bad} FAILED` : `all PASS (${lines.length - 1} checks)`);
writeFileSync(join(import.meta.dirname, "promo-words-result.txt"), lines.join("\n") + "\n");
console.log(lines.join("\n"));
process.exitCode = bad ? 1 : 0;
