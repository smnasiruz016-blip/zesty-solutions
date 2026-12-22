// A quick first check only: a request to the admin without the session cookie is turned away before any page code runs.
// It does NOT decide who is signed in — every admin page, action and API route still calls requireAdmin()/requireAdminApi(),
// which check the session in the database (src/lib/auth/session.ts).
import { NextResponse, type NextRequest } from "next/server";

const COOKIE = "zesty_admin";
const OPEN = ["/admin/login", "/admin/invite/", "/admin/reset", "/admin/forgot"];

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (OPEN.some((p) => pathname === p || pathname.startsWith(p))) return NextResponse.next();
  if (req.cookies.get(COOKIE)?.value) return NextResponse.next();
  if (pathname.startsWith("/api/admin")) return NextResponse.json({ error: "sign in required" }, { status: 401 });
  const to = req.nextUrl.clone();
  to.pathname = "/admin/login";
  to.search = "";
  return NextResponse.redirect(to);
}

export const config = { matcher: ["/admin/:path*", "/api/admin/:path*"] };
