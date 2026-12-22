# The Zesty Solutions

The site of The Zesty Solutions ("Top Talent, Zero Hassle. That's Zesty."), a licensed IT recruitment agency and an
AlmiWorld partner agency: **thezestysolutions.almiworld.com** (live address for now). thezestysolutions.com follows when the
site is complete: one line, `SITE_HOST` in `src/lib/site.ts`, plus the Vercel/GoDaddy steps in the RR-431b report §9.

> This repository is **public**. Never commit secrets, `.env` files, candidate or company contact data, CVs or database dumps.
> `scripts/gates/public-repo-gate.mjs` fails every build that would.

## What is in it

- **Public home page** (`/`): the owner-approved promo layout, with the name, tagline, services, founder section, contact
  details and violet/green brand of `C:\Projects\_handoffs\Zesty_Content_2026-12-04.md`. The details still to come
  (OEP licence number, full address, phone) come from `src/lib/site.ts` and stay visible as [brackets]. The CV form says "Coming soon".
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
| The only email the system sends is a one-time password-reset link | `scripts/gates/public-repo-gate.mjs` (no email package; mail only in `src/lib/auth/reset-mail.ts`, used by `src/lib/auth/reset.ts` alone) |

## Environment variables (set in Vercel by the owner — never in this repo)

The values are never written here: only the names are listed.

- `DATABASE_URL`, `DATABASE_URL_UNPOOLED` (and the other `POSTGRES_*`/`PG*` names): set by the Vercel Marketplace Neon
  integration (database `zesty-solutions`). `src/lib/db-url.ts` adds `pgbouncer=true` to the pooled address and drops
  `channel_binding` in code; nobody copies a connection string by hand.
- `CRON_SECRET`: a long random value. Vercel Cron sends it, and the cron route refuses every call without it.
- `ZESTY_INDEXABLE`: optional. Set it to `1` only at launch.
- `RESEND_API_KEY`, `EMAIL_FROM`: the password-reset email (the only email the system sends). `EMAIL_FROM` is a full sender
  such as `Zesty Solutions <name@your-verified-domain>` on a domain verified in Resend. Without both, nothing is emailed:
  "Forgot password?" only shows the request to the owner on Team, and the owner's reset link is copied by hand.

## Owner scripts

Each script does a dry run by default. It writes only when BOTH the `--confirm` flag and `ZESTY_DB_WRITE=yes` are set.
Secrets are typed into hidden prompts. A Neon address is reached over **port 443** (`scripts/owner/db-443.mts`), because
Neon does not answer on port 5432 from the owner's network. `migrate.mts` records migrations in Prisma's own
`_prisma_migrations` table, exactly as `prisma migrate deploy` does.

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
