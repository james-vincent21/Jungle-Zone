import { NextResponse } from "next/server";
import { verifyTokenEdge } from "@/middleware/verifyEdge";
import { getToken } from "next-auth/jwt";
import { normalizeRole, dashboardPathForRole } from "@/app/lib/roleUtils";

export async function middleware(req) {
  const { pathname } = req.nextUrl;

  const cookieToken = req.cookies.get("token")?.value;
  const nextAuthToken = await getToken({
    req,
    secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  });

  let user = null;

  if (cookieToken) {
    try {
      user = await verifyTokenEdge(cookieToken);
    } catch {
      // expired or invalid
    }
  }

  // Both a password-login cookie and a Google session: the newest sign-in wins,
  // so an admin signing in is not held back by an older parent session.
  if (user && nextAuthToken?.role && (nextAuthToken.iat || 0) > (user.iat || 0)) {
    user = null;
  }

  if (!user && nextAuthToken) {
    user = {
      id: nextAuthToken.sub,
      email: nextAuthToken.email,
      role: normalizeRole(nextAuthToken.role || "parent"),
    };
  }

  if (user?.role) {
    user.role = normalizeRole(user.role);
  }

  if (!user?.role && nextAuthToken?.role) {
    user = {
      ...user,
      role: normalizeRole(nextAuthToken.role || "parent"),
    };
  }

  // Allow public access to /babysitters (list page)
  if (pathname === "/babysitters") {
    return NextResponse.next();
  }

  // Cleaning profiles are public; the profile API controls which fields are public.
  if (pathname.startsWith("/babysitters/")) {
    if (!user) return NextResponse.next();
    // Only allow parents to view babysitter profiles
    if (user.role !== "parent") {
      return NextResponse.redirect(new URL("/", req.url));
    }
  }

  // Require login for dashboard routes
  if (pathname.startsWith("/dashboard")) {
    if (!user) {
      return NextResponse.redirect(new URL("/login", req.url));
    }
  }

  if (pathname.startsWith("/dashboard/admin")) {
    if (user?.role !== "admin") {
      return NextResponse.redirect(new URL(dashboardPathForRole(user.role), req.url));
    }
  }

  // Builder / labourer dashboards: only their own role may enter, and they
  // are kept out of the parent / provider dashboards.
  const labourDashboards = { "/dashboard/builder": "builder", "/dashboard/labourer": "labourer" };
  for (const [prefix, role] of Object.entries(labourDashboards)) {
    if (pathname.startsWith(prefix) && user?.role !== role) {
      return NextResponse.redirect(new URL(dashboardPathForRole(user?.role), req.url));
    }
  }
  if (
    ["builder", "labourer"].includes(user?.role) &&
    (pathname.startsWith("/dashboard/parent") || pathname.startsWith("/dashboard/babySitter"))
  ) {
    return NextResponse.redirect(new URL(dashboardPathForRole(user.role), req.url));
  }

  if (pathname.startsWith("/dashboard/parent")) {
    if (user?.role === "babysitter") {
      return NextResponse.redirect(new URL("/dashboard/babySitter", req.url));
    }
    if (user?.role === "admin") {
      return NextResponse.redirect(new URL("/dashboard/admin", req.url));
    }
  }

  if (pathname.startsWith("/dashboard/babySitter")) {
    if (user?.role === "parent") {
      return NextResponse.redirect(new URL("/dashboard/parent", req.url));
    }
    if (user?.role === "admin") {
      return NextResponse.redirect(new URL("/dashboard/admin", req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/babysitters/:id*"],
};
