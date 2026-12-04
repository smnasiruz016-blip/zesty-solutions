// Adding companies: from one pasted careers link, or from a CSV. The provider and the board name come from the link
// (detect.ts); a link the radar cannot read still keeps the company, as MANUAL, for leads added by hand.
import type { Ats, SalesStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { readCompaniesCsv } from "./csv";
import { detectBoard } from "./detect";

export type AddCompanyInput = { name: string; careersUrl?: string | null; country?: string | null; tags?: string[]; status?: SalesStatus | null; notes?: string };
export type AddCompanyResult = { ok: true; id: string; ats: Ats; note: string } | { ok: false; error: string };

export async function addCompany(input: AddCompanyInput): Promise<AddCompanyResult> {
  const name = input.name.trim().slice(0, 200);
  if (!name) return { ok: false, error: "A company name is needed." };
  const url = input.careersUrl?.trim() || null;
  const d = url ? detectBoard(url) : ({ ats: null, reason: "no careers link" } as const);
  const ats: Ats = d.ats ?? "MANUAL";
  const boardToken = d.ats ? d.token : null;
  if (boardToken) {
    const dup = await prisma.company.findUnique({ where: { ats_boardToken: { ats, boardToken } }, select: { id: true, name: true } });
    if (dup) return { ok: false, error: `This board is already on the list (${dup.name}).` };
  }
  const c = await prisma.company.create({
    data: {
      name,
      careersUrl: url?.slice(0, 1000) ?? null,
      ats,
      boardToken,
      country: input.country?.trim().slice(0, 80) || null,
      tags: (input.tags ?? []).map((t) => t.trim()).filter(Boolean).slice(0, 20),
      status: input.status ?? "PROSPECT",
      notes: (input.notes ?? "").slice(0, 5000),
    },
    select: { id: true },
  });
  return { ok: true, id: c.id, ats, note: d.ats ? `Recognised: ${ats} board «${boardToken}».` : `Kept for manual leads: ${d.reason}.` };
}

export type ImportSummary = { added: number; manual: number; skipped: string[]; warnings: string[] };

export async function importCompaniesCsv(text: string): Promise<ImportSummary> {
  const { rows, errors } = readCompaniesCsv(text);
  const out: ImportSummary = { added: 0, manual: 0, skipped: [], warnings: errors };
  for (const r of rows) {
    const res = await addCompany({ name: r.name, careersUrl: r.careersUrl, country: r.country, tags: r.tags, status: r.status, notes: r.notes });
    if (!res.ok) out.skipped.push(`line ${r.line} (${r.name}): ${res.error}`);
    else if (res.ats === "MANUAL") { out.added++; out.manual++; }
    else out.added++;
  }
  return out;
}
