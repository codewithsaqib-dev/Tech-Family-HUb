import { NextResponse, type NextRequest } from "next/server";
import {
  canAccess,
  GUEST_ONLY_PATHS,
  homeForRole,
  isRole,
  PROTECTED_PREFIXES,
} from "@/lib/auth";
import { SESSION_COOKIE } from "@/lib/constants";

/**
 * Page-level routing guard. The session cookie only carries the role as a hint:
 * the API checks the httpOnly JWT on every request, so a forged cookie shows an
 * empty shell at most, never data.
 */
export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const role = req.cookies.get(SESSION_COOKIE)?.value;
  const signedIn = isRole(role);

  const isProtected = PROTECTED_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
  if (isProtected) {
    if (!signedIn) {
      const url = req.nextUrl.clone();
      url.pathname = "/login";
      url.search = `?next=${encodeURIComponent(pathname + search)}`;
      return NextResponse.redirect(url);
    }
    if (!canAccess(pathname, role)) {
      return NextResponse.redirect(new URL(homeForRole(role), req.url));
    }
    return NextResponse.next();
  }

  if (
    signedIn &&
    (GUEST_ONLY_PATHS as ReadonlyArray<string>).includes(pathname)
  ) {
    return NextResponse.redirect(new URL(homeForRole(role), req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/admin/:path*",
    "/login",
    "/register",
    "/forgot-password",
    "/join",
  ],
};
