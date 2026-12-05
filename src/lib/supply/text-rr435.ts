// RR-435 · every new text of this round that the owner's command gives, WORD FOR WORD (docs/rr-435-command.md, a copy of
// C:\Projects\_handoffs\RR-435_zesty_supply_demand_v2.md). scripts/gates/rr435-text-gate.mts fails the build when one differs
// from the command by one character, or when a page types its own copy instead of printing the constant.

/** §1 · the category summary (all countries together) */
export const SUMMARY_COLUMNS = ["Category", "Jobs available", "Workers available", "Gap (jobs per worker)"] as const;

/** §2 · the country × category table, its status words and the new filter */
export const COUNTRY_COLUMNS = ["Country", "Category", "Jobs available", "Workers available", "Status", "View"] as const;
export const STATUS = { gap: "High demand, low supply", balanced: "Balanced" } as const;
export const COUNTRY_FILTER = "Country";

/** §3 · the slot page: its heading line ([brackets] filled from the row), its two sections, the company buttons and the column */
export const SLOT_HEADING = "[Country] · [Category]: [N] jobs available · [M] workers available";
export const SLOT = { jobs: "Jobs available", workers: "Workers available", whoFit: "Workers who fit", emailCompany: "Email company", whatsapp: "Copy for WhatsApp", contact: "Contact" } as const;

/** §6 · a board broken on 3 daily runs in a row */
export const PAUSED = "paused";

export const slotHeading = (country: string, category: string, jobs: number, workers: number) =>
  SLOT_HEADING.replace("[Country]", country).replace("[Category]", category).replace("[N]", String(jobs)).replace("[M]", String(workers));
