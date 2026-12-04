// What is stored about an opening's text: a SHORT plain-text summary, with personal data removed (spec §4.3: "No personal
// data. Recruiter names and emails inside descriptions are not stored."). A sentence that carries an email, a phone number, a
// link, or speaks about a contact person is dropped whole — not masked — so a name next to it goes with it.

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…" };

/** HTML (possibly entity-escaped, as Greenhouse and Workable send it) → plain text. */
export function plainText(html: string): string {
  let s = html;
  // descriptions sometimes arrive escaped once (&lt;p&gt;): unescape the angle brackets first, then strip tags
  if (/&lt;\/?[a-z]/i.test(s)) s = s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  s = s
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
  return s.replace(/[ \t\f\v ]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
}

const PERSONAL = [
  /[\w.+-]+@[\w-]+\.[\w.-]+/, // an email address
  /\b[\w.+-]+\s*(\[at\]|\(at\)| at )\s*[\w-]+\s*(\[dot\]|\(dot\)| dot )/i, // an obfuscated email
  /\+?\d[\d\s().-]{7,}\d/, // a phone number (8+ digits with separators)
  /https?:\/\/|www\./i, // a link
  /linkedin|whatsapp|telegram|skype|calendly/i,
  /\b(recruiter|recruiting partner|talent (partner|acquisition|team member)|hiring manager|sourcer|contact (me|us|person)|reach out|get in touch|e-?mail (me|us)|call (me|us)|message me|dm me)\b/i,
  /\b(my name is|i am|i'm|i’m)\b/i, // a person speaking about themselves
];

export const SUMMARY_MAX = 280;

/** A short summary with every sentence that could carry personal data dropped. null when nothing safe is left. */
export function safeSummary(text: string | null | undefined, max = SUMMARY_MAX): string | null {
  if (!text) return null;
  const sentences = plainText(text)
    .split(/\n+|(?<=[.!?])\s+/)
    .map((x) => x.trim())
    .filter((x) => x.length > 2 && !PERSONAL.some((re) => re.test(x)));
  let out = "";
  for (const s of sentences) {
    const next = out ? `${out} ${s}` : s;
    if (next.length > max) {
      if (!out) out = s.slice(0, max - 1).replace(/\s+\S*$/, "") + "…";
      else out += " …";
      break;
    }
    out = next;
  }
  return out || null;
}

/** True when a stored text still carries something that looks personal (used by tests and the radar's own self-check). */
export function looksPersonal(text: string): boolean {
  return PERSONAL.slice(0, 5).some((re) => re.test(text));
}
