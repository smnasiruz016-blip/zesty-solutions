// COPIED from AlmiJob (repo almijob-v2, lib/parsers/resume-text.ts, commit 118f2d1) for RR-432 — the CV reader that pre-fills the candidate form.
// AlmiJob is not changed. Changes here: pdf-parse is imported (not required) and the console is quiet while a PDF is read.
import mammoth from "mammoth";

// pdf-parse v1.1.1 ships a debug test that reads ./test/data/*.pdf on
// module load (fails on Vercel serverless). Importing the inner library
// directly bypasses it. (Zesty: an ES import, typed in src/types/pdf-parse.d.ts.)
import pdfParseLib from "pdf-parse/lib/pdf-parse.js";

// Zesty: pdf.js prints its warnings with console.log; nothing from inside a CV may reach a log, so the console is quiet while a
// PDF is read.
async function pdfParse(buffer: Buffer): Promise<{ text: string; numpages: number }> {
  const saved = [console.log, console.warn, console.info, console.error];
  console.log = console.warn = console.info = console.error = () => {};
  try {
    return await pdfParseLib(buffer);
  } finally {
    [console.log, console.warn, console.info, console.error] = saved;
  }
}

/**
 * Extracts plain text from a resume file (PDF or DOCX) given as raw bytes.
 * Pure in-memory: never touches disk. Works on Vercel/Lambda.
 * Preserves Unicode characters (Icelandic, Arabic, CJK, accented Latin).
 */
export async function extractResumeText(bytes: Buffer, mimeType: string): Promise<string> {
  if (bytes.length === 0) throw new Error("EMPTY_FILE: The uploaded file is empty.");

  if (mimeType === "application/pdf") return extractPdfText(bytes);

  if (mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
    return extractDocxText(bytes);
  }

  throw new Error("UNSUPPORTED_TYPE: Unsupported file type.");
}

async function extractPdfText(bytes: Buffer): Promise<string> {
  let result: Awaited<ReturnType<typeof pdfParse>>;
  try {
    result = await pdfParse(bytes);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown PDF parse error";
    throw new Error(`PDF_CORRUPT: Could not read PDF (${message}).`);
  }
  const cleaned = cleanExtractedText(result.text ?? "");
  if (cleaned.length < 20) {
    throw new Error("PDF_NO_TEXT_LAYER: This PDF appears to be a scanned image with no selectable text. Please re-export as a text-based PDF or upload a DOCX.");
  }
  return cleaned;
}

async function extractDocxText(bytes: Buffer): Promise<string> {
  let result: Awaited<ReturnType<typeof mammoth.extractRawText>>;
  try {
    result = await mammoth.extractRawText({ buffer: bytes });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown DOCX parse error";
    throw new Error(`DOCX_CORRUPT: Could not read DOCX (${message}).`);
  }
  const cleaned = cleanExtractedText(result.value ?? "");
  if (cleaned.length < 20) {
    throw new Error("DOCX_EMPTY: We could not find any text in this DOCX.");
  }
  return cleaned;
}

function cleanExtractedText(raw: string): string {
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (code === 9 || code === 10) out += raw[i];
    else if (code < 32 || code === 127) continue;
    else out += raw[i];
  }
  return out
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]+/g, " ")
    .trim();
}
