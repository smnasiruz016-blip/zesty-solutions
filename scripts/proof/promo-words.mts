// RR-431 · the public home page says what the approved promo says. Compares the visible words of the concept page
// (C:\Projects\zesty-promo\index.html, or PROMO_HTML) with the served home page (BASE_URL, with no job published) and
// prints every difference. The expected differences are the agreed ones only: the concept banner is gone, the CV form is
// "Coming soon …", and the footer privacy links say "(coming soon)".
//   BASE_URL=http://127.0.0.1:PORT npx tsx scripts/proof/promo-words.mts   → scripts/proof/promo-words-result.txt
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const BASE = process.env.BASE_URL ?? "";
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(BASE)) throw new Error("BASE_URL must be a local server");
const promo = readFileSync(process.env.PROMO_HTML ?? "C:\\Projects\\zesty-promo\\index.html", "utf8");
const served = await (await fetch(`${BASE}/`)).text();

const words = (html: string) => {
  const body = html.replace(/^[\s\S]*?<body[^>]*>/i, "").replace(/<\/body>[\s\S]*$/i, "");
  return body
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!-- -->/g, "")
    .replace(/<(option)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "\n")
    .replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ")
    .split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
};
const a = words(promo);
const b = words(served);
// a plain line diff (LCS)
const n = a.length, m = b.length;
const L = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
const out: string[] = [];
let i = 0, j = 0;
while (i < n || j < m) {
  if (i < n && j < m && a[i] === b[j]) { i++; j++; continue; }
  if (j < m && (i === n || L[i][j + 1] >= L[i + 1][j])) out.push(`+ site:  ${b[j++]}`);
  else out.push(`- promo: ${a[i++]}`);
}
// the agreed changes (RR-431 command): the concept banner goes; the CV form becomes "Coming soon — email us your CV at [email]";
// the footer's privacy links have no page yet. Any other difference fails.
const AGREED = new Set([
  "- promo: Concept preview for discussion — not live yet. Items in [brackets] are details still to be filled in.",
  "- promo: Full name", "- promo: Email or WhatsApp number", "- promo: Your CV (PDF, Word or a photo)",
  "- promo: I agree that Zesty Solutions may keep my CV for 6 months to match me with jobs, and share it with an employer only after asking me. I can delete it at any time.",
  "- promo: Keep me in the talent pool for 12 months (optional).", "- promo: Send my CV",
  "+ site:  Coming soon", "+ site:  Coming soon — email us your CV at [email]",
  "+ site:  The online CV form opens once our privacy notice is published. Until then, email your CV and we will reply. Free, and you can ask us to delete it any time.",
  "- promo: Privacy notice", "- promo: Delete my data", "+ site:  Privacy notice (coming soon)", "+ site:  Delete my data (coming soon)",
]);
const unexpected = out.filter((l) => !AGREED.has(l));
const lines = [
  `RR-431 promo words · ${new Date().toISOString()} · ${a.length} text lines in the promo, ${b.length} on the site, ${L[0][0]} identical and in the same order`,
  ...out.map((l) => `${AGREED.has(l) ? "  agreed " : "  UNEXPECTED "}${l}`),
  unexpected.length ? `FAIL: ${unexpected.length} difference(s) beyond the agreed changes` : `PASS: every difference is one of the ${AGREED.size} agreed changes`,
];
writeFileSync(join(import.meta.dirname, "promo-words-result.txt"), lines.join("\n") + "\n");
console.log(lines.join("\n"));
process.exitCode = unexpected.length ? 1 : 0; // not process.exit(): on Windows it can abort while fetch connections close
