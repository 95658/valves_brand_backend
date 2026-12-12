import { NextResponse } from "next/server";
import { AdminRole, SubscriptionStatus, TenantPlan } from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import { erpStore } from "@/lib/erpStore";
import { PLAN_LIMITS } from "@/lib/billing";
import { v } from "@/lib/validation";

const updateTenantSchema = v.object({
  tenantId: v.string({ min: 1, max: 120 }),
  plan: v.enum(Object.values(TenantPlan) as [TenantPlan, ...TenantPlan[]]).optional(),
  subscriptionStatus: v
    .enum(Object.values(SubscriptionStatus) as [SubscriptionStatus, ...SubscriptionStatus[]])
    .optional(),
});

export async function GET(req: Request) {
  const auth = await requireAdminSession([AdminRole.SUPER_ADMIN]);
  if (auth.error) return auth.error;

  const { searchParams } = new URL(req.url);
  const search = (searchParams.get("search") || "").trim().toLowerCase();

  const allTenants = erpStore.listTenants();
  const enriched = allTenants.map((t) => {
    const ordersCount = erpStore.getOrders({ tenantId: t.id }).length;
    const productsCount = new Set(
      erpStore.getVariants(undefined, false, t.id).map((vr) => vr.productId)
    ).size;
    return {
      ...t,
      ordersCount,
      productsCount,
      monthlyPriceEgp: PLAN_LIMITS[t.plan].monthlyPriceEgp,
    };
  });

  const filtered = search
    ? enriched.filter(
        (t) =>
          t.name.toLowerCase().includes(search) ||
          t.slug.toLowerCase().includes(search)
      )
    : enriched;

  const activeSubs = enriched.filter(
    (t) => t.subscriptionStatus === SubscriptionStatus.ACTIVE
  );
  const estimatedMrrEgp = activeSubs.reduce(
    (sum, t) => sum + t.monthlyPriceEgp,
    0
  );

  return NextResponse.json({
    kpis: {
      totalTenants: enriched.length,
      activeSubscriptions: activeSubs.length,
      estimatedMrrEgp,
    },
    tenants: filtered,
  });
}

export async function PATCH(req: Request) {
  const auth = await requireAdminSession([AdminRole.SUPER_ADMIN]);
  if (auth.error) return auth.error;

  try {
    const body = await req.json().catch(() => null);
    const parsed = updateTenantSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid tenant update payload", issues: parsed.issues },
        { status: 400 }
      );
    }

    const updated = erpStore.updateTenant(parsed.data.tenantId, {
      ...(parsed.data.plan !== undefined ? { plan: parsed.data.plan } : {}),
      ...(parsed.data.subscriptionStatus !== undefined
        ? { subscriptionStatus: parsed.data.subscriptionStatus }
        : {}),
    });

    return NextResponse.json({ success: true, tenant: updated });
  } catch (error) {
    console.error("PATCH /api/super-admin/tenants error:", error);
    return NextResponse.json({ error: "Failed to update tenant" }, { status: 500 });
  }
}
