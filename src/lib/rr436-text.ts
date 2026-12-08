// RR-436 · every new public text of the lively site. Where the owner's command gives a text (docs/rr-436-command.md, a copy of
// C:\Projects\_handoffs\RR-436_zesty_lively_site.md), it is printed WORD FOR WORD from here; the services' lines, the services
// heading and the About points' lines are Saniha's demo wording (docs/rr-436-demo-wording.md, read from her demo on 8 Dec 2026);
// the fake-job page and the LinkedIn post are Content Pack §4 and §5 (docs/content-pack-v1.md). scripts/gates/rr436-text-gate.mts
// fails the build when one of them differs by one character, or when a page types its own copy.
// Texts marked NEW are not given by any of those: they are listed in the RR-436 report for the owner's approval.

export const HERO = {
  heading: "Hire Smarter. Grow Faster. That's Zesty.",
  subLine: "Top Talent, Zero Hassle — That's Zesty.",
  findTalent: "Find Talent",
  findJob: "Find a Job",
} as const;

/** point 2 · four service cards: the titles from the command, the lines from the demo */
export const SERVICES_HEADING = "Comprehensive Solutions"; // demo
export const SERVICES_SUB = "End-to-end HR and Recruitment services designed for growth."; // demo
export const SERVICES = [
  { title: "Recruitment Solutions", text: "From entry-level to executive roles, we deliver top talent through our structured and data-driven hiring process.", icon: "user-plus" },
  { title: "HR Consulting", text: "We align your HR systems and people strategies with your long-term business goals for maximum efficiency.", icon: "briefcase" },
  { title: "Talent Management", text: "Strengthening culture, engagement, and employer branding to help you attract and retain the best.", icon: "users" },
  { title: "HR Operations", text: "Smooth HR functioning from onboarding to performance management and compliance.", icon: "grid" },
] as const;

/** point 2 · How it works, two short tracks */
export const HOW = {
  heading: "How it works",
  employers: {
    title: "For employers",
    steps: ["Tell us who you need", "We share candidates from the first week", "You hire"],
    note: "1 free replacement within 3 weeks",
  },
  seekers: {
    title: "For job seekers",
    steps: ["Send your CV", "We match you", "We contact you before sharing your CV"],
    note: "never a fee",
  },
} as const;

/** point 2 · category chips: the heading is NEW; the chips are the Content Pack §1 categories (src/lib/forms-text.ts) */
export const CHIPS_HEADING = "Jobs by category"; // NEW

/** point 2 · About */
export const ABOUT = {
  heading: "We Don't Just Fill Positions — We Build Futures",
  points: [
    { title: "Strategic Partnership", text: "We act as an extension of your team." }, // lines: demo
    { title: "Data-Driven Process", text: "Precision in every hire." },
    { title: "End-to-End Support", text: "From onboarding to retention." },
  ],
  /** point 7 · the one line for Home/About while the licence is off */
  where: "We currently recruit for jobs in Pakistan and remote roles worldwide.",
  founderName: "Saniha Nadeem",
  founderTitle: "Founder, The Zesty Solutions",
} as const;

/** point 2 · the final call to action */
export const CTA = {
  heading: "Ready to Build Your Dream Team?",
  whatsapp: "Talk on WhatsApp",
} as const;

/** point 4 · the menu, in order (each item's link: src/components/site/SiteHeader.tsx) */
export const MENU = ["Services", "About", "For Employers", "Find Jobs", "Jobs worldwide", "Upload CV", "Contact"] as const;

/** point 5 · the floating WhatsApp button */
export const WHATSAPP = {
  button: "Chat on WhatsApp",
  greeting: "Hello The Zesty Solutions, I found you on your website.", // NEW (the short prefilled greeting)
} as const;

/** point 6 · share buttons on every Zesty job page */
export const SHARE = { linkedin: "Share on LinkedIn", whatsapp: "Share on WhatsApp", copy: "Copy link" } as const;

/** point 7 · licence OFF: the candidate form's note under "Jobs abroad" */
export const ABROAD_NOTE = "We currently place people in jobs in Pakistan and in remote jobs.";

/** point 9 · the form sub-line/success texts that said "[1 working day]" now say this (no time promise) */
export const REPLY_SOON = "A recruiter will get back to you soon.";

/** point 4 · the contact page (the labels are NEW; the details come from src/lib/site.ts) */
export const CONTACT_PAGE = {
  heading: "Contact", // menu word
  address: "Address", // NEW
  whatsapp: "WhatsApp", // NEW
  email: "Email", // NEW
  requestLead: "Hiring? Tell us who you need:", // NEW
} as const;

/** the job page (point 6, point 10): NEW labels */
export const JOB_PAGE = {
  requirements: "Key requirements",
  pay: "Pay",
  howToApply: "How to apply",
  closes: "Closes",
  apply: "Apply with Zesty",
  back: "All Zesty jobs",
  share: "Share this job",
} as const;

/** home: NEW small texts */
export const HOME_NEW = {
  noJobs: "No Zesty job is open right now. Send your CV and we will contact you when one fits.",
  noMatch: "No open Zesty job in this category right now.",
  seeWorldwide: "See this category in Jobs worldwide",
  allJobs: "All jobs",
  viewJob: "View job",
} as const;

/** point 8 · the fake-job page title (Content Pack §4) and its footer link */
export const FAKE_JOB_TITLE = "How to spot a fake job offer";
