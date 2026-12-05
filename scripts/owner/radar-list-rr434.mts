// RR-434 · more real employers for the Job Radar, found on the twelve board systems (src/lib/radar/adapters.ts and
// adapters-more.ts). Candidates: the RR-432a names with no board found, the 2 timeouts, the Workable names left unverified
// (Workable answered 429 then), and more Pakistani and Gulf companies. Each board was read on 5 Dec 2026, one company at a time
// with a pause; it held open jobs, and its job titles and locations were checked BY HAND against the company. Left out: talent
// marketplaces (they compete with Zesty), boards of a different company with the same name (for example a Dutch "Contour", a US
// "Abacus", a Swedish gym "STC"), boards holding only test or "send your CV" posts, and companies already on the starter list.
// No company was dropped because it does not hire in Pakistan. country = headquarters. Loaded by
//   scripts/owner/load-radar-starter.mts --list=rr434   (ONLY after the RR-434 PR is merged and deployed).
import type { Region, StarterCompany } from "./radar-starter-list.mts";

const c = (name: string, country: string, region: Region, ats: StarterCompany["ats"], token: string, tags: string[]): StarterCompany => ({ name, country, region, ats, token, tags });

export const RR434: StarterCompany[] = [
  // ── Pakistan (10, and NymCard below it: a Gulf company with a Pakistan office) ──
  c("Bazaar Technologies", "Pakistan", "Pakistan", "MANATAL", "bazaar-technologies", ["tech", "operations"]),
  c("Clustox", "Pakistan", "Pakistan", "MANATAL", "clustox", ["tech", "sales", "finance"]),
  c("Purelogics", "Pakistan", "Pakistan", "MANATAL", "purelogics", ["tech", "sales"]),
  c("Tintash", "Pakistan", "Pakistan", "MANATAL", "tintash", ["tech"]),
  c("Zameen.com", "Pakistan", "Pakistan", "BREEZY", "zameen", ["sales", "operations", "tech"]),
  c("Bookme", "Pakistan", "Pakistan", "RECRUITEE", "bookme", ["tech", "sales", "customer support"]),
  c("Devsinc", "Pakistan", "Pakistan", "SMARTRECRUITERS", "devsinc", ["tech", "finance"]),
  c("Kwanso", "Pakistan", "Pakistan", "LEVER", "kwanso", ["tech", "marketing"]),
  c("JazzCash", "Pakistan", "Pakistan", "WORKABLE", "jazzcash", ["fintech", "sales"]),
  c("Securiti", "USA", "Pakistan", "SMARTRECRUITERS", "securiti", ["tech", "pakistan-office"]),
  c("NymCard", "UAE", "Gulf / MENA", "BAMBOOHR", "nymcard", ["fintech", "customer support", "pakistan-office"]),
  // ── Gulf / MENA (14 with NymCard) ──
  c("Qashio", "UAE", "Gulf / MENA", "TEAMTAILOR", "qashio", ["fintech", "sales"]),
  c("Bybit", "UAE", "Gulf / MENA", "GREENHOUSE", "bybit", ["fintech", "tech"]),
  c("Unifonic", "Saudi Arabia", "Gulf / MENA", "RECRUITEE", "unifonic", ["tech", "sales", "finance"]),
  c("Namshi", "UAE", "Gulf / MENA", "SMARTRECRUITERS", "namshi", ["retail", "operations"]),
  c("Aldar", "UAE", "Gulf / MENA", "LEVER", "aldar", ["real estate", "finance", "marketing"]),
  c("Salla", "Saudi Arabia", "Gulf / MENA", "WORKABLE", "salla", ["tech", "operations", "finance"]),
  c("Lucidya", "Saudi Arabia", "Gulf / MENA", "WORKABLE", "lucidya", ["tech", "sales"]),
  c("Property Finder", "UAE", "Gulf / MENA", "TEAMTAILOR", "propertyfinder", ["tech", "sales", "customer support"]),
  c("Dubizzle Group", "UAE", "Gulf / MENA", "TEAMTAILOR", "dubizzle", ["sales", "marketing"]),
  c("Chalhoub Group", "UAE", "Gulf / MENA", "TEAMTAILOR", "chalhoubgroup", ["retail", "sales", "operations"]),
  c("Bayut", "UAE", "Gulf / MENA", "BAMBOOHR", "bayut", ["sales", "marketing", "tech"]),
  c("Instabug", "Egypt", "Gulf / MENA", "BAMBOOHR", "instabug", ["tech", "sales"]),
  c("Yassir", "Algeria", "Gulf / MENA", "SMARTRECRUITERS", "yassir", ["tech", "operations"]),
  // ── Europe and UK (10) ──
  c("Bitpanda", "Austria", "Europe", "GREENHOUSE", "bitpanda", ["fintech", "customer support", "marketing"]),
  c("GetYourGuide", "Germany", "Europe", "ASHBY", "getyourguide", ["tech", "sales"]),
  c("Mollie", "Netherlands", "Europe", "ASHBY", "mollie", ["fintech", "tech", "customer support"]),
  c("Doctolib", "France", "Europe", "ASHBY", "doctolib", ["health tech", "sales", "tech"]),
  c("Alan", "France", "Europe", "ASHBY", "alan", ["health", "tech"]),
  c("Satispay", "Italy", "Europe", "ASHBY", "satispay", ["fintech", "sales", "tech"]),
  c("Babbel", "Germany", "Europe", "ASHBY", "babbel", ["tech", "product"]),
  c("Ledger", "France", "Europe", "ASHBY", "ledger", ["tech", "fintech"]),
  c("Wayve", "UK", "UK", "ASHBY", "wayve", ["tech", "engineering"]),
  c("Thought Machine", "UK", "UK", "ASHBY", "thought-machine", ["fintech", "tech"]),
  // ── Remote-first and North America (14) ──
  c("Docker", "USA", "Remote-first", "ASHBY", "docker", ["tech", "remote"]),
  c("Sentry", "USA", "Remote-first", "ASHBY", "sentry", ["tech", "sales"]),
  c("Speechify", "USA", "Remote-first", "GREENHOUSE", "speechify", ["tech", "remote"]),
  c("Close", "USA", "Remote-first", "ASHBY", "close", ["tech", "remote"]),
  c("Clipboard Health", "USA", "Remote-first", "ASHBY", "clipboard", ["customer support", "operations", "remote"]),
  c("Help Scout", "USA", "Remote-first", "ASHBY", "helpscout", ["tech", "remote"]),
  c("Oyster HR", "USA", "Remote-first", "ASHBY", "oyster", ["sales", "customer support", "remote"]),
  c("Mattermost", "USA", "Remote-first", "GREENHOUSE", "mattermost", ["tech", "sales", "remote"]),
  c("Airbyte", "USA", "Remote-first", "ASHBY", "airbyte", ["tech", "remote"]),
  c("Hostaway", "USA", "Remote-first", "RECRUITEE", "hostaway", ["sales", "customer support", "remote"]),
  c("Airalo", "Singapore", "Remote-first", "LEVER", "airalo", ["sales", "operations", "remote"]),
  c("Hostinger", "Lithuania", "Remote-first", "ASHBY", "hostinger", ["tech", "marketing"]),
  c("Plaid", "USA", "North America", "ASHBY", "plaid", ["fintech", "tech", "sales"]),
  c("Crypto.com", "Singapore", "Remote-first", "LEVER", "crypto", ["fintech", "tech"]),
  // ── Asia-Pacific (4) ──
  c("Xendit", "Indonesia", "Asia-Pacific", "GREENHOUSE", "xendit", ["fintech", "customer support", "sales"]),
  c("Airwallex", "Singapore", "Asia-Pacific", "ASHBY", "airwallex", ["fintech", "tech", "sales"]),
  c("Thoughtworks", "USA", "Asia-Pacific", "ASHBY", "thoughtworks", ["tech", "consulting"]),
  c("Mercari", "Japan", "Asia-Pacific", "WORKABLE", "mercari", ["tech"]),
  // ── Africa (5) ──
  c("M-KOPA", "Kenya", "Africa", "ASHBY", "m-kopa", ["fintech", "sales", "tech"]),
  c("Gozem", "Togo", "Africa", "BREEZY", "gozem", ["operations", "customer support", "sales"]),
  c("Paystack", "Nigeria", "Africa", "TEAMTAILOR", "paystack", ["fintech", "sales"]),
  c("Wave", "Senegal", "Africa", "TEAMTAILOR", "wave", ["fintech", "product"]),
  c("Kuda", "Nigeria", "Africa", "WORKABLE", "kuda", ["fintech", "tech"]),
  // ── Latin America (3) ──
  c("Addi", "Colombia", "Latin America", "ASHBY", "addi", ["fintech", "tech"]),
  c("Konfío", "Mexico", "Latin America", "BAMBOOHR", "konfio", ["fintech", "sales"]),
  c("Bitso", "Mexico", "Latin America", "BAMBOOHR", "bitso", ["fintech", "marketing"]),
];
