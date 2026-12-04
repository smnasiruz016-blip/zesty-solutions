// RR-432 · the shared door of the public form routes (src/app/api/intake/*): the per-IP rate limit first, a small JSON body, and
// one generic answer on an unexpected error (logged by name and code only — never the request).
import { NextResponse } from "next/server";
import { logFailure } from "./log";
import { clientIp, overLimit, type Route } from "./rate-limit";

export const NO_STORE = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };
export const answer = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });
export const TOO_MANY = "Too many tries from this connection. Please wait an hour and try again, or email hiring@thezestysolutions.com.";

export async function guarded(route: Route, req: Request, handle: () => Promise<Response>): Promise<Response> {
  try {
    if (!process.env.DATABASE_URL) return answer({ ok: false, error: "The form is not available right now. Please email hiring@thezestysolutions.com." }, 503);
    if (await overLimit(route, clientIp(req.headers))) return answer({ ok: false, error: TOO_MANY }, 429);
    return await handle();
  } catch (e) {
    logFailure(route, e);
    return answer({ ok: false, error: "Something went wrong on our side. Please try again in a minute." }, 500);
  }
}

/** a JSON object body of at most 64 KB, or null */
export async function jsonBody(req: Request): Promise<Record<string, unknown> | null> {
  const raw = await req.text();
  if (raw.length > 64 * 1024) return null;
  try {
    const v: unknown = JSON.parse(raw);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
