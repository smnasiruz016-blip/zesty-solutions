// PUBLIC (by design, but only with a valid one-time invite token): an invited staff member sets a name and password.
import { prisma } from "@/lib/prisma";
import { hashToken } from "@/lib/auth/tokens";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { acceptInvite } from "../../_actions/public-auth";
import { Flash, one, type SP } from "../../_ui";

export default async function InvitePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: SP }) {
  const { token } = await params;
  const sp = await searchParams;
  const inv = token && token.length < 200 ? await prisma.adminInvite.findUnique({ where: { tokenHash: hashToken(token) }, select: { email: true, usedAt: true, expiresAt: true } }) : null;
  const valid = inv && !inv.usedAt && inv.expiresAt > new Date();
  return (
    <div className="center">
      <div className="panel">
        <h1>Join Zesty admin</h1>
        {!valid ? (
          <p className="err">This invite link is not valid any more. Ask the owner for a new one.</p>
        ) : (
          <>
            <p className="muted" style={{ margin: 0 }}>Invited: <strong>{inv.email}</strong>. Choose your password (at least {MIN_PASSWORD_LENGTH} characters).</p>
            <Flash error={one(sp.error).slice(0, 200)} />
            <form action={acceptInvite} className="panel" style={{ border: 0, padding: 0 }}>
              <input type="hidden" name="token" value={token} />
              <label>Your name<input type="text" name="name" required maxLength={120} /></label>
              <label>Password<input type="password" name="password" autoComplete="new-password" required minLength={MIN_PASSWORD_LENGTH} /></label>
              <label>Password again<input type="password" name="password2" autoComplete="new-password" required minLength={MIN_PASSWORD_LENGTH} /></label>
              <button className="z" type="submit">Create my account</button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
