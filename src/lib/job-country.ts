// RR-432a (8b) · fully international: the public job search offers every country that has a job, read from the jobs
// themselves — never a fixed short list. A job's country is the last part of its location ("DHA Phase 8, Lahore, Pakistan" →
// "Pakistan"); a location that only says it is remote counts as "Remote".

export const ALL_COUNTRIES = "All countries";

export function jobCountry(location: string): string {
  const parts = location.split(",").map((p) => p.trim()).filter(Boolean);
  const last = (parts.at(-1) ?? "").replace(/\s*\(.*\)\s*$/, "").trim();
  if (!last) return "";
  if (parts.length === 1 && /\bremote\b|\banywhere\b|\bworldwide\b/i.test(last)) return "Remote";
  return last;
}

/** Every country that has at least one of these jobs, A–Z ("Remote" last). */
export function jobCountries(jobs: { location: string }[]): string[] {
  const set = new Set(jobs.map((j) => jobCountry(j.location)).filter(Boolean));
  const remote = set.delete("Remote");
  return [...[...set].sort((a, b) => a.localeCompare(b)), ...(remote ? ["Remote"] : [])];
}

/** The filter: "All countries" (or nothing) keeps every job; a country keeps its jobs. "Abroad" (old links) = not Pakistan. */
export function matchesCountry(location: string, country: string | undefined): boolean {
  if (!country || country === ALL_COUNTRIES) return true;
  if (country === "Abroad") return jobCountry(location).toLowerCase() !== "pakistan";
  return jobCountry(location).toLowerCase() === country.trim().toLowerCase();
}
