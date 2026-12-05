// The companies Saniha follows (spec §4.1): add by pasting a careers link (the provider and board are recognised), or import a
// CSV. Each company shows its health line (§4.6): a broken board reads as BROKEN, never as "0 jobs".
import Link from "next/link";
import type { Prisma, SalesStatus } from "@prisma/client";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { ATS_LABEL } from "@/lib/radar/adapters";
import { openWhere } from "@/lib/radar/open";
import { addCompanyAction, fetchNowAll, fetchNowCompany, importCsvAction } from "../_actions/radar";
import { AdminShell, Flash, Health, one, STATUS_LABEL, type SP } from "../_ui";

const STATUSES = ["PROSPECT", "CONTACTED", "CLIENT", "NOT_NOW"] as const;

export default async function Companies({ searchParams }: { searchParams: SP }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const status = one(sp.status) as SalesStatus | "";
  const health = one(sp.health);
  const where: Prisma.CompanyWhereInput = {
    ...(status && STATUSES.includes(status as never) ? { status } : {}),
    ...(health === "broken" ? { lastFetchHealth: "BROKEN" } : health === "empty" ? { lastFetchHealth: "EMPTY" } : {}),
  };
  const companies = await prisma.company.findMany({
    where,
    orderBy: [{ lastFetchHealth: "desc" }, { name: "asc" }], // BROKEN first, then EMPTY, OK, NEVER (enum order)
    take: 1000,
    include: { _count: { select: { openings: { where: openWhere(new Date()) } } } }, // RR-435: open = src/lib/radar/open.ts
  });
  return (
    <AdminShell name={me.name} active="/admin/companies">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>Companies</h1>
        <form action={fetchNowAll}><input type="hidden" name="from" value="/admin/companies" /><button className="z" type="submit">Fetch now (all due)</button></form>
      </div>
      <Flash msg={one(sp.msg).slice(0, 900)} />
      <div className="grid2">
        <form action={addCompanyAction} className="panel">
          <h2>Add a company</h2>
          <label>Company name<input type="text" name="name" required maxLength={200} /></label>
          <label>Careers page link<input type="text" name="careersUrl" placeholder="e.g. https://jobs.lever.co/acme" maxLength={1000} /></label>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>Recognised: Greenhouse, Lever (and Lever EU), Ashby, Workable, SmartRecruiters. Any other link keeps the company for manual leads.</p>
          <div className="grid2">
            <label>Country<input type="text" name="country" maxLength={80} /></label>
            <label>Tags (comma-separated)<input type="text" name="tags" /></label>
          </div>
          <label>Notes<textarea name="notes" maxLength={5000} style={{ minHeight: 70 }} /></label>
          <button className="z" type="submit">Add company</button>
        </form>
        <form action={importCsvAction} className="panel">
          <h2>Import a CSV</h2>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            Header row with: <code>name, careers_url, country, tags, status, notes</code> (tags separated by «;», status one of prospect, contacted, client, not now). Up to 500 rows.
            Company facts only: a file with email, phone or contact-person columns is refused — the radar stores no personal data.
          </p>
          <input type="file" name="file" accept=".csv,text/csv" required />
          <button type="submit">Import</button>
        </form>
      </div>
      <div className="row">
        <span className="muted">Show:</span>
        <Link className="b g" href="/admin/companies">All</Link>
        <Link className="b g" href="/admin/companies?health=broken">Broken boards</Link>
        <Link className="b g" href="/admin/companies?health=empty">Empty boards</Link>
        {STATUSES.map((s) => <Link key={s} className="b g" href={`/admin/companies?status=${s}`}>{STATUS_LABEL[s]}</Link>)}
      </div>
      <table>
        <thead><tr><th>Company</th><th>Board</th><th>Health</th><th>Open</th><th></th></tr></thead>
        <tbody>
          {companies.map((c) => (
            <tr key={c.id} data-company={c.id}>
              <td><Link href={`/admin/companies/${c.id}`}><strong>{c.name}</strong></Link><div className="row" style={{ gap: 4, marginTop: 4 }}><span className="chip">{STATUS_LABEL[c.status]}</span>{c.country ? <span className="chip">{c.country}</span> : null}{!c.active ? <span className="chip">paused</span> : null}{c.tags.map((t) => <span key={t} className="chip">{t}</span>)}</div></td>
              <td style={{ fontSize: 13 }}>{ATS_LABEL[c.ats]}{c.boardToken ? <div className="muted">{c.boardToken}</div> : null}</td>
              <td><Health c={c} /></td>
              <td>{c._count.openings}</td>
              <td>{c.ats !== "MANUAL" ? <form action={fetchNowCompany}><input type="hidden" name="companyId" value={c.id} /><input type="hidden" name="from" value="/admin/companies" /><button className="g" type="submit">Fetch now</button></form> : null}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {companies.length === 0 ? <p className="panel muted">No companies yet. Paste a careers link above, or import a CSV.</p> : null}
    </AdminShell>
  );
}
