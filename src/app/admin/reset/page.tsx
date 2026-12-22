// PUBLIC (by design, but it does nothing without a valid one-time reset token): an existing staff member chooses her own
// new password. The token is in the link after "#" and is checked only when the form is sent (src/lib/auth/reset.ts).
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { ResetForm } from "./ResetForm";

export default function ResetPage() {
  return (
    <div className="center">
      <div className="panel">
        <h1>Choose a new password</h1>
        <p className="muted" style={{ margin: 0 }}>Use at least {MIN_PASSWORD_LENGTH} characters. When it is saved, you are signed out everywhere and sign in again with the new password.</p>
        <ResetForm minLength={MIN_PASSWORD_LENGTH} />
      </div>
    </div>
  );
}
