// RR-432a · one name per country for the radar's counts. The job boards disagree: SmartRecruiters gives ISO codes ("au", "MY"),
// others names ("United States", "USA"), Greenhouse often only a location line ("Berlin, Germany"). An opening's country is its
// board's own country, else the last part of its location, else its company's country; then one English name for all spellings.
import { jobCountry } from "@/lib/job-country";

const ALIAS: Record<string, string> = {
  usa: "United States", us: "United States", "u.s.": "United States", "united states of america": "United States",
  uk: "United Kingdom", gb: "United Kingdom", "great britain": "United Kingdom", england: "United Kingdom", scotland: "United Kingdom", wales: "United Kingdom",
  uae: "United Arab Emirates", ae: "United Arab Emirates", ksa: "Saudi Arabia",
  remote: "Remote", anywhere: "Remote", worldwide: "Remote", global: "Remote",
};
const names = (() => { try { return new Intl.DisplayNames(["en"], { type: "region" }); } catch { return null; } })();

// every English country name Intl knows ("Germany", "Hong Kong SAR China"…), to accept a location part only when it IS a country
const KNOWN = (() => {
  const set = new Set<string>(Object.values(ALIAS));
  if (!names) return set;
  for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
    const code = String.fromCharCode(a, b);
    try { const n = names.of(code); if (n && n !== code) set.add(ALIAS[n.toLowerCase()] ?? n); } catch { /* not a code */ }
  }
  return set;
})();

export function countryName(raw: string | null | undefined): string {
  const t = (raw ?? "").trim();
  if (!t) return "";
  const k = t.toLowerCase();
  if (ALIAS[k]) return ALIAS[k];
  if (/^[a-z]{2}$/i.test(t) && names) {
    try { const n = names.of(t.toUpperCase()); if (n && n.toUpperCase() !== t.toUpperCase()) return ALIAS[n.toLowerCase()] ?? n; } catch { /* not a region code */ }
  }
  return t;
}

/** The country to count an opening under. */
export function openingCountry(o: { country: string | null; location: string | null; remote: boolean; companyCountry: string | null }): string {
  const own = countryName(o.country);
  if (own) return own;
  const fromLocation = o.location ? countryName(jobCountry(o.location.split(/[;|•/]/)[0])) : "";
  if (KNOWN.has(fromLocation)) return fromLocation; // a city, a state or "Hybrid" is not a country: fall through
  if (o.remote) return "Remote";
  return countryName(o.companyCountry) || "unknown";
}
