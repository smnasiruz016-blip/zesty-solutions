// RR-434 · ADMIN ONLY: one piece (≤ 3 MB) of a CV for the bulk CV upload on /admin/import. Same checks as the public upload
// (content, not the name; 5 MB a file), but for a signed-in admin only (requireAdminApi) and without the per-IP limit, so staff
// can upload many CVs in one go. The file waits as a pending upload until "Save" stores it privately with its worker.
import { requireAdminApi } from "@/lib/auth/session";
import { CHUNK_BYTES } from "@/lib/intake/files";
import { NextResponse } from "next/server";
import { answer, NO_STORE } from "@/lib/intake/http";
import { receiveChunk } from "@/lib/intake/uploads";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const me = await requireAdminApi();
  if (!me) return NextResponse.json({ ok: false, error: "sign in required" }, { status: 401, headers: NO_STORE });
  const index = Number(req.headers.get("x-chunk") ?? "-1");
  if (req.headers.get("x-purpose") !== "cv" || !Number.isInteger(index) || index < 0 || index > 3) return answer({ ok: false, error: "Bad request." }, 400);
  if (Number(req.headers.get("content-length") ?? "0") > CHUNK_BYTES) return answer({ ok: false, error: "This file is larger than 5 MB. Please send a smaller file." }, 413);
  let name = "";
  try { name = decodeURIComponent(req.headers.get("x-file-name") ?? "").slice(0, 200); } catch { name = ""; }
  const bytes = new Uint8Array(await req.arrayBuffer());
  const r = await receiveChunk({ key: req.headers.get("x-upload-key"), index, purpose: "cv", name, bytes });
  return r.ok ? answer({ ok: true, key: r.key, size: r.size }) : answer({ ok: false, error: r.error }, r.status);
}
