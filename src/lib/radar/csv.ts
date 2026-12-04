// CSV import of companies (spec §4.1). Header row required. Columns (case-insensitive, any order):
//   name, careers_url (or url), country, tags (separated by ";"), status (prospect|contacted|client|not now), notes
// Only company-level facts: the importer refuses columns that look like personal contact data (email, phone, contact person).
import type { SalesStatus } from "@prisma/client";

export const CSV_MAX_ROWS = 500;

export type CsvCompany = { line: number; name: string; careersUrl: string | null; country: string | null; tags: string[]; status: SalesStatus | null; notes: string };
export type CsvParse = { rows: CsvCompany[]; errors: string[] };

/** RFC 4180-ish: quoted fields, doubled quotes, commas and newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [];
  let f = "";
  let q = false;
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"' && s[i + 1] === '"') { f += '"'; i++; }
      else if (c === '"') q = false;
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(f); f = "";
      if (row.some((x) => x.trim())) out.push(row);
      row = [];
    } else f += c;
  }
  row.push(f);
  if (row.some((x) => x.trim())) out.push(row);
  return out;
}

const STATUS: Record<string, SalesStatus> = { prospect: "PROSPECT", contacted: "CONTACTED", client: "CLIENT", "not now": "NOT_NOW", not_now: "NOT_NOW", notnow: "NOT_NOW" };
const PERSONAL_HEADER = /e-?mail|phone|mobile|whatsapp|contact|person|recruiter|cv|resume|candidate/i;

export function readCompaniesCsv(text: string): CsvParse {
  const errors: string[] = [];
  const grid = parseCsv(text);
  if (!grid.length) return { rows: [], errors: ["the file is empty"] };
  const head = grid[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  const personal = head.filter((h) => PERSONAL_HEADER.test(h));
  if (personal.length) return { rows: [], errors: [`refused: the columns ${personal.join(", ")} look like personal contact data, which the radar never stores`] };
  const col = (...names: string[]) => head.findIndex((h) => names.includes(h));
  const iName = col("name", "company", "company_name");
  const iUrl = col("careers_url", "url", "careers", "careers_link", "link");
  const iCountry = col("country");
  const iTags = col("tags", "tag");
  const iStatus = col("status", "sales_status");
  const iNotes = col("notes", "note");
  if (iName < 0) return { rows: [], errors: ["the header row needs a «name» column"] };
  const body = grid.slice(1);
  if (body.length > CSV_MAX_ROWS) errors.push(`only the first ${CSV_MAX_ROWS} rows are read (the file has ${body.length})`);
  const rows: CsvCompany[] = [];
  body.slice(0, CSV_MAX_ROWS).forEach((r, k) => {
    const line = k + 2;
    const get = (i: number) => (i >= 0 ? (r[i] ?? "").trim() : "");
    const name = get(iName);
    if (!name) { errors.push(`line ${line}: no company name — skipped`); return; }
    const st = get(iStatus).toLowerCase();
    if (st && !STATUS[st]) errors.push(`line ${line}: unknown status «${get(iStatus)}» — kept as prospect`);
    rows.push({
      line,
      name: name.slice(0, 200),
      careersUrl: get(iUrl) || null,
      country: get(iCountry).slice(0, 80) || null,
      tags: get(iTags).split(/[;|]/).map((t) => t.trim()).filter(Boolean).slice(0, 20),
      status: STATUS[st] ?? null,
      notes: get(iNotes).slice(0, 2000),
    });
  });
  return { rows, errors };
}
