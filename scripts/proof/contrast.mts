// RR-431b · the brand colours keep text contrast at least 4.5:1 (WCAG 2.x AA, normal text). Every text/background pair the
// public page and the admin use is listed here with where it appears; the script computes each ratio and fails below 4.5.
//   npx tsx scripts/proof/contrast.mts   → scripts/proof/contrast-result.txt
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const lum = (hex: string) => {
  const n = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// [text, background, where]
const PAIRS: [string, string, string][] = [
  ["#FFFFFF", "#6D28D9", "primary buttons (Browse open jobs, Drop your CV, Apply), step 1 badge"],
  ["#6D28D9", "#FFFFFF", "violet accent text on white"],
  ["#5B21B6", "#FFFFFF", "logo «Solutions», links (--violet), CV email link"],
  ["#5B21B6", "#FAF8FF", "logo «Solutions» on the page background"],
  ["#5B21B6", "#F3EEFF", "«Sample listing» and «Coming soon» pills"],
  ["#FFFFFF", "#5B21B6", "step 2 badge"],
  ["#3B2A99", "#EEE9FF", "«For IT companies» pill"],
  ["#14112B", "#FAF8FF", "body text (--ink) on the page background"],
  ["#3B3757", "#FAF8FF", "secondary text (--ink2) on the page background"],
  ["#5D5A78", "#FAF8FF", "muted text (--muted) on the page background"],
  ["#5D5A78", "#FFFFFF", "muted text on cards"],
  ["#3B3757", "#F5F3FF", "How it works, step 1 card"],
  ["#3B3757", "#F0FDF4", "How it works, step 3 card"],
  ["#14112B", "#F0FDF4", "founder quote"],
  ["#5D5A78", "#EDE9FE", "photo placeholder caption (gradient start)"],
  // RR-432 · the AlmiWorld family bar (copied kit) and the forms
  ["#FBEFF8", "#2B1028", "AlmiWorld family bar: menu text"],
  ["#FFFFFF", "#C2412D", "AlmiWorld family bar: «Home» button"],
  ["#3D1838", "#FFF7EE", "AlmiWorld family bar: open menu links"],
  ["#FFC9A9", "#2B1028", "AlmiWorld family bar: phone menu headings"],
  ["#991B1B", "#FEF2F2", "form error message"],
  ["#166534", "#DCFCE7", "form success message"],
  ["#4C1D95", "#F3EEFF", "«We read this from your CV…» and «Applying for»"],
  ["#14112B", "#F3F0FA", "the private manage link box"],
  ["#14112B", "#FFFFFF", "form labels and fields"],
  ["#C4B5FD", "#14112B", "footer links (Privacy notice, Delete my data, AlmiWorld family)"],
  ["#5D5A78", "#DCFCE7", "photo placeholder caption (gradient end)"],
  ["#166534", "#DCFCE7", "«Closes …» pill, «After» label"],
  ["#14532D", "#4ADE80", "step 3 badge"],
  ["#14532D", "#DCFCE7", "«After» text"],
  ["#FFFFFF", "#6D28D9", "CV section heading (gradient start)"],
  ["#FFFFFF", "#7C3AED", "CV section heading (gradient end)"],
  ["#F5F3FF", "#6D28D9", "CV section text (gradient start)"],
  ["#14112B", "#BBF7D0", "hero «That's Zesty.» highlight"],
  ["#F5F3FF", "#7C3AED", "CV section text (gradient end)"],
  ["#C9C4E6", "#14112B", "footer text"],
  ["#A78BFA", "#14112B", "footer «Solutions»"],
  ["#C4B5FD", "#14112B", "footer links (email, LinkedIn, privacy)"],
  ["#EDEAF7", "#14112B", "skills strip, admin top bar"],
  ["#C4B5FD", "#2A2550", "admin nav (current page)"],
  ["#FFFFFF", "#6D28D9", "admin «New» chip and primary button"],
  ["#166534", "#DCFCE7", "admin health: working"],
  ["#5B21B6", "#F3EEFF", "admin health: empty"],
];
const lines = [`RR-431b contrast · WCAG 2.x, AA normal text needs 4.5:1`];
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
