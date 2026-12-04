// RR-432 · public: one piece (≤ 3 MB) of a CV or job-description file. Rate-limited per IP; the content is checked, not the name.
import { CHUNK_BYTES } from "@/lib/intake/files";
import { answer, guarded } from "@/lib/intake/http";
import { receiveChunk } from "@/lib/intake/uploads";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return guarded("upload", req, async () => {
    const purpose = req.headers.get("x-purpose");
    const index = Number(req.headers.get("x-chunk") ?? "-1");
    if ((purpose !== "cv" && purpose !== "jd") || !Number.isInteger(index) || index < 0 || index > 3) return answer({ ok: false, error: "Bad request." }, 400);
    if (Number(req.headers.get("content-length") ?? "0") > CHUNK_BYTES) return answer({ ok: false, error: "This file is larger than 5 MB. Please send a smaller file." }, 413);
    let name = "";
    try { name = decodeURIComponent(req.headers.get("x-file-name") ?? "").slice(0, 200); } catch { name = ""; }
    const bytes = new Uint8Array(await req.arrayBuffer());
    const r = await receiveChunk({ key: req.headers.get("x-upload-key"), index, purpose, name, bytes });
    return r.ok ? answer({ ok: true, key: r.key, size: r.size }) : answer({ ok: false, error: r.error }, r.status);
  });
}
