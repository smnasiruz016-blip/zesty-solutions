"use server";
// Staff actions on the radar. Each one starts with requireAdmin() (checked by scripts/gates/admin-auth-gate.mts).
import type { SalesStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createReset, emailResetLink, RESET_LINK_COOKIE } from "@/lib/auth/reset";
import { requireAdmin, requireOwner } from "@/lib/auth/session";
import { hashToken, newToken } from "@/lib/auth/tokens";
import { clientContactProblem, publishProblem } from "@/lib/job-publish";
import { prisma } from "@/lib/prisma";
import { addCompany, importCompaniesCsv } from "@/lib/radar/companies";
import { detectBoard } from "@/lib/radar/detect";
import { runRadar } from "@/lib/radar/run";
import { setItKeywords } from "@/lib/radar/settings";

const back = (path: string, msg: string): never => redirect(`${path}${path.includes("?") ? "&" : "?"}msg=${encodeURIComponent(msg)}`);
const s = (f: FormData, k: string, max = 500) => String(f.get(k) ?? "").trim().slice(0, max);
const STATUSES: SalesStatus[] = ["PROSPECT", "CONTACTED", "CLIENT", "NOT_NOW"];
const today = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" });
const withNote = (notes: string, line: string) => (notes ? `${notes.trimEnd()}\n${line}` : line).slice(-20_000);

// ── fetching ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

export async function fetchNowAll(formData: FormData) {
  await requireAdmin();
  const from = s(formData, "from") || "/admin";
  const r = await runRadar({ trigger: "MANUAL" });
  if (r.refused) back(from, r.refused);
  const ok = r.outcomes.filter((o) => o.health !== "BROKEN").length;
  const broken = r.outcomes.length - ok;
  const fresh = r.outcomes.reduce((a, o) => a + o.newOpenings, 0);
  revalidatePath("/admin", "layout");
  back(from, `Fetched ${r.outcomes.length} boards: ${ok} worked, ${broken} broken, ${fresh} new openings.${r.skipped ? ` ${r.skipped} left for the next run.` : ""}`);
}

export async function fetchNowCompany(formData: FormData) {
  await requireAdmin();
  const id = s(formData, "companyId", 60);
  const from = s(formData, "from") || `/admin/companies/${id}`;
  const r = await runRadar({ trigger: "MANUAL", companyIds: [id] });
  if (r.refused) back(from, r.refused);
  const o = r.outcomes[0];
  revalidatePath("/admin", "layout");
  back(from, o ? `${o.name}: ${o.health === "BROKEN" ? "BROKEN — " : ""}${o.detail}` : "Nothing fetched.");
}

// ── companies ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

export async function addCompanyAction(formData: FormData) {
  await requireAdmin();
  const r = await addCompany({
    name: s(formData, "name", 200),
    careersUrl: s(formData, "careersUrl", 1000) || null,
    country: s(formData, "country", 80) || null,
    tags: s(formData, "tags").split(/[;,]/).map((t) => t.trim()).filter(Boolean),
    status: null,
    notes: s(formData, "notes", 5000),
  });
  if (!r.ok) back("/admin/companies", r.error);
  revalidatePath("/admin/companies");
  back("/admin/companies", `Added. ${r.ok ? r.note : ""}`);
}

export async function importCsvAction(formData: FormData) {
  await requireAdmin();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) back("/admin/companies", "Choose a CSV file first.");
  const f = file as File;
  if (f.size > 1_000_000) back("/admin/companies", "The file is larger than 1 MB.");
  const res = await importCompaniesCsv(await f.text());
  revalidatePath("/admin/companies");
  const parts = [`Imported ${res.added} companies (${res.manual} without a readable board, kept for manual leads).`];
  if (res.skipped.length) parts.push(`Skipped ${res.skipped.length}: ${res.skipped.slice(0, 5).join("; ")}${res.skipped.length > 5 ? " …" : ""}`);
  if (res.warnings.length) parts.push(`Notes: ${res.warnings.slice(0, 5).join("; ")}`);
  back("/admin/companies", parts.join(" "));
}

export async function updateCompanyAction(formData: FormData) {
  await requireAdmin();
  const id = s(formData, "companyId", 60);
  const c = await prisma.company.findUnique({ where: { id } });
  if (!c) back("/admin/companies", "That company no longer exists.");
  const status = s(formData, "status") as SalesStatus;
  const url = s(formData, "careersUrl", 1000) || null;
  const data: Parameters<typeof prisma.company.update>[0]["data"] = {
    name: s(formData, "name", 200) || c!.name,
    country: s(formData, "country", 80) || null,
    tags: s(formData, "tags").split(/[;,]/).map((t) => t.trim()).filter(Boolean).slice(0, 20),
    status: STATUSES.includes(status) ? status : c!.status,
    notes: String(formData.get("notes") ?? "").slice(0, 20_000),
    active: formData.get("active") === "on",
  };
  if (data.status === "CONTACTED" && c!.status !== "CONTACTED") data.contactedAt = new Date(); // RR-434: "Follow up" after 5 days
  let msg = "Saved.";
  if (url !== c!.careersUrl) {
    const d = url ? detectBoard(url) : null;
    const ats = d?.ats ?? "MANUAL";
    const boardToken = d?.ats ? d.token : null;
    if (boardToken) {
      const dup = await prisma.company.findFirst({ where: { ats, boardToken, id: { not: id } }, select: { name: true } });
      if (dup) back(`/admin/companies/${id}`, `That board is already on the list (${dup.name}).`);
    }
    Object.assign(data, { careersUrl: url, ats, boardToken, lastFetchHealth: "NEVER", lastFetchDetail: null, consecutiveFailures: 0, nextFetchAfter: null, baselineDoneAt: null });
    msg = d?.ats ? `Saved. New board recognised: ${ats} «${boardToken}».` : `Saved. ${d && !d.ats ? d.reason : "No careers link"} — kept for manual leads.`;
  }
  await prisma.company.update({ where: { id }, data });
  revalidatePath("/admin", "layout");
  back(`/admin/companies/${id}`, msg);
}

export async function deleteCompanyAction(formData: FormData) {
  await requireAdmin();
  const id = s(formData, "companyId", 60);
  if (s(formData, "confirm") !== "DELETE") back(`/admin/companies/${id}`, "Type DELETE to remove the company and its openings.");
  await prisma.company.delete({ where: { id } }).catch(() => null);
  revalidatePath("/admin", "layout");
  back("/admin/companies", "Company removed, with its openings.");
}

// ── the two buttons on an opening (spec §4.5) ─────────────────────────────────────────────────────────────────────────────

/** "Contact company": the company becomes contacted (a client stays a client) and a dated note is added. */
export async function contactCompanyAction(formData: FormData) {
  const me = await requireAdmin();
  const openingId = s(formData, "openingId", 60);
  const from = s(formData, "from") || "/admin/radar";
  const o = await prisma.opening.findUnique({ where: { id: openingId }, include: { company: true } });
  if (!o) back(from, "That opening no longer exists.");
  const c = o!.company;
  await prisma.company.update({
    where: { id: c.id },
    data: { status: c.status === "CLIENT" ? "CLIENT" : "CONTACTED", ...(c.status === "CLIENT" ? {} : { contactedAt: new Date() }), notes: withNote(c.notes, `${today()} — contacted about «${o!.title}» (${me.name})`) },
  });
  revalidatePath("/admin", "layout");
  back(from, `${c.name} marked as contacted, with a dated note.`);
}

/** "Employer confirmed": a DRAFT job for the Zesty site. It never goes public by itself — staff review and publish it. */
export async function employerConfirmedAction(formData: FormData) {
  const me = await requireAdmin();
  const openingId = s(formData, "openingId", 60);
  const o = await prisma.opening.findUnique({ where: { id: openingId }, include: { company: true } });
  if (!o) back("/admin/radar", "That opening no longer exists.");
  const existing = await prisma.job.findFirst({ where: { openingId }, select: { id: true } });
  if (existing) redirect(`/admin/jobs/${existing.id}?msg=${encodeURIComponent("A draft already exists for this opening.")}`);
  const job = await prisma.job.create({
    data: {
      companyId: o!.companyId,
      openingId,
      status: "DRAFT",
      title: o!.title,
      employer: "[Employer]",
      location: o!.location ?? o!.company.country ?? "",
      workMode: o!.remote ? "Remote" : "On-site",
      description: "",
    },
  });
  await prisma.company.update({ where: { id: o!.companyId }, data: { notes: withNote(o!.company.notes, `${today()} — employer confirmed «${o!.title}»; draft job made (${me.name})`) } });
  revalidatePath("/admin", "layout");
  redirect(`/admin/jobs/${job.id}?msg=${encodeURIComponent("Draft made. It is NOT public: check it, add a closing date, then publish.")}`);
}

// ── manual leads (spec §3: what Saniha saw herself — LinkedIn by hand, a newspaper, a phone call) ─────────────────────────

export async function addLeadAction(formData: FormData) {
  await requireAdmin();
  let companyId = s(formData, "companyId", 60);
  const newName = s(formData, "companyName", 200);
  const title = s(formData, "title", 300);
  if (!title) back("/admin/leads", "A job title is needed.");
  if (!companyId) {
    if (!newName) back("/admin/leads", "Pick a company or type a new company name.");
    const found = await prisma.company.findFirst({ where: { name: { equals: newName, mode: "insensitive" } }, select: { id: true } });
    companyId = found?.id ?? (await prisma.company.create({ data: { name: newName, ats: "MANUAL", country: s(formData, "country", 80) || null } })).id;
  }
  const url = s(formData, "url", 1000);
  await prisma.opening.create({
    data: {
      companyId,
      source: "MANUAL",
      externalId: `manual-${newToken().slice(0, 16)}`,
      title,
      location: s(formData, "location", 300) || null,
      country: s(formData, "country", 80) || null,
      remote: formData.get("remote") === "on",
      url: /^https?:\/\//i.test(url) ? url : null,
      sourceNote: s(formData, "sourceNote", 300) || null,
      summary: s(formData, "summary", 280) || null,
    },
  });
  revalidatePath("/admin", "layout");
  back("/admin/leads", "Lead added. It shows in «New today».");
}

export async function closeLeadAction(formData: FormData) {
  await requireAdmin();
  const id = s(formData, "openingId", 60);
  await prisma.opening.updateMany({ where: { id, source: "MANUAL", closedAt: null }, data: { closedAt: new Date() } });
  revalidatePath("/admin", "layout");
  back("/admin/leads", "Lead closed.");
}

// ── settings ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

export async function saveKeywordsAction(formData: FormData) {
  await requireAdmin();
  const list = await setItKeywords(String(formData.get("keywords") ?? ""));
  revalidatePath("/admin", "layout");
  back("/admin/settings", `Saved ${list.length} IT keywords.`);
}

// ── jobs (drafts → published, always with a closing date) ─────────────────────────────────────────────────────────────────

function readJob(formData: FormData) {
  const closing = s(formData, "closingDate", 20);
  const d = /^\d{4}-\d{2}-\d{2}$/.test(closing) ? new Date(`${closing}T00:00:00Z`) : null;
  return {
    title: s(formData, "title", 300),
    employer: s(formData, "employer", 200) || "[Employer]",
    location: s(formData, "location", 300),
    workMode: s(formData, "workMode", 40) || "On-site",
    skills: s(formData, "skills").split(/[;,]/).map((t) => t.trim()).filter(Boolean).slice(0, 8),
    description: String(formData.get("description") ?? "").slice(0, 10_000),
    closingDate: d && !Number.isNaN(d.getTime()) ? d : null,
  };
}

export async function saveJobAction(formData: FormData) {
  await requireAdmin();
  const id = s(formData, "jobId", 60);
  const data = readJob(formData);
  if (!data.title) back(`/admin/jobs/${id}`, "A title is needed.");
  // RR-436 fix: a «Zesty's client» job never carries the client's email or an outside link — refused, nothing saved
  const contact = clientContactProblem(data);
  if (contact) back(`/admin/jobs/${id}`, contact);
  await prisma.job.update({ where: { id }, data });
  revalidatePath("/", "layout");
  back(`/admin/jobs/${id}`, "Saved.");
}

export async function publishJobAction(formData: FormData) {
  await requireAdmin();
  const id = s(formData, "jobId", 60);
  const data = readJob(formData);
  // RR-432a: the one publish rule (src/lib/job-publish.ts) — a job without a closing date is refused and nothing is saved
  const problem = publishProblem(data, formData.get("employerConfirmed") === "on");
  if (problem) back(`/admin/jobs/${id}`, problem);
  await prisma.job.update({ where: { id }, data: { ...data, status: "PUBLISHED", publishedAt: new Date() } });
  revalidatePath("/", "layout");
  back(`/admin/jobs/${id}`, "Published: it is on the public site until its closing date.");
}

export async function unpublishJobAction(formData: FormData) {
  await requireAdmin();
  const id = s(formData, "jobId", 60);
  const to = s(formData, "to") === "CLOSED" ? "CLOSED" : "DRAFT";
  await prisma.job.update({ where: { id }, data: { status: to } });
  revalidatePath("/", "layout");
  back(`/admin/jobs/${id}`, to === "CLOSED" ? "Closed: off the public site." : "Back to draft: off the public site.");
}

// ── team (owner only): invited accounts, never a public sign-up ───────────────────────────────────────────────────────────

export async function createInviteAction(formData: FormData) {
  const me = await requireOwner();
  const email = s(formData, "email", 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) back("/admin/team", "Type a valid email address.");
  if (await prisma.adminUser.findUnique({ where: { email } })) back("/admin/team", "That person already has an account.");
  const token = newToken();
  await prisma.adminInvite.create({ data: { email, role: "STAFF", tokenHash: hashToken(token), invitedById: me.id, expiresAt: new Date(Date.now() + 72 * 3_600_000) } });
  revalidatePath("/admin/team");
  // shown once on the next page (no email is sent): the owner passes the link on personally
  redirect(`/admin/team?invite=${encodeURIComponent(token)}`);
}

export async function revokeInviteAction(formData: FormData) {
  await requireOwner();
  await prisma.adminInvite.deleteMany({ where: { id: s(formData, "inviteId", 60), usedAt: null } });
  revalidatePath("/admin/team");
  back("/admin/team", "Invite withdrawn.");
}

/** Owner only: a one-time reset link for an existing staff account. The token travels to the Team page in a short-lived
 *  httpOnly cookie (never in a URL), and the link itself carries it after "#". The owner never sees or sets the password. */
export async function createResetAction(formData: FormData) {
  const me = await requireOwner();
  const r = await createReset(me, s(formData, "userId", 60));
  if (!r.ok) back("/admin/team", r.error);
  if (r.ok) {
    // also emailed to the person (reset emails only); the owner still sees the link as a fallback
    const emailed = await emailResetLink(r.email, r.name, r.token);
    (await cookies()).set(RESET_LINK_COOKIE, `${r.token}.${emailed ? 1 : 0}.${encodeURIComponent(r.name)}`, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/admin/team", maxAge: 120 });
  }
  revalidatePath("/admin/team");
  redirect("/admin/team");
}

export async function setUserDisabledAction(formData: FormData) {
  const me = await requireOwner();
  const id = s(formData, "userId", 60);
  if (id === me.id) back("/admin/team", "You cannot disable your own account.");
  const disable = s(formData, "disable") === "1";
  await prisma.adminUser.update({ where: { id }, data: { disabledAt: disable ? new Date() : null } });
  if (disable) await prisma.adminSession.deleteMany({ where: { userId: id } });
  revalidatePath("/admin/team");
  back("/admin/team", disable ? "Account disabled and signed out." : "Account enabled.");
}
