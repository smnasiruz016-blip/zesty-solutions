"use client";
// RR-434 · Import workers (.xlsx or CSV) and the bulk CV upload. The file is read in this browser; the user matches its columns
// to ours and sees a preview — new rows, already in the list (email or phone), with a problem — and NOTHING is saved until
// "Import". CVs (PDF, DOC, DOCX, JPG, PNG; 5 MB each) are uploaded privately, read by the existing CV reader into a draft worker
// per file, checked by the user, and saved only on "Save". Imported workers are Manual workers (deleted after 6 months).
import { useState } from "react";
import { CATEGORIES } from "@/lib/forms-text";
import { postJson, uploadFile } from "@/lib/intake/client-upload";
import { MAX_FILE_BYTES } from "@/lib/intake/files";
import { parseResumeText } from "@/lib/intake/reader/resume-parser";
import { draftsFrom, guessMapping, readCsv, readXlsx, templateXlsx, type Column, type Draft, type Sorted } from "@/lib/supply/import";
import { IMPORT } from "@/lib/supply/text-rr434";
import { importWorkers, previewImport, saveCvDrafts } from "../_actions/import";

type TesseractWorker = { recognize: (image: File | Blob) => Promise<{ data: { text: string } }>; terminate: () => Promise<void> };
type CvRow = { file: string; uploadKey: string; error: string; draft: Draft };
const EMPTY: Draft = { name: "", email: "", phone: "", city: "", country: "", skill: "", years: "", openTo: "", notes: "" };
const KIND_LABEL = { new: "New", duplicate: "Already in the list", problem: "Problem" } as const;

function download() {
  const blob = new Blob([templateXlsx() as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "zesty-workers-template.xlsx";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function ImportClient() {
  const [rows, setRows] = useState<string[][]>([]);
  const [fileName, setFileName] = useState("");
  const [mapping, setMapping] = useState<Partial<Record<Column, number>>>({});
  const [preview, setPreview] = useState<Sorted[] | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const [cvs, setCvs] = useState<CvRow[]>([]);
  const header = rows[0] ?? [];
  const drafts = () => draftsFrom(rows, mapping, true);

  async function onSheet(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    setPreview(null); setMsg(""); setRows([]);
    if (!f) return;
    try {
      const r = /\.xlsx$/i.test(f.name) ? await readXlsx(new Uint8Array(await f.arrayBuffer())) : readCsv(await f.text());
      if (r.length < 2) { setMsg("The file has no rows under the column names."); return; }
      setRows(r); setFileName(f.name); setMapping(guessMapping(r[0]));
    } catch {
      setMsg("This file could not be read. Save it as .xlsx or CSV and try again.");
    }
  }

  async function check() {
    setBusy("check"); setMsg("");
    setPreview(await previewImport(drafts()));
    setBusy("");
  }

  async function doImport() {
    setBusy("import");
    const r = await importWorkers(drafts());
    setBusy(""); setPreview(null); setRows([]); setFileName("");
    setMsg(`Imported ${r.added} new workers. Not added: ${r.duplicates} already in the list, ${r.problems} with a problem.`);
  }

  async function onCvs(e: React.ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])].slice(0, 50);
    setMsg("");
    for (const f of files) {
      const row: CvRow = { file: f.name, uploadKey: "", error: "", draft: { ...EMPTY } };
      if (f.size > MAX_FILE_BYTES) { setCvs((c) => [...c, { ...row, error: "larger than 5 MB" }]); continue; }
      setBusy(`upload ${f.name}`);
      const up = await uploadFile(f, "cv", "/api/admin/cv-upload");
      if (!up.ok) { setCvs((c) => [...c, { ...row, error: up.error }]); continue; }
      row.uploadKey = up.key;
      try {
        if (/^image\/(jpeg|png)$/.test(f.type) || /\.(jpe?g|png)$/i.test(f.name)) {
          const T = await import("tesseract.js");
          const w = (await T.createWorker("eng", 1)) as unknown as TesseractWorker;
          const p = parseResumeText((await w.recognize(f)).data.text ?? "");
          await w.terminate();
          Object.assign(row.draft, { name: p.name ?? "", email: p.email ?? "", phone: p.phone ?? "", notes: p.skills.length ? `Skills: ${p.skills.slice(0, 12).join(", ")}` : "" });
        } else {
          const r = await postJson<{ fields: { name: string; phone: string; email: string; skills: string[] } | null }>("/api/admin/cv-read", { key: up.key });
          const x = r.data.fields;
          if (x) Object.assign(row.draft, { name: x.name, email: x.email, phone: x.phone, notes: x.skills.length ? `Skills: ${x.skills.join(", ")}` : "" });
        }
      } catch {
        // reading is a help only: the user fills the draft in
      }
      setCvs((c) => [...c, row]);
    }
    setBusy("");
    e.target.value = "";
  }

  const setCv = (i: number, k: keyof Draft, v: string) => setCvs((c) => c.map((r, j) => (j === i ? { ...r, draft: { ...r.draft, [k]: v } } : r)));

  async function saveCvs() {
    setBusy("save");
    const r = await saveCvDrafts(cvs.filter((c) => c.uploadKey).map((c) => ({ uploadKey: c.uploadKey, draft: c.draft })));
    setBusy(""); setCvs([]);
    setMsg(`Saved ${r.added} workers with their CVs. Not added: ${r.duplicates} already in the list, ${r.problems} with a problem${r.fileErrors ? `, ${r.fileErrors} files no longer waiting (upload again)` : ""}.`);
  }

  const counts = preview ? { new: preview.filter((p) => p.kind === "new").length, duplicate: preview.filter((p) => p.kind === "duplicate").length, problem: preview.filter((p) => p.kind === "problem").length } : null;

  return (
    <>
      {msg ? <p className="msg" role="status">{msg}</p> : null}
      <section className="panel" data-import="sheet">
        <h2 style={{ marginTop: 0 }}>Excel or CSV file</h2>
        <div className="filters">
          <label>File (.xlsx or CSV)<input type="file" accept=".xlsx,.csv,text/csv" onChange={onSheet} /></label>
          <button type="button" className="g" onClick={download}>{IMPORT.template}</button>
        </div>
        {rows.length ? (
          <>
            <p className="muted">{fileName}: {rows.length - 1} rows. Match the file&apos;s columns to ours:</p>
            <div className="filters">
              {IMPORT.columns.map((col) => (
                <label key={col}>{col}
                  <select value={mapping[col] ?? ""} onChange={(e) => { setPreview(null); setMapping((m) => ({ ...m, [col]: e.target.value === "" ? undefined : Number(e.target.value) })); }}>
                    <option value="">— not in the file —</option>
                    {header.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
                  </select>
                </label>
              ))}
            </div>
            <button type="button" className="g" onClick={check} disabled={!!busy}>{busy === "check" ? "Checking…" : "Check the rows"}</button>
          </>
        ) : null}
        {preview && counts ? (
          <>
            <p data-preview-counts>{KIND_LABEL.new}: {counts.new} · {KIND_LABEL.duplicate}: {counts.duplicate} · {KIND_LABEL.problem}: {counts.problem}. Nothing is saved yet.</p>
            <div style={{ overflowX: "auto", maxHeight: 420 }}>
              <table>
                <thead><tr><th>Row</th><th>Result</th><th>Name</th><th>Email</th><th>Phone</th><th>Country</th><th>Skill</th></tr></thead>
                <tbody>
                  {preview.slice(0, 300).map((p) => (
                    <tr key={p.row} data-kind={p.kind}>
                      <td>{p.row}</td>
                      <td><span className="chip">{KIND_LABEL[p.kind]}</span>{p.kind !== "new" ? <div className="muted" style={{ fontSize: 12 }}>{p.why}</div> : null}</td>
                      <td>{p.draft.name}</td><td>{p.draft.email}</td><td>{p.draft.phone}</td><td>{p.draft.country}</td>
                      <td>{p.kind === "new" ? p.ready.category : p.draft.skill}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="note" data-import-note>{IMPORT.note}</p>
            <button type="button" className="z" onClick={doImport} disabled={!!busy || counts.new === 0}>{busy === "import" ? "Importing…" : IMPORT.importButton}</button>
          </>
        ) : null}
      </section>

      <section className="panel" data-import="cvs">
        <h2 style={{ marginTop: 0 }}>CVs</h2>
        <p className="muted" style={{ marginTop: 0 }}>PDF, DOC, DOCX, JPG or PNG, 5 MB each. Each CV is read into a draft worker: check it, then press {IMPORT.save}. CVs are stored privately.</p>
        <label>CV files<input type="file" multiple accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" onChange={onCvs} disabled={!!busy} /></label>
        {busy.startsWith("upload") ? <p className="muted">Uploading and reading {busy.slice(7)}…</p> : null}
        {cvs.length ? (
          <>
            <div style={{ overflowX: "auto" }}>
              <table>
                <thead><tr><th>File</th><th>Name</th><th>Email</th><th>Phone/WhatsApp</th><th>Country</th><th>Skill/Category</th><th>Years</th><th>Open to</th></tr></thead>
                <tbody>
                  {cvs.map((c, i) => (
                    <tr key={`${c.file}-${i}`} data-cv-row>
                      <td style={{ fontSize: 13, overflowWrap: "anywhere" }}>{c.file}{c.error ? <div className="err" style={{ fontSize: 12 }}>{c.error}</div> : null}</td>
                      {(["name", "email", "phone", "country"] as const).map((k) => <td key={k}><input value={c.draft[k]} onChange={(e) => setCv(i, k, e.target.value)} disabled={!c.uploadKey} /></td>)}
                      <td><select value={c.draft.skill} onChange={(e) => setCv(i, "skill", e.target.value)} disabled={!c.uploadKey}><option value="">Choose one</option>{CATEGORIES.map((x) => <option key={x} value={x}>{x}</option>)}</select></td>
                      <td><input value={c.draft.years} onChange={(e) => setCv(i, "years", e.target.value)} disabled={!c.uploadKey} style={{ width: 70 }} /></td>
                      <td><input value={c.draft.openTo} onChange={(e) => setCv(i, "openTo", e.target.value)} placeholder="Pakistan, abroad, remote" disabled={!c.uploadKey} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="note">{IMPORT.note}</p>
            <div className="row">
              <button type="button" className="z" onClick={saveCvs} disabled={!!busy || !cvs.some((c) => c.uploadKey)}>{busy === "save" ? "Saving…" : IMPORT.save}</button>
              <button type="button" className="g" onClick={() => setCvs([])} disabled={!!busy}>Clear</button>
            </div>
          </>
        ) : null}
      </section>
    </>
  );
}
