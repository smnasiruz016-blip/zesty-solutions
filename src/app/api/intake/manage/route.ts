// RR-432 · public: the candidate's private link. {token, action: "view"} shows what we hold (no CV content); {token, action:
// "delete"} deletes the application and its CV at once. Rate-limited per IP; a wrong token learns nothing.
import { answer, guarded, jsonBody } from "@/lib/intake/http";
import { deleteByToken, viewByToken } from "@/lib/intake/manage";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return guarded("manage", req, async () => {
    const body = await jsonBody(req);
    if (body?.action === "delete") return answer({ ok: true, deleted: await deleteByToken(body.token) });
    const a = await viewByToken(body?.token);
    return a ? answer({ ok: true, application: a }) : answer({ ok: false, error: "We hold no application for this link. It may already be deleted." }, 404);
  });
}
