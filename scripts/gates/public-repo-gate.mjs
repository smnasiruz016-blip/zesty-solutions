// RR-431 · PUBLIC REPO GATE. This repository is public, so nothing private may ever be in it: no secrets, no .env, no
// candidate or company contact data, no real CVs, no database dumps. The gate reads every file git would commit (tracked files
// AND new files not ignored) and fails the build on:
//   - a forbidden kind of file (.env, keys, dumps, spreadsheets, CSVs outside tests/fixtures, CV documents);
//   - a secret in a file (a database address with a password, API keys and tokens, private keys);
//   - personal data (an email address outside the placeholder domains, a phone number);
//   - a database migration that carries data (INSERT / COPY) instead of only the schema;
//   - an email-sending package, or email sending anywhere but the password-reset mail (owner rule change, 22 Dec 2026: the
//     system sends reset emails only, from src/lib/auth/reset-mail.ts, used by src/lib/auth/reset.ts alone), or a URL of a
//     source the radar must not read.
// Run: node scripts/gates/public-repo-gate.mjs
import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..", "..");
const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z"], { cwd: ROOT, encoding: "utf8", windowsHide: true })
  .split("\0")
  .filter(Boolean)
  .filter((f) => { try { return statSync(join(ROOT, f)).isFile(); } catch { return false; } });
const v = [];

// ── 1. forbidden kinds of file ────────────────────────────────────────────────────────────────────────────────────────────
const MIGRATION = /^prisma\/migrations\/[^/]+\/migration\.sql$/;
const FORBIDDEN_FILES = [
  [/(^|\/)\.env($|\.)/i, "an .env file (secrets belong in Vercel, typed by the owner)"],
  [/\.(pem|key|p12|pfx|jks|keystore|ppk)$/i, "a key or certificate file"],
  [/(^|\/)id_(rsa|ed25519|ecdsa|dsa)(\.pub)?$/i, "an SSH key"],
  [/\.(dump|backup|bak|sqlite3?|db|mdb)$/i, "a database file or dump"],
  [/\.sql(\.gz)?$/i, "an SQL file (only prisma/migrations/*/migration.sql may exist)", (f) => !MIGRATION.test(f)],
  [/\.(csv|tsv|xlsx?|ods|numbers|vcf)$/i, "a data file (only synthetic fixtures under tests/fixtures/ may exist)", (f) => !f.startsWith("tests/fixtures/")],
  [/\.(pdf|docx?|odt|rtf|pages)$/i, "a document (CVs and contracts never go in this repo)"],
  [/(^|\/)(cv|cvs|resumes?|candidates?|applicants?|exports?|dumps?|backups?|private)(\/|$)/i, "a folder for private data"],
];
for (const f of files) {
  for (const [re, why, extra] of FORBIDDEN_FILES) if (re.test(f) && (!extra || extra(f))) v.push(`${f}: ${why}`);
}

// ── 2. secrets and personal data inside files ─────────────────────────────────────────────────────────────────────────────
const SECRETS = [
  [/postgres(ql)?:\/\/[^:\s"'`/@]+:[^@\s"'`]+@[^\s"'`]+/i, "a database address with a password"],
  [/\bnpg_[A-Za-z0-9]{8,}/, "a Neon password"],
  [/\b(sk|rk)_(live|test)_[A-Za-z0-9]{10,}/, "a Stripe key"],
  [/\bsk-(ant|proj)-[A-Za-z0-9_-]{10,}/, "an AI API key"],
  [/\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}|\bgithub_pat_[A-Za-z0-9_]{20,}/, "a GitHub token"],
  [/\bAKIA[0-9A-Z]{16}\b/, "an AWS key"],
  [/\bAIza[0-9A-Za-z_-]{35}\b/, "a Google API key"],
  [/\bxox[abprs]-[A-Za-z0-9-]{10,}/, "a Slack token"],
  [/\bre_[A-Za-z0-9]{8,}_[A-Za-z0-9]{8,}/, "a Resend key"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "a private key"],
  // a value assigned to a secret's name — except a database address without a password (a local example: the rule above
  // catches any address that carries one) and a <placeholder>
  [/\b(CRON_SECRET|DATABASE_URL(_UNPOOLED)?|AUTH_SECRET|SESSION_SECRET|API_KEY)\s*=\s*["']?(?!postgres(ql)?:\/\/[^:\s"'`/@]+@|<)[A-Za-z0-9_:/@.+-]{6,}/, "a secret assigned in a file"],
];
// placeholders and fixed, non-personal addresses that may appear in code and docs
// reserved test names (RFC 2606: example.*, *.example, *.invalid, *.test) and fixed, non-personal addresses
// the agency's own business mailboxes (thezestysolutions.com, RR-431b) are public business details, not personal data; so are
// AlmiWorld's own business mailboxes in the copied family-bar data (almiworld.com, RR-432)
const EMAIL_OK = /@(example\.(com|org|net)|([A-Za-z0-9-]+\.)*(example|invalid|test)|thezestysolutions\.com|almiworld\.com|anthropic\.com|users\.noreply\.github\.com)$/i;
// a test line may carry an obviously fake email or phone number if it says so (never a secret: secrets have no exemption)
const SYNTHETIC = /synthetic-test-data/;
// RR-436 (owner + Saniha decision, 8 Dec 2026): the agency's own WhatsApp/phone is a public business detail. It may appear ONLY in
// src/lib/site.ts (the one place the site reads it from) and in the copy of the owner's command; anywhere else it still fails.
const BUSINESS_PHONE = ["+92", "301", "0048257"].join(" ");
const BUSINESS_PHONE_FILES = new Set(["src/lib/site.ts", "docs/rr-436-command.md"]);
// the demo's placeholder address, which the RR-436 command names as forbidden on the site, may appear in that command copy only
const COMMAND_COPY = "docs/rr-436-command.md";
const DEMO_PLACEHOLDER_EMAIL = ["hello", "zesty.com"].join("@");
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const PHONE = /(?<![\w.:/-])\+\d{1,3}[ -]?\(?\d{2,4}\)?[ -]?\d{3,4}[ -]?\d{3,5}(?![\w-])|(?<![\w.:/-])0\d{3}[ -]?\d{7}(?![\w-])/;
const TEXT = /\.(m?[jt]sx?|cjs|json|md|mdx|txt|ya?ml|toml|css|html|sql|prisma|svg|csv|tsv|env|ini|cfg|conf|sh|ps1|py)$|(^|\/)[^.]+$|\.gitignore$/i;
for (const f of files) {
  if (!TEXT.test(f) || f === "package-lock.json") continue;
  let s;
  try { s = readFileSync(join(ROOT, f), "utf8"); } catch { continue; }
  if (s.length > 5_000_000) { v.push(`${f}: a text file over 5 MB — check it is not a data export`); continue; }
  const lines = s.split(/\r?\n/);
  lines.forEach((line, i) => {
    for (const [re, why] of SECRETS) if (re.test(line)) v.push(`${f}:${i + 1}: ${why}`);
    if (SYNTHETIC.test(line) && f.startsWith("tests/")) return;
    for (const m of line.match(EMAIL) ?? []) if (!EMAIL_OK.test(m) && !(f === COMMAND_COPY && m === DEMO_PLACEHOLDER_EMAIL) && !/@\d/.test(m) && !/\.(png|jpe?g|svg|webp)$/i.test(m)) v.push(`${f}:${i + 1}: an email address («${m.replace(/^(.).*@/, "$1…@")}») — only placeholder domains may appear`);
    if (PHONE.test(BUSINESS_PHONE_FILES.has(f) ? line.split(BUSINESS_PHONE).join("") : line)) v.push(`${f}:${i + 1}: a phone number`);
  });
  if (MIGRATION.test(f) && /^\s*(INSERT\s+INTO|COPY\s+\S+\s+FROM)/im.test(s)) v.push(`${f}: a migration that carries data (INSERT/COPY) — migrations hold the schema only`);
}

// ── 3. reset emails only, no forbidden sources ─────────────────────────────────────────────────────────────────────────────
const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const deps = { ...pkg.dependencies, ...pkg.devDependencies };
for (const d of Object.keys(deps)) if (/^(resend|nodemailer|@sendgrid\/|postmark|mailgun|@mailchimp\/|@aws-sdk\/client-ses|emailjs)/.test(d)) v.push(`package.json: «${d}» sends email — no email package; the reset email goes through src/lib/auth/reset-mail.ts only`);
// Reset emails only (owner, 22 Dec 2026): one file may send mail, it may send nothing but the reset link, and only the reset
// library may call it. Any other mail service, mail file or caller is RED.
const MAIL_FILE = "src/lib/auth/reset-mail.ts";
const MAIL_SERVICE = /api\.resend\.com|api\.sendgrid\.com|api\.postmarkapp\.com|api\.mailgun\.net|\bsmtp[:.]|\bcreateTransport\s*\(|\bsendMail\s*\(/i;
const codeFiles = files.filter((x) => /^(src|scripts)\/.*\.(m?[jt]sx?|cjs)$/.test(x) && x !== "scripts/gates/public-repo-gate.mjs" && x !== "scripts/proof/gate-sabotage.mts"); // the gate and its sabotage cases name what they forbid
for (const f of codeFiles) {
  const s = readFileSync(join(ROOT, f), "utf8");
  if (f !== MAIL_FILE && MAIL_SERVICE.test(s)) v.push(`${f}: sends email — only ${MAIL_FILE} may send mail, and only the password-reset link`);
  if (f !== MAIL_FILE && f !== "src/lib/auth/reset.ts" && /from\s+["'](@\/lib\/auth\/reset-mail|\.\/reset-mail|[./]*\/?lib\/auth\/reset-mail)(\.ts)?["']/.test(s) && !/^tests\//.test(f)) v.push(`${f}: uses the mail file — only src/lib/auth/reset.ts may send the reset email`);
}
{
  let mail = "";
  try { mail = readFileSync(join(ROOT, MAIL_FILE), "utf8"); } catch { /* no mail file: nothing is sent */ }
  if (mail) {
    const exported = [...mail.matchAll(/export\s+(?:async\s+)?(?:function|const|let|class)\s+(\w+)/g)].map((m) => m[1]).sort().join(",");
    if (exported !== "mailReady,sendResetEmail,setMailTransportForTests") v.push(`${MAIL_FILE}: exports ${exported || "nothing"} — it may export only sendResetEmail, mailReady and setMailTransportForTests (reset emails only)`);
    if ((mail.match(/api\.resend\.com/g) ?? []).length !== 1 || (mail.match(/subject:\s*"/g) ?? []).length !== 1 || !/subject:\s*"Your Zesty Solutions password reset link"/.test(mail)) v.push(`${MAIL_FILE}: must send exactly one kind of mail, the password-reset link (one Resend call, one subject)`);
    for (const m of mail.matchAll(/\bconsole\s*\.\s*\w+\s*\(([^;]*)/g)) if (/\b(link|token|to|text|html|name|RESEND_API_KEY)\b/.test(m[1].replace(/not sent|network error|HTTP/g, ""))) v.push(`${MAIL_FILE}: a log line names the link, the address or the message — it may log only the HTTP status`);
  }
}
const BANNED_SOURCE = /https?:\/\/[^\s"'`]*\b(linkedin\.com|jooble\.org|jooble\.com|adzuna\.|remotive\.(com|io))/i;
for (const f of files.filter((x) => x.startsWith("src/"))) {
  const s = readFileSync(join(ROOT, f), "utf8");
  // one exception (RR-431b): the founder's public LinkedIn PROFILE link, in src/lib/site.ts only — a link people click, never a
  // source the radar reads. Any other LinkedIn URL (jobs, search, company pages) and any LinkedIn URL elsewhere still fails.
  const profileLink = (line) => f === "src/lib/site.ts" && (/^\s*export const FOUNDER_LINKEDIN = "https:\/\/www\.linkedin\.com\/in\/[A-Za-z0-9-]+\/?";\s*$/.test(line)
    // RR-436: LinkedIn's own share page, a link visitors click on a Zesty job page ("Share on LinkedIn") — never read by the radar
    || /^\s*export const LINKEDIN_SHARE = "https:\/\/www\.linkedin\.com\/sharing\/share-offsite\/\?url=";\s*$/.test(line));
  s.split(/\r?\n/).forEach((line, i) => { if (BANNED_SOURCE.test(line) && !profileLink(line)) v.push(`${f}:${i + 1}: a URL of a source the radar must not read (LinkedIn, Jooble, Adzuna, Remotive — spec §3)`); });
}

if (v.length) {
  console.error(`\n✗ PUBLIC REPO GATE FAILED — ${v.length} problem(s). This repository is public: remove these before committing.\n`);
  for (const x of v.slice(0, 80)) console.error(`  ${x}`);
  console.error("");
  process.exit(1);
}
console.log(`✓ PUBLIC REPO GATE: ${files.length} files checked — no secret, .env, dump, CV, data file, personal email or phone number; no email but the reset link; no forbidden source.`);
