// RR-432a · one name per country for the radar's counts. The job boards disagree: SmartRecruiters gives ISO codes ("au", "MY"),
// others names ("United States", "USA"), Greenhouse often only a location line ("Berlin, Germany"). An opening's country is its
// board's own country, else the country in its location, else its company's country; then one English name for all spellings.
// RR-434 · one name per country ("Hong Kong SAR China" and "Hong Kong" are one; local spellings such as "Deutschland" or
// "Brasil" too), and a location with SEVERAL countries, or a region with no single clear country ("US | EU", "European Union",
// "APAC"), counts as "Multiple countries". A remote job whose location names only a region ("Home based - EMEA") stays "Remote".
// In a location line a two-letter part is a state or province ("San Francisco, CA" is California, not Canada), never a country
// code — except UK, US, USA, UAE and KSA. Nothing is stored: the name is worked out when a page counts the opening.
import { jobCountry } from "@/lib/job-country";

export const MULTIPLE = "Multiple countries";

const ALIAS: Record<string, string> = {
  usa: "United States", us: "United States", "u.s.": "United States", "u.s.a.": "United States", "united states of america": "United States", america: "United States",
  uk: "United Kingdom", gb: "United Kingdom", "great britain": "United Kingdom", england: "United Kingdom", scotland: "United Kingdom", wales: "United Kingdom", "northern ireland": "United Kingdom", "united kingdom of great britain and northern ireland": "United Kingdom",
  uae: "United Arab Emirates", ae: "United Arab Emirates", emirates: "United Arab Emirates", ksa: "Saudi Arabia", "kingdom of saudi arabia": "Saudi Arabia",
  remote: "Remote", anywhere: "Remote", worldwide: "Remote", global: "Remote",
  // RR-434: one name for the spellings the boards and Intl use
  "hong kong sar china": "Hong Kong", "hong kong sar": "Hong Kong", "hong kong s.a.r.": "Hong Kong", "macao sar china": "Macau", macao: "Macau",
  "myanmar (burma)": "Myanmar", burma: "Myanmar", "czech republic": "Czechia", turkey: "Türkiye", turkiye: "Türkiye",
  "korea": "South Korea", "republic of korea": "South Korea", "korea, republic of": "South Korea", "korea (south)": "South Korea",
  "viet nam": "Vietnam", "russian federation": "Russia", "ivory coast": "Côte d’Ivoire", "cote d'ivoire": "Côte d’Ivoire", "côte d'ivoire": "Côte d’Ivoire",
  "congo - kinshasa": "DR Congo", "democratic republic of the congo": "DR Congo", "congo - brazzaville": "Republic of the Congo",
  "the netherlands": "Netherlands", holland: "Netherlands", nederland: "Netherlands", deutschland: "Germany", "españa": "Spain", espana: "Spain",
  "méxico": "Mexico", brasil: "Brazil", polska: "Poland", italia: "Italy", "österreich": "Austria", schweiz: "Switzerland", suisse: "Switzerland",
  belgique: "Belgium", "belgië": "Belgium", "magyarország": "Hungary", "česko": "Czechia", "românia": "Romania", "türkiye cumhuriyeti": "Türkiye",
  "slovak republic": "Slovakia", "taiwan, province of china": "Taiwan", "iran, islamic republic of": "Iran", "people's republic of china": "China", prc: "China",
  "st. kitts & nevis": "Saint Kitts and Nevis", "trinidad & tobago": "Trinidad and Tobago", "bosnia & herzegovina": "Bosnia and Herzegovina",
};
/** words that name a region of several countries */
const REGION = /^(eu|european union|europe|emea|apac|asia[ -]pacific|apj|latam|latin america|americas|north america|south america|dach|nordics?|benelux|gcc|mena|middle east|africa|asia|cee|anz|sea|southeast asia|global|international|multiple (locations|countries))$/i;
/** a two-letter part that IS a country in a location line (other two-letter parts are states and provinces) */
const LOCATION_CODES = new Set(["uk", "us", "usa", "uae", "ksa"]);

const names = (() => { try { return new Intl.DisplayNames(["en"], { type: "region" }); } catch { return null; } })();
const one = (n: string) => ALIAS[n.toLowerCase()] ?? n;

// every English country name Intl knows, in its one spelling ("Hong Kong", "Myanmar"…), to accept a location part only when it
// IS a country
const KNOWN = (() => {
  const set = new Set<string>(Object.values(ALIAS));
  set.delete("Remote");
  if (!names) return set;
  for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
    const code = String.fromCharCode(a, b);
    try { const n = names.of(code); if (n && n !== code && !/^(EU|EZ|UN|QO|XA|XB|ZZ)$/.test(code)) set.add(one(n)); } catch { /* not a code */ }
  }
  return set;
})();
const KNOWN_LOWER = new Map([...KNOWN].map((n) => [n.toLowerCase(), n]));

export function countryName(raw: string | null | undefined): string {
  const t = (raw ?? "").trim();
  if (!t) return "";
  if (REGION.test(t) || /\s[|/]\s|\s?\|\s?/.test(t)) return MULTIPLE; // "European Union", "US | EU"
  const k = t.toLowerCase();
  if (ALIAS[k]) return ALIAS[k];
  if (/^[a-z]{2}$/i.test(t) && names) {
    try { const n = names.of(t.toUpperCase()); if (n && n.toUpperCase() !== t.toUpperCase()) return one(n); } catch { /* not a region code */ }
  }
  return KNOWN_LOWER.get(k) ?? t;
}

/** the country a part of a location line names, or "region", or null (a city, a state, "Hybrid") */
function partCountry(part: string): string | "region" | null {
  const p = part.replace(/\(.*?\)/g, " ").replace(/\b(remote|hybrid|on-?site|in-office|office based|home ?based|based)\b/gi, " ").replace(/[-–—:]+/g, " ").replace(/\s+/g, " ").trim();
  if (!p) return null;
  if (REGION.test(p)) return "region";
  if (/^[a-z]{2}$/i.test(p) && !LOCATION_CODES.has(p.toLowerCase())) return null; // a state or province code
  const k = p.toLowerCase();
  if (ALIAS[k] && ALIAS[k] !== "Remote") return ALIAS[k];
  return KNOWN_LOWER.get(k) ?? null;
}

/** every country (and whether a region) named by a location line with one or more places */
export function locationCountries(location: string): { countries: Set<string>; region: boolean } {
  const countries = new Set<string>();
  let region = false;
  const places = location.split(/\s*[;|•]\s*|\s+or\s+|\s*\n\s*/i).map((x) => x.trim()).filter(Boolean);
  for (const place of places) {
    // the parts of one place, the country last ("Toronto, ON, Canada", "Sao Paulo / SP / Brazil", "Remote - Europe")
    const parts = place.split(/\s*[,/]\s*|\s+-\s+/).map((x) => x.trim()).filter(Boolean);
    let found: string | null = null;
    for (let i = parts.length - 1; i >= 0 && !found; i--) {
      const c = partCountry(parts[i]);
      if (c === "region") region = true;
      else if (c) found = c;
    }
    if (!found) { const whole = partCountry(place); if (whole === "region") region = true; else if (whole) found = whole; }
    if (found) countries.add(found);
  }
  return { countries, region };
}

/** The country to count an opening under. */
export function openingCountry(o: { country: string | null; location: string | null; remote: boolean; companyCountry: string | null }): string {
  const fromLocation = o.location ? locationCountries(o.location) : { countries: new Set<string>(), region: false };
  const n = fromLocation.countries.size;
  if (n > 1) return MULTIPLE; // several countries in the location
  const own = countryName(o.country);
  if (own === MULTIPLE) return o.remote && n === 0 ? "Remote" : MULTIPLE;
  if (n === 1 && fromLocation.region && !own) return MULTIPLE; // "US | EU", "Germany; EMEA": no single clear country
  if (own && own !== "Remote") return own;
  if (n === 1) return [...fromLocation.countries][0];
  // a remote job, or a remote / home-based job for a region ("Home based - EMEA")
  if (o.remote || (fromLocation.region && /\b(remote|home ?based)\b/i.test(o.location ?? ""))) return "Remote";
  if (fromLocation.region) return MULTIPLE;
  // an old-style last part (RR-432a), still accepted when it IS a country — but never a two-letter state ("San Francisco, CA")
  const lastRaw = o.location ? jobCountry(o.location.split(/[;|•/]/)[0]) : "";
  const last = /^[a-z]{2}$/i.test(lastRaw) && !LOCATION_CODES.has(lastRaw.toLowerCase()) ? "" : countryName(lastRaw);
  if (KNOWN.has(last)) return last;
  return countryName(o.companyCountry) || "unknown";
}
