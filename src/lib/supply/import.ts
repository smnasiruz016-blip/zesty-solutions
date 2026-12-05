// RR-434 · "Import workers": read an Excel (.xlsx) or CSV file, let the user match its columns to ours, and sort the rows into
// new · already in the list · with a problem — BEFORE anything is saved. Pure functions, used in the browser (reading,
// preview) and on the server (the same checks again when "Import" is pressed: src/lib/supply/import-db.ts).
// No spreadsheet library: an .xlsx file is a zip of XML; the zip is read with the platform's DecompressionStream.
// A row is "already in the list" when its email or its phone number is (phone compared by its digits, the last 10).
import { APPLY, CATEGORIES } from "@/lib/forms-text";
import { categoryOf } from "@/lib/radar/category";
import { IMPORT } from "./text-rr434";

export type Column = (typeof IMPORT.columns)[number];
export const FIELD: Record<Column, keyof Draft> = {
  Name: "name", Email: "email", "Phone/WhatsApp": "phone", City: "city", Country: "country", "Skill/Category": "skill",
  "Years of experience": "years", "Open to (Pakistan / abroad / remote)": "openTo", Notes: "notes",
};
export const MAX_IMPORT_ROWS = 2_000;

/** one row as the user's file gives it, after the columns were matched */
export type Draft = { name: string; email: string; phone: string; city: string; country: string; skill: string; years: string; openTo: string; notes: string };
/** a row ready to save */
export type Ready = { name: string; email: string; phone: string; location: string; country: string; category: string; experience: string; openTo: string[]; skills: string[]; notes: string };
export type Sorted = { row: number; draft: Draft } & ({ kind: "new"; ready: Ready } | { kind: "duplicate"; why: string } | { kind: "problem"; why: string });

// ── reading ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** RFC 4180 CSV; a file whose first line has semicolons and no commas is read with ";" (Excel in some countries) */
export function readCsv(text: string): string[][] {
  const t = text.replace(/^﻿/, "");
  const firstLine = t.split(/\r?\n/, 1)[0] ?? "";
  const sep = firstLine.includes(";") && !firstLine.includes(",") ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"' && cell === "") q = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ""));
}

const u16 = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8);
const u32 = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** the files of a zip (only the ones asked for), read from its central directory */
export async function unzip(bytes: Uint8Array, want: (name: string) => boolean): Promise<Map<string, string>> {
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65_557); i--) if (u32(bytes, i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("not a zip file");
  const count = u16(bytes, eocd + 10);
  let p = u32(bytes, eocd + 16);
  const out = new Map<string, string>();
  const dec = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (u32(bytes, p) !== 0x02014b50) throw new Error("broken zip directory");
    const method = u16(bytes, p + 10), csize = u32(bytes, p + 20), nameLen = u16(bytes, p + 28), extraLen = u16(bytes, p + 30), commentLen = u16(bytes, p + 32), local = u32(bytes, p + 42);
    const name = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commentLen;
    if (!want(name)) continue;
    if (u32(bytes, local) !== 0x04034b50) throw new Error("broken zip entry");
    const start = local + 30 + u16(bytes, local + 26) + u16(bytes, local + 28);
    const raw = bytes.subarray(start, start + csize);
    if (method === 0) out.set(name, dec.decode(raw));
    else if (method === 8) out.set(name, dec.decode(await inflateRaw(raw)));
    else throw new Error("unsupported zip compression");
  }
  return out;
}

const XML_ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const unXml = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e: string) => (e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : XML_ENT[e.toLowerCase()] ?? all));
const texts = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => unXml(m[1])).join("");
const colIndex = (ref: string) => { let n = 0; for (const ch of ref.replace(/\d+/g, "").toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };

/** the first worksheet of an .xlsx file, as rows of text */
export async function readXlsx(bytes: Uint8Array): Promise<string[][]> {
  const files = await unzip(bytes, (n) => n === "xl/sharedStrings.xml" || /^xl\/worksheets\/sheet\d+\.xml$/.test(n) || n === "xl/workbook.xml" || n === "xl/_rels/workbook.xml.rels");
  const shared = [...(files.get("xl/sharedStrings.xml") ?? "").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => texts(m[1]));
  // the first sheet in the workbook's order (its relationship target), else the lowest sheet number
  let sheet = "";
  const firstRid = /<sheet\b[^>]*\br:id="([^"]+)"/.exec(files.get("xl/workbook.xml") ?? "")?.[1];
  if (firstRid) {
    const target = new RegExp(`<Relationship\\b[^>]*Id="${firstRid}"[^>]*Target="([^"]+)"`).exec(files.get("xl/_rels/workbook.xml.rels") ?? "")?.[1] ?? new RegExp(`<Relationship\\b[^>]*Target="([^"]+)"[^>]*Id="${firstRid}"`).exec(files.get("xl/_rels/workbook.xml.rels") ?? "")?.[1];
    if (target) sheet = files.get(`xl/${target.replace(/^\/?xl\//, "").replace(/^\//, "")}`) ?? "";
  }
  if (!sheet) sheet = [...files].filter(([n]) => n.startsWith("xl/worksheets/")).sort()[0]?.[1] ?? "";
  if (!sheet) throw new Error("no worksheet in the file");
  const rows: string[][] = [];
  for (const rm of sheet.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const row: string[] = [];
    for (const cm of rm[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1], body = cm[2] ?? "";
      const ref = /\br="([A-Z]+\d+)"/.exec(attrs)?.[1];
      const type = /\bt="([^"]+)"/.exec(attrs)?.[1];
      const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
      const value = type === "s" ? shared[Number(v)] ?? "" : type === "inlineStr" ? texts(body) : v !== undefined ? unXml(v) : "";
      const at = ref ? colIndex(ref) : row.length;
      while (row.length < at) row.push("");
      row[at] = value;
    }
    rows.push(row);
  }
  return rows.filter((r) => r.some((x) => (x ?? "").trim() !== ""));
}

// ── the template (.xlsx with exactly our columns and ONE clearly fake row) ─────────────────────────────────────────────────
export const TEMPLATE_EXAMPLE: string[] = ["Example Person (fake row — delete it)", "example.person@example.com", "+92 3XX XXXXXXX", "Lahore", "Pakistan", "Tech & IT", "3", "Pakistan, remote", "This is a made-up example. Replace it with real people who sent you their CV."];

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b: Uint8Array): number { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

/** a zip with stored (uncompressed) entries */
export function zip(files: [string, string][]): Uint8Array {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [], dir: Uint8Array[] = [];
  let offset = 0;
  for (const [name, text] of files) {
    const n = enc.encode(name), d = enc.encode(text), crc = crc32(d);
    const h = new Uint8Array(30 + n.length), v = new DataView(h.buffer);
    v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(8, 0, true); v.setUint32(14, crc, true); v.setUint32(18, d.length, true); v.setUint32(22, d.length, true); v.setUint16(26, n.length, true); h.set(n, 30);
    const c = new Uint8Array(46 + n.length), w = new DataView(c.buffer);
    w.setUint32(0, 0x02014b50, true); w.setUint16(4, 20, true); w.setUint16(6, 20, true); w.setUint32(16, crc, true); w.setUint32(20, d.length, true); w.setUint32(24, d.length, true); w.setUint16(28, n.length, true); w.setUint32(42, offset, true); c.set(n, 46);
    parts.push(h, d); dir.push(c);
    offset += h.length + d.length;
  }
  const size = dir.reduce((a, x) => a + x.length, 0);
  const end = new Uint8Array(22), e = new DataView(end.buffer);
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, offset, true);
  const all = [...parts, ...dir, end];
  const out = new Uint8Array(all.reduce((a, x) => a + x.length, 0));
  let at = 0;
  for (const x of all) { out.set(x, at); at += x.length; }
  return out;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ref = (c: number, r: number) => `${String.fromCharCode(65 + c)}${r}`;

export function templateXlsx(): Uint8Array {
  const row = (r: number, cells: readonly string[]) => `<row r="${r}">${cells.map((v, c) => `<c r="${ref(c, r)}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`).join("")}</row>`;
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${IMPORT.columns.map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="${i === 0 || i === 8 ? 40 : 22}" customWidth="1"/>`).join("")}</cols><sheetData>${row(1, IMPORT.columns)}${row(2, TEMPLATE_EXAMPLE)}</sheetData></worksheet>`;
  return zip([
    ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`],
    ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Workers" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`],
    ["xl/worksheets/sheet1.xml", sheet],
  ]);
}

// ── matching the columns, checking the rows ──────────────────────────────────────────────────────────────────────────────────
/** a first guess of which file column is which of ours (the user can change every one) */
export function guessMapping(header: string[]): Partial<Record<Column, number>> {
  const h = header.map((x) => x.toLowerCase().replace(/[^a-z]/g, ""));
  const find = (...keys: string[]) => { const i = h.findIndex((x) => keys.some((k) => x === k || x.startsWith(k))); return i >= 0 ? i : undefined; };
  const m: Partial<Record<Column, number>> = {
    Name: find("name", "fullname", "candidate"), Email: find("email", "mail"), "Phone/WhatsApp": find("phonewhatsapp", "phone", "whatsapp", "mobile", "cell"),
    City: find("city", "town"), Country: find("country"), "Skill/Category": find("skillcategory", "skill", "category", "role", "position"),
    "Years of experience": find("yearsofexperience", "years", "experience"), "Open to (Pakistan / abroad / remote)": find("opento", "open"), Notes: find("notes", "note", "comments"),
  };
  return Object.fromEntries(Object.entries(m).filter(([, v]) => v !== undefined)) as Partial<Record<Column, number>>;
}

export function draftsFrom(rows: string[][], mapping: Partial<Record<Column, number>>, hasHeader = true): Draft[] {
  return rows.slice(hasHeader ? 1 : 0, (hasHeader ? 1 : 0) + MAX_IMPORT_ROWS).map((r) => {
    const d = { name: "", email: "", phone: "", city: "", country: "", skill: "", years: "", openTo: "", notes: "" } as Draft;
    for (const col of IMPORT.columns) { const i = mapping[col]; if (i !== undefined) d[FIELD[col]] = String(r[i] ?? "").trim(); }
    return d;
  });
}

export const normEmail = (s: string) => s.trim().toLowerCase();
/** a phone number by its digits; numbers of 10+ digits compare by their last 10 (so the international form with +92 and the local form with a leading 0 are the same number) */
export function normPhone(s: string): string {
  const d = s.replace(/\D/g, "");
  return d.length >= 10 ? d.slice(-10) : d;
}
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OPEN_WORDS: [RegExp, string][] = [[/pakistan|local|home/i, "Jobs in Pakistan"], [/abroad|relocat|overseas/i, "Jobs abroad"], [/remote/i, "Remote jobs"]];

function ready(d: Draft): Ready | string {
  const name = d.name.replace(/\s+/g, " ").trim().slice(0, 120);
  if (!name) return "no name";
  const email = normEmail(d.email).slice(0, 200), phone = d.phone.replace(/[^\d+ ()-]/g, "").trim().slice(0, 40);
  if (email && !EMAIL.test(email)) return "the email is not valid";
  if (!email && normPhone(phone).length < 7) return "no email and no phone number";
  const skill = d.skill.trim().slice(0, 120);
  const exact = CATEGORIES.find((c) => c.toLowerCase() === skill.toLowerCase());
  const category = exact ?? (skill ? categoryOf(skill) : "");
  if (!category) return "no skill or category";
  const yearsNum = /(\d+(?:\.\d+)?)/.exec(d.years)?.[1];
  const openTo = APPLY.fields.openTo.options.filter((o) => OPEN_WORDS.some(([re, v]) => v === o && re.test(d.openTo)));
  return {
    name, email, phone,
    location: [d.city.trim(), d.country.trim()].filter(Boolean).join(", ").slice(0, 200),
    country: d.country.trim().slice(0, 80),
    category,
    experience: yearsNum ? `${yearsNum} years` : "",
    openTo,
    skills: exact || !skill ? [] : [skill],
    notes: d.notes.slice(0, 5000),
  };
}

/** new · already in the list (email or phone; also an earlier row of the same file) · with a problem, and why */
export function sortRows(drafts: Draft[], existing: { emails: Set<string>; phones: Set<string> }): Sorted[] {
  const seenE = new Set(existing.emails), seenP = new Set(existing.phones);
  const fileE = new Set<string>(), fileP = new Set<string>();
  return drafts.map((draft, i): Sorted => {
    const row = i + 1;
    const r = ready(draft);
    if (typeof r === "string") return { row, draft, kind: "problem", why: r };
    const e = r.email, p = normPhone(r.phone);
    if (e && seenE.has(e)) return { row, draft, kind: "duplicate", why: fileE.has(e) ? "the same email is in an earlier row of this file" : "this email is already in the list" };
    if (p.length >= 7 && seenP.has(p)) return { row, draft, kind: "duplicate", why: fileP.has(p) ? "the same phone number is in an earlier row of this file" : "this phone number is already in the list" };
    if (e) { seenE.add(e); fileE.add(e); }
    if (p.length >= 7) { seenP.add(p); fileP.add(p); }
    return { row, draft, kind: "new", ready: r };
  });
}
