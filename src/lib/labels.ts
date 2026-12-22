// The labels search engines read (schema.org JSON-LD), owner decision 23 Dec 2026: Organization on every public page and
// JobPosting on every live job. Only facts the site already shows are written here; a fact the job does not state is left out,
// never guessed (no salary, job type or country is invented). Google's rules for JobPosting:
// https://developers.google.com/search/docs/appearance/structured-data/job-posting . Pure: no database.
import { CLIENT_EMPLOYER } from "./job-publish";
import { jobSections } from "./job-text";
import { COMPANY_NAME, CONTACT_EMAIL, FOUNDER_LINKEDIN, FOUNDER_NAME, PHONE, SITE_URL } from "./site";

type Json = Record<string, unknown>;

const LOGO = `${SITE_URL}/images/zesty-logo-512.png`;

/** who the site is: the same name, address, phone and email the contact page prints */
export function organizationLabels(): Json {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: COMPANY_NAME,
    url: SITE_URL,
    logo: LOGO,
    description: "Recruitment and HR services from Lahore, for jobs in Pakistan and remote roles worldwide.",
    email: CONTACT_EMAIL,
    telephone: PHONE.replace(/\s/g, ""),
    address: { "@type": "PostalAddress", streetAddress: "89-D Broadway, DHA Phase 8", addressLocality: "Lahore", addressCountry: "PK" },
    founder: { "@type": "Person", name: FOUNDER_NAME, sameAs: FOUNDER_LINKEDIN },
  };
}

export type LabelJob = { id: string; title: string; employer: string; location: string; workMode: string; description: string; closingDate: Date; publishedAt: Date | null };

const PLACES: [RegExp, Json][] = [
  [/\bPakistan\b/i, { "@type": "Country", name: "Pakistan" }],
  [/\bIndia\b/i, { "@type": "Country", name: "India" }],
  [/\bUK\b|\bUnited Kingdom\b/, { "@type": "Country", name: "United Kingdom" }],
  [/\bUS\b|\bUSA\b|\bUnited States\b/, { "@type": "Country", name: "United States" }],
  [/\bEurope\b/i, { "@type": "AdministrativeArea", name: "Europe" }],
];
const PK_CITY = /\b(Lahore|Karachi|Islamabad|Rawalpindi|Faisalabad|Multan|Peshawar)\b/i;

/** "$15–30/hour" → the pay the post stated; anything else gives nothing */
function statedPay(pay: string): Json | null {
  const m = pay.trim().match(/^(?:US)?\$(\d+(?:\.\d+)?)\s*[–-]\s*\$?(\d+(?:\.\d+)?)\s*\/\s*hour$/i);
  return m ? { "@type": "MonetaryAmount", currency: "USD", value: { "@type": "QuantitativeValue", minValue: Number(m[1]), maxValue: Number(m[2]), unitText: "HOUR" } } : null;
}

function jobType(title: string, location: string): string | null {
  if (/\bintern(ship)?\b/i.test(title)) return "INTERN";
  if (/\bpart-time\b/i.test(`${title} ${location}`)) return "PART_TIME";
  if (/\bfull-time\b/i.test(`${title} ${location}`)) return "FULL_TIME";
  return null;
}

const html = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** one live job. null when Google's required facts are missing (never published, or an on-site place we cannot name) */
export function jobPostingLabels(job: LabelJob): Json | null {
  if (!job.publishedAt) return null;
  const remote = /^remote$/i.test(job.workMode.trim());
  const city = job.location.match(PK_CITY)?.[1];
  if (!remote && !city) return null;
  const s = jobSections(job.description);
  const lines = [`${job.title}. ${job.workMode}: ${job.location}.`, s.requirements && `Key requirements: ${s.requirements}`, s.pay && `Pay: ${s.pay}`, s.howToApply && `How to apply: ${s.howToApply}`].filter(Boolean) as string[];
  const countries = PLACES.filter(([re]) => re.test(job.location)).map(([, place]) => place);
  const pay = statedPay(s.pay);
  const type = jobType(job.title, job.location);
  const client = job.employer.trim() === CLIENT_EMPLOYER;
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: lines.map((l) => `<p>${html(l)}</p>`).join(""),
    identifier: { "@type": "PropertyValue", name: COMPANY_NAME, value: job.id },
    url: `${SITE_URL}/jobs/${job.id}`,
    datePosted: job.publishedAt.toISOString().slice(0, 10),
    // the job stays on the site through its closing day (UTC), as src/lib/public-jobs.ts reads it
    validThrough: `${job.closingDate.toISOString().slice(0, 10)}T23:59:59+00:00`,
    // Google: a recruiter posting for an employer that is not named writes "confidential"
    hiringOrganization: client ? { "@type": "Organization", name: "confidential" } : { "@type": "Organization", name: job.employer.trim(), ...(job.employer.trim() === COMPANY_NAME ? { sameAs: SITE_URL, logo: LOGO } : {}) },
    ...(remote ? { jobLocationType: "TELECOMMUTE", ...(countries.length ? { applicantLocationRequirements: countries } : {}) } : { jobLocation: { "@type": "Place", address: { "@type": "PostalAddress", addressLocality: city, addressCountry: "PK" } } }),
    ...(type ? { employmentType: type } : {}),
    ...(pay ? { baseSalary: pay } : {}),
  };
}

/** JSON for a <script>: "<" is escaped, so no text of a job can close the tag */
export const labelText = (labels: Json) => JSON.stringify(labels).replace(/</g, "\\u003c");

const MAX = 70;
const size = (s: string) => s.replace(/&/g, "&amp;").length;
/** the job page's <title>, 10 to 70 characters: the full site name when it fits, else "Zesty"; then a subtitle after " — " goes (a
 *  closing "(part-time)" stays). The heading on the page keeps the job's own full title. */
export function jobPageTitle(title: string): string {
  const t = title.trim();
  const note = t.match(/\s\([^()]*\)$/)?.[0] ?? "";
  const short = `${t.split(" — ")[0].replace(/\s\([^()]*\)$/, "")}${note}`;
  for (const x of [`${t} — ${COMPANY_NAME}`, `${t} — Zesty`, `${short} — ${COMPANY_NAME}`, `${short} — Zesty`]) if (size(x) <= MAX) return x;
  let cut = t;
  while (size(`${cut}… — Zesty`) > MAX) cut = cut.includes(" ") ? cut.slice(0, cut.lastIndexOf(" ")) : cut.slice(0, -1);
  return `${cut}… — Zesty`;
}
