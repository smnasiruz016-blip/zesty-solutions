// The ONE email the system sends: a password-reset link (owner rule change, 22 Dec 2026: reset emails only, nothing else).
// Sent through Resend's HTTP API with fetch — no email package. Needs RESEND_API_KEY and EMAIL_FROM in the environment;
// without them nothing is sent and the caller falls back to the owner's Team page.
// Never logs the link, the token, the address or the message; a failed send logs only the HTTP status.
// scripts/gates/public-repo-gate.mjs allows email sending in this file only, and only these exports.

export type ResetMail = { from: string; to: string; subject: string; text: string; html: string };
type Transport = (m: ResetMail) => Promise<{ ok: boolean; status: number }>;

let testTransport: Transport | null = null;
/** tests only: capture the mail instead of sending it (null = back to Resend) */
export function setMailTransportForTests(t: Transport | null): void {
  testTransport = t;
}

const resend: Transport = async (m) => {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY ?? ""}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: m.from, to: [m.to], subject: m.subject, text: m.text, html: m.html }),
  });
  return { ok: r.ok, status: r.status };
};

/** true when a reset email can be sent (Resend is set up, or a test captures the mail) */
export function mailReady(): boolean {
  return !!testTransport || (!!process.env.RESEND_API_KEY?.trim() && !!process.env.EMAIL_FROM?.trim());
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Sends the reset link to the person's own address. True when the mail service accepted it. */
export async function sendResetEmail(to: string, name: string, link: string, hours: number): Promise<boolean> {
  if (!mailReady()) return false;
  const t = testTransport ?? resend;
  const first = name.trim().split(/\s+/)[0] || "there";
  const text = [
    `Hello ${first},`,
    "",
    "Someone asked for a new password for your Zesty Solutions admin account.",
    `Open this link to choose your new password. It works once, for ${hours} hours:`,
    "",
    link,
    "",
    "If you did not ask for this, ignore this email: your password stays the same.",
    "",
    "Zesty Solutions",
  ].join("\n");
  const html = `<p>Hello ${esc(first)},</p><p>Someone asked for a new password for your Zesty Solutions admin account.</p><p>Open this link to choose your new password. It works once, for ${hours} hours:</p><p><a href="${esc(link)}">Choose a new password</a></p><p style="color:#555">If you did not ask for this, ignore this email: your password stays the same.</p><p>Zesty Solutions</p>`;
  try {
    const r = await t({ from: process.env.EMAIL_FROM?.trim() ?? "", to, subject: "Your Zesty Solutions password reset link", text, html });
    if (!r.ok) console.error(`reset email not sent (HTTP ${r.status})`);
    return r.ok;
  } catch {
    console.error("reset email not sent (network error)");
    return false;
  }
}
