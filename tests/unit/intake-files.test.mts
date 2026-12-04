// RR-432 · file checks by CONTENT, and the copied AlmiJob CV reader on a fake PDF. No database.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ALLOWED, plausibleStart, safeName, sniff } from "../../src/lib/intake/files.ts";
import { parseResumeText } from "../../src/lib/intake/reader/resume-parser.ts";
import { extractResumeText } from "../../src/lib/intake/reader/resume-text.ts";
import { FAKE_CV_PDF } from "../helpers/fake-cv-pdf.mts";
import { fakeDoc, fakeDocxShape, fakeJpg, fakeOleNotWord, fakePdf, fakePng, fakeZip, textPretendingPdf } from "../helpers/fake-files.mts";

test("the kind comes from the content: PDF, DOC, DOCX, JPG, PNG", () => {
  assert.equal(sniff(fakePdf(["x"])), "PDF");
  assert.equal(sniff(fakeDoc()), "DOC");
  assert.equal(sniff(fakeDocxShape()), "DOCX");
  assert.equal(sniff(fakeJpg()), "JPG");
  assert.equal(sniff(fakePng()), "PNG");
});

test("a file that only pretends by its name, a plain zip, or a non-Word OLE file is refused", () => {
  assert.equal(sniff(textPretendingPdf()), null);
  assert.equal(sniff(fakeZip()), null);
  assert.equal(sniff(fakeOleNotWord()), null);
  assert.equal(plausibleStart(textPretendingPdf(), "cv"), false);
});

test("a job description may be PDF, DOC or DOCX — never a photo", () => {
  assert.deepEqual([...ALLOWED.jd], ["PDF", "DOC", "DOCX"]);
  assert.equal(plausibleStart(fakeJpg(), "jd"), false);
  assert.equal(plausibleStart(fakePdf(["x"]), "jd"), true);
  assert.equal(plausibleStart(fakeJpg(), "cv"), true);
});

test("the download name is safe and its extension follows the content", () => {
  assert.equal(safeName('my "cv"/../x.exe', "PDF"), "my cv..x.pdf");
  assert.equal(safeName("", "PNG"), "file.png");
});

test("AlmiJob's CV reader (copied) reads name, phone and email from a fake CV PDF", async () => {
  const text = await extractResumeText(FAKE_CV_PDF, "application/pdf");
  const p = parseResumeText(text);
  assert.equal(p.name, "Testa Candidate");
  assert.equal(p.email, "testa.candidate@example.test");
  assert.equal(p.phone?.replace(/\D/g, ""), "923000000000"); // synthetic-test-data
});
