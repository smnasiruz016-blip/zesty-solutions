RR-436 · The Zesty Solutions — lively public site with Saniha's real details, her demo's look, logo colours, jobs published

READ FIRST
- Saniha's demo (look and wording to adopt): https://y-ivory-six.vercel.app/  (do NOT copy its numbers or contact details — see point 3)
- Logos: C:\Projects\_handoffs\zesty_brand\ (zesty-logo-color-transparent.png for light areas, zesty-logo-white-transparent.png for dark areas, zesty-logo-color-white-bg.jpg as a fallback). Make web-sized copies (e.g. 512 px and a favicon); do not commit the 4,500-px originals.
- Existing images: C:\Projects\zesty-promo-v2\images\ (hero.jpg, story.jpg).
- C:\Projects\_handoffs\Zesty_Content_Pack_v1_2026-12-04.md (§4 fake-job page, §5 LinkedIn post) and the repo copy docs/content-pack-v1.md.
- C:\Projects\_handoffs\Zesty_Jobs_from_LinkedIn_2026-12-04.md (the 11 draft jobs).
- Repo smnasiruz016-blip/zesty-solutions (PUBLIC). ONE new branch from fresh origin/main, ONE PR. Full suite and CI ONCE at the end. Do not merge.
- Production database steps approved (owner, 8 Dec 2026): zesty database only, dry run then confirm flag + ZESTY_DB_WRITE=yes, address piped from the zesty Vercel project, never shown. If blocked, give the owner the ! line in Git Bash form.

OWNER + SANIHA DECISIONS (8 Dec 2026)
- Address: 89-D Broadway, DHA Phase 8, Lahore, Pakistan. WhatsApp/phone: +92 301 0048257. Email: hiring@thezestysolutions.com.
- Employer guarantee: 1 free replacement within 3 weeks.
- Shortlist: candidates are shared from the first week.
- Fee: employers pay per hire, agreed for each role; job seekers never pay.
- Proven figure (Saniha holds the records): "Since 2024, 98% of the roles our team took on were filled."
- OEP licence: NOT held yet. Hide every licence mention and every promise of placing workers from Pakistan in on-site jobs abroad, behind ONE setting (licence off). When the licence arrives, one setting turns it back on with the number.
- The 11 draft jobs are still open; no closing date was given, so each gets a closing date of 30 days from publishing, which Saniha extends in admin if the job is still open.
- Employer shown: jobs #1, #2, #10, #11 → "Zesty's client"; jobs #3–#9 (Zesty's own hiring) → "The Zesty Solutions".

WHAT MUST BE TRUE WHEN YOU FINISH

1. Brand and look (lively, modern, fast)
   - Colours from the logo: magenta #C717A2 and deep purple #4D0B6F as the main pair, with soft tints, white and near-black text. Remove the green accent. Contrast must pass WCAG AA.
   - Real logo in the header (colour on light, white on dark), footer and favicon; the AlmiWorld family bar and Home stay.
   - Design method: follow the frontend-design guidance (C:\Projects\_handoffs\zesty_brand\frontend-design-guidance.md): write a short design plan first (4–6 named colours, type, layout, principles), check it is not a generic template, then build.
   - Signature element: the logo's diagonal double slash. Use that angle as the ONE bold, memorable device (e.g. a diagonal magenta-to-purple band cutting through the hero, and the same angle repeated quietly in section edges). Everything else stays calm and disciplined.
   - Motion: ONE orchestrated moment only — the hero's page-load reveal along the slash angle. No fade-in on every section, no hover-lift on every card. Motion that answers a user's action (opening, expanding, copying) is fine. Respect prefers-reduced-motion. No heavy libraries; the home page stays fast on a phone.
   - Avoid the generic tells: identical rounded cards with the same grey shadow everywhere, ALL-CAPS eyebrow labels over every heading, one word in a different colour in headlines, "→" on every button, gradient washes as decoration. Choose a deliberate, free (Google Fonts) typeface pairing — not the default system/Inter look.
   - Works and looks good at 430 px; check in a browser at desktop and 430 px and save screenshots in the report.

2. Home page, in this order (adopted from Saniha's demo, with true content)
   - Hero: heading "Hire Smarter. Grow Faster. That's Zesty." · sub-line "Top Talent, Zero Hassle — That's Zesty." · buttons "Find Talent" (→ Request talent form) and "Find a Job" (→ Zesty jobs / Apply). Hero image from zesty-promo-v2.
   - Stat strip (each item from one settings file, each can be switched off):
     "98% of roles filled since 2024" (small note: "Roles our team took on, since 2024") · "1 free replacement within 3 weeks" · "Candidates from the first week" · "No fee for job seekers".
     Two more items exist in settings but are OFF until the owner confirms them: "Reply within 48 hours" and "[N] people placed".
   - Services, four cards with icons, wording from the demo: Recruitment Solutions · HR Consulting · Talent Management · HR Operations (one or two plain lines each; no claims beyond the demo's own wording).
   - "Zesty jobs" (published jobs, newest first, with "X open jobs").
   - How it works — two short tracks: For employers (Tell us who you need → We share candidates from the first week → You hire; 1 free replacement within 3 weeks) and For job seekers (Send your CV → We match you → We contact you before sharing your CV; never a fee).
   - Category chips with icons (the 10 Content Pack categories) linking to filtered jobs.
   - Live job market (existing section, restyled).
   - About: heading "We Don't Just Fill Positions — We Build Futures" with the demo's three points (Strategic Partnership · Data-Driven Process · End-to-End Support), plus Saniha's photo (C:\Projects\_handoffs\zesty_brand\saniha-photo.*, web-sized copy) with her name "Saniha Nadeem" and title "Founder, The Zesty Solutions". If the photo file is missing, show the logo instead and say so in the report.
   - Final call to action: "Ready to Build Your Dream Team?" → Request talent; second button "Talk on WhatsApp".
3. Never use from the demo: "100% Commitment", the placeholder address/phone/email (123 Business Ave, +1 555…, hello@zesty.com), or social icons that link nowhere. Footer social: LinkedIn only → https://www.linkedin.com/in/saniha-nadeem-157117186/
4. Menu: Services · About · For Employers · Find Jobs · Jobs worldwide · Upload CV · Contact. Contact page (or section): address, WhatsApp button, email, and the Request talent form link. No map embed.
5. WhatsApp: a floating "Chat on WhatsApp" button on public pages (wa.me/923010048257 with a short prefilled greeting); hidden in admin.
6. Share buttons on every Zesty job page: "Share on LinkedIn", "Share on WhatsApp", "Copy link" (links only; nothing sent by the system).
7. Licence OFF (point "OEP licence" above):
   - Company form: remove "On-site abroad" from Work type.
   - Candidate form: the "Jobs abroad" tick stays as a preference only, with the small note "We currently place people in jobs in Pakistan and in remote jobs."
   - No licence number or licence claim anywhere. Add one line on Home/About: "We currently recruit for jobs in Pakistan and remote roles worldwide."
   - Jobs worldwide (link-out) is unchanged.
8. "How to spot a fake job offer" page from Content Pack §4, linked in the footer. With licence OFF, point 2 keeps the advice to check any agency's OEP licence with the Bureau but drops the sentence "Ours is [OEP licence number]."
9. No visible [brackets] on any public page:
   - Privacy notice: [full address] → the real address; "Last updated" → the deploy date.
   - Form sub-lines/success texts with "[1 working day]" → "A recruiter will get back to you soon." (no time promise until the owner confirms one).
   - Any other public [bracket] → fixed or removed; list each in the report. Admin reply templates may keep their brackets.
10. Publish the 11 jobs (production, dry run then confirm): closing date = publish date + 30 days; employer names as decided above; keep each job's own requirements and how-to-apply text from the jobs file; job #11 keeps its stated pay ($15–30/hour). Salaries are shown only where the post stated one. Report the 11 titles and closing dates.
11. Admin: a "LinkedIn post" page that fills the Content Pack §5 template from today's newly published or still-open Zesty jobs (1–5 jobs), with "Copy". No post on a day with no confirmed jobs.
12. Gates, each proven RED once then GREEN: no public page contains "[", "123 Business", "555", "hello@zesty.com" or "100%"; with licence OFF no public page contains "OEP licence number", "On-site abroad" or a licence claim; a stat switched off in settings never renders; every new text matches this command word for word; colour contrast AA on the main text/background pairs.

NEVER
- No merge, no deploy. No paid API or paid font/image. No fake numbers, reviews or testimonials.
- The system never sends email or WhatsApp. No real personal data in the repo beyond the business contact details listed above.
- Do not edit any other repo. Never use --debug or verbose flags. Do not print, log, hash or measure any secret.

REPORT (C:\Projects\_handoffs\RR-436_report.md)
- PR, preview URL, CI, full suite; RED/GREEN per gate.
- Screenshots desktop + 430 px: home, a job page, contact, request talent, apply.
- The 11 published jobs with closing dates.
- Every public text that is new and not given here, for owner approval.
- Status line: DONE or NOT DONE.
