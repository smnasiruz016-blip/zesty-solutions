// RR-432 · what a file IS, decided from its content (its first bytes and its inner structure), never from its name or the type
// the browser claims. No Node imports: the forms use the limits too.

export type FileKind = "PDF" | "DOC" | "DOCX" | "JPG" | "PNG";
export type Purpose = "cv" | "jd";

export const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB (Content Pack §2B field 8)
export const CHUNK_BYTES = 3 * 1024 * 1024; // a Vercel request body is at most 4.5 MB: a 5 MB file goes in two pieces
export const ALLOWED: Record<Purpose, readonly FileKind[]> = {
  cv: ["PDF", "DOC", "DOCX", "JPG", "PNG"], // all CV formats, including a phone photo of a paper CV
  jd: ["PDF", "DOC", "DOCX"], // the employer's job description
};
export const EXT: Record<FileKind, string> = { PDF: "pdf", DOC: "doc", DOCX: "docx", JPG: "jpg", PNG: "png" };
export const MIME: Record<FileKind, string> = {
  PDF: "application/pdf",
  DOC: "application/msword",
  DOCX: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  JPG: "image/jpeg",
  PNG: "image/png",
};
/** for the file picker only (a hint to the phone); the server decides by content */
export const ACCEPT: Record<Purpose, string> = {
  cv: ".pdf,.doc,.docx,.jpg,.jpeg,.png,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png",
  jd: ".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

const starts = (b: Uint8Array, sig: number[]) => b.length >= sig.length && sig.every((x, i) => b[i] === x);
const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));
const utf16 = (s: string) => Array.from(s).flatMap((c) => [c.charCodeAt(0), 0]);
function contains(b: Uint8Array, needle: number[]): boolean {
  const n = needle.length;
  outer: for (let i = 0; i + n <= b.length; i++) {
    for (let j = 0; j < n; j++) if (b[i + j] !== needle[j]) continue outer;
    return true;
  }
  return false;
}

const PDF = ascii("%PDF-");
const JPG = [0xff, 0xd8, 0xff];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const OLE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]; // the container of an old Word .doc
const ZIP = [0x50, 0x4b, 0x03, 0x04]; // the container of a .docx

/** The kind a whole file really is, or null when it is none of the five (a renamed .exe, a zip, a text file called cv.pdf…). */
export function sniff(b: Uint8Array): FileKind | null {
  if (starts(b, PDF)) return "PDF";
  if (starts(b, JPG)) return "JPG";
  if (starts(b, PNG)) return "PNG";
  if (starts(b, OLE)) return contains(b, utf16("WordDocument")) ? "DOC" : null; // an Excel or other OLE file is refused
  if (starts(b, ZIP)) return contains(b, ascii("word/document.xml")) && contains(b, ascii("[Content_Types].xml")) ? "DOCX" : null;
  return null;
}

/** The first piece of a file: does it start like one of the kinds this form accepts? (The whole file is checked again.) */
export function plausibleStart(b: Uint8Array, purpose: Purpose): boolean {
  const ok = ALLOWED[purpose];
  return (ok.includes("PDF") && starts(b, PDF)) || (ok.includes("JPG") && starts(b, JPG)) || (ok.includes("PNG") && starts(b, PNG)) ||
    (ok.includes("DOC") && starts(b, OLE)) || (ok.includes("DOCX") && starts(b, ZIP));
}

/** A safe download name: letters, digits, spaces, dots, dashes; the extension follows the content. */
export function safeName(original: string, kind: FileKind): string {
  const base = original.replace(/\.[A-Za-z0-9]{1,5}$/, "").normalize("NFKD").replace(/[^\w .-]+/g, "").replace(/\s+/g, " ").trim().slice(0, 80) || "file";
  return `${base}.${EXT[kind]}`;
}
