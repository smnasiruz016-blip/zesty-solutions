// RR-432 · the two forms on a real Postgres (a throwaway local database or the CI service — refuses anything else). These are
// the behaviour gates (each proven RED once by scripts/proof/gate-sabotage.mts):
//   consent · a form without the required consent is refused and NOTHING is stored;
//   retention · an expired application is deleted, row AND file; a current one stays;
//   delete link · the private link deletes the application AND its CV, and nothing else.
// All data is clearly fake.   DATABASE_URL=postgresql://postgres@127.0.0.1:PORT/zesty_test node --import tsx --test tests/db/intake.test.mts
import { test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { fakeDoc, fakeJpg, fakePdf, textPretendingPdf } from "../helpers/fake-files.mts";

const url = process.env.DATABASE_URL ?? "";
if (!/@(127\.0\.0\.1|localhost)(:\d+)?\//.test(url)) throw new Error("tests/db refuse to run: DATABASE_URL must be a local database (127.0.0.1 or localhost)");
process.env.DATABASE_URL_UNPOOLED = url;

const { prisma } = await import("../../src/lib/prisma.ts");
const { receiveChunk } = await import("../../src/lib/intake/uploads.ts");
const { submitApplication, submitRequest, expiryFor } = await import("../../src/lib/intake/submit.ts");
const { deleteByToken, viewByToken } = await import("../../src/lib/intake/manage.ts");
const { runRetention } = await import("../../src/lib/intake/retention.ts");
const { overLimit, LIMITS } = await import("../../src/lib/intake/rate-limit.ts");

const ROOT = join(import.meta.dirname, "..", "..");
before(() => {
  const r = spawnSync(process.execPath, [join(ROOT, "node_modules", "prisma", "build", "index.js"), "migrate", "deploy"], { cwd: ROOT, env: process.env, encoding: "utf8", windowsHide: true });
  if (r.status !== 0) throw new Error(`migrate deploy failed: ${r.stdout}\n${r.stderr}`);
});
beforeEach(async () => {
  await prisma.$executeRawUnsafe(`TRUNCATE "StoredFile","Application","TalentRequest","PendingUpload","RateHit","Job" CASCADE`);
});
after(async () => prisma.$disconnect());

const FAKE_PHONE = ["+92 300 ", "000", "0000"].join(""); // synthetic-test-data
async function upload(bytes: Uint8Array, purpose: "cv" | "jd" = "cv") {
  const r = await receiveChunk({ key: null, index: 0, purpose, name: "Fake CV.pdf", bytes });
  assert.ok(r.ok, `upload refused: ${!r.ok ? r.error : ""}`);
  return r.ok ? r.key : "";
}
const candidate = (uploadKey: string, more: Record<string, unknown> = {}) => ({
  fullName: "Testa Candidate", phone: FAKE_PHONE, email: "testa.candidate@example.test", location: "Lahore, Pakistan", category: "Tech & IT",
  experience: "3–5", openTo: ["Jobs in Pakistan", "Remote jobs"], consentKeep: true, talentPool: false, uploadKey, ...more,
});
const counts = async () => ({ apps: await prisma.application.count(), files: await prisma.storedFile.count(), pending: await prisma.pendingUpload.count() });

test("consent: an application without the required consent is refused and nothing is stored", async () => {
  const key = await upload(fakePdf(["Testa Candidate"]));
  for (const consentKeep of [false, undefined, "yes", "on"]) {
    const r = await submitApplication(candidate(key, { consentKeep }));
    assert.equal(r.ok, false, `consent ${String(consentKeep)} accepted`);
    assert.equal(!r.ok && r.status, 400);
  }
  assert.deepEqual(await counts(), { apps: 0, files: 0, pending: 1 }, "nothing stored; the upload is untouched");
});

test("consent: an employer request without the consent is refused and nothing is stored", async () => {
  const r = await submitRequest({ companyName: "Example Co", contactName: "Ex Ample", workEmail: "ex@example.test", phone: FAKE_PHONE, companyCountry: "UAE", roles: "2 React developers", category: "Tech & IT", headcount: "2–5", workType: "Remote", consent: false });
  assert.equal(r.ok, false);
  assert.equal(await prisma.talentRequest.count(), 0);
});

test("a valid application is stored with its CV; it expires in 6 months, or 12 with the talent pool", async () => {
  const now = new Date("2026-12-05T10:00:00Z");
  const r = await submitApplication(candidate(await upload(fakePdf(["Testa Candidate"]))), now);
  assert.ok(r.ok && r.manageToken);
  const a = await prisma.application.findFirstOrThrow({ include: { file: true } });
  assert.equal(a.status, "NEW");
  assert.equal(a.expiresAt.toISOString(), "2027-06-05T10:00:00.000Z");
  assert.equal(a.file?.kind, "PDF");
  assert.equal(await prisma.pendingUpload.count(), 0, "the pending upload became the stored file");
  const r2 = await submitApplication(candidate(await upload(fakeJpg()), { talentPool: true }), now);
  assert.ok(r2.ok);
  assert.equal(expiryFor(now, true).toISOString(), "2027-12-05T10:00:00.000Z");
  assert.equal((await prisma.application.findFirstOrThrow({ where: { talentPool: true } })).expiresAt.toISOString(), "2027-12-05T10:00:00.000Z");
});

test("a request becomes a lead with the status «New request» (NEW), with its job description file", async () => {
  const r = await submitRequest({ companyName: "Example Co", contactName: "Ex Ample", workEmail: "ex@example.test", phone: FAKE_PHONE, companyCountry: "UAE", roles: "2 React developers", category: "Sales & Business Development", headcount: "2–5", workType: "On-site in Pakistan", jobLocation: "Lahore, Pakistan", budget: "5000", budgetCurrency: "USD", consent: true, uploadKey: await upload(fakeDoc(), "jd") });
  assert.ok(r.ok);
  const q = await prisma.talentRequest.findFirstOrThrow({ include: { file: true } });
  assert.equal(q.status, "NEW");
  assert.equal(q.file?.kind, "DOC");
  const missing = await submitRequest({ companyName: "Example Co", contactName: "Ex Ample", workEmail: "ex@example.test", phone: FAKE_PHONE, companyCountry: "UAE", roles: "x", category: "Tech & IT", headcount: "1", workType: "On-site in Pakistan", consent: true });
  assert.equal(missing.ok, false, "on-site work needs the job location");
});

test("RR-436 point 7: with the licence OFF the company form refuses «On-site abroad» and stores nothing", async () => {
  const before = await prisma.talentRequest.count();
  const r = await submitRequest({ companyName: "Example Co", contactName: "Ex Ample", workEmail: "ex@example.test", phone: FAKE_PHONE, companyCountry: "UAE", roles: "x", category: "Tech & IT", headcount: "1", workType: "On-site abroad", jobLocation: "Dubai, UAE", consent: true });
  assert.equal(r.ok, false);
  assert.equal(!r.ok && r.field, "workType");
  assert.equal(await prisma.talentRequest.count(), before);
});

test("the honeypot: a bot's filled hidden field gets a success answer and stores nothing", async () => {
  const r = await submitApplication(candidate(await upload(fakePdf(["x"])), { website: "http://spam.example" }));
  assert.ok(r.ok && r.manageToken === null);
  assert.equal(await prisma.application.count(), 0);
});

test("files are checked by content: a text file named .pdf, a photo as a job description, and over 5 MB are refused", async () => {
  const t = await receiveChunk({ key: null, index: 0, purpose: "cv", name: "cv.pdf", bytes: textPretendingPdf() });
  assert.equal(t.ok, false);
  assert.equal(!t.ok && t.status, 415);
  const jd = await receiveChunk({ key: null, index: 0, purpose: "jd", name: "jd.pdf", bytes: fakeJpg() });
  assert.equal(jd.ok, false);
  const big = new Uint8Array(3 * 1024 * 1024).fill(32);
  big.set(new TextEncoder().encode("%PDF-1.4\n"));
  const first = await receiveChunk({ key: null, index: 0, purpose: "cv", name: "big.pdf", bytes: big });
  assert.ok(first.ok);
  const second = await receiveChunk({ key: first.ok ? first.key : "", index: 1, purpose: "cv", name: "big.pdf", bytes: big });
  assert.equal(second.ok, false, "a 6 MB file is refused");
  assert.equal(!second.ok && second.status, 413);
  assert.equal(await prisma.pendingUpload.count(), 0, "the refused upload is removed");
});

test("retention: an expired application is deleted with its CV; a current one and its CV stay", async () => {
  const then = new Date("2026-01-01T00:00:00Z");
  await submitApplication(candidate(await upload(fakePdf(["Old Candidate"])), { fullName: "Old Candidate" }), then); // expires 2026-07-01
  await submitApplication(candidate(await upload(fakePdf(["New Candidate"])), { fullName: "New Candidate" }), new Date("2026-12-01T00:00:00Z"));
  await submitApplication(candidate(await upload(fakePdf(["Pool Candidate"])), { fullName: "Pool Candidate", talentPool: true }), then); // expires 2027-01-01
  assert.deepEqual(await counts(), { apps: 3, files: 3, pending: 0 });
  const r = await runRetention(new Date("2026-12-05T04:00:00Z"));
  assert.equal(r.applications, 1);
  assert.deepEqual((await prisma.application.findMany({ orderBy: { fullName: "asc" } })).map((a) => a.fullName), ["New Candidate", "Pool Candidate"]);
  assert.deepEqual(await counts(), { apps: 2, files: 2, pending: 0 }, "the expired CV went with its row");
  const orphan = await prisma.storedFile.count({ where: { applicationId: null, requestId: null } });
  assert.equal(orphan, 0, "no file is left without its application");
});

test("retention: requests 2 years after the last contact, unsent uploads after 24 hours, old rate counters", async () => {
  const base = { companyName: "Example Co", contactName: "Ex Ample", workEmail: "ex@example.test", phone: FAKE_PHONE, companyCountry: "UAE", roles: "x", category: "Tech & IT", headcount: "1", workType: "Remote", consent: true };
  await submitRequest(base, new Date("2024-12-01T00:00:00Z"));
  await submitRequest(base, new Date("2025-12-10T00:00:00Z"));
  await upload(fakePdf(["x"]));
  await prisma.pendingUpload.updateMany({ data: { createdAt: new Date("2026-12-03T00:00:00Z") } });
  await prisma.rateHit.create({ data: { key: "apply:old:1", createdAt: new Date("2026-12-01T00:00:00Z") } });
  const r = await runRetention(new Date("2026-12-05T04:00:00Z"));
  assert.deepEqual(r, { applications: 0, requests: 1, pendingUploads: 1, rateRows: 1, workers: 0, hnUncontacted: 0, hnSeen: 0 }); // RR-433: worker counters
  assert.equal(await prisma.talentRequest.count(), 1);
});

test("delete link: the private secret deletes the application AND its CV, and nothing else", async () => {
  const mine = await submitApplication(candidate(await upload(fakePdf(["Testa Candidate"]))));
  const other = await submitApplication(candidate(await upload(fakePdf(["Other Candidate"])), { fullName: "Other Candidate" }));
  assert.ok(mine.ok && mine.manageToken && other.ok);
  const token = mine.ok ? mine.manageToken! : "";
  assert.equal((await viewByToken(token))?.fullName, "Testa Candidate");
  assert.equal(await deleteByToken("not-the-right-secret-at-all-000000"), false, "a wrong secret deletes nothing");
  assert.equal(await deleteByToken(token), true);
  assert.deepEqual(await counts(), { apps: 1, files: 1, pending: 0 }, "the application and its CV are gone; the other stays");
  assert.equal((await prisma.application.findFirstOrThrow()).fullName, "Other Candidate");
  assert.equal(await viewByToken(token), null);
  assert.equal(await deleteByToken(token), false, "a second use finds nothing");
});

test("rate limit: an IP over its hourly limit is refused; another IP is not", async () => {
  const now = new Date("2026-12-05T10:00:00Z");
  for (let i = 0; i < LIMITS.apply; i++) assert.equal(await overLimit("apply", "198.51.100.7", now), false);
  assert.equal(await overLimit("apply", "198.51.100.7", now), true);
  assert.equal(await overLimit("apply", "198.51.100.8", now), false);
  assert.equal(await overLimit("apply", "198.51.100.7", new Date(now.getTime() + 3_600_000)), false, "the next hour starts again");
});
