import { NextResponse } from "next/server";
import { AdminRole, SubscriptionStatus, TenantPlan } from "@prisma/client";
import { erpStore } from "@/lib/erpStore";
import { prisma } from "@/lib/prisma";
import { ADMIN_SESSION_COOKIE, signAdminSession } from "@/lib/auth";
import { v } from "@/lib/validation";

const onboardingSchema = v.object({
  name: v.string({ min: 2, max: 80 }),
  nameAr: v.string({ max: 80 }).optional(),
  slug: v.string({ min: 2, max: 40 }),
  primaryColor: v.string({ min: 4, max: 16 }),
  currency: v.enum(["EGP", "SAR", "AED", "USD"] as const),
  logoUrl: v.string({ max: 300 }).optional(),
  ownerName: v.string({ min: 2, max: 100 }),
  ownerEmail: v.string({ min: 4, max: 160, email: true }),
  ownerPassword: v.string({ min: 6, max: 128, trim: false }),
});

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = onboardingSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid onboarding details", issues: parsed.issues },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const cleanSlug = input.slug
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .replace(/^-+|-+$/g, "");

    if (cleanSlug.length < 2 || ["www", "api", "admin", "super"].includes(cleanSlug)) {
      return NextResponse.json(
        { error: "Subdomain slug is reserved or invalid" },
        { status: 400 }
      );
    }

    let provisioned;
    try {
      provisioned = erpStore.provisionTenant({
        name: input.name,
        nameAr: input.nameAr,
        slug: cleanSlug,
        primaryColor: input.primaryColor,
        currency: input.currency,
        logoUrl: input.logoUrl,
        ownerName: input.ownerName,
        ownerEmail: input.ownerEmail,
        ownerPassword: input.ownerPassword,
      });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Subdomain already taken" },
        { status: 409 }
      );
    }

    // Best-effort PostgreSQL provisioning when DATABASE_URL is configured
    if (process.env.DATABASE_URL) {
      await prisma.$transaction(async (tx) => {
        const dbTenant = await tx.tenant.create({
          data: {
            id: provisioned.tenant.id,
            name: provisioned.tenant.name,
            slug: provisioned.tenant.slug,
            primaryColor: provisioned.tenant.primaryColor,
            currency: provisioned.tenant.currency,
            logoUrl: provisioned.tenant.logoUrl,
            plan: TenantPlan.FREE,
            subscriptionStatus: SubscriptionStatus.ACTIVE,
            trialEndsAt: new Date(Date.now() + 14 * 86400000),
          },
        });
        await tx.storeSettings.create({
          data: { tenantId: dbTenant.id },
        });
        await tx.adminUser.create({
          data: {
            id: provisioned.adminUser.id,
            tenantId: dbTenant.id,
            name: provisioned.adminUser.name,
            email: provisioned.adminUser.email,
            passwordHash: input.ownerPassword,
            role: AdminRole.OWNER,
          },
        });
      }).catch((e) => console.error("Prisma onboarding persist failed:", e));
    }

    const token = await signAdminSession({
      id: provisioned.adminUser.id,
      tenantId: provisioned.tenant.id,
      tenantSlug: provisioned.tenant.slug,
      name: provisioned.adminUser.name,
      email: provisioned.adminUser.email,
      role: provisioned.adminUser.role,
    });

    const response = NextResponse.json(
      {
        success: true,
        tenant: provisioned.tenant,
        adminUrl: `/admin?tenant=${provisioned.tenant.slug}`,
        storefrontUrl: `http://${provisioned.tenant.slug}.localhost:3000`,
      },
      { status: 201 }
    );

    response.cookies.set(ADMIN_SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    console.error("POST /api/onboarding error:", error);
    return NextResponse.json({ error: "Onboarding failed" }, { status: 500 });
  }
}
