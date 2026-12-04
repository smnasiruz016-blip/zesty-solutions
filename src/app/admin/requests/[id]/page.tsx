// RR-432 · one employer request: the details, the job-description file (signed-in staff only), status and notes, the reply, delete.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { REPLIES, STATUSES, statusLabel } from "@/lib/forms-text";
import { prisma } from "@/lib/prisma";
import { deleteRequest, updateRequest } from "../../_actions/intake";
import { CopyReply } from "../../_copy";
import { AdminShell, Flash, one, pkt, type SP } from "../../_ui";

export default async function RequestPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const me = await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const r = await prisma.talentRequest.findUnique({ where: { id }, include: { file: { select: { id: true, kind: true, size: true } } } });
  if (!r) notFound();
  const facts: [string, string][] = [
    ["Contact", r.contactName], ["Work email", r.workEmail], ["Phone / WhatsApp", r.phone], ["Company country", r.companyCountry],
    ["Role(s)", r.roles], ["Category", r.category], ["How many people", r.headcount], ["Work type", r.workType], ["Job location", r.jobLocation ?? "—"],
    ["Start date", r.startDate ?? "—"], ["Budget", r.budget ? `${r.budgetCurrency ?? ""} ${r.budget}`.trim() : "—"], ["Heard about us", r.heardFrom ?? "—"],
    ["Sent", pkt(r.createdAt)], ["Last contact", pkt(r.lastContactAt)],
  ];
  return (
    <AdminShell name={me.name} active="/admin/requests">
      <p style={{ margin: 0 }}><Link href="/admin/requests">← Requests</Link></p>
      <h1>{r.companyName}</h1>
      <Flash msg={one(sp.msg).slice(0, 300)} />
      <div className="panel">
        <table><tbody>{facts.map(([k, v]) => <tr key={k}><th style={{ width: 220 }}>{k}</th><td>{v}</td></tr>)}</tbody></table>
        {r.jobDescription ? <div><strong>Job description</strong><p style={{ whiteSpace: "pre-wrap", margin: "6px 0 0" }}>{r.jobDescription}</p></div> : null}
        {r.file ? <p style={{ margin: 0 }}><a className="b z" href={`/api/admin/files/${r.file.id}`}>Download job description ({r.file.kind}, {Math.max(1, Math.round(r.file.size / 1024))} KB)</a></p> : null}
      </div>
      <form action={updateRequest} className="panel">
        <input type="hidden" name="id" value={r.id} />
        <label>Status<select name="status" defaultValue={r.status}>{STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s, "request")}</option>)}</select></label>
        <label>Notes<textarea name="notes" defaultValue={r.notes} maxLength={20_000} /></label>
        <label className="inline"><input type="checkbox" name="contacted" /> We were in contact today (kept up to 2 years after the last contact)</label>
        <button className="z" type="submit">Save</button>
      </form>
      <h2>Ready-made reply</h2>
      {REPLIES.filter((x) => x.for === "request").map((x) => <CopyReply key={x.label} label={x.label} text={x.text} />)}
      <form action={deleteRequest} className="panel">
        <input type="hidden" name="id" value={r.id} />
        <h2>Delete this request</h2>
        <label className="inline"><input type="checkbox" name="confirm" value="yes" /> Yes, delete</label>
        <button className="danger" type="submit">Delete request</button>
      </form>
    </AdminShell>
  );
}
