// COPIED from AlmiJob (repo almijob-v2, lib/cv-section-headers.ts, commit 118f2d1) for RR-432 — the CV reader that pre-fills the candidate form.
// AlmiJob is not changed. Changes here: none.
// Multilingual CV section headers + fuzzy matcher.
//
// Used by parseResumeText to keep section labels (and OCR-garbled
// versions of them) out of the name + skill/experience buckets.
// Real-world failure that motivated this: an image CV where Tesseract
// split "FRITIDSINTERESSER" (Danish: hobbies/interests) into
// "FRIT SINE RES ER" — four capitalized "words" that the multi-word
// name regex happily accepted.

const HEADERS = [
  // English
  "experience", "work experience", "professional experience",
  "employment history", "career history", "work history",
  "education", "academic background", "qualifications",
  "skills", "technical skills", "core skills", "key skills",
  "summary", "professional summary", "executive summary",
  "profile", "objective", "career objective",
  "contact", "contact information", "personal information", "personal details",
  "references", "certifications", "certificates",
  "languages", "interests", "hobbies",
  "projects", "achievements", "awards", "publications",
  "volunteer", "volunteering",
  "competencies", "strengths", "about me",

  // Danish
  "erfaring", "arbejdserfaring",
  "uddannelse",
  "faerdigheder", "fardigheder",
  "sammendrag",
  "profil",
  "kontakt", "kontaktoplysninger",
  "referencer",
  "certificeringer",
  "sprog",
  "interesser", "fritidsinteresser",
  "hobbyer", "projekter",
  "frivilligt", "frivilligt arbejde",
  "personlige oplysninger", "om mig",

  // Icelandic
  "reynsla", "starfsreynsla",
  "menntun",
  "faerni",
  "samantekt", "snid",
  "tengilidir",
  "medmaeli",
  "vottanir",
  "tungumal",
  "ahugamal",
  "sjalfbodalidi",
  "personulegar upplysingar",
  "styrkleikar",

  // Urdu (transliterated — uncommon in CVs but cheap to include)
  "tajurba", "taleem", "taalim", "mahaarat", "rabta",
  "shakhsi maloomat",

  // Generic all-caps section conventions (English)
  "work history", "career profile", "academic history"
];

// Lowercased, whitespace-stripped, diacritic-stripped, punctuation-free.
// Caches one normalized form per header so the matcher stays cheap.
export function normalizeForHeaderMatch(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

const NORMALIZED_HEADERS: string[] = HEADERS.map(normalizeForHeaderMatch).filter(
  (h) => h.length >= 4
);

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  const dp: number[] = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) dp[j] = j;
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev : Math.min(prev + 1, dp[j] + 1, dp[j - 1] + 1);
      prev = tmp;
    }
  }
  return dp[b.length];
}

function isSubsequence(short: string, long: string): boolean {
  if (short.length === 0) return false;
  let i = 0;
  for (let j = 0; j < long.length && i < short.length; j++) {
    if (short[i] === long[j]) i++;
  }
  return i === short.length;
}

// True when the candidate (or its normalized form) plausibly is a CV
// section header — including OCR-mangled / space-fractured variants.
//
// Layered matching, conservative thresholds tuned to avoid flagging
// real names as headers:
//   1. Bidirectional substring (header >= 5 chars OR candidate >= 5 chars)
//   2. Subsequence with >= 0.7 length ratio (handles "FRIT SINE RES ER"
//      whose normalized form is a subsequence of "fritidsinteresser")
//   3. Levenshtein <= 2 for medium-length tokens (>= 6 chars, length
//      diff <= 3) — short names like "Snider" stay safe
export function isLikelySectionHeader(candidate: string): boolean {
  const c = normalizeForHeaderMatch(candidate);
  if (c.length < 4) return false;

  for (const h of NORMALIZED_HEADERS) {
    // 1. Bidirectional substring.
    if (h.length >= 5 && c.includes(h)) return true;
    if (c.length >= 5 && h.includes(c)) return true;

    // 2. Subsequence with high length ratio.
    if (h.length >= 8 && c.length >= 8) {
      const shorter = c.length <= h.length ? c : h;
      const longer = c.length <= h.length ? h : c;
      if (shorter.length / longer.length >= 0.7 && isSubsequence(shorter, longer)) {
        return true;
      }
    }

    // 3. Levenshtein fuzzy fallback for medium-length tokens.
    if (h.length >= 6 && c.length >= 6 && Math.abs(h.length - c.length) <= 3) {
      if (levenshtein(c, h) <= 2) return true;
    }
  }
  return false;
}
