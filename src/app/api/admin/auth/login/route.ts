import { NextResponse } from "next/server";
import { erpStore } from "@/lib/erpStore";
import { ADMIN_SESSION_COOKIE, signAdminSession } from "@/lib/auth";
import { resolveTenantFromRequest } from "@/lib/tenantContext";
import { v } from "@/lib/validation";

const loginSchema = v.object({
  email: v.string({ min: 3, max: 160, email: true }),
  password: v.string({ min: 1, max: 128, trim: false }),
});

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Valid email and password are required", issues: parsed.issues },
        { status: 400 }
      );
    }

    const tenant = await resolveTenantFromRequest(req);
    const { email, password } = parsed.data;
    const user = erpStore.authenticate(email, password, tenant.id);
    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const userTenant = erpStore.getTenantById(user.tenantId) || tenant.erpTenant;

    const sessionUser = {
      id: user.id,
      tenantId: user.tenantId,
      tenantSlug: userTenant.slug,
      name: user.name,
      email: user.email,
      role: user.role,
    };

    const token = await signAdminSession(sessionUser);

    const response = NextResponse.json({
      success: true,
      user: sessionUser,
    });

    response.cookies.set(ADMIN_SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
