// RR-432 · a file on its way in. The browser sends it in pieces of at most 3 MB (a Vercel request body is at most 4.5 MB; a CV
// may be 5 MB). The first piece creates a PendingUpload and returns an upload key that only that browser holds (only its sha256
// is stored); the next pieces must bring the key and the next piece number. Nothing here makes a file reachable: a PendingUpload
// is read only to fill in the form (the CV reader) and to become a StoredFile when the form is sent. The daily cron deletes the
// ones never sent after 24 hours.
import { hashToken, newToken } from "@/lib/auth/tokens";
import { prisma } from "@/lib/prisma";
import { ALLOWED, CHUNK_BYTES, MAX_FILE_BYTES, plausibleStart, sniff, type FileKind, type Purpose } from "./files";

export const PENDING_HOURS = 24;

export type ChunkResult = { ok: true; key: string; size: number } | { ok: false; status: number; error: string };
const TOO_BIG = "This file is larger than 5 MB. Please send a smaller file.";
const WRONG_KIND = { cv: "Please send your CV as PDF, DOC, DOCX, JPG or PNG.", jd: "Please attach the job description as PDF, DOC or DOCX." } as const;

export async function receiveChunk(input: { key: string | null; index: number; purpose: Purpose; name: string; bytes: Uint8Array }): Promise<ChunkResult> {
  const { key, index, purpose, bytes } = input;
  if (!bytes.length) return { ok: false, status: 400, error: "The file is empty." };
  if (bytes.length > CHUNK_BYTES) return { ok: false, status: 413, error: TOO_BIG };
  if (index === 0) {
    if (key) return { ok: false, status: 400, error: "Start the upload again." };
    if (!plausibleStart(bytes, purpose)) return { ok: false, status: 415, error: WRONG_KIND[purpose] };
    const k = newToken();
    await prisma.pendingUpload.create({ data: { keyHash: hashToken(k), purpose, name: input.name.slice(0, 200), chunks: 1, size: bytes.length, data: Buffer.from(bytes) } });
    return { ok: true, key: k, size: bytes.length };
  }
  if (!key || key.length > 100) return { ok: false, status: 400, error: "Start the upload again." };
  const p = await prisma.pendingUpload.findUnique({ where: { keyHash: hashToken(key) } });
  if (!p || p.purpose !== purpose || p.chunks !== index || fresh(p.createdAt) === false) return { ok: false, status: 409, error: "Start the upload again." };
  if (p.size + bytes.length > MAX_FILE_BYTES) {
    await prisma.pendingUpload.delete({ where: { id: p.id } });
    return { ok: false, status: 413, error: TOO_BIG };
  }
  // only the piece we expect is appended (a repeated or out-of-order piece changes nothing)
  const done = await prisma.pendingUpload.updateMany({
    where: { id: p.id, chunks: index },
    data: { chunks: index + 1, size: p.size + bytes.length, data: Buffer.concat([Buffer.from(p.data), Buffer.from(bytes)]) },
  });
  if (done.count !== 1) return { ok: false, status: 409, error: "Start the upload again." };
  return { ok: true, key, size: p.size + bytes.length };
}

const fresh = (createdAt: Date, now = new Date()) => now.getTime() - createdAt.getTime() < PENDING_HOURS * 3_600_000;

export type Ready = { ok: true; id: string; kind: FileKind; name: string; data: Uint8Array<ArrayBuffer> } | { ok: false; status: number; error: string };

/** The whole uploaded file, checked by CONTENT for the purpose. Does not remove it. */
export async function readUpload(key: string, purpose: Purpose): Promise<Ready> {
  if (!key || key.length > 100) return { ok: false, status: 400, error: "Please choose the file again." };
  const p = await prisma.pendingUpload.findUnique({ where: { keyHash: hashToken(key) } });
  if (!p || p.purpose !== purpose || !fresh(p.createdAt)) return { ok: false, status: 404, error: "Please choose the file again." };
  if (p.size > MAX_FILE_BYTES) return { ok: false, status: 413, error: TOO_BIG };
  const data = new Uint8Array(p.data); // a copy, on its own ArrayBuffer
  const kind = sniff(data);
  if (!kind || !ALLOWED[purpose].includes(kind)) return { ok: false, status: 415, error: WRONG_KIND[purpose] };
  return { ok: true, id: p.id, kind, name: p.name, data };
}
