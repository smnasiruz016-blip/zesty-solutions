// RR-432 · the privacy notice, APPROVED by the owner on 4 Dec 2026: Content Pack §3, character for character, as Markdown. The page
// /privacy renders exactly this; scripts/gates/form-text-gate.mts fails the build if it differs from docs/content-pack-v1.md §3.
// RR-436 (8 Dec 2026): the real address; "[deploy date]" is filled by /privacy with the deploy date (DEPLOY_DATE in
// src/lib/deploy-date.ts), so no [bracket] is ever shown.
// RR-433 (owner approved 5 Dec 2026): the paragraph "Public 'available for hire' posts" after "What we collect", word for word
// (also checked against the RR-433 command by scripts/gates/rr433-text-gate.mts), and "Last updated" set to the deploy date.
export const PRIVACY_MARKDOWN = `**Privacy notice — The Zesty Solutions**
*Last updated: [deploy date]*

**Who we are.** The Zesty Solutions is a recruitment agency based in Lahore, Pakistan (89-D Broadway, DHA Phase 8, Lahore, Pakistan, hiring@thezestysolutions.com). We decide how your information is used. Our website runs on technology provided by AlmiWorld, which stores the data for us and does not use it for anything else.

**What we collect.**
- **Job seekers:** the details in the application form and your CV.
- **Employers:** the details in the request form.
- We do not collect more than the form asks for.

**Public 'available for hire' posts.** We also read public posts in which people say they are looking for work, such as the monthly "Who wants to be hired?" thread on Hacker News. We keep only what the person wrote in that post. If we contact you because of such a post, we tell you where we found it. We delete your details if you ask, and automatically after 6 months.

**Why we use it.** Only to match people with jobs and to answer hiring requests. We never sell your information and never use it for advertising.

**Who sees your CV.** Our recruiters. We share your CV with an employer **only after asking you first**.

**How long we keep it.**
- Applications: 6 months.
- If you join our talent pool: 12 months.
- After that, your CV and details are deleted automatically.
- Employer requests are kept as long as we work together, and for up to 2 years after the last contact.

**Your choices.** You can ask us at any time to show you, correct or delete your information. Email hiring@thezestysolutions.com with the subject "My data", or use the "Delete my data" link. We will do it within 30 days.

**Security.** CVs are stored privately, never on public links, and only our team can open them.

**Fees.** We never charge job seekers. Employers pay for our service.

**Changes.** If this notice changes, we will update the date at the top.`;
