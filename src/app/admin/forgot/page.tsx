// PUBLIC (by design): "Forgot password?". It emails a one-time reset link to the account's own address (reset emails are
// the only email the system sends) and records the request for the owner's Team page. The reply is the same whether or not
// the account exists; limited per IP and per account.
import Link from "next/link";
import { requestPasswordReset } from "../_actions/public-auth";
import { FORGOT_SENT } from "@/lib/auth/reset";
import { one, type SP } from "../_ui";

export default async function ForgotPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  return (
    <div className="center">
      <div className="panel">
        <h1>Forgot your password?</h1>
        {one(sp.sent) === "1" ? (
          <p className="msg" role="status">{FORGOT_SENT}</p>
        ) : (
          <>
            <p className="muted" style={{ margin: 0 }}>Type the email you sign in with. We will email you a one-time link to choose a new password.</p>
            <form action={requestPasswordReset} className="panel" style={{ border: 0, padding: 0 }}>
              <label>Email<input type="email" name="email" autoComplete="username" required maxLength={200} /></label>
              <button className="z" type="submit">Ask for a reset link</button>
            </form>
          </>
        )}
        <p style={{ margin: 0 }}><Link href="/admin/login">Back to sign-in</Link></p>
      </div>
    </div>
  );
}
