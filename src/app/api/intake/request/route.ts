// RR-432 · public: the company form "Request talent". Rate-limited per IP; honeypot, required consent and file content are checked
// in submitRequest(). Each request becomes a lead in the admin with the status "New request".
import { answer, guarded, jsonBody } from "@/lib/intake/http";
import { submitRequest } from "@/lib/intake/submit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return guarded("request", req, async () => {
    const body = await jsonBody(req);
    if (!body) return answer({ ok: false, error: "Bad request." }, 400);
    const r = await submitRequest(body);
    return r.ok ? answer({ ok: true }) : answer({ ok: false, error: r.error, field: r.field }, r.status);
  });
}
