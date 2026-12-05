RR-433 · The Zesty Solutions — Jobs worldwide, workers (supply), Supply & Demand matching, public live numbers

READ FIRST
- C:\Projects\_handoffs\HANDOFF_Zesty_2026-12-04.docx and Zesty_Status_2026-12-04_night.md (owner decision "Jobs worldwide").
- C:\Projects\_handoffs\Zesty_Content_Pack_v1_2026-12-04.md and docs/content-pack-v1.md in the repo (approved texts).
- Repo smnasiruz016-blip/zesty-solutions (PUBLIC). Live: https://thezestysolutions.almiworld.com
- Work on ONE new branch from fresh origin/main, ONE PR. Full suite and CI ONCE at the end. Do not merge.

OWNER DECISIONS (5 Dec 2026)
- Radar openings are real jobs; showing them publicly is honest when clearly labelled as the companies' own jobs.
- Zesty builds a supply side (workers) next to the demand side (radar openings), matches them, and contacts both sides by hand.
- Live numbers and graphs of jobs and workers are shown on the public site.

WHAT MUST BE TRUE WHEN YOU FINISH

1. Public "Jobs worldwide" (radar openings)
   - Separate from "Zesty jobs" (Saniha's published jobs). Zesty jobs stay first and stay the only ones you apply to through Zesty.
   - Label at the top, word for word: "These jobs are posted by the companies on their own career pages. Apply directly on the company's website. The Zesty Solutions is not the recruiter for these jobs."
   - Each opening shows ONLY: title, company, city/country, category, and a button "Apply on company site" that opens the company's original job link in a new tab. Never copy the job description.
   - Under the list, word for word: "Want help with your CV or other jobs? Send your CV to Zesty →" linking to the Apply form.
   - Filters: category and country. Updates daily with the radar; closed openings disappear the same day.
   - All "Jobs worldwide" pages are noindex and not in the sitemap. Zesty's own jobs are unaffected.
   - The existing radar-isolation gate (radar data must not reach public pages) is changed DELIBERATELY: it must now allow only these fields on these pages, and still fail if any other radar field (description, internal notes, prospect status) or any admin data reaches a public page. Prove the new gate RED then GREEN.

2. Zesty jobs housekeeping
   - A published Zesty job whose closing date has passed disappears from the public site automatically (and from the sitemap). Prove it with a gate.
   - Home page shows "X open jobs" counting ONLY published, unexpired Zesty jobs. If X is 0, show no number.

3. Workers (supply) — admin "Workers" table
   - One list of all workers from every source: Apply form (existing applications), Manual (Saniha adds by hand), Hacker News (point 4).
   - Columns: name or handle, country, category/skill, experience, open to (Pakistan / abroad / remote), source, contact (email / WhatsApp / link), status, notes, date added.
   - Statuses: new → contacted → replied → shortlisted → placed / not interested.
   - Filters: country, category, source, status.
   - "Remove" deletes the person's data completely (same as the existing delete).
   - Retention: the same automatic 6-month rule as applications applies to Manual and Hacker News workers.

4. Hacker News "Who wants to be hired?" feed (public, opt-in by the posters)
   - Read the monthly "Who wants to be hired?" thread through the official public HN API, in the daily cron, one request per item, polite.
   - Store only what the person wrote in their own post: handle, location, remote yes/no, skills (map to a category), the link to their post, and the contact they published. Nothing from any other site.
   - Skip posts with no contact. Never enrich from other sources. No duplicates on re-run.
   - Report how many workers the current month's thread gave.

5. Supply & Demand page (admin)
   - Table by country × category: openings (radar + Zesty jobs) next to workers. Highlight where demand is high and supply is low.
   - Matching: on each opening, the workers who fit (same category; country matches, or worker is open to abroad, or the job is remote). On each worker, the openings that fit. Simple rules are enough; explain them in the page.
   - Note on the page, word for word: "Placing a worker from one country in a job in another country may need a licence from the worker's own country (for example, SLBFE for Sri Lanka). Remote jobs and jobs inside the worker's own country do not."

6. Contact buttons (the system never sends anything)
   - On every worker and every company/opening: "Email" (opens the user's email program with subject and text filled in) and "Copy for WhatsApp". Saniha reads and sends herself.
   - Texts, word for word ([brackets] are filled from the record; anything missing stays visible as [brackets]):
     a) To a company about an opening:
        Subject: Candidates for your [Job title] role
        "Hi [Name], I'm Saniha from The Zesty Solutions, a recruitment agency in Lahore. I saw that [Company] is hiring a [Job title] in [Location]. We have [N] candidates who may fit this role. Would you like to see their profiles?"
     b) To a Hacker News worker (first contact):
        Subject: Your "available for hire" post on Hacker News
        "Hi [Name], I'm Saniha from The Zesty Solutions, a recruitment agency. I found your "available for hire" post on Hacker News ([Month Year]). We have openings that may fit you, for example [Job title] at [Company]. If you are interested, reply to this email or send your CV here: [Apply link]. If not, just tell us and we will delete your details. We never charge job seekers."
     c) To a worker in our list about a job:
        Subject: A job that may fit you: [Job title]
        "Hi [Name], a job that may fit you: [Job title] at [Company], [Location]. Shall we put you forward? Reply yes, and we will share your CV only for this job."

7. Public live numbers and graphs (site)
   - A "Live job market" section on the home page (and a fuller page) with:
     - openings tracked today, by country (top 10) and by category, from the radar;
     - new openings this week;
     - workers registered with us, by country and by category — shown only once the total is 25 or more.
   - Heading and note, word for word: "Live job market" / "Openings tracked every morning from company career pages, and candidates registered with us. Updated daily."
   - Only aggregated counts. No names, no companies' individual numbers beyond what "Jobs worldwide" already shows, no personal data. Numbers come straight from the database; never rounded up or invented.
   - Lively look in the brand purple/green, works at 430 px on a phone.

8. Privacy notice: add ONE paragraph after "What we collect", word for word (owner approved 5 Dec 2026):
   "**Public 'available for hire' posts.** We also read public posts in which people say they are looking for work, such as the monthly "Who wants to be hired?" thread on Hacker News. We keep only what the person wrote in that post. If we contact you because of such a post, we tell you where we found it. We delete your details if you ask, and automatically after 6 months."
   Update "Last updated" to the deploy date.

9. Gates, each proven RED once and then GREEN: the new radar-isolation rule (point 1); expired Zesty job leaves the public site (point 2); worker numbers hidden below 25 and no personal data on public pages (point 7); Hacker News re-run adds no duplicates and stores nothing beyond the listed fields (point 4); every new text matches this command word for word.

NEVER
- No merge, no deploy. Production database writes only to the zesty database: dry run first, then the confirm flag + ZESTY_DB_WRITE=yes.
- No scraping of LinkedIn, GitHub profiles or any site whose terms forbid it. No paid API. No email/WhatsApp sending by the system.
- No real personal data in the repo, tests or fixtures (fake data only). Do not edit any other repo.
- Never use --debug or verbose flags with vercel curl/api. Do not print, log, hash or measure any secret.

REPORT (C:\Projects\_handoffs\RR-433_report.md)
- PR number, preview URL, CI, full-suite result.
- RED/GREEN for each gate.
- Counts: worldwide openings shown, workers by source (Apply / Manual / Hacker News), top 5 country×category gaps.
- Any text that differs from this command (should be none).
- Status line: DONE or NOT DONE.
