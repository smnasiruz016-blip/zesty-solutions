// Staff accounts: invited only. The owner makes an invite link here and passes it on personally (the system sends no email).
// The link works once, for 72 hours. The first account (the owner) is made with scripts/owner/create-admin.mts.
import { headers } from "next/headers";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/site";
import { createInviteAction, revokeInviteAction, setUserDisabledAction } from "../_actions/radar";
import { AdminShell, Flash, one, pkt, type SP } from "../_ui";

export default async function Team({ searchParams }: { searchParams: SP }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const isOwner = me.role === "OWNER";
  const [users, invites] = await Promise.all([
    prisma.adminUser.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true, email: true, role: true, disabledAt: true, createdAt: true } }),
    isOwner ? prisma.adminInvite.findMany({ where: { usedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" }, select: { id: true, email: true, expiresAt: true } }) : Promise.resolve([]),
  ]);
  const token = isOwner ? one(sp.invite).slice(0, 100) : "";
  const h = await headers();
  const origin = h.get("host") ? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}` : SITE_URL;
  return (
    <AdminShell name={me.name} active="/admin/team">
      <h1>Team</h1>
      <Flash msg={one(sp.msg).slice(0, 300)} />
      {token ? (
        <div className="panel" style={{ borderColor: "#6D28D9" }}>
          <h2>Invite link — shown once</h2>
          <p style={{ margin: 0 }}>Copy it and send it to the person yourself. It works once, for 72 hours. No email is sent by the system.</p>
          <code style={{ wordBreak: "break-all", background: "#F5F3FF", padding: 10, borderRadius: 10 }}>{`${origin}/admin/invite/${token}`}</code>
        </div>
      ) : null}
      <table>
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Since</th><th></th></tr></thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td>{u.name}{u.disabledAt ? <span className="chip" style={{ marginLeft: 6 }}>disabled</span> : null}</td>
              <td>{u.email}</td>
              <td>{u.role === "OWNER" ? "Owner" : "Staff"}</td>
              <td>{pkt(u.createdAt)}</td>
              <td>
                {isOwner && u.id !== me.id ? (
                  <form action={setUserDisabledAction}><input type="hidden" name="userId" value={u.id} /><input type="hidden" name="disable" value={u.disabledAt ? "0" : "1"} /><button className={u.disabledAt ? "g" : "danger"} type="submit">{u.disabledAt ? "Enable" : "Disable"}</button></form>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {isOwner ? (
        <>
          <form action={createInviteAction} className="panel">
            <h2>Invite a staff member</h2>
            <div className="row"><input type="email" name="email" placeholder="their work email" required style={{ minWidth: 280 }} /><button className="z" type="submit">Make invite link</button></div>
          </form>
          {invites.length ? (
            <div className="panel">
              <h2>Open invites</h2>
              {invites.map((i) => (
                <div key={i.id} className="row"><span>{i.email} — until {pkt(i.expiresAt)}</span><form action={revokeInviteAction}><input type="hidden" name="inviteId" value={i.id} /><button className="g" type="submit">Withdraw</button></form></div>
              ))}
            </div>
          ) : null}
        </>
      ) : (
        <p className="muted">Only the owner can invite or disable staff.</p>
      )}
    </AdminShell>
  );
}
