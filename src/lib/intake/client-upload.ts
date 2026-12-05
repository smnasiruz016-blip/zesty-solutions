// RR-432 · browser side: send a chosen file to /api/intake/upload in pieces of at most 3 MB (a Vercel request body is at most
// 4.5 MB; a CV may be 5 MB). Returns the upload key the form sends with its fields. The server checks the content again.
import { CHUNK_BYTES, MAX_FILE_BYTES, type Purpose } from "./files";

export type UploadResult = { ok: true; key: string } | { ok: false; error: string };

/** RR-434: url is the admin bulk-CV route (/api/admin/cv-upload) for staff; the public forms use the default */
export async function uploadFile(file: File, purpose: Purpose, url = "/api/intake/upload"): Promise<UploadResult> {
  if (file.size === 0) return { ok: false, error: "The file is empty." };
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: "This file is larger than 5 MB. Please send a smaller file." };
  let key = "";
  for (let i = 0, at = 0; at < file.size; i++, at += CHUNK_BYTES) {
    const piece = file.slice(at, Math.min(at + CHUNK_BYTES, file.size));
    const headers: Record<string, string> = { "content-type": "application/octet-stream", "x-purpose": purpose, "x-chunk": String(i), "x-file-name": encodeURIComponent(file.name.slice(0, 150)) };
    if (key) headers["x-upload-key"] = key;
    let r: Response;
    try {
      r = await fetch(url, { method: "POST", headers, body: piece });
    } catch {
      return { ok: false, error: "The upload stopped. Please check your connection and try again." };
    }
    const j = (await r.json().catch(() => ({}))) as { ok?: boolean; key?: string; error?: string };
    if (!r.ok || !j.ok || !j.key) return { ok: false, error: j.error ?? "The upload did not work. Please try again." };
    key = j.key;
  }
  return { ok: true, key };
}

export async function postJson<T>(url: string, body: unknown): Promise<{ status: number; data: T & { ok?: boolean; error?: string; field?: string } }> {
  try {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return { status: r.status, data: (await r.json().catch(() => ({}))) as T & { ok?: boolean; error?: string } };
  } catch {
    return { status: 0, data: { ok: false, error: "We could not reach the server. Please check your connection and try again." } as T & { ok?: boolean; error?: string } };
  }
}
