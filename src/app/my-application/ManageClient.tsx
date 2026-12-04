"use client";
// RR-432 · reads the secret from the address after "#", shows what we hold (no CV content), and deletes the application and its CV
// at once ("Delete my data").
import { useEffect, useState } from "react";
import { postJson } from "@/lib/intake/client-upload";
import { NAMES } from "@/lib/forms-text";
import { CONTACT_EMAIL } from "@/lib/site";

type Held = { fullName: string; jobTitle: string | null; createdAt: string; expiresAt: string; hasCv: boolean };
const day = (s: string) => new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Karachi" });

export function ManageClient() {
  const [token, setToken] = useState<string | null>(null);
  const [state, setState] = useState<"start" | "loading" | "found" | "none" | "deleted" | "error">("start");
  const [held, setHeld] = useState<Held | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const t = window.location.hash.replace(/^#/, "");
    if (!t) return;
    setToken(t);
    setState("loading");
    postJson<{ application?: Held }>("/api/intake/manage", { token: t, action: "view" }).then((r) => {
      if (r.data.ok && r.data.application) { setHeld(r.data.application); setState("found"); }
      else if (r.status === 404) setState("none");
      else { setError(r.data.error ?? "Something went wrong. Please try again."); setState("error"); }
    });
  }, []);

  async function del() {
    if (!token) return;
    setState("loading");
    const r = await postJson<{ deleted?: boolean }>("/api/intake/manage", { token, action: "delete" });
    if (r.data.ok) { setHeld(null); setState(r.data.deleted ? "deleted" : "none"); }
    else { setError(r.data.error ?? "Something went wrong. Please try again."); setState("error"); }
  }

  const email = <a href={`mailto:${CONTACT_EMAIL}?subject=My%20data`}>{CONTACT_EMAIL}</a>;
  return (
    <div className="card zf" data-manage-state={state}>
      {state === "start" ? <p className="zf-sub">Open the private link you saved when you applied. Without it, email {email} with the subject &quot;My data&quot;, and we will do it within 30 days.</p> : null}
      {state === "loading" ? <p className="zf-hint" role="status">One moment…</p> : null}
      {state === "found" && held ? (
        <>
          <p className="zf-sub">We hold the application of <strong>{held.fullName}</strong>{held.jobTitle ? <> for <strong>{held.jobTitle}</strong></> : null}, sent on {day(held.createdAt)}{held.hasCv ? ", with your CV" : ""}. It will be deleted automatically on {day(held.expiresAt)}.</p>
          <div className="zf-row"><button type="button" className="btn btn-zest" onClick={del} data-delete-my-data="">{NAMES.deleteMyData}</button></div>
          <p className="zf-hint">This deletes your application and your CV at once. It cannot be undone.</p>
        </>
      ) : null}
      {state === "deleted" ? <p className="zf-ok" role="status" data-deleted="">Your application and your CV are deleted. We no longer hold them.</p> : null}
      {state === "none" ? <p className="zf-sub">We hold no application for this link. It may already be deleted. If you think we still hold your data, email {email} with the subject &quot;My data&quot;.</p> : null}
      {state === "error" ? <p className="zf-err" role="alert">{error}</p> : null}
    </div>
  );
}
