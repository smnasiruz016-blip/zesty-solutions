RR-434 · The Zesty Solutions — more companies, cleaner data, Call-first list, worker import, better matching

READ FIRST
- C:\Projects\_handoffs\Zesty_System_Research_2026-12-05.md (sections 2–7).
- C:\Projects\_handoffs\RR-433_report.md and RR-432a_report.md.
- Repo smnasiruz016-blip/zesty-solutions (PUBLIC). Live: https://thezestysolutions.almiworld.com
- ONE new branch from fresh origin/main, ONE PR. Full suite and CI ONCE at the end. Do not merge.
- Production database writes are allowed for this command (owner approval, 5 Dec 2026): zesty database only, dry run first, then the confirm flag + ZESTY_DB_WRITE=yes. If the permission check blocks a write, give the owner the exact ! line and stop that step only.

WHAT MUST BE TRUE WHEN YOU FINISH

1. More board systems for the radar (demand)
   - Add readers for the free public job feeds of: Manatal (careers-page.com), Recruitee, Breezy HR, Personio, BambooHR, Teamtailor, HireHive. Confirm each endpoint live before relying on it. Same rules as today: public feeds only, polite, one company at a time, a broken board shows BROKEN, never "0 jobs".
   - Do NOT add Workday or Zoho Recruit (no documented public feed).
   - Re-check, against all 12 systems: the 170 "no board found" names, the 2 timeouts, and the 40 unverified Workable names from RR-432a. Also try Pakistani and Gulf companies again (fully international list; never drop a company only because it does not hire in Pakistan).
   - Load every new company with open jobs (dry run, then write) and run one radar fetch. Report: companies added by system and by region, and how many are Pakistan- or Gulf-based.
   - SmartRecruiters: read all pages of a board, up to 1,000 openings per company, with a pause between pages. Report how many more openings this gives.

2. Cleaner data
   - Category: reduce "Other" (now about 1,480 openings). Improve the title → category rules. Report the share in "Other" before and after; target under 8%.
   - Country: one name per country (e.g. "Hong Kong" and "Hong Kong SAR China" become one). Multi-country locations such as "US | EU" or "European Union" are stored as "Multiple countries" unless a single country is clear. Report the list of names merged.
   - Supply & Demand: the "Remote" rows also count workers who are open to remote work (they keep counting in their own country too). Explain this in the page's "How matching works" box.

3. "Call first" list (admin)
   - Companies ranked by three signals, each shown: (a) hard to fill — openings still open after 30 days; (b) hiring burst — 5 or more new openings in the last 7 days; (c) fits our supply — openings where we already have matching workers.
   - Each row links to the company's openings and to the existing contact buttons.

4. Better matching and follow-up (admin)
   - A match score 0–100 instead of yes/no: category (main weight), country / open to abroad / remote, experience. Explain the score in the page. Lists sort by score.
   - On every worker: a one-click "Mark contacted" button.
   - A "Follow up" list: workers and companies marked contacted 5 or more days ago with no reply.
   - A "Will be deleted soon" list: Hacker News workers still at "new" whose 30-day limit ends within 7 days, with the date.
   - A weekly summary block on Overview: new openings, new workers, contacts made, replies, placements (last 7 days). Admin only; nothing is sent.

5. Anonymous profile card (MPC marketing)
   - On every worker: "Make anonymous profile". It produces this text, word for word ([brackets] filled from the record; missing items stay visible as [brackets]):
     "Candidate available — [Category]
     • [Years] years of experience
     • Based in [Country]; open to [remote / relocation / local only]
     • Skills: [up to 6 skills]
     Name and CV are shared only after the candidate agrees."
   - No name, contact, photo, employer names or links in the card.
   - Buttons: "Copy" and "Use in company email" (puts the card under the RR-433 company email text). Nothing is sent by the system.
   - Shown only for workers who may be shared: Apply-form workers (they consented), Manual workers, and Hacker News workers whose status is "replied" or later.

6. Import workers (admin)
   - "Import workers" accepts Excel (.xlsx) and CSV. The user matches the file's columns to: Name · Email · Phone/WhatsApp · City · Country · Skill/Category · Years of experience · Open to (Pakistan / abroad / remote) · Notes.
   - A preview before saving: new rows, rows already in the list (matched by email or phone; not added twice), rows with problems and why. Nothing is saved until the user presses "Import".
   - "Download template" gives an .xlsx with exactly those columns and one clearly fake example row.
   - Bulk CV upload: many CV files at once (PDF, DOC, DOCX, JPG, PNG; 5 MB each). The existing CV reader fills a draft worker per file; the user checks the list and presses "Save". CV files are stored privately like today's.
   - Imported workers get source "Manual" and follow the 6-month rule. Above the button, word for word: "Only import people who gave their details to The Zesty Solutions themselves (for example, candidates who sent you their CV)."

7. Referral line
   - On the Apply success screen and on every Zesty job page, word for word: "Know someone who is looking for work? Send them this link." with "Copy link" and "Share on WhatsApp" (wa.me share link; the user sends it).

8. Admin look fixes
   - Filter boxes: no large empty areas; filters sit in one neat row on desktop and stack on a phone.
   - Form inputs: all the same height and style (Name, Country and WhatsApp on Workers are thinner than the rest today).
   - Check /admin, /admin/workers, /admin/supply-demand and the new pages at desktop width and 430 px in a browser, and save screenshots in the report folder.

9. Housekeeping
   - RR-433_report.md: remove the stale lines (the old "Not yet seen" note under step 3, and the "Counts" section that still says Hacker News 0) so the report agrees with itself.

10. Gates, each proven RED once and then GREEN: anonymous card contains no name/contact/link; anonymous card not offered for a Hacker News worker at "new"/"contacted"; import never adds a duplicate (email or phone) and saves nothing before "Import"; a broken new-system board shows BROKEN not 0; every new text matches this command word for word; no new admin data reaches a public page.

NEVER
- No merge, no deploy. No paid API. No scraping of LinkedIn, GitHub profiles or any site whose terms forbid it. No Workday, no Zoho Recruit.
- The system never sends email or WhatsApp.
- No real personal data in the repo, tests, fixtures or the template (fake data only). Do not edit any other repo.
- Never use --debug or verbose flags with vercel curl/api. Do not print, log, hash or measure any secret.

REPORT (C:\Projects\_handoffs\RR-434_report.md)
- PR number, preview URL, CI, full-suite result; RED/GREEN for each gate.
- Companies added (by system, by region, Pakistan/Gulf count); openings before → after; SmartRecruiters extra openings.
- "Other" share before → after; country names merged.
- Screenshots at desktop and 430 px.
- New UI texts not given here, listed for owner approval.
- Status line: DONE or NOT DONE.
