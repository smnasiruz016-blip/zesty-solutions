"use client";
// The reset token is read from the part of the link after "#", which the browser never sends to the server (so it is in no
// request log), and is posted in the form body. The server checks it; this page shows nothing about the account.
import { useActionState, useSyncExternalStore } from "react";
import { resetPassword } from "../_actions/public-auth";

const listen = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
const readHash = () => window.location.hash.slice(1);

export function ResetForm({ minLength }: { minLength: number }) {
  const token = useSyncExternalStore(listen, readHash, () => "");
  const [state, action, pending] = useActionState<{ error: string } | null, FormData>(resetPassword, null);
  if (!token) return <p className="err">This page needs the full reset link. Open the link the owner sent you, or ask for a new one.</p>;
  return (
    <form action={action} className="panel" style={{ border: 0, padding: 0 }}>
      {state?.error ? <p className="err" role="alert">{state.error}</p> : null}
      <input type="hidden" name="token" value={token} />
      <label>New password<input type="password" name="password" autoComplete="new-password" required minLength={minLength} /></label>
      <label>New password again<input type="password" name="password2" autoComplete="new-password" required minLength={minLength} /></label>
      <button className="z" type="submit" disabled={pending}>Save my new password</button>
    </form>
  );
}
