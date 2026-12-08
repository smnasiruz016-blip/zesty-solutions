"use client";
// RR-432 · the candidate form "Apply / Send your CV" (Content Pack §2B, texts from src/lib/forms-text.ts only). No account, never
// a payment. The CV is uploaded as soon as it is chosen; AlmiJob's CV reader then pre-fills name, phone and email (PDF/DOCX on
// the server; a photo of a paper CV in this browser with Tesseract — the photo is not sent anywhere to be read). The candidate
// checks and corrects the fields, and sends.
import { useRef, useState } from "react";
import { ACCEPT, MAX_FILE_BYTES } from "@/lib/intake/files";
import { postJson, uploadFile } from "@/lib/intake/client-upload";
import { parseResumeText } from "@/lib/intake/reader/resume-parser";
import { ReferralLine } from "@/components/site/ReferralLine";
import { ALMICV_URL, APPLY, CATEGORIES, NAMES } from "@/lib/forms-text";
import { ABROAD_NOTE } from "@/lib/rr436-text";
import { LICENCE } from "@/lib/site-settings";

type Job = { id: string; title: string; employer: string; location: string } | null;
type Fields = { fullName: string; phone: string; email: string; location: string; category: string; experience: string; expectedSalary: string };
const F = APPLY.fields;
const EMPTY: Fields = { fullName: "", phone: "", email: "", location: "", category: "", experience: "", expectedSalary: "" };

// AlmiJob app/upload/page.tsx: "garbage" OCR = under 100 characters, or no word of 4+ letters
const looksLikeGarbageOcr = (t: string) => t.trim().length < 100 || !/[A-Za-z]{4,}/.test(t);
type TesseractWorker = { recognize: (image: File | Blob) => Promise<{ data: { text: string } }>; terminate: () => Promise<void> };

export function ApplyForm({ job }: { job: Job }) {
  const [v, setV] = useState<Fields>(EMPTY);
  const [openTo, setOpenTo] = useState<string[]>([]);
  const [consentKeep, setConsentKeep] = useState(false);
  const [talentPool, setTalentPool] = useState(false);
  const [uploadKey, setUploadKey] = useState("");
  const [fileNote, setFileNote] = useState("");
  const [readFromCv, setReadFromCv] = useState(false);
  const [busy, setBusy] = useState<"" | "upload" | "read" | "send">("");
  const [error, setError] = useState("");
  const [bad, setBad] = useState("");
  const [manageLink, setManageLink] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const hp = useRef<HTMLInputElement>(null);

  const set = (k: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV((o) => ({ ...o, [k]: e.target.value }));
  const fill = (found: { fullName?: string; phone?: string; email?: string } | null) => {
    if (!found) return;
    const take = (k: "fullName" | "phone" | "email") => (found[k] ?? "").trim().slice(0, 120);
    const next = { fullName: take("fullName"), phone: take("phone"), email: take("email") };
    if (!next.fullName && !next.phone && !next.email) return;
    setV((o) => ({ ...o, fullName: next.fullName || o.fullName, phone: next.phone || o.phone, email: next.email || o.email }));
    setReadFromCv(true);
  };

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    setUploadKey(""); setReadFromCv(false); setError(""); setFileNote("");
    if (!f) return;
    if (f.size > MAX_FILE_BYTES) { setBad("cv"); setError("This file is larger than 5 MB. Please send a smaller file."); return; }
    setBusy("upload");
    const up = await uploadFile(f, "cv");
    if (!up.ok) { setBusy(""); setBad("cv"); setError(up.error); return; }
    setUploadKey(up.key); setBad(""); setFileNote(f.name);
    setBusy("read");
    try {
      if (/^image\/(jpeg|png)$/.test(f.type) || /\.(jpe?g|png)$/i.test(f.name)) {
        const T = await import("tesseract.js");
        const w = (await T.createWorker("eng", 1)) as unknown as TesseractWorker;
        const text = (await w.recognize(f)).data.text ?? "";
        await w.terminate();
        if (!looksLikeGarbageOcr(text)) { const p = parseResumeText(text); fill({ fullName: p.name, phone: p.phone, email: p.email }); }
      } else {
        const r = await postJson<{ fields: { fullName: string; phone: string; email: string } | null }>("/api/intake/read", { key: up.key });
        if (r.data.ok) fill(r.data.fields);
      }
    } catch {
      // reading is a help only: the CV is uploaded, the candidate fills the fields in
    }
    setBusy("");
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setBad("");
    if (!uploadKey) { setBad("cv"); setError("Please choose your CV file first."); return; }
    if (openTo.length === 0) { setBad("openTo"); setError("Please check the highlighted field."); return; }
    if (!consentKeep) { setBad("consentKeep"); setError("Please tick the box to agree that we keep your CV for 6 months. We cannot accept your application without it."); return; }
    setBusy("send");
    const r = await postJson<{ manageToken?: string | null }>("/api/intake/apply", {
      ...v, openTo, consentKeep, talentPool, readFromCv, uploadKey, jobId: job?.id, website: hp.current?.value ?? "",
    });
    setBusy("");
    if (!r.data.ok) { setBad(r.data.field ?? ""); setError(r.data.error ?? "Something went wrong. Please try again."); return; }
    setManageLink(r.data.manageToken ? `${window.location.origin}/my-application#${r.data.manageToken}` : null);
    setDone(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (done) {
    return (
      <div className="card zf" data-form-done="apply" aria-live="polite">
        <p className="zf-ok" role="status">{APPLY.success}</p>
        {manageLink ? (
          <div className="zf-field" data-manage-link="">
            <strong>{NAMES.manageLink}</strong>
            <p className="zf-hint">Save this private link now: it is shown only once. With it you can see or delete your application and CV at any time.</p>
            <a className="zf-link" href={manageLink}>{manageLink}</a>
            <div className="zf-row"><button type="button" className="btn btn-ghost" onClick={() => navigator.clipboard?.writeText(manageLink)}>Copy the link</button></div>
          </div>
        ) : null}
        <ReferralLine path={job ? `/apply?job=${encodeURIComponent(job.id)}` : "/apply"} />
      </div>
    );
  }

  const cls = (k: string) => `zf-field${bad === k ? " zf-bad" : ""}`;
  return (
    <form className="card zf" onSubmit={send} noValidate={false} data-form="apply">
      {job ? <p className="zf-read" data-job-prefilled={job.id}>Applying for: {job.title} — {job.employer} · {job.location}</p> : null}
      <div className="zf-hp" aria-hidden="true"><label htmlFor="website">Website</label><input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" ref={hp} /></div>

      <div className={cls("cv")}>
        <label htmlFor="cv">{F.cv.label}</label>
        <input id="cv" name="cv" type="file" accept={ACCEPT.cv} onChange={onFile} required disabled={busy === "upload" || busy === "send"} />
        <p className="zf-hint">{APPLY.noCvLead} <a href={ALMICV_URL} target="_blank" rel="noopener noreferrer" data-almicv="">{APPLY.noCvLink}</a></p>
        {busy === "upload" ? <p className="zf-hint" role="status">Uploading your CV…</p> : null}
        {busy === "read" ? <p className="zf-hint" role="status">Reading your CV…</p> : null}
        {fileNote && busy === "" ? <p className="zf-hint">Uploaded: {fileNote}</p> : null}
        {readFromCv && busy === "" ? <p className="zf-read" role="status" data-read-from-cv="">{APPLY.afterRead}</p> : null}
      </div>

      <div className="zf-grid">
        <div className={cls("fullName")}><label htmlFor="fullName">{F.fullName.label}</label><input id="fullName" type="text" autoComplete="name" required maxLength={120} value={v.fullName} onChange={set("fullName")} /></div>
        <div className={cls("phone")}><label htmlFor="phone">{F.phone.label}</label><input id="phone" type="tel" autoComplete="tel" required maxLength={40} value={v.phone} onChange={set("phone")} /></div>
        <div className={cls("email")}><label htmlFor="email">{F.email.label}</label><input id="email" type="email" autoComplete="email" maxLength={200} value={v.email} onChange={set("email")} /></div>
        <div className={cls("location")}><label htmlFor="location">{F.location.label}</label><input id="location" type="text" required maxLength={160} value={v.location} onChange={set("location")} /></div>
        <div className={cls("category")}><label htmlFor="category">{F.category.label}</label>
          <select id="category" required value={v.category} onChange={set("category")}><option value="" disabled>Choose one</option>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
        <div className={cls("expectedSalary")}><label htmlFor="expectedSalary">{F.expectedSalary.label}</label><input id="expectedSalary" type="text" maxLength={120} value={v.expectedSalary} onChange={set("expectedSalary")} /></div>
      </div>

      <fieldset className={cls("experience")}><legend>{F.experience.label}</legend>
        <div className="zf-choices">{F.experience.options.map((o) => <label key={o} className="zf-choice"><input type="radio" name="experience" value={o} required checked={v.experience === o} onChange={set("experience")} />{o}</label>)}</div></fieldset>
      <fieldset className={cls("openTo")}><legend>{F.openTo.label}</legend>
        <div className="zf-choices">{F.openTo.options.map((o) => <label key={o} className="zf-choice"><input type="checkbox" name="openTo" value={o} checked={openTo.includes(o)} onChange={(e) => setOpenTo((s) => (e.target.checked ? [...s, o] : s.filter((x) => x !== o)))} />{o}</label>)}</div>
        {/* RR-436 · licence OFF: "Jobs abroad" stays a preference only, with this note */}
        {!LICENCE.on ? <p className="zf-hint" data-abroad-note="">{ABROAD_NOTE}</p> : null}</fieldset>

      <div className={cls("consentKeep")}><label className="zf-check"><input type="checkbox" name="consentKeep" required checked={consentKeep} onChange={(e) => setConsentKeep(e.target.checked)} /><span>{F.consentKeep.label}</span></label></div>
      <div className="zf-field"><label className="zf-check"><input type="checkbox" name="talentPool" checked={talentPool} onChange={(e) => setTalentPool(e.target.checked)} /><span>{F.talentPool.label}</span></label></div>
      <p className="zf-hint"><a href="/privacy" target="_blank" rel="noopener">Privacy notice</a></p>

      {error ? <p className="zf-err" role="alert">{error}</p> : null}
      <div className="zf-row"><button className="btn btn-zest" type="submit" disabled={busy !== ""}>{busy === "send" ? "Sending…" : APPLY.button}</button></div>
    </form>
  );
}
