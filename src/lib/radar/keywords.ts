// The IT filter (spec §4.4): an opening counts as IT when its title contains one of the keywords. Saniha edits the list in
// Admin → Settings; it is stored in Setting "itKeywords". Matching is whole-word and case-insensitive ("data" matches
// "Data Engineer", not "Metadata").

export const IT_KEYWORDS_KEY = "itKeywords";

export const DEFAULT_IT_KEYWORDS = [
  "developer", "engineer", "engineering", "software", "programmer", "architect",
  "qa", "quality assurance", "test automation", "tester", "sdet",
  "devops", "sre", "site reliability", "platform",
  "data", "analytics", "machine learning", "ml", "ai",
  "cloud", "aws", "azure", "gcp",
  "security", "cyber", "cybersecurity",
  "ui", "ux", "ui/ux", "product designer",
  "frontend", "front-end", "backend", "back-end", "full stack", "full-stack", "fullstack",
  "mobile", "android", "ios", "flutter", "react", "node", "python", "java", ".net", "golang", "php",
  "database", "dba", "sysadmin", "system administrator", "network", "it support", "it",
];

export function normaliseKeywords(input: unknown): string[] {
  const arr = Array.isArray(input) ? input : typeof input === "string" ? input.split(/[\n,]+/) : [];
  const out = arr.map((k) => String(k).trim().toLowerCase()).filter((k) => k.length > 0 && k.length <= 40);
  return [...new Set(out)].slice(0, 300);
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function itMatcher(keywords: string[]): (title: string) => boolean {
  const list = normaliseKeywords(keywords);
  if (!list.length) return () => true; // an empty list filters nothing out
  const re = new RegExp(`(^|[^a-z0-9])(${list.map(esc).join("|")})(?=$|[^a-z0-9])`, "i");
  return (title) => re.test(title);
}
