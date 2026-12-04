// COPIED from AlmiJob (repo almijob-v2, lib/parsers/resume-parser.ts, commit 118f2d1) for RR-432 — the CV reader that pre-fills the candidate form.
// AlmiJob is not changed. Changes here: import paths; dedupe() from lib/utils.ts copied inline.
import { KNOWN_SKILLS, ROLE_KEYWORDS, SECTION_HEADERS } from "./constants";
import { isLikelySectionHeader, normalizeForHeaderMatch } from "./cv-section-headers";

// lib/utils.ts dedupe, copied
function dedupe<T>(values: T[]): T[] {
  return [...new Set(values)];
}

export type ParsedResume = {
  name?: string;
  email?: string;
  phone?: string;
  skills: string[];
  experienceKeywords: string[];
  educationKeywords: string[];
  preferredRoles: string[];
  rawText: string;
};

// Unicode-aware title-caser. Capitalize the first letter of the string
// and any letter that follows a non-letter-non-digit character (space,
// punctuation, hyphen). Replaces the legacy `\b\p{L}` pattern which used
// JS's ASCII-only \b — that pattern fired at every transition between
// ASCII and non-ASCII letters, producing "AfgreiÐSla" from the Icelandic
// "afgreiðsla" and "PÆDagog" from the Danish "pædagog". The lookbehind
// below treats every Unicode letter as a word character.
function titleCaseUnicode(s: string): string {
  return s.replace(/(?<=^|[^\p{L}\p{N}])\p{L}/gu, (c) => c.toUpperCase());
}

// Normalize a string for matching against a closed list of role keywords.
// Applied symmetrically to both sides of the comparison; used ONLY to
// widen what we count as a match — never to rewrite the user's extracted
// CV text. On a match, callers return the canonical keyword from the
// list, not the user's input. This makes role detection robust against
// (a) users typing ASCII for diacritic letters, (b) pdf-parse rendering
// the Icelandic eth `ð` as `DS` when the source PDF's font lacks a
// proper Unicode glyph mapping.
function normalizeForRoleMatch(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/ð/g, "d");
}

function collectKeywordMatches(input: string, terms: string[]): string[] {
  const normalized = normalizeForRoleMatch(input);
  return dedupe(
    terms
      .filter((term) => {
        const escaped = normalizeForRoleMatch(term).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const pattern = new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}($|[^\\p{L}\\p{N}])`, "u");
        return pattern.test(normalized);
      })
      .map((term) => titleCaseUnicode(term))
  );
}

function isJunkLine(value: string): boolean {
  if (value.length < 2 || value.length > 60) return true;
  if (/^[\s_\-–—=*]+$/.test(value)) return true;
  if (/^[\s●○•·◦▪▫⬤◯]+$/u.test(value)) return true;
  if (!/\p{L}/u.test(value)) return true;
  if (/[@]|https?:\/\//.test(value)) return true;
  if (isLikelySectionHeader(value)) return true;
  if (value.split(/\s+/).length > 6) return true;
  return false;
}

function collectSectionKeywords(input: string, sectionVariants: string[]): string[] {
  for (const variant of sectionVariants) {
    const escaped = variant.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`${escaped}:?([\\s\\S]{0,260})`, "i");
    const section = input.match(pattern)?.[1];
    if (!section) continue;
    const keywords = dedupe(
      section
        .split(/[\n,|•·●○◯⬤▪▫]/u)
        .map((v) => v.trim())
        .map((v) => v.replace(/^[\s\d.)\-–—•·●○◯⬤▪▫]+/u, "").trim())
        .map((v) => v.replace(/[\s•·●○◯⬤▪▫_\-–—]+$/u, "").trim())
        .filter((v) => !isJunkLine(v))
        .map((v) => titleCaseUnicode(v))
    ).slice(0, 12);
    if (keywords.length > 0) return keywords;
  }
  return [];
}

function extractName(lines: string[]): string | undefined {
  const multiWord = /^[\p{Lu}][\p{L}\p{M}'.\-]+(?:\s+[\p{Lu}][\p{L}\p{M}'.\-]+){1,3}$/u;
  for (const line of lines) {
    const t = line.trim();
    if (t.length < 4 || t.length > 60) continue;
    if (t.includes("@") || /\d/.test(t) || /https?:\/\//.test(t)) continue;
    if (!multiWord.test(t)) continue;
    if (/\b(the|and|with|for|of|in|at|to|from|by|street|road|avenue|gate)\b/i.test(t)) continue;

    // Reject anything that looks like a CV section header (incl. OCR-mangled).
    if (isLikelySectionHeader(t)) continue;

    // Reject all-uppercase phrases of 4+ words — almost always a header
    // banner like "PROFESSIONAL SUMMARY" or OCR-fragmented "FRIT SINE RES ER",
    // never a real name written that way on a CV.
    const wordCount = t.split(/\s+/).length;
    if (t === t.toUpperCase() && wordCount > 3) continue;

    // Reject consonant-only strings (typical OCR garbage). Diacritic-strip
    // first so accented vowels like "á", "ö", "é" still count.
    if (!/[aeiouy]/.test(normalizeForHeaderMatch(t))) continue;

    return t;
  }
  return undefined;
}

function extractPhone(input: string): string | undefined {
  const intl = input.match(/\+\d{1,4}[\s.\-]?\(?\d{1,4}\)?[\s.\-]?\d{1,5}[\s.\-]?\d{1,5}[\s.\-]?\d{0,5}/);
  if (intl) {
    const digits = intl[0].replace(/\D/g, "");
    if (digits.length >= 7 && digits.length <= 15) return intl[0].trim();
  }
  const nat = input.match(/(?:\(?\d{2,5}\)?[\s.\-]?){2,5}\d{2,5}/);
  if (nat) {
    const digits = nat[0].replace(/\D/g, "");
    if (digits.length >= 7 && digits.length <= 15) return nat[0].trim();
  }
  return undefined;
}

export function parseResumeText(rawText: string): ParsedResume {
  const cleaned = rawText.replace(/\r/g, "").trim();
  const lines = cleaned.split("\n").map((l) => l.trim()).filter(Boolean);
  const email = cleaned.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,24}/i)?.[0];
  const phone = extractPhone(cleaned);
  const name = extractName(lines);
  const skills = dedupe([
    ...collectKeywordMatches(cleaned, KNOWN_SKILLS),
    ...collectSectionKeywords(cleaned, SECTION_HEADERS.skills)
  ]).slice(0, 25);
  const experienceKeywords = dedupe([
    ...collectSectionKeywords(cleaned, SECTION_HEADERS.experience),
    ...collectKeywordMatches(cleaned, [
      "leadership","customer service","team management","project management",
      "training","sales","negotiation","operations","logistics","research"
    ])
  ]).slice(0, 25);
  const educationKeywords = dedupe([
    ...collectSectionKeywords(cleaned, SECTION_HEADERS.education),
    ...collectKeywordMatches(cleaned, [
      "bachelor","master","phd","diploma","certificate","computer science",
      "engineering","business administration","marketing","finance","nursing","medicine"
    ])
  ]).slice(0, 15);
  const preferredRoles = collectKeywordMatches(cleaned, ROLE_KEYWORDS).slice(0, 10);
  return { name, email, phone, skills, experienceKeywords, educationKeywords, preferredRoles, rawText: cleaned };
}
