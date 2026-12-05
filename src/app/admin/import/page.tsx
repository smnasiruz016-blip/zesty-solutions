// RR-434 · Import workers: an Excel/CSV file or a set of CVs. Nothing is saved before "Import" / "Save" (ImportClient.tsx).
import { requireAdmin } from "@/lib/auth/session";
import { IMPORT } from "@/lib/supply/text-rr434";
import { AdminShell } from "../_ui";
import { ImportClient } from "./ImportClient";

export default async function ImportPage() {
  const me = await requireAdmin();
  return (
    <AdminShell name={me.name} active="/admin/import">
      <h1>{IMPORT.title}</h1>
      <p className="muted" style={{ margin: 0 }}>Columns: {IMPORT.columns.join(" · ")}. Imported people become Manual workers and are deleted automatically after 6 months. A row whose email or phone number is already in the list is never added twice.</p>
      <ImportClient />
    </AdminShell>
  );
}
