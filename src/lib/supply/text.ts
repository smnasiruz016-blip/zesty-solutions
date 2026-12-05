// RR-433 · every new text of this round, WORD FOR WORD from the owner's command (docs/rr-433-command.md, a copy of
// C:\Projects\_handoffs\RR-433_zesty_supply_demand.md). scripts/gates/rr433-text-gate.mts fails the build when one of these
// differs from the command by one character, or when a page types its own copy instead of printing the constant.
// [Brackets] in the contact texts are filled from the record; anything missing stays visible as [brackets].

/** §1 · public "Jobs worldwide" (radar openings) */
export const WORLDWIDE = {
  name: "Jobs worldwide",
  zestyName: "Zesty jobs",
  label: "These jobs are posted by the companies on their own career pages. Apply directly on the company's website. The Zesty Solutions is not the recruiter for these jobs.",
  button: "Apply on company site",
  under: "Want help with your CV or other jobs? Send your CV to Zesty →",
} as const;

/** §3 · worker statuses, in order: new → contacted → replied → shortlisted → placed / not interested */
export const WORKER_STATUS_LABEL = {
  NEW: "new",
  CONTACTED: "contacted",
  REPLIED: "replied",
  SHORTLISTED: "shortlisted",
  PLACED: "placed",
  NOT_INTERESTED: "not interested",
} as const;
export const WORKER_STATUSES = Object.keys(WORKER_STATUS_LABEL) as (keyof typeof WORKER_STATUS_LABEL)[];

/** §3 · sources and the "open to" choices */
export const SOURCE_LABEL = { APPLY: "Apply form", MANUAL: "Manual", HACKER_NEWS: "Hacker News" } as const;
export const OPEN_TO_LABEL: Record<string, string> = { "Jobs in Pakistan": "Pakistan", "Jobs abroad": "abroad", "Remote jobs": "remote" };

/** §5 · Supply & Demand page note */
export const LICENCE_NOTE = "Placing a worker from one country in a job in another country may need a licence from the worker's own country (for example, SLBFE for Sri Lanka). Remote jobs and jobs inside the worker's own country do not.";

/** §6 · contact buttons and texts (the system never sends anything: Saniha reads and sends herself) */
export const CONTACT = {
  email: "Email",
  whatsapp: "Copy for WhatsApp",
  toCompany: {
    subject: "Candidates for your [Job title] role",
    body: "Hi [Name], I'm Saniha from The Zesty Solutions, a recruitment agency in Lahore. I saw that [Company] is hiring a [Job title] in [Location]. We have [N] candidates who may fit this role. Would you like to see their profiles?",
  },
  toHnWorker: {
    subject: 'Your "available for hire" post on Hacker News',
    body: 'Hi [Name], I\'m Saniha from The Zesty Solutions, a recruitment agency. I found your "available for hire" post on Hacker News ([Month Year]). We have openings that may fit you, for example [Job title] at [Company]. If you are interested, reply to this email or send your CV here: [Apply link]. If not, just tell us and we will delete your details. We never charge job seekers.',
  },
  toWorkerAboutJob: {
    subject: "A job that may fit you: [Job title]",
    body: "Hi [Name], a job that may fit you: [Job title] at [Company], [Location]. Shall we put you forward? Reply yes, and we will share your CV only for this job.",
  },
} as const;

/** §7 · public live numbers */
export const LIVE = {
  heading: "Live job market",
  note: "Openings tracked every morning from company career pages, and candidates registered with us. Updated daily.",
} as const;

/** §8 · the privacy notice paragraph added after "What we collect" (owner approved 5 Dec 2026) */
export const PRIVACY_PUBLIC_POSTS = `**Public 'available for hire' posts.** We also read public posts in which people say they are looking for work, such as the monthly "Who wants to be hired?" thread on Hacker News. We keep only what the person wrote in that post. If we contact you because of such a post, we tell you where we found it. We delete your details if you ask, and automatically after 6 months.`;
