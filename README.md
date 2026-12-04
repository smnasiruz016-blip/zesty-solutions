# Zesty Solutions

The site of Zesty Solutions, a licensed IT recruitment agency and an AlmiWorld partner agency:
**thezestysolutions.almiworld.com**.

> This repository is **public**. Never commit secrets, `.env` files, candidate or company contact data, CVs or database dumps.
> `scripts/gates/public-repo-gate.mjs` fails every build that would.

## What is in it

- **Public home page** (`/`): the owner-approved promo, same look and words. Its [bracket] details come from
  `src/lib/site.ts` and stay visible until the owner sends the real ones. The CV form says "Coming soon".
  The sample job cards stay labelled "Sample listing" until a real job is published. Jobs come only from published jobs
  whose closing date has not passed (`src/lib/public-jobs.ts`). The page is not indexed until `ZESTY_INDEXABLE=1`.
- **Admin** (`/admin`): private, invited staff accounts only. There is no sign-up.
- **Job Radar** (spec: `C:\Projects\_handoffs\ZestyRadar_Spec_2026-12-04.md`):
  - It reads the public job boards of the companies Saniha follows, once a day (Vercel cron, 04:00 UTC), and on
    "Fetch now".
  - Supported boards: Greenhouse, Lever (including the EU host), Ashby, Workable and SmartRecruiters.
  - Manual leads cover everything else.
  - LinkedIn, Jooble, Adzuna and Remotive are never read (spec §3).

## Rules the code keeps

| Rule | Where |
|---|---|
| One request per company per run, user-agent "ZestyRadar", 20 s timeout, back-off 1 → 3 → 7 days, 429 Retry-After honoured, runs never overlap, manual fetch waits 10 min | `src/lib/radar/run.ts`, `src/lib/radar/http.ts` |
| A broken board shows BROKEN with the reason, never "0 jobs", and closes no opening | `src/lib/radar/run.ts`, `src/lib/radar/health.ts` |
| No personal data: summaries drop every sentence with an email, phone, link or contact person; CSV import refuses contact columns | `src/lib/radar/summary.ts`, `src/lib/radar/csv.ts` |
| Radar openings never reach the public site; a job goes public only after the employer confirms and staff publish it with a closing date | `scripts/gates/radar-isolation-gate.mts` |
| Every admin page, action and API checks the staff session; the cron route needs `CRON_SECRET` | `scripts/gates/admin-auth-gate.mts` |
| No email is sent by the system | `scripts/gates/public-repo-gate.mjs` (no email package) |

## Environment variables (set in Vercel by the owner — never in this repo)

The values are never written here: only the names are listed.

- `DATABASE_URL`: Neon pooled connection string, with `?sslmode=require&pgbouncer=true`.
- `DATABASE_URL_UNPOOLED`: Neon direct connection string.
- `CRON_SECRET`: a long random value. Vercel Cron sends it, and the cron route refuses every call without it.
- `ZESTY_INDEXABLE`: optional. Set it to `1` only at launch.

## Owner scripts

Each script does a dry run by default. It writes only when BOTH the `--confirm` flag and `ZESTY_DB_WRITE=yes` are set.
Secrets are typed into hidden prompts.

```powershell
npx.cmd tsx scripts/owner/migrate.mts                                    # dry run: pending migrations
$env:ZESTY_DB_WRITE="yes"; npx.cmd tsx scripts/owner/migrate.mts --confirm
npx.cmd tsx scripts/owner/create-admin.mts --email you@example.com --name "Your Name"            # dry run
$env:ZESTY_DB_WRITE="yes"; npx.cmd tsx scripts/owner/create-admin.mts --email you@example.com --name "Your Name" --confirm
```

The Vercel build never runs migrations: a preview build must never change a database.

## Checks

- `npm run build`: the three gates, the unit tests, `prisma generate` and `next build`. It runs on every Vercel build.
- `node scripts/proof/full-suite.mjs`: everything, plus database tests, the live HTTP proof and the gate sabotage. It needs
  two local throwaway Postgres databases; see the file header.
- `npx tsx scripts/proof/adapters-live.mts`: reads real public boards once. Run it by hand, never in CI.
