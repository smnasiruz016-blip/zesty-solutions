"use server";
// RR-434 · "Import workers" and the bulk CV upload (/admin/import). Each action starts with requireAdmin(). previewImport() only
// READS: nothing is saved before "Import" (importWorkers) or "Save" (saveCvDrafts). Duplicates (same email or phone number as
// someone already in the list, or as an earlier row) are never added. Imported people become Manual workers (6-month rule).
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { MAX_IMPORT_ROWS, type Draft } from "@/lib/supply/import";
import { checkImport, saveCvWorkers, saveImport } from "@/lib/supply/import-db";

const FIELDS: (keyof Draft)[] = ["name", "email", "phone", "city", "country", "skill", "years", "openTo", "notes"];
function clean(rows: unknown): Draft[] {
  if (!Array.isArray(rows)) return [];
  return rows.slice(0, MAX_IMPORT_ROWS).map((r) => {
    const o = (r ?? {}) as Record<string, unknown>;
    return Object.fromEntries(FIELDS.map((k) => [k, String(o[k] ?? "").trim().slice(0, k === "notes" ? 2000 : 200)])) as Draft;
  });
}

export async function previewImport(rows: unknown) {
  await requireAdmin();
  return checkImport(clean(rows));
}

export async function importWorkers(rows: unknown) {
  await requireAdmin();
  const r = await saveImport(clean(rows));
  revalidatePath("/admin", "layout");
  return r;
}

export async function saveCvDrafts(items: unknown) {
  await requireAdmin();
  const list = Array.isArray(items) ? items.slice(0, 200) : [];
  const ok = list
    .map((x) => (x ?? {}) as { uploadKey?: unknown; draft?: unknown })
    .filter((x) => typeof x.uploadKey === "string" && x.uploadKey.length < 100)
    .map((x) => ({ uploadKey: x.uploadKey as string, draft: clean([x.draft])[0] }));
  const r = await saveCvWorkers(ok);
  revalidatePath("/admin", "layout");
  return r;
}
