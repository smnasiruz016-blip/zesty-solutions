RR-435 · The Zesty Solutions — Supply & Demand v2: clear category view, better match pages, real matching, no stale jobs

READ FIRST
- C:\Projects\_handoffs\RR-434_report.md and RR-433_report.md.
- Repo smnasiruz016-blip/zesty-solutions (PUBLIC). Live: https://thezestysolutions.almiworld.com
- ONE new branch from fresh origin/main, ONE PR. Full suite and CI ONCE at the end. Do not merge.
- Production database steps are approved (owner, 5 Dec 2026): zesty database only, dry run first, then the confirm flag + ZESTY_DB_WRITE=yes, address piped from the zesty Vercel project and never shown. If the permission check blocks a write, give the owner the exact ! line in Git Bash form (same as RR-433), never PowerShell.

OWNER'S VIEW (5 Dec 2026)
The owner wants to see at a glance, per country and category: how many jobs are available, and how many workers we have for that category. Then, on one click, the jobs and the workers for that slot side by side.

WHAT MUST BE TRUE WHEN YOU FINISH

1. Category summary (top of /admin/supply-demand)
   - A table for all countries together: Category · Jobs available · Workers available · Gap (jobs per worker). Sorted by jobs, largest first. A simple bar chart beside it (jobs vs workers per category).
   - Each category row links to the country table filtered to that category.

2. Country × category table (existing) — clearer columns
   - Columns: Country · Category · Jobs available · Workers available · Status · View.
   - Status reads "High demand, low supply" or "Balanced"; "View" opens the slot page (point 3).
   - Optional filter "Country" next to the existing "Category" filter.

3. Slot page (what opens on click), e.g. "United States · Tech & IT"
   - Heading line: "[Country] · [Category]: [N] jobs available · [M] workers available".
   - Two sections, side by side on desktop, stacked on a phone:
     a) "Jobs available" — grouped by company: company · number of jobs · newest job date; each company expands to its jobs with title, city, date first seen, and "Workers who fit" (point 4). Companies sorted by number of jobs; inside a company, newest first. One "Email company" and "Copy for WhatsApp" per company (RR-433 company text; [Job title] becomes the top matching role, and the text may list up to 3 role titles).
     b) "Workers available" — the workers in this slot: name or handle, skills, experience, source, status, best match score, and their top 3 matching jobs.
   - Every job row shows the city, so repeated titles in different cities are clear.
   - Fix the duplicate header: the last column is "Contact", not "Company".

4. Real matching (replaces category-only counts)
   - Score 0–100 from: title ↔ skills keyword match (main weight; use the existing IT-keywords list and a sensible keyword list for other categories), category, country / open to abroad / remote, experience vs seniority words in the title (junior, senior, lead, staff, head).
   - "Workers who fit" counts only workers scoring 60 or more, and lists them by score. Explain the score on the page in plain words.
   - Report: for 10 sample jobs, the before count (category only) and the after count, plus 3 examples showing why a worker scored high.

5. No stale jobs
   - An opening is closed when it has been missing from 2 successful full reads of its board in a row.
   - A partial read (e.g. a board cut off by the page limit, like Chalhoub Group) never keeps an opening open forever: an opening not seen for 7 days is closed, whatever the read type.
   - Jobs worldwide, Supply & Demand and Live numbers count only open openings. Report how many openings this closes on the first run.

6. Broken boards
   - Binance, OKX, Invisible Technologies, Toloka, Hostaway: re-check once. A board broken on 3 daily runs in a row is set to "paused" (kept, not deleted, shown in admin with its reason) and is retried weekly. Report each one's state.

7. Gates, each proven RED once and then GREEN: category summary totals equal the sum of the country table; "Workers who fit" never counts a worker below 60; an opening missing from 2 full reads or unseen 7 days is not shown anywhere public; the slot page's numbers equal its table's row; every new text matches this command.

NEVER
- No merge, no deploy. No paid API. No scraping of sites whose terms forbid it. The system never sends email or WhatsApp.
- No real personal data in the repo, tests or fixtures. Do not edit any other repo.
- Never use --debug or verbose flags with vercel curl/api. Do not print, log, hash or measure any secret.

REPORT (C:\Projects\_handoffs\RR-435_report.md)
- PR number, preview URL, CI, full suite; RED/GREEN per gate.
- Screenshots (desktop and 430 px) of the category summary, the country table and one slot page.
- Matching before/after (point 4), openings closed (point 5), broken boards (point 6).
- New UI texts not given here, for owner approval.
- Status line: DONE or NOT DONE.
