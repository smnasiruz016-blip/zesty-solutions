// COPIED from AlmiJob (repo almijob-v2, lib/constants.ts lines 13-123, commit 118f2d1) for RR-432 — the CV reader that pre-fills the candidate form.
// AlmiJob is not changed. Changes here: only SECTION_HEADERS, KNOWN_SKILLS and ROLE_KEYWORDS are copied.
export const SECTION_HEADERS = {
  skills: [
    "Skills","Technical Skills","Core Skills","Key Skills","Strengths","Competencies",
    "Habilidades","Compétences","Fähigkeiten","Kenntnisse","Competenze",
    "STYRKLEIKAR","Færdigheder","Kompetenser","Ferdigheter",
    "Навыки","技能","スキル","기술","مهارات","مہارتیں","कौशल",
    "TUNGUMÁL","Languages","Idiomas"
  ],
  experience: [
    "Experience","Work Experience","Professional Experience","Employment History",
    "Career History","Work History","Experiencia","Expérience","Erfahrung",
    "Berufserfahrung","Esperienza","Experiência",
    "STARFSREYNSLA","Erhverv","Arbetslivserfarenhet","Arbeidserfaring",
    "Опыт работы","工作经验","職歴","경력","خبرة","تجربہ","अनुभव"
  ],
  education: [
    "Education","Academic Background","Qualifications","Educación","Formation",
    "Éducation","Ausbildung","Bildung","Istruzione","Educação",
    "MENNTUN","Uddannelse","Utbildning","Utdanning",
    "Образование","教育","学歴","학력","تعليم","تعلیم","शिक्षा"
  ]
};

export const KNOWN_SKILLS = [
  // Tech
  "typescript","javascript","python","java","c++","c#","php","ruby","go","rust",
  "swift","kotlin","scala","r","react","next.js","vue","angular","svelte","tailwind",
  "html","css","sass","node.js","express","django","flask","fastapi","spring","laravel",
  "rails",".net","sql","postgresql","mysql","mongodb","redis","elasticsearch","snowflake",
  "bigquery","prisma","aws","azure","gcp","google cloud","docker","kubernetes","terraform",
  "jenkins","git","github","gitlab","ci/cd","linux","machine learning","deep learning",
  "tensorflow","pytorch","data analysis","data science","tableau","power bi","excel modeling",
  // Design
  "figma","sketch","adobe xd","photoshop","illustrator","indesign","after effects","premiere",
  "user research","design systems","product design","ux writing","ux","ui","graphql",
  "wireframing","prototyping","branding","typography",
  // Office
  "microsoft word","word","microsoft excel","excel","microsoft powerpoint","powerpoint",
  "microsoft outlook","outlook","google docs","google sheets","google slides",
  "notion","slack","trello","asana","jira","confluence",
  // Business
  "project management","product management","team leadership","stakeholder management",
  "strategy","operations","agile","scrum","kanban","okrs","kpis",
  // Marketing
  "seo","sem","ppc","google ads","facebook ads","social media","content marketing",
  "copywriting","email marketing","crm","salesforce","hubspot","lead generation",
  "b2b","b2c","negotiation","account management",
  // Finance
  "accounting","bookkeeping","financial analysis","financial modeling","budgeting",
  "forecasting","tax","audit","quickbooks","sap","erp",
  // Healthcare
  "patient care","nursing","first aid","cpr","phlebotomy","medical records","pharmacy",
  "clinical research",
  // Education
  "teaching","curriculum development","lesson planning","classroom management",
  "tutoring","training","e-learning",
  // Hospitality / retail
  "customer service","customer support","hospitality","food service","barista",
  "bartending","cooking","cashier","inventory management","merchandising",
  "pos systems","housekeeping",
  // Logistics
  "supply chain","logistics","warehouse","shipping","procurement","vendor management",
  "quality assurance","quality control",
  // HR
  "hr","recruiting","talent acquisition","onboarding","performance management","payroll",
  // Languages
  "english","spanish","french","german","italian","portuguese","arabic","urdu","hindi",
  "mandarin","japanese","korean","russian","icelandic","danish","swedish","norwegian","dutch",
  // Soft
  "communication","leadership","teamwork","problem solving","time management",
  "adaptability","critical thinking"
];

export const ROLE_KEYWORDS = [
  // Tech
  "software engineer","software developer","frontend engineer","frontend developer",
  "backend engineer","backend developer","full stack engineer","full stack developer",
  "mobile developer","ios developer","android developer","devops engineer",
  "site reliability engineer","cloud engineer","data engineer","data analyst","data scientist",
  "machine learning engineer","qa engineer","test engineer","security engineer",
  // Product / Design
  "product manager","product owner","project manager","program manager","product designer",
  "ux designer","ui designer","graphic designer","visual designer","ux researcher",
  // Business / Ops
  "business analyst","operations manager","operations analyst","business development",
  "consultant","general manager",
  // Marketing / Sales
  "marketing manager","marketing specialist","digital marketer","content writer",
  "copywriter","social media manager","seo specialist","sales manager",
  "sales representative","account manager","account executive","customer success manager",
  // Finance
  "accountant","bookkeeper","financial analyst","controller","auditor",
  "tax specialist","investment analyst",
  // HR / Admin
  "human resources","hr manager","recruiter","talent acquisition","office manager",
  "administrative assistant","executive assistant",
  // Healthcare
  "nurse","doctor","physician","pharmacist","medical assistant","dentist","therapist","caregiver",
  // Education
  "teacher","lecturer","professor","tutor","trainer","instructor",
  // Hospitality / Retail
  "waiter","waitress","server","bartender","barista","chef","cook","kitchen assistant",
  "cashier","sales associate","store manager","retail manager","receptionist","concierge",
  "housekeeper","hotel manager","restaurant manager","afgreiðsla",
  // Logistics / Trades
  "driver","delivery driver","warehouse worker","forklift operator","logistics coordinator",
  "supply chain analyst","electrician","plumber","carpenter","mechanic",
  "construction worker","welder",
  // Creative
  "writer","editor","journalist","photographer","videographer","translator","interpreter"
];
