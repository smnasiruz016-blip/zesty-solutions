// RR-434 · ADMIN ONLY: read one uploaded CV (PDF or DOCX) with the existing CV reader (AlmiJob's, as the Apply form uses) and
// return the fields that fill a DRAFT worker: name, phone, email and skills. Staff check the draft before "Save". The CV's text is
// not stored and not logged. A photo of a CV is read in the browser (Tesseract); an old .doc is not read (staff fill it in).
import { requireAdminApi } from "@/lib/auth/session";
import { MIME } from "@/lib/intake/files";
import { NextResponse } from "next/server";
import { answer, jsonBody, NO_STORE } from "@/lib/intake/http";
import { parseResumeText } from "@/lib/intake/reader/resume-parser";
import { extractResumeText } from "@/lib/intake/reader/resume-text";
import { readUpload } from "@/lib/intake/uploads";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: Request) {
  const me = await requireAdminApi();
  if (!me) return NextResponse.json({ ok: false, error: "sign in required" }, { status: 401, headers: NO_STORE });
  const body = await jsonBody(req);
  const file = await readUpload(typeof body?.key === "string" ? body.key : "", "cv");
  if (!file.ok) return answer({ ok: false, error: file.error }, file.status);
  if (file.kind !== "PDF" && file.kind !== "DOCX") return answer({ ok: true, fields: null });
  let text = "";
  try {
    text = await extractResumeText(Buffer.from(file.data), MIME[file.kind]);
  } catch {
    return answer({ ok: true, fields: null });
  }
  const p = parseResumeText(text);
  return answer({ ok: true, fields: { name: p.name ?? "", phone: p.phone ?? "", email: p.email ?? "", skills: p.skills.slice(0, 12) } });
}
