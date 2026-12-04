// RR-432 · public: the candidate form "Apply / Send your CV". Rate-limited per IP; honeypot, required consent and file content are
// checked in submitApplication(). Answers the private manage-link secret ONCE.
import { answer, guarded, jsonBody } from "@/lib/intake/http";
import { submitApplication } from "@/lib/intake/submit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return guarded("apply", req, async () => {
    const body = await jsonBody(req);
    if (!body) return answer({ ok: false, error: "Bad request." }, 400);
    const r = await submitApplication(body);
    return r.ok ? answer({ ok: true, manageToken: r.manageToken }) : answer({ ok: false, error: r.error, field: r.field }, r.status);
  });
}
