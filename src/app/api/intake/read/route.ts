// RR-432 · public: read an uploaded CV (PDF or DOCX) with AlmiJob's CV reader and return ONLY the three fields that pre-fill the
// form (name, phone, email). The CV's text is not stored and not logged. A photo of a CV is read in the browser instead (Tesseract),
// and an old .doc is not read (the candidate fills the form in).
import { answer, guarded, jsonBody } from "@/lib/intake/http";
import { MIME } from "@/lib/intake/files";
import { parseResumeText } from "@/lib/intake/reader/resume-parser";
import { extractResumeText } from "@/lib/intake/reader/resume-text";
import { readUpload } from "@/lib/intake/uploads";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: Request) {
  return guarded("read", req, async () => {
    const body = await jsonBody(req);
    const file = await readUpload(typeof body?.key === "string" ? body.key : "", "cv");
    if (!file.ok) return answer({ ok: false, error: file.error }, file.status);
    if (file.kind !== "PDF" && file.kind !== "DOCX") return answer({ ok: true, fields: null });
    let text = "";
    try {
      text = await extractResumeText(Buffer.from(file.data), MIME[file.kind]);
    } catch {
      return answer({ ok: true, fields: null }); // a scanned PDF or an unreadable file: the candidate fills the form in
    }
    const p = parseResumeText(text);
    return answer({ ok: true, fields: { fullName: p.name ?? "", phone: p.phone ?? "", email: p.email ?? "" } });
  });
}
