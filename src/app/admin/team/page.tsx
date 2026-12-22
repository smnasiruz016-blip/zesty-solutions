// Staff accounts: invited only. The owner makes an invite link here and passes it on personally (invites are not emailed;
// the only email the system sends is a password-reset link).
// The link works once, for 72 hours. The first account (the owner) is made with scripts/owner/create-admin.mts.
// Password reset (22 Dec 2026): the owner makes a one-time reset link for an existing account (2 hours; src/lib/auth/reset.ts).
// The person chooses her own password; the owner never sees or sets it. Requests from /admin/forgot show here.
import { cookies, headers } from "next/headers";
import { readResetCookie, RESET_HOURS, RESET_LINK_COOKIE, resetLink } from "@/lib/auth/reset";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/site";
import { createInviteAction, createResetAction, revokeInviteAction, setUserDisabledAction } from "../_actions/radar";
import { AdminShell, Flash, one, pkt, type SP } from "../_ui";

export default async function Team({ searchParams }: { searchParams: SP }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const isOwner = me.role === "OWNER";
  const [users, openResets, invites] = await Promise.all([
    prisma.adminUser.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true, email: true, role: true, disabledAt: true, createdAt: true, resetRequestedAt: true } }),
    isOwner ? prisma.adminPasswordReset.findMany({ where: { usedAt: null, expiresAt: { gt: new Date() } }, select: { userId: true, expiresAt: true } }) : Promise.resolve([]),
    isOwner ? prisma.adminInvite.findMany({ where: { usedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" }, select: { id: true, email: true, expiresAt: true } }) : Promise.resolve([]),
  ]);
  const token = isOwner ? one(sp.invite).slice(0, 100) : "";
  const fresh = isOwner ? readResetCookie((await cookies()).get(RESET_LINK_COOKIE)?.value) : null;
  const resetUntil = new Map(openResets.map((r) => [r.userId, r.expiresAt]));
  const h = await headers();
  const origin = h.get("host") ? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}` : SITE_URL;
  return (
    <AdminShell name={me.name} active="/admin/team">
      <h1>Team</h1>
      <Flash msg={one(sp.msg).slice(0, 300)} />
      {token ? (
        <div className="panel" style={{ borderColor: "#6D28D9" }}>
          <h2>Invite link — shown once</h2>
          <p style={{ margin: 0 }}>Copy it and send it to the person yourself. It works once, for 72 hours. Invites are not emailed.</p>
          <code style={{ wordBreak: "break-all", background: "#F5F3FF", padding: 10, borderRadius: 10 }}>{`${origin}/admin/invite/${token}`}</code>
        </div>
      ) : null}
      {fresh ? (
        <div className="panel" style={{ borderColor: "#6D28D9" }} data-reset-link>
          <h2>Password reset link for {fresh.name}</h2>
          <p style={{ margin: 0 }}>{fresh.emailed ? <>We emailed it to {fresh.name}. If it does not arrive, copy it and send it yourself.</> : <>No email went out (email is not set up, or the send failed): copy it and send it to {fresh.name} yourself.</>} It works once, for {RESET_HOURS} hours. They choose their own new password; you never see it. This box disappears in 2 minutes.</p>
          <code style={{ wordBreak: "break-all", background: "#F5F3FF", padding: 10, borderRadius: 10 }}>{resetLink(origin, fresh.token)}</code>
        </div>
      ) : null}
      <table>
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Since</th><th></th></tr></thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td>
                {u.name}{u.disabledAt ? <span className="chip" style={{ marginLeft: 6 }}>disabled</span> : null}
                {isOwner && u.resetRequestedAt ? <span className="chip" style={{ marginLeft: 6 }}>asked for a new password {pkt(u.resetRequestedAt)}</span> : null}
                {resetUntil.has(u.id) ? <span className="chip" style={{ marginLeft: 6 }}>reset link open until {pkt(resetUntil.get(u.id)!)}</span> : null}
              </td>
              <td>{u.email}</td>
              <td>{u.role === "OWNER" ? "Owner" : "Staff"}</td>
              <td>{pkt(u.createdAt)}</td>
              <td>
                {isOwner && u.id !== me.id ? (
                  <form action={setUserDisabledAction}><input type="hidden" name="userId" value={u.id} /><input type="hidden" name="disable" value={u.disabledAt ? "0" : "1"} /><button className={u.disabledAt ? "g" : "danger"} type="submit">{u.disabledAt ? "Enable" : "Disable"}</button></form>
                ) : null}
                {isOwner && u.id !== me.id && !u.disabledAt ? (
                  <form action={createResetAction} style={{ marginTop: 6 }}><input type="hidden" name="userId" value={u.id} /><button className="g" type="submit">Reset password</button></form>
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
        <p className="muted">Only the owner can invite or disable staff, or make a password reset link.</p>
      )}
    </AdminShell>
  );
}
