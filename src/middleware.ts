import { AdminRole } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from "@/lib/auth";
import { parseHostToTenant } from "@/lib/tenantContext";

const PUBLIC_ADMIN_AUTH_PATHS = [
  "/api/admin/auth/login",
  "/api/admin/auth/logout",
  "/api/admin/auth/me",
];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const requestHeaders = new Headers(req.headers);
  const explicitSlug = req.headers.get("x-tenant-slug") || req.nextUrl.searchParams.get("tenant");
  const parsed = parseHostToTenant(req.headers.get("host"));

  const resolvedSlug = explicitSlug || parsed.tenantSlug;
  const isSaasRoot = !explicitSlug && parsed.isRootDomain;

  requestHeaders.set("x-tenant-slug", resolvedSlug);
  requestHeaders.set("x-is-saas-root", isSaasRoot ? "1" : "0");

  // Protect /api/super-admin/*
  if (pathname.startsWith("/api/super-admin")) {
    const token = req.cookies.get(ADMIN_SESSION_COOKIE)?.value;
    const session = await verifyAdminSessionToken(token);
    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Super Admin authentication required" } },
        { status: 401 }
      );
    }
    if (session.role !== AdminRole.SUPER_ADMIN) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "SUPER_ADMIN role required" } },
        { status: 403 }
      );
    }
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // Protect /api/admin/* (except auth endpoints)
  if (
    pathname.startsWith("/api/admin") &&
    !PUBLIC_ADMIN_AUTH_PATHS.some((p) => pathname === p)
  ) {
    const token = req.cookies.get(ADMIN_SESSION_COOKIE)?.value;
    const session = await verifyAdminSessionToken(token);

    if (!session) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "UNAUTHORIZED", message: "Admin authentication required" },
        },
        { status: 401 }
      );
    }

    requestHeaders.set("x-tenant-id", session.tenantId);
  }

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
