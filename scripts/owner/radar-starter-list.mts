// RR-432a · the Job Radar STARTER LIST: real employers with a public job board the radar's adapters read
// (src/lib/radar/adapters.ts). Every board was verified on 4 Dec 2026 with ONE request to its public API: it answered and held open
// jobs, and its own company name (where the provider gives one) or its job locations matched the company. Talent marketplaces
// (they compete with Zesty), aggregators and boards of a different company with the same name were left out; see the RR-432a
// report for every candidate that failed. Fully international (owner decision, 4 Dec 2026): no region over about a third.
// country = headquarters. A Pakistan office is noted in tags ("pakistan-office"). Loaded by scripts/owner/load-radar-starter.mts.
import type { Ats } from "@prisma/client";

export type Region = "Pakistan" | "Gulf / MENA" | "Europe" | "UK" | "North America" | "Asia-Pacific" | "Africa" | "Latin America" | "Remote-first";
export type StarterCompany = { name: string; country: string; region: Region; ats: Exclude<Ats, "MANUAL">; token: string; tags: string[] };

const G = "GREENHOUSE", L = "LEVER", A = "ASHBY", W = "WORKABLE", S = "SMARTRECRUITERS";
const c = (name: string, country: string, region: Region, ats: StarterCompany["ats"], token: string, tags: string[]): StarterCompany => ({ name, country, region, ats, token, tags });

export const STARTER: StarterCompany[] = [
  // ── Gulf / MENA (8) ──
  c("Careem", "UAE", "Gulf / MENA", G, "careem", ["tech", "operations", "sales"]),
  c("Tamara", "Saudi Arabia", "Gulf / MENA", G, "tamara", ["fintech", "tech"]),
  c("Foodics", "Saudi Arabia", "Gulf / MENA", W, "foodics", ["tech", "sales", "finance"]),
  c("Ziina", "UAE", "Gulf / MENA", A, "ziina", ["fintech", "tech"]),
  c("Lean Technologies", "Saudi Arabia", "Gulf / MENA", A, "leantech", ["fintech", "tech"]),
  c("Thndr", "Egypt", "Gulf / MENA", A, "thndr", ["fintech", "tech"]),
  c("Tamatem Games", "Jordan", "Gulf / MENA", W, "tamatem", ["games", "marketing"]),
  c("NMC Healthcare", "UAE", "Gulf / MENA", S, "NMCHealthcare", ["healthcare"]),
  // ── Europe (18) ──
  c("Delivery Hero (talabat, HungerStation, foodpanda)", "Germany", "Europe", S, "DeliveryHero", ["operations", "tech", "pakistan-office", "gulf-office"]),
  c("Bosch", "Germany", "Europe", S, "BoschGroup", ["engineering", "tech", "trades"]),
  c("n8n", "Germany", "Europe", A, "n8n", ["tech", "remote"]),
  c("Celonis", "Germany", "Europe", G, "celonis", ["tech", "sales"]),
  c("N26", "Germany", "Europe", G, "n26", ["fintech", "customer support"]),
  c("HelloFresh", "Germany", "Europe", G, "hellofresh", ["operations", "tech", "marketing"]),
  c("Contentful", "Germany", "Europe", G, "contentful", ["tech", "sales"]),
  c("Trade Republic", "Germany", "Europe", G, "traderepublicbank", ["fintech", "tech"]),
  c("SumUp", "Germany", "Europe", G, "sumup", ["fintech", "sales"]),
  c("Adyen", "Netherlands", "Europe", G, "adyen", ["fintech", "tech", "sales"]),
  c("Miro", "Netherlands", "Europe", G, "realtimeboardglobal", ["tech", "sales"]),
  c("Wolt", "Finland", "Europe", G, "wolt", ["operations", "sales", "tech"]),
  c("Typeform", "Spain", "Europe", G, "typeform", ["tech", "remote"]),
  c("Spotify", "Sweden", "Europe", L, "spotify", ["tech", "marketing"]),
  c("Accor", "France", "Europe", S, "AccorHotel", ["hospitality", "operations", "gulf-office"]),
  c("Sodexo", "France", "Europe", S, "Sodexo", ["operations", "healthcare", "hospitality"]),
  c("Ubisoft", "France", "Europe", S, "Ubisoft2", ["tech", "games", "gulf-office"]),
  c("Experian", "Ireland", "Europe", S, "Experian", ["tech", "fintech"]),
  // ── UK (7) ──
  c("Canonical", "UK", "UK", G, "canonical", ["tech", "remote", "finance"]),
  c("Monzo", "UK", "UK", G, "monzo", ["fintech", "customer support"]),
  c("Deliveroo", "UK", "UK", G, "deliveroo", ["operations", "sales", "tech"]),
  c("Synthesia", "UK", "UK", A, "synthesia", ["tech", "ai", "sales"]),
  c("ElevenLabs", "UK", "UK", A, "elevenlabs", ["tech", "ai"]),
  c("Paddle", "UK", "UK", A, "paddle", ["fintech", "customer support"]),
  c("Multiverse", "UK", "UK", A, "multiverse", ["edtech", "sales"]),
  // ── North America (28) ──
  c("Motive", "USA", "North America", G, "gomotive", ["tech", "sales", "operations", "pakistan-office"]),
  c("Educative", "USA", "North America", L, "educative", ["edtech", "marketing", "pakistan-office"]),
  c("Vercel", "USA", "North America", G, "vercel", ["tech", "sales", "remote"]),
  c("Coinbase", "USA", "North America", G, "coinbase", ["fintech", "tech"]),
  c("Datadog", "USA", "North America", G, "datadog", ["tech", "sales"]),
  c("Cloudflare", "USA", "North America", G, "cloudflare", ["tech", "security", "sales"]),
  c("Twilio", "USA", "North America", G, "twilio", ["tech", "sales", "remote"]),
  c("MongoDB", "USA", "North America", G, "mongodb", ["tech", "sales"]),
  c("Okta", "USA", "North America", G, "okta", ["tech", "security"]),
  c("Elastic", "USA", "North America", G, "elastic", ["tech", "remote"]),
  c("Mozilla", "USA", "North America", G, "mozilla", ["tech", "remote"]),
  c("Figma", "USA", "North America", G, "figma", ["tech", "design", "sales"]),
  c("Reddit", "USA", "North America", G, "reddit", ["tech", "marketing", "sales"]),
  c("Instacart", "USA", "North America", G, "instacart", ["tech", "operations"]),
  c("Brex", "USA", "North America", G, "brex", ["fintech", "sales"]),
  c("Ramp", "USA", "North America", A, "ramp", ["fintech", "tech"]),
  c("Notion", "USA", "North America", A, "notion", ["tech", "sales"]),
  c("Replit", "USA", "North America", A, "replit", ["tech", "ai"]),
  c("Scale AI", "USA", "North America", G, "scaleai", ["tech", "ai", "sales"]),
  c("Tailscale", "Canada", "North America", G, "tailscale", ["tech", "remote", "marketing"]),
  c("Render", "USA", "North America", A, "render", ["tech", "remote"]),
  c("Western Digital", "USA", "North America", S, "WesternDigital", ["engineering", "tech", "manufacturing"]),
  c("Gusto", "USA", "North America", G, "gusto", ["tech", "hr", "finance"]),
  c("Dropbox", "USA", "North America", G, "dropbox", ["tech", "remote"]),
  c("Netlify", "USA", "North America", G, "netlify", ["tech", "marketing", "remote"]),
  c("Airtable", "USA", "North America", G, "airtable", ["tech", "sales"]),
  c("Discord", "USA", "North America", G, "discord", ["tech", "sales"]),
  c("Lattice", "USA", "North America", G, "lattice", ["tech", "hr", "sales"]),
  // ── Asia-Pacific (6) ──
  c("Canva", "Australia", "Asia-Pacific", S, "Canva", ["tech", "design", "sales"]),
  c("Culture Amp", "Australia", "Asia-Pacific", G, "cultureamp", ["tech", "hr", "sales"]),
  c("Grab", "Singapore", "Asia-Pacific", S, "Grab", ["operations", "tech", "marketing"]),
  c("Ninja Van", "Singapore", "Asia-Pacific", L, "ninjavan", ["logistics", "operations"]),
  c("CRED", "India", "Asia-Pacific", L, "cred", ["fintech", "operations"]),
  c("Freshworks", "India", "Asia-Pacific", S, "Freshworks", ["tech", "sales", "customer support"]),
  // ── Africa (1) ──
  c("Moniepoint", "Nigeria", "Africa", G, "moniepoint", ["fintech", "tech"]),
  // ── Latin America (7) ──
  c("Wildlife Studios", "Brazil", "Latin America", G, "wildlifestudios", ["tech", "games"]),
  c("QuintoAndar", "Brazil", "Latin America", G, "quintoandar", ["tech", "operations", "sales"]),
  c("VTEX", "Brazil", "Latin America", G, "vtex", ["tech"]),
  c("Wellhub (Gympass)", "Brazil", "Latin America", G, "gympass", ["tech", "sales"]),
  c("EBANX", "Brazil", "Latin America", G, "ebanx", ["fintech", "sales"]),
  c("Kavak", "Mexico", "Latin America", L, "kavak", ["sales", "operations", "tech"]),
  c("Clara", "Mexico", "Latin America", G, "clara", ["fintech", "sales"]),
  // ── Remote-first, hiring worldwide (17) ──
  c("GitLab", "Remote", "Remote-first", G, "gitlab", ["tech", "remote"]),
  c("Zapier", "Remote", "Remote-first", A, "zapier", ["tech", "sales", "remote"]),
  c("Supabase", "Remote", "Remote-first", A, "supabase", ["tech", "remote", "finance"]),
  c("PostHog", "Remote", "Remote-first", A, "posthog", ["tech", "customer support", "remote"]),
  c("Buffer", "Remote", "Remote-first", A, "buffer", ["tech", "remote"]),
  c("Wikimedia Foundation", "Remote", "Remote-first", G, "wikimedia", ["tech", "remote"]),
  c("DuckDuckGo", "Remote", "Remote-first", A, "duck-duck-go", ["tech", "remote"]),
  c("Linear", "Remote", "Remote-first", A, "linear", ["tech", "remote"]),
  c("Railway", "Remote", "Remote-first", A, "railway", ["tech", "remote"]),
  c("Kraken", "Remote", "Remote-first", A, "kraken.com", ["fintech", "marketing", "remote"]),
  c("Binance", "Remote", "Remote-first", L, "binance", ["fintech", "remote", "gulf-office"]),
  c("OKX", "Remote", "Remote-first", G, "okx", ["fintech", "marketing", "gulf-office"]),
  c("Toloka", "Remote", "Remote-first", G, "toloka", ["ai", "remote"]),
  c("Invisible Technologies", "Remote", "Remote-first", G, "invisibletech", ["ai", "operations", "remote"]),
  c("Nethermind", "Remote", "Remote-first", A, "nethermind", ["tech", "remote"]),
  c("Consensys (MetaMask)", "Remote", "Remote-first", G, "consensys", ["tech", "fintech", "remote"]),
  c("Grafana Labs", "Remote", "Remote-first", G, "grafanalabs", ["tech", "sales", "remote"]),
];

/** The public board page: what Saniha opens, and what src/lib/radar/detect.ts reads back to the same provider and board. */
export function careersUrl(ats: StarterCompany["ats"], token: string): string {
  const t = encodeURIComponent(token);
  if (ats === "GREENHOUSE") return `https://job-boards.greenhouse.io/${t}`;
  if (ats === "LEVER") return `https://jobs.lever.co/${t}`;
  if (ats === "LEVER_EU") return `https://jobs.eu.lever.co/${t}`;
  if (ats === "ASHBY") return `https://jobs.ashbyhq.com/${t}`;
  if (ats === "WORKABLE") return `https://apply.workable.com/${t}/`;
  // RR-434
  if (ats === "MANATAL") return `https://www.careers-page.com/${t}`;
  if (ats === "RECRUITEE") return `https://${t}.recruitee.com/`;
  if (ats === "BREEZY") return `https://${t}.breezy.hr/`;
  if (ats === "PERSONIO") return `https://${t}.jobs.personio.de/`;
  if (ats === "BAMBOOHR") return `https://${t}.bamboohr.com/careers`;
  if (ats === "TEAMTAILOR") return `https://${t}.teamtailor.com/jobs`;
  if (ats === "HIREHIVE") return `https://${t}.hirehive.com/`;
  return `https://careers.smartrecruiters.com/${t}`;
}

export const starterNote = (ats: StarterCompany["ats"], token: string) => `starter list, found via ${careersUrl(ats, token)}`;
