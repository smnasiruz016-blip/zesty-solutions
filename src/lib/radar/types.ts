import type { Ats } from "@prisma/client";

/** One job as a board lists it, already normalised. No personal data: the description is reduced by summary.ts before storage. */
export type BoardJob = {
  externalId: string;
  title: string;
  location: string | null;
  country: string | null;
  remote: boolean;
  url: string | null;
  descriptionText: string | null;
  department: string | null;
};

export type FailKind = "not_found" | "timeout" | "http" | "rate_limited" | "bad_answer" | "network" | "too_large";

export type BoardResult =
  | {
      ok: true;
      jobs: BoardJob[];
      /** the board's own total when it reports one (SmartRecruiters) */
      total?: number;
      /** true when one request could not read the whole board: openings not seen are then NOT closed */
      partial?: boolean;
      /** true when the provider answers a wrong board name with an empty list (SmartRecruiters): an empty answer is not proof */
      emptyIsUnverified?: boolean;
    }
  | { ok: false; kind: FailKind; detail: string; retryAfterSec?: number };

/** pauseMs: the wait between two pages of the same board (RR-434: polite paging; tests pass 0) */
export type AdapterOptions = { fetchImpl?: typeof fetch; timeoutMs?: number; pauseMs?: number };

export type Adapter = {
  ats: Exclude<Ats, "MANUAL">;
  label: string;
  /** the public API address for one board (shown in the report and the health line) */
  endpoint: (token: string) => string;
  fetchBoard: (token: string, opts?: AdapterOptions) => Promise<BoardResult>;
};
