// RR-432 · CLEARLY FAKE files for tests, built in memory (no document is ever committed: the public-repo gate forbids it).
// A one-page text PDF with the given lines; a DOCX-shaped zip header; an old-Word (OLE) header; JPG/PNG signatures.

/** A small, valid PDF whose page shows `lines` (Helvetica, one line each). */
export function fakePdf(lines: string[]): Uint8Array {
  const esc = (s: string) => s.replace(/[\\()]/g, (c) => `\\${c}`);
  const content = lines.map((l, i) => `BT /F1 12 Tf 72 ${760 - i * 16} Td (${esc(l)}) Tj ET`).join("\n");
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  ];
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f\r\n${offsets.map((n) => `${String(n).padStart(10, "0")} 00000 n\r\n`).join("")}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(out);
}

const bytes = (...parts: (number[] | string)[]) => new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? Array.from(p, (c) => c.charCodeAt(0)) : p)));
const utf16 = (s: string) => Array.from(s).flatMap((c) => [c.charCodeAt(0), 0]);

/** the shape a DOCX's content check looks for (a zip naming [Content_Types].xml and word/document.xml) — not a readable document */
export const fakeDocxShape = () => bytes([0x50, 0x4b, 0x03, 0x04], "....[Content_Types].xml....word/document.xml....", [0x50, 0x4b, 0x05, 0x06]);
/** an old Word file's container with its WordDocument stream name */
export const fakeDoc = () => bytes([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1], new Array(64).fill(0), utf16("WordDocument"), new Array(64).fill(0));
/** the same container without a Word stream (an Excel file, say) */
export const fakeOleNotWord = () => bytes([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1], new Array(64).fill(0), utf16("Workbook"));
export const fakeJpg = () => bytes([0xff, 0xd8, 0xff, 0xe0], new Array(200).fill(7));
export const fakePng = () => bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], new Array(200).fill(7));
/** a text file pretending to be a PDF by its name only */
export const textPretendingPdf = () => bytes("Hello, this is plain text, not a PDF.");
/** a plain zip (not a Word document) */
export const fakeZip = () => bytes([0x50, 0x4b, 0x03, 0x04], "....photos/a.jpg....");
