// RR-434 GATE · "Import workers" on a real Postgres (a throwaway local database or the CI service — refuses any other address).
// Fake data only. Proven RED once by scripts/proof/gate-sabotage.mts (by the name prefix "import:"):
//   - the preview saves NOTHING (only "Import" / "Save" do);
//   - import never adds a duplicate: an email or phone number already in the list (any source, or the Apply form), or in an
//     earlier row of the same file, is not added; importing the same file twice adds nothing the second time;
//   - imported people are Manual workers with the 6-month rule; a CV from the bulk upload is stored privately with its worker.
import { test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const url = process.env.DATABASE_URL ?? "";
if (!/@(127\.0\.0\.1|localhost)(:\d+)?\//.test(url)) throw new Error("tests/db refuse to run: DATABASE_URL must be a local database (127.0.0.1 or localhost)");
process.env.DATABASE_URL_UNPOOLED = url;

const { prisma } = await import("../../src/lib/prisma.ts");
const { checkImport, saveImport, saveCvWorkers } = await import("../../src/lib/supply/import-db.ts");
const { addManualWorker, SIX_MONTHS_MS } = await import("../../src/lib/supply/workers.ts");
const { receiveChunk } = await import("../../src/lib/intake/uploads.ts");
type Draft = import("../../src/lib/supply/import.ts").Draft;

const ROOT = join(import.meta.dirname, "..", "..");
before(() => {
  const r = spawnSync(process.execPath, [join(ROOT, "node_modules", "prisma", "build", "index.js"), "migrate", "deploy"], { cwd: ROOT, env: process.env, encoding: "utf8", windowsHide: true });
  if (r.status !== 0) throw new Error(`migrate deploy failed: ${r.stdout}\n${r.stderr}`);
});
beforeEach(async () => {
  await prisma.$executeRawUnsafe(`TRUNCATE "Worker","StoredFile","Application","PendingUpload" CASCADE`);
});
after(async () => prisma.$disconnect());

const d = (o: Partial<Draft>): Draft => ({ name: "", email: "", phone: "", city: "", country: "Pakistan", skill: "Tech & IT", years: "3", openTo: "remote", notes: "", ...o });
const counts = async () => ({ workers: await prisma.worker.count(), apps: await prisma.application.count(), files: await prisma.storedFile.count() });

async function seed() {
  await addManualWorker({ name: "Fake Existing One", country: "Pakistan", category: "Tech & IT", experience: "", openTo: [], email: "taken.one@example.com", phone: "", link: "", notes: "" });
  await prisma.application.create({
    data: { fullName: "Fake Applicant", phone: "+92 300 1111111", email: "applicant@example.com", location: "Lahore, Pakistan", category: "Finance & Admin", experience: "1–3", openTo: ["Jobs in Pakistan"], consentKeep: true, manageTokenHash: "fake-hash-rr434-import-test", expiresAt: new Date(Date.now() + SIX_MONTHS_MS) }, // synthetic-test-data
  });
}

const FILE: Draft[] = [
  d({ name: "Fake New Person", email: "new.person@example.com" }),
  d({ name: "Fake Taken Email", email: "TAKEN.ONE@example.com " }), // already a worker (case and spaces ignored)
  d({ name: "Fake Taken Phone", phone: "0300 1111111" }), // already an applicant's phone, written another way // synthetic-test-data
  d({ name: "Fake Twice A", phone: "+92 321 2222222" }), // synthetic-test-data
  d({ name: "Fake Twice B", phone: "0321-2222222" }), // the same phone as the row above // synthetic-test-data
  d({ name: "", email: "noname@example.com" }), // a problem: no name
  d({ name: "Fake No Contact" }), // a problem: no email and no phone
];

test("import: the preview saves nothing", async () => {
  await seed();
  const before = await counts();
  const p = await checkImport(FILE);
  assert.deepEqual(p.map((x) => x.kind), ["new", "duplicate", "duplicate", "new", "duplicate", "problem", "problem"]);
  assert.deepEqual(await counts(), before, "checkImport (the preview) wrote to the database");
});

test("import: only new rows are saved — never a duplicate by email or phone, not even on a second import of the same file", async () => {
  await seed();
  const r = await saveImport(FILE, new Date("2026-12-05T10:00:00Z"));
  assert.deepEqual(r, { added: 2, duplicates: 3, problems: 2 });
  const names = (await prisma.worker.findMany({ where: { name: { startsWith: "Fake" } }, select: { name: true }, orderBy: { name: "asc" } })).map((w) => w.name);
  assert.deepEqual(names, ["Fake Existing One", "Fake New Person", "Fake Twice A"]);
  const again = await saveImport(FILE);
  assert.equal(again.added, 0, "a second import of the same file added people again");
  assert.equal(await prisma.worker.count(), 3);
  const w = await prisma.worker.findFirstOrThrow({ where: { name: "Fake New Person" } });
  assert.equal(w.source, "MANUAL");
  assert.equal(w.expiresAt.getTime() - w.createdAt.getTime(), SIX_MONTHS_MS, "imported workers follow the 6-month rule");
  assert.deepEqual(w.openTo, ["Remote jobs"]);
  assert.equal(w.experience, "3 years");
});

test("import: bulk CVs — each new draft is saved WITH its CV (private), a duplicate is not saved", async () => {
  await seed();
  const pdf = new TextEncoder().encode("%PDF-1.4\n% fake CV for a test\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
  const up1 = await receiveChunk({ key: null, index: 0, purpose: "cv", name: "fake-cv-1.pdf", bytes: pdf });
  const up2 = await receiveChunk({ key: null, index: 0, purpose: "cv", name: "fake-cv-2.pdf", bytes: pdf });
  assert.ok(up1.ok && up2.ok);
  const before = await counts();
  const r = await saveCvWorkers([
    { uploadKey: up1.ok ? up1.key : "", draft: d({ name: "Fake Cv Person", email: "cv.person@example.com" }) },
    { uploadKey: up2.ok ? up2.key : "", draft: d({ name: "Fake Cv Duplicate", email: "applicant@example.com" }) },
  ]);
  assert.equal(r.added, 1);
  assert.equal(r.duplicates, 1);
  const after = await counts();
  assert.equal(after.workers, before.workers + 1);
  assert.equal(after.files, before.files + 1);
  const w = await prisma.worker.findFirstOrThrow({ where: { name: "Fake Cv Person" }, include: { cvFile: { select: { kind: true, size: true } } } });
  assert.equal(w.cvFile?.kind, "PDF");
  assert.equal(w.source, "MANUAL");
});
