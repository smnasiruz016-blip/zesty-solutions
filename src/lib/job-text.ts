// RR-436 · how a Zesty job's description becomes its public page. A published job's description holds labelled lines:
//   Key requirements: …   ·   Pay: … (only when the post stated one)   ·   How to apply: …
// Only those three labels are shown in public. Any other line (the loader's "Source ref: …", "Posted (approx.): …", Saniha's
// "BEFORE PUBLISHING …" reminder) stays in the admin and is never printed on the site. Pure: no database.
export type JobSections = { requirements: string; pay: string; howToApply: string };

const LABELS: [keyof JobSections, RegExp][] = [
  ["requirements", /^Key requirements(?: \(from the post\))?:\s*(.+)$/i],
  ["pay", /^Pay(?: \(from the post\))?:\s*(.+)$/i],
  ["howToApply", /^How to apply(?: \(from the post\))?:\s*(.+)$/i],
];

export function jobSections(description: string): JobSections {
  const out: JobSections = { requirements: "", pay: "", howToApply: "" };
  for (const raw of description.split(/\r?\n/)) {
    const line = raw.trim();
    for (const [k, re] of LABELS) {
      const m = line.match(re);
      if (m && !out[k]) out[k] = m[1].trim();
    }
  }
  return out;
}

/** "Lahore" / "Remote" for the LinkedIn post's "[City/Remote]" and hashtag: the first place word of the location */
export function cityOrRemote(location: string, workMode: string): string {
  if (/remote/i.test(workMode) || /^\s*(full-time\s+)?remote\b/i.test(location)) return "Remote";
  const known = location.match(/\b(Lahore|Karachi|Islamabad|Rawalpindi|Faisalabad|Multan|Peshawar|Dubai|Abu Dhabi|Riyadh|Doha|London)\b/i);
  if (known) return known[1];
  const first = location.split(/[;,]/).map((x) => x.trim()).filter((x) => x && !/^on-?site$/i.test(x))[0];
  return first || location.trim();
}

/** "8 Jan 2027" */
export const shortDate = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
