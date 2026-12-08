// RR-431b · the brand colours keep text contrast at least 4.5:1 (WCAG 2.x AA, normal text). Every text/background pair the
// public page and the admin use is listed here with where it appears; the script computes each ratio and fails below 4.5.
//   npx tsx scripts/proof/contrast.mts   → scripts/proof/contrast-result.txt
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { BRAND } from "../../src/lib/brand.ts";

const lum = (hex: string) => {
  const n = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// [text, background, where]
// RR-436 · the public site's pairs are read from src/lib/brand.ts (the same values globals.css declares — checked by the RR-436
// text gate), so changing a brand colour here changes this proof too.
const B = BRAND;
const PAIRS: [string, string, string][] = [
  [B.bg, B.magenta, "primary buttons, header «Upload CV», how-it-works employer steps, WhatsApp call to action"],
  [B.bg, B.purple, "dark buttons, job-seeker steps, floating WhatsApp button, call-to-action band heading"],
  [B.purple, B.bg, "links, outlined buttons, hero sub-line, track notes"],
  [B.magenta, B.bg, "category chip icons, focus colour, header links on hover (text)"],
  [B.purple, B.pink, "pills, «Closes», white button hover, live-market labels"],
  [B.purple, B.lilac, "tags, form success and «We read this from your CV» boxes"],
  [B.ink, B.bg, "body text"],
  [B.ink, B.pink, "service titles"],
  [B.ink, B.lilac, "job titles section background, manage-link box"],
  [B.ink2, B.bg, "secondary text"],
  [B.ink2, B.pink, "service lines"],
  [B.ink2, B.lilac, "Zesty jobs intro on its section"],
  [B.muted, B.bg, "muted text, closing dates, form hints"],
  [B.muted, B.lilac, "muted text on the jobs section"],
  ["#FFFFFF", B.night, "stat band statements, footer headings"],
  [B.onDark, B.night, "stat notes, footer text"],
  [B.onDarkLink, B.night, "footer links"],
  [B.purple, "#FFFFFF", "white button on the call-to-action band"],
  // RR-432 · the AlmiWorld family bar (copied kit) and the forms
  ["#FBEFF8", "#2B1028", "AlmiWorld family bar: menu text"],
  ["#FFFFFF", "#C2412D", "AlmiWorld family bar: «Home» button"],
  ["#3D1838", "#FFF7EE", "AlmiWorld family bar: open menu links"],
  ["#FFC9A9", "#2B1028", "AlmiWorld family bar: phone menu headings"],
  ["#991B1B", "#FEF2F2", "form error message"],
  [B.ink, "#FBFAFE", "«Applying for» reference box"],
  // the admin (staff only; not restyled by RR-436)
  ["#EDEAF7", "#14112B", "admin top bar"],
  ["#C4B5FD", "#2A2550", "admin nav (current page)"],
  ["#FFFFFF", "#6D28D9", "admin «New» chip and primary button"],
  ["#166534", "#DCFCE7", "admin health: working"],
  ["#5B21B6", "#F3EEFF", "admin health: empty"],
];
const lines = [`RR-431b/RR-436 contrast · WCAG 2.x, AA normal text needs 4.5:1`];
let bad = 0;
for (const [fg, bg, where] of PAIRS) {
  const r = ratio(fg, bg);
  if (r < 4.5) bad++;
  lines.push(`${r >= 4.5 ? "PASS" : "FAIL"} ${r.toFixed(2)}:1  ${fg} on ${bg}  — ${where}`);
}
lines.push(bad ? `${bad} pair(s) below 4.5:1` : `all ${PAIRS.length} pairs ≥ 4.5:1`);
writeFileSync(join(import.meta.dirname, "contrast-result.txt"), lines.join("\n") + "\n");
console.log(lines.join("\n"));
process.exitCode = bad ? 1 : 0;
