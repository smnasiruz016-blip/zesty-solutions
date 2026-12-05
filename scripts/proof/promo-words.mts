// RR-431b · the public home page says what the owner approved. The approved text is
// C:\Projects\_handoffs\Zesty_Content_2026-12-04.md (it replaced the RR-431 promo wording). Against the served home page
// (BASE_URL, no job published) this checks that:
//   1. every approved line is on the page, word for word (hero, sub-line, the four services, the founder section, contact);
//   2. the details still to come stay as visible [brackets] (OEP licence number, full address, phone);
//   3. old or forbidden words are gone (the old name without "The", the old hero, the concept banner, a follower count,
//      the [email] placeholder now that the email is known).
//   BASE_URL=http://127.0.0.1:PORT npx tsx scripts/proof/promo-words.mts   → scripts/proof/promo-words-result.txt
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const BASE = process.env.BASE_URL ?? "";
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(BASE)) throw new Error("BASE_URL must be a local server");
const html = await (await fetch(`${BASE}/`)).text();

const decode = (s: string) => s
  .replace(/&amp;/g, "&").replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const body = html.replace(/^[\s\S]*?<body[^>]*>/i, "").replace(/<\/body>[\s\S]*$/i, "");
const visible = decode(body.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<!-- -->/g, "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " "))
  .replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();

const APPROVED: [string, string][] = [
  ["name", "The Zesty Solutions"],
  ["hero", "Top Talent, Zero Hassle. That's Zesty."],
  ["sub-line", "We connect top tech talent from Pakistan with employers worldwide, through remote hiring, staff augmentation and onsite placements."],
  ["service 1", "Talent Acquisition Screened engineers, data and AI specialists for your open roles."],
  ["service 2", "Startup Hiring Your first key hires, found fast and fitted to how startups work."],
  ["service 3", "Team Scaling Staff augmentation when you need a team, not just one hire."],
  ["service 4", "Global Talent Remote professionals from Pakistan for MENA and US companies."],
  ["founder heading", "About the founder"],
  ["founder name", "Saniha Nadeem — Founder & CEO"],
  ["founder text", "Saniha is a Lahore-based recruiter and HR professional who has worked in human resources and technical recruitment since 2020, including senior HR roles at technology companies. She founded The Zesty Solutions in March 2025 to connect top tech talent from Pakistan with companies in MENA and the US."],
  ["founder quote", '"Recruitment is much more than matching CVs with job descriptions. It is about understanding business needs, recognising potential and building trust."'],
  ["photo placeholder", "Photo coming soon"],
  ["email", "hiring@thezestysolutions.com"],
  ["office area", "DHA Phase 8, Lahore"],
  // RR-432: the agreed change — the CV card is the real form now (Content Pack §2B heading and sub-line, «Send your CV» → /apply)
  ["CV form heading", "Apply in two minutes"],
  ["CV form sub-line", "Free for you, always. Upload your CV in any format: PDF, Word, or a clear photo of a paper CV."],
  ["CV form button", "Send your CV"],
  ["company form button", "Request talent"],
  ["family line", "Part of the AlmiWorld family"],
  // RR-433: the agreed additions — "Zesty jobs" first, then "Jobs worldwide" with its label, then the "Live job market"
  ["RR-433 Zesty jobs", "Zesty jobs"],
  ["RR-433 Jobs worldwide label", "These jobs are posted by the companies on their own career pages. Apply directly on the company's website. The Zesty Solutions is not the recruiter for these jobs."],
  ["RR-433 Live job market", "Live job market Openings tracked every morning from company career pages, and candidates registered with us. Updated daily."],
  ["bracket: OEP licence", "OEP Licence No. [number]"],
  ["bracket: full address", "[Full address], DHA Phase 8, Lahore"],
  ["bracket: phone", "[Phone]"],
];
const FORBIDDEN: [string, RegExp][] = [
  ["the old name without «The»", /(?<!The )Zesty Solutions/],
  ["the old hero", /From job search/],
  ["the concept banner", /Concept preview/],
  ["a follower count", /\bfollowers?\b/i],
  ["the [email] placeholder", /\[e-?mail\]/i],
  ["the old recruitment-lead line", /Recruitment lead/],
  ["a limited set of regions (RR-432a: fully international, «employers worldwide»)", /Middle East, the US and Europe/],
  ["«coming soon» links in the footer (RR-432: the privacy notice is published)", /\(coming soon\)/i],
  ["the «Coming soon» CV card (RR-432: the form is open)", /Coming soon — email us your CV/],
];
const LINKS: [string, RegExp][] = [
  ["LinkedIn link to the founder's profile", /<a [^>]*href="https:\/\/www\.linkedin\.com\/in\/saniha-nadeem-157117186"[^>]*rel="noopener noreferrer"/],
  ["mailto link", /<a [^>]*href="mailto:hiring@thezestysolutions\.com"/],
];

const lines = [`RR-431b approved words · ${new Date().toISOString()} · source: Zesty_Content_2026-12-04.md`];
let bad = 0;
for (const [what, text] of APPROVED) { const ok = visible.includes(text); if (!ok) bad++; lines.push(`${ok ? "PASS" : "FAIL"} ${what}: «${text.length > 90 ? text.slice(0, 87) + "…" : text}»`); }
for (const [what, re] of FORBIDDEN) { const m = visible.match(re); if (m) bad++; lines.push(`${m ? "FAIL" : "PASS"} gone — ${what}${m ? `: «${visible.slice(Math.max(0, (m.index ?? 0) - 30), (m.index ?? 0) + 40)}»` : ""}`); }
for (const [what, re] of LINKS) { const ok = re.test(body); if (!ok) bad++; lines.push(`${ok ? "PASS" : "FAIL"} ${what}`); }
lines.push(bad ? `FAIL: ${bad} check(s)` : `PASS: all ${APPROVED.length + FORBIDDEN.length + LINKS.length} checks`);
writeFileSync(join(import.meta.dirname, "promo-words-result.txt"), lines.join("\n") + "\n");
console.log(lines.join("\n"));
process.exitCode = bad ? 1 : 0; // not process.exit(): on Windows it can abort while fetch connections close
