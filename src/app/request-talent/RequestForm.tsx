"use client";
// RR-432 · the company form "Request talent" (Content Pack §2A, texts from src/lib/forms-text.ts only). The job location shows only
// for on-site work; the budget has a currency selector; the job description is pasted or attached (PDF/DOC/DOCX, max 5 MB).
// Each request becomes a lead in the admin with the status "New request". No payment is taken.
import { useRef, useState } from "react";
import { ACCEPT, MAX_FILE_BYTES } from "@/lib/intake/files";
import { postJson, uploadFile } from "@/lib/intake/client-upload";
import { CATEGORIES, CURRENCIES, REQUEST } from "@/lib/forms-text";

const F = REQUEST.fields;
type Fields = { companyName: string; contactName: string; workEmail: string; phone: string; companyCountry: string; roles: string; category: string; headcount: string; workType: string; jobLocation: string; startDate: string; budget: string; budgetCurrency: string; jobDescription: string; heardFrom: string };
const EMPTY: Fields = { companyName: "", contactName: "", workEmail: "", phone: "", companyCountry: "", roles: "", category: "", headcount: "", workType: "", jobLocation: "", startDate: "", budget: "", budgetCurrency: "USD", jobDescription: "", heardFrom: "" };
const ON_SITE = new Set(["On-site in Pakistan", "On-site abroad"]);

export function RequestForm() {
  const [v, setV] = useState<Fields>(EMPTY);
  const [consent, setConsent] = useState(false);
  const [uploadKey, setUploadKey] = useState("");
  const [fileNote, setFileNote] = useState("");
  const [busy, setBusy] = useState<"" | "upload" | "send">("");
  const [error, setError] = useState("");
  const [bad, setBad] = useState("");
  const [done, setDone] = useState(false);
  const hp = useRef<HTMLInputElement>(null);
  const set = (k: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setV((o) => ({ ...o, [k]: e.target.value }));
  const onSite = ON_SITE.has(v.workType);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    setUploadKey(""); setFileNote(""); setError("");
    if (!f) return;
    if (f.size > MAX_FILE_BYTES) { setBad("jdFile"); setError("This file is larger than 5 MB. Please send a smaller file."); return; }
    setBusy("upload");
    const up = await uploadFile(f, "jd");
    setBusy("");
    if (!up.ok) { setBad("jdFile"); setError(up.error); return; }
    setBad(""); setUploadKey(up.key); setFileNote(f.name);
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setBad("");
    if (!consent) { setBad("consent"); setError("Please tick the box to agree that we may use these details to answer your hiring request."); return; }
    setBusy("send");
    const r = await postJson("/api/intake/request", { ...v, jobLocation: onSite ? v.jobLocation : "", budgetCurrency: v.budget ? v.budgetCurrency : "", consent, uploadKey, website: hp.current?.value ?? "" });
    setBusy("");
    if (!r.data.ok) { setBad(r.data.field ?? ""); setError(r.data.error ?? "Something went wrong. Please try again."); return; }
    setDone(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (done) return <div className="card zf" data-form-done="request"><p className="zf-ok" role="status">{REQUEST.success}</p></div>;

  const cls = (k: string) => `zf-field${bad === k ? " zf-bad" : ""}`;
  return (
    <form className="card zf" onSubmit={send} data-form="request">
      <div className="zf-hp" aria-hidden="true"><label htmlFor="website">Website</label><input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" ref={hp} /></div>
      <div className="zf-grid">
        <div className={cls("companyName")}><label htmlFor="companyName">{F.companyName.label}</label><input id="companyName" type="text" autoComplete="organization" required maxLength={160} value={v.companyName} onChange={set("companyName")} /></div>
        <div className={cls("contactName")}><label htmlFor="contactName">{F.contactName.label}</label><input id="contactName" type="text" autoComplete="name" required maxLength={120} value={v.contactName} onChange={set("contactName")} /></div>
        <div className={cls("workEmail")}><label htmlFor="workEmail">{F.workEmail.label}</label><input id="workEmail" type="email" autoComplete="email" required maxLength={200} value={v.workEmail} onChange={set("workEmail")} /></div>
        <div className={cls("phone")}><label htmlFor="phone">{F.phone.label}</label><input id="phone" type="tel" autoComplete="tel" required maxLength={40} value={v.phone} onChange={set("phone")} /></div>
        <div className={cls("companyCountry")}><label htmlFor="companyCountry">{F.companyCountry.label}</label><input id="companyCountry" type="text" autoComplete="country-name" required maxLength={80} value={v.companyCountry} onChange={set("companyCountry")} /></div>
        <div className={cls("roles")}><label htmlFor="roles">{F.roles.label}</label><input id="roles" type="text" required maxLength={300} value={v.roles} onChange={set("roles")} /></div>
        <div className={cls("category")}><label htmlFor="category">{F.category.label}</label>
          <select id="category" required value={v.category} onChange={set("category")}><option value="" disabled>Choose one</option>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
      </div>
      <fieldset className={cls("headcount")}><legend>{F.headcount.label}</legend>
        <div className="zf-choices">{F.headcount.options.map((o) => <label key={o} className="zf-choice"><input type="radio" name="headcount" value={o} required checked={v.headcount === o} onChange={set("headcount")} />{o}</label>)}</div></fieldset>
      <fieldset className={cls("workType")}><legend>{F.workType.label}</legend>
        <div className="zf-choices">{F.workType.options.map((o) => <label key={o} className="zf-choice"><input type="radio" name="workType" value={o} required checked={v.workType === o} onChange={set("workType")} />{o}</label>)}</div></fieldset>
      <div className="zf-grid">
        {onSite ? <div className={cls("jobLocation")}><label htmlFor="jobLocation">{F.jobLocation.label}</label><input id="jobLocation" type="text" required maxLength={160} value={v.jobLocation} onChange={set("jobLocation")} /></div> : null}
        <div className={cls("startDate")}><label htmlFor="startDate">{F.startDate.label}</label>
          <select id="startDate" value={v.startDate} onChange={set("startDate")}><option value="">—</option>{F.startDate.options.map((o) => <option key={o} value={o}>{o}</option>)}</select></div>
        <div className={cls("budget")}><label htmlFor="budget">{F.budget.label}</label>
          <div className="zf-row" style={{ flexWrap: "nowrap" }}>
            <select aria-label="Currency" value={v.budgetCurrency} onChange={set("budgetCurrency")} style={{ width: 110, flex: "0 0 auto" }}>{CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}</select>
            <input id="budget" type="text" maxLength={120} value={v.budget} onChange={set("budget")} />
          </div></div>
        <div className={cls("heardFrom")}><label htmlFor="heardFrom">{F.heardFrom.label}</label>
          <select id="heardFrom" value={v.heardFrom} onChange={set("heardFrom")}><option value="">—</option>{F.heardFrom.options.map((o) => <option key={o} value={o}>{o}</option>)}</select></div>
      </div>
      <div className={`${cls("jobDescription")}${bad === "jdFile" ? " zf-bad" : ""}`}>
        <label htmlFor="jobDescription">{F.jobDescription.label}</label>
        <textarea id="jobDescription" maxLength={8000} value={v.jobDescription} onChange={set("jobDescription")} />
        <input id="jdFile" aria-label="Attach a PDF/Word file" type="file" accept={ACCEPT.jd} onChange={onFile} disabled={busy !== ""} />
        {busy === "upload" ? <p className="zf-hint" role="status">Uploading…</p> : null}
        {fileNote && busy === "" ? <p className="zf-hint">Attached: {fileNote}</p> : null}
      </div>
      <div className={cls("consent")}><label className="zf-check"><input type="checkbox" name="consent" required checked={consent} onChange={(e) => setConsent(e.target.checked)} /><span>{F.consent.label}</span></label></div>
      <p className="zf-hint"><a href="/privacy" target="_blank" rel="noopener">Privacy notice</a></p>
      {error ? <p className="zf-err" role="alert">{error}</p> : null}
      <div className="zf-row"><button className="btn btn-zest" type="submit" disabled={busy !== ""}>{busy === "send" ? "Sending…" : REQUEST.button}</button></div>
    </form>
  );
}
