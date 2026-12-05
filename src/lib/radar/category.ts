// RR-432a · every radar opening is tagged with ONE category from the Content Pack §1 list (all roles, not only IT), read from its
// title. Nothing is stored: the tag is worked out when a page shows the opening, so a better rule here re-tags every opening.
// The order matters: the first rule that matches wins ("Account Executive" is sales, "Accountant" is finance; "Sales Engineer"
// is sales, "Commercial Kitchen Technician" and "Mechanical Engineer" are trades, "Software Engineer" is tech).
// RR-434 · "Other" was about 15–23% of the openings. The rules now also know: hotel and restaurant work (chef, commis,
// housekeeping → Operations; front desk, guest relations → Customer Support), quick-commerce and store work (picker, store
// supervisor, dispatcher → Operations), commercial roles (category manager, KAM, telesales → Sales), office roles (assistant,
// clerk, controlling → Finance & Admin), game and product roles (artist, product owner → Tech & IT), and the common words of the
// boards' other languages (German, Spanish, Portuguese, French, Italian, Greek, Arabic). The list of categories is unchanged.
// Before → after on production: scripts/owner/data-quality-report.mts (the old rules are frozen in category-before-rr434.mts).
import { CATEGORIES } from "@/lib/forms-text";

export type Category = (typeof CATEGORIES)[number];

const w = (words: string) => new RegExp(`(^|[^a-z0-9])(${words})(?=$|[^a-z0-9])`, "i");
/** a word that may be glued to another (German compounds: "Softwareentwickler", "Vertriebsinnendienst") */
const part = (words: string) => new RegExp(`(${words})`, "i");

/** the RR-432a rules, unchanged */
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

/** RR-434 · more words, used ONLY when the rules above (RR-432a, unchanged) find nothing: a title that already had a category
 * keeps it, and "Other" shrinks. Same order of categories. */
const EXTRA: [Category, RegExp][] = [
  ["Healthcare", w("care assistant|carer|care worker|health ?care assistant|hospital|patient|psycholog\\w*|optometrist|dietitian|nutritionist|veterinar\\w*|enfermer[oa]s?|enfermeir[oa]s?|m[eé]dic[oa]s?|infirmi[eè]re?|pflegefach\\w*|krankenpfleg\\w*|altenpfleg\\w*|pflegekraft|arzt|ärztin")],
  ["Engineering & Trades", w("t[eé]cnic[oa]s?|tecnic[oa]|technicienne?|techniker\\w*|mechatroni\\w*|elektroni\\w*|elektriker\\w*|electronics engineer|hardware engineer|process engineer|manufacturing engineer|automotive|calibration|machine operator|production supervisor|production manager|production engineer|plant manager|assembly|assembler|fitter|installer|cnc|tooling|occupational health|health (and|&) safety|hse|ehs|seguran[cç]a do trabalho|riesgos laborales|ingenieur\\w*|operator|painter|safety coordinator|safety officer|safety manager|safety engineer|safety specialist|arbeitssicherheit|fsqa|hardware|power generation|power plant|ingeniero|ingeniera|ingénieur|engenheir[oa]|ingegnere|operario|operador de m[aá]quina|soldador|montador|mantenimiento|manutenção|wartung\\w*|instandhaltung\\w*")],
  ["Sales & Business Development", w("kam|key accounts?|category manag\\w*|category lead|category specialist|category management|business manager|telesales|merchant acquisition|merchandis\\w*|pricing|franchise|retail media|brands? ads|ad sales|advertising sales|client partner|client director|account director|relationship manag\\w*|territory manager|channel development|account specialist|account lead|account associate|accounts? representatives?|representative|renewals?|enablement|value engineer|value consultant|vendas|ventas|vendedor[a]?|vendeur|vendeuse|venditore|comercial|commerciale|commercio|procacciatore|agente de vendas|agente comercial|asesor comercial|asesora comercial|executivo de contas|consultor comercial|consultora comercial|kundenberater\\w*|verkäufer\\w*|verkauf\\w*|vertrieb\\w*|außendienst\\w*|innendienst\\w*")],
  ["Customer Support", w("customer|success manager|partner success|reception|reservations?|host|hostess|guest relations|guest services?|guest experience|front desk|front office|receptionist|réceptionniste|recepcionista|rezeption\\w*|concierge|partner care|partner service|collections|help cent(er|re)|atendimento|atención al cliente|atencion al cliente|servicio al cliente|assist[eê]ncia (ao )?cliente|kundenservice|kundenbetreuung|kundendienst|service client|relation client|client service|customer operations|customer advisor|customer agent")],
  ["HR & Recruitment", w("people|talent|total rewards|training manager|trainer|training specialist|training|recursos humanos|ressources humaines|risorse umane|personalreferent\\w*|personalwesen|personalsachbearbeiter\\w*|onboarding specialist")],
  ["Finance & Admin", w("controlling|risk|credit|fraud|aml|kyc|internal control|o2c|r2r|p2p|invoic\\w*|billing|fintech|fixed income|brokerage|trading|investment|investor relations|actuar\\w*|underwrit\\w*|insurance|claims|personal assistant|team assistant|administrative assistant|ceo assistant|office assistant|secretary|secr[eé]taire|secretari[ao]|clerk|data entry|chief of staff|public policy|policy|government affairs|regulatory|buyer|einkauf\\w*|einkäufer\\w*|sachbearbeiter\\w*|kaufm[aä]nnisch\\w*|kauffrau|kaufmann|buchhalt\\w*|steuer\\w*|finanz\\w*|contabil\\w*|financ\\w*|finanzas|finanças|jur[ií]dic[oa]|juriste|avocat|notaire|assistente administrativ[oa]|asistente administrativ[oa]|auxiliar administrativ[oa]|administrativ[oa]|assistant administratif|assistante administrative|reporting|governance|real estate")],
  ["Marketing", w("copy ?writer|crm|lifecycle|programmatic|advertising|ads|media|marcom|digital|loyalty|subscription|user acquisition|performance marketing|editor|editorial|journalist|writer|photographer|videographer|video|demand generation|demand gen|activation|affairs|mercadeo|mercadotecnia|marketingmanager\\w*|comunica[cç][aã]o|comunicaci[oó]n|kommunikation\\w*")],
  ["Tech & IT", w("product|product owner|tech|tech lead|technical|technology|artist|animator|animation|game|gameplay|level design|vfx|3d|unity|unreal|sap|abap|fiori|salesforce|erp|scrum|agile|automation|it-\\w*|desarrollador[a]?|desenvolvedor[a]?|programador[a]?|informatique|informática|informatik\\w*|dados|datos|daten\\w*|analista|analyste|design|architecture|systems|insights|implementation|deployment|r&d|research|embedded|firmware|semiconductor|soc|asic|fpga|test automation|consultant sap|functional consultant|technical consultant")],
  ["Operations", w("picker|packer|shopper|personal shopper|store|shop|stores|dispatcher|receiver|receiving|material handler|forklift|distribution|distribution cent(er|re)|dc|3pl|hub|q-?commerce|quick commerce|groceries|grocery|dmarts?|tmart|area manager|regional manager|country manager|general manager|shift supervisor|shift lead|shift leader|supervisor|team lead|team leader|jefe de turno|supervisor de turno|encargad[oa]|bodega|reponedor[a]?|auxiliar de bodega|almac[eé]n|armaz[eé]m|lager\\w*|logisti\\w*|chef|chefs|sous chef|cook|cooks|cuisinier|cuisini[eè]re|cuisine|cocinero|cocinera|cozinheir[oa]|commis|chef de partie|demi chef|kitchen|steward|stewarding|housekeeping|housekeeper|room attendant|attendant|waiter|waitress|server|bartender|barista|barman|serveur|serveuse|camarer[oa]|gar[cç]om|f&b|food (and|&) beverage|banquet|banqueting|restaurant|hotel|hôtel|hospitality|catering|cleaner|cleaning|janitor|porter|valet|bellman|doorman|security guard|security officer|guard|night auditor|reservations|revenue manager|food safety|quality control|process excellence|opex|workforce management|launch|territory|vendor\\w*|local shops|marketplace|zones?|regions?|duty manager|night manager|strategic|strategist|utility|fifo|bolti|multi-?sites?|branch|workforce|quality|bar|οδηγός|οδηγού|υπάλληλος|καθαρισμού|محضر|طلبات|mitarbeiter (im )?lager|fahrer\\w*|reinigung\\w*|küche|koch|köchin|empfang|hausdame|zimmermädchen")],
];

/** words glued into German compounds that decide a category on their own */
const PARTS: [Category, RegExp][] = [
  ["Tech & IT", part("softwareentwickl|informatik|entwickler|anwendungsbetreu")],
  ["Engineering & Trades", part("ingenieur|techniker|monteur|elektroniker|mechatroniker")],
  ["Sales & Business Development", part("vertrieb|verkauf")],
  ["Finance & Admin", part("buchhalt|sachbearbeit|controlling|einkauf")],
];

export function categoryOf(title: string): Category {
  const t = title.trim();
  for (const [cat, re] of RULES) if (re.test(t)) return cat;
  for (const [cat, re] of EXTRA) if (re.test(t)) return cat;
  for (const [cat, re] of PARTS) if (re.test(t)) return cat;
  return "Other";
}

export { CATEGORIES };
