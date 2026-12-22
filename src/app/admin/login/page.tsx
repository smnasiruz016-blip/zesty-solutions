// PUBLIC (by design): the sign-in form. There is no sign-up: accounts exist only by the owner's script or an invite link.
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/auth/session";
import { login } from "../_actions/public-auth";
import { Flash, one, type SP } from "../_ui";

export default async function LoginPage({ searchParams }: { searchParams: SP }) {
  if (await currentAdmin()) redirect("/admin");
  const sp = await searchParams;
  return (
    <div className="center">
      <div className="panel">
        <h1>Zesty staff sign-in</h1>
        <p className="muted" style={{ margin: 0 }}>For invited The Zesty Solutions staff only. There is no public sign-up.</p>
        <Flash msg={one(sp.msg).slice(0, 200)} error={one(sp.error).slice(0, 200)} />
        <form action={login} className="panel" style={{ border: 0, padding: 0 }}>
          <label>Email<input type="email" name="email" autoComplete="username" required /></label>
          <label>Password<input type="password" name="password" autoComplete="current-password" required /></label>
          <button className="z" type="submit">Sign in</button>
        </form>
        <p style={{ margin: 0 }}><Link href="/admin/forgot">Forgot password?</Link></p>
      </div>
    </div>
  );
}
