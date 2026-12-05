// RR-434 · a FROZEN copy of the category rules before RR-434 (src/lib/radar/category.ts at main ed5dbcc), so one run of
// scripts/owner/data-quality-report.mts shows the "Other" share before → after on the same openings. Never used by the site.
// RR-432a · every radar opening is tagged with ONE category from the Content Pack §1 list (all roles, not only IT), read from its
// title. Nothing is stored: the tag is worked out when a page shows the opening, so a better rule here re-tags every opening.
// The order matters: the first rule that matches wins ("Account Executive" is sales, "Accountant" is finance; "Sales Engineer"
// is sales, "Commercial Kitchen Technician" and "Mechanical Engineer" are trades, "Software Engineer" is tech).
import { CATEGORIES } from "../../src/lib/forms-text.ts";

export type Category = (typeof CATEGORIES)[number];

const w = (words: string) => new RegExp(`(^|[^a-z0-9])(${words})(?=$|[^a-z0-9])`, "i");

const RULES: [Category, RegExp][] = [
  ["Healthcare", w("nurse|nursing|physician|doctor|pharmacist|pharmacy|medical|clinical|clinician|radiolog\\w*|sonographer|podiatrist|therapist|physiotherapist|dentist|dental|healthcare|caregiver|midwife|surgeon|paramedic")],
  ["Engineering & Trades", w("technician|electrician|mechanic|plumber|welder|hvac|maintenance|mechanical engineer|electrical engineer|civil engineer|structural engineer|site engineer|manufacturing|production operator|construction|carpenter|machinist|field service|facilities")],
  ["Sales & Business Development", w("sales|account executive|account manager|account management|business development|bdr|sdr|partnerships?|partner manager|channel manager|revenue|commercial|closer|key account|deal desk|pre-?sales|solutions consultant|go-to-market|gtm")],
  ["Customer Support", w("customer support|customer service|customer success|customer care|customer experience|support specialist|support analyst|support engineer|support agent|support associate|technical support|help ?desk|service desk|call cent(er|re)|contact cent(er|re)")],
  ["HR & Recruitment", w("recruiter|recruiting|recruitment|talent acquisition|talent partner|sourcer|hr|hrbp|human resources|people partner|people operations|people ops|learning (and|&) development|compensation|benefits|workplace")],
  ["Finance & Admin", w("accountant|accounting|accounts payable|accounts receivable|finance|financial|controller|tax|audit|auditor|payroll|treasury|fp&a|bookkeep\\w*|legal|counsel|lawyer|paralegal|compliance|abogad[oa]|administrative|administrator|admin|office manager|executive assistant|procurement|purchasing|contador[a]?")],
  ["Marketing", w("marketing|marketer|brand|content|seo|sem|growth|social media|communications|pr|public relations|copywriter|creative|campaign|community|influencer|affiliate|events?")],
  ["Tech & IT", w("developer|engineer|engineering|software|programmer|architect|qa|quality assurance|tester|sdet|devops|sre|site reliability|platform|data|analytics|analyst|machine learning|ml|ai|cloud|security|cyber|cybersecurity|ui|ux|designer|frontend|front-end|backend|back-end|full ?stack|full-stack|mobile|android|ios|flutter|react|node|python|java|\\.net|golang|php|database|dba|sysadmin|system administrator|network|it support|it|scientist|researcher|product manager|technical program manager|technical project manager")],
  ["Operations", w("operations|operational|logistics|supply chain|warehouse|fleet|courier|rider|driver|dispatch|inventory|fulfil{1,2}ment|last mile|project manager|program manager|programme manager|strategy|business analyst|planner|planning|coordinator|expansion|city manager|store manager|restaurant manager")],
];

export function categoryOfBefore(title: string): Category {
  const t = title.trim();
  for (const [cat, re] of RULES) if (re.test(t)) return cat;
  return "Other";
}

