// RR-432 · one application: the details, the CV download (signed-in staff only), status and notes, the ready-made replies, and delete.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { REPLIES, STATUSES, statusLabel } from "@/lib/forms-text";
import { prisma } from "@/lib/prisma";
import { deleteApplication, updateApplication } from "../../_actions/intake";
import { CopyReply } from "../../_copy";
import { AdminShell, Flash, one, pkt, pktDay, type SP } from "../../_ui";

export default async function ApplicationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const me = await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const a = await prisma.application.findUnique({ where: { id }, include: { file: { select: { id: true, kind: true, size: true, name: true } } } });
  if (!a) notFound();
  const facts: [string, string][] = [
    ["Phone / WhatsApp", a.phone], ["Email", a.email ?? "—"], ["Lives in", a.location], ["Category", a.category], ["Years of experience", a.experience],
    ["Open to", a.openTo.join(", ")], ["Expected salary", a.expectedSalary ?? "—"], ["Job", a.jobTitle ?? "General CV (no job)"],
    ["Sent", pkt(a.createdAt)], ["Deleted automatically on", `${pktDay(a.expiresAt)}${a.talentPool ? " (talent pool, 12 months)" : " (6 months)"}`],
    ["Fields read from the CV", a.readFromCv ? "yes, then checked by the candidate" : "no"],
  ];
  return (
    <AdminShell name={me.name} active="/admin/applications">
      <p style={{ margin: 0 }}><Link href="/admin/applications">← Applications</Link></p>
      <h1>{a.fullName}</h1>
      <Flash msg={one(sp.msg).slice(0, 300)} />
      <div className="panel">
        <table><tbody>{facts.map(([k, v]) => <tr key={k}><th style={{ width: 240 }}>{k}</th><td>{v}</td></tr>)}</tbody></table>
        {a.file ? <p style={{ margin: 0 }}><a className="b z" href={`/api/admin/files/${a.file.id}`} data-cv-download="">Download CV ({a.file.kind}, {Math.max(1, Math.round(a.file.size / 1024))} KB)</a></p> : <p className="muted">No CV file.</p>}
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>Share the CV with an employer only after asking the candidate (privacy notice).</p>
      </div>
      <form action={updateApplication} className="panel">
        <input type="hidden" name="id" value={a.id} />
        <label>Status<select name="status" defaultValue={a.status}>{STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s, "application")}</option>)}</select></label>
        <label>Notes<textarea name="notes" defaultValue={a.notes} maxLength={20_000} /></label>
        <button className="z" type="submit">Save</button>
      </form>
      <h2>Ready-made replies</h2>
      <p className="muted" style={{ margin: 0 }}>Copy one into WhatsApp or your email and fill in the [brackets]. The site sends nothing.</p>
      {REPLIES.filter((r) => r.for === "application").map((r) => <CopyReply key={r.label} label={r.label} text={r.text} />)}
      <form action={deleteApplication} className="panel">
        <input type="hidden" name="id" value={a.id} />
        <h2>Delete this candidate</h2>
        <p className="muted" style={{ margin: 0 }}>Deletes the application and the CV at once. It cannot be undone.</p>
        <label className="inline"><input type="checkbox" name="confirm" value="yes" /> Yes, delete</label>
        <button className="danger" type="submit">Delete candidate and CV</button>
      </form>
    </AdminShell>
  );
}
