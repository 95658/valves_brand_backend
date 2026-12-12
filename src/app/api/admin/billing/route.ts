import { NextResponse } from "next/server";
import { AdminRole, SubscriptionStatus, TenantPlan } from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import { erpStore } from "@/lib/erpStore";
import { billingProvider, PLAN_LIMITS } from "@/lib/billing";
import { v } from "@/lib/validation";

const upgradePlanSchema = v.object({
  targetPlan: v.enum(Object.values(TenantPlan) as [TenantPlan, ...TenantPlan[]]),
});

export async function GET() {
  const auth = await requireAdminSession([AdminRole.OWNER, AdminRole.OPERATIONS]);
  if (auth.error) return auth.error;

  const tenant = erpStore.getTenantById(auth.session.tenantId);
  if (!tenant) {
    return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
  }

  const variants = erpStore.getVariants(undefined, false, tenant.id);
  const uniqueProductsCount = new Set(variants.map((vr) => vr.productId)).size;
  const ordersThisMonth = erpStore.getOrders({ tenantId: tenant.id }).filter((o) => {
    const d = new Date(o.createdAt);
    const now = new Date();
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).length;

  return NextResponse.json({
    tenant,
    limits: PLAN_LIMITS[tenant.plan],
    allPlans: Object.values(PLAN_LIMITS),
    usage: {
      productsCount: uniqueProductsCount,
      ordersThisMonth,
    },
    provider: billingProvider.providerName,
  });
}

export async function POST(req: Request) {
  const auth = await requireAdminSession([AdminRole.OWNER]);
  if (auth.error) return auth.error;

  try {
    const body = await req.json().catch(() => null);
    const parsed = upgradePlanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid plan selection", issues: parsed.issues },
        { status: 400 }
      );
    }

    const tenant = erpStore.getTenantById(auth.session.tenantId);
    if (!tenant) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
    }

    const sessionRes = await billingProvider.createCheckoutSession({
      tenantId: tenant.id,
      tenantSlug: tenant.slug,
      targetPlan: parsed.data.targetPlan,
      ownerEmail: auth.session.email,
    });

    const updated = sessionRes.activatedImmediately
      ? erpStore.updateTenant(tenant.id, {
          plan: parsed.data.targetPlan,
          subscriptionStatus: SubscriptionStatus.ACTIVE,
        })
      : tenant;

    return NextResponse.json({
      success: true,
      tenant: updated,
      checkout: sessionRes,
    });
  } catch (error) {
    console.error("POST /api/admin/billing error:", error);
    return NextResponse.json({ error: "Failed to update subscription" }, { status: 500 });
  }
}
