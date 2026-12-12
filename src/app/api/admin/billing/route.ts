import { NextResponse } from "next/server";
import { AdminRole, SubscriptionStatus, TenantPlan } from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import { erpStore } from "@/lib/erpStore";
import { billingProvider, PLAN_LIMITS } from "@/lib/billing";
import {
  createSubscriptionRequest,
  getPlanPriceEgp,
  getPlatformConfig,
  listSubscriptionRequests,
} from "@/lib/platformBilling";
import { v } from "@/lib/validation";

const upgradePlanSchema = v.object({
  targetPlan: v.enum(Object.values(TenantPlan) as [TenantPlan, ...TenantPlan[]]),
  paymentReference: v.string({ min: 3, max: 120 }).optional(),
  notes: v.string({ max: 300 }).optional(),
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

  const platformConfig = await getPlatformConfig();
  const requests = await listSubscriptionRequests(tenant.id);

  const allPlans = Object.values(PLAN_LIMITS).map((spec) => ({
    ...spec,
    monthlyPriceEgp:
      spec.plan === TenantPlan.STARTER
        ? platformConfig.starterPriceEgp
        : spec.plan === TenantPlan.PRO
        ? platformConfig.proPriceEgp
        : 0,
  }));

  return NextResponse.json({
    tenant,
    limits: {
      ...PLAN_LIMITS[tenant.plan],
      monthlyPriceEgp:
        tenant.plan === TenantPlan.STARTER
          ? platformConfig.starterPriceEgp
          : tenant.plan === TenantPlan.PRO
          ? platformConfig.proPriceEgp
          : 0,
    },
    allPlans,
    usage: {
      productsCount: uniqueProductsCount,
      ordersThisMonth,
    },
    provider:
      platformConfig.instapayLink || platformConfig.instapayHandle
        ? "Direct InstaPay (Platform)"
        : billingProvider.providerName,
    platformPayment: {
      instapayLink: platformConfig.instapayLink,
      instapayHandle: platformConfig.instapayHandle,
    },
    requests,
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

    const { targetPlan, paymentReference, notes } = parsed.data;
    const platformConfig = await getPlatformConfig();
    const hasPlatformInstapay = Boolean(
      platformConfig.instapayLink || platformConfig.instapayHandle
    );

    // Paid plans with InstaPay configured or explicit paymentReference require Super Admin approval
    if (targetPlan !== TenantPlan.FREE && (hasPlatformInstapay || paymentReference)) {
      if (!paymentReference || paymentReference.trim().length < 3) {
        return NextResponse.json(
          { error: "Please provide your InstaPay transfer reference number" },
          { status: 400 }
        );
      }

      const amountEgp = await getPlanPriceEgp(targetPlan);
      const requestRecord = await createSubscriptionRequest({
        tenantId: tenant.id,
        tenantName: tenant.name,
        tenantSlug: tenant.slug,
        requestedPlan: targetPlan,
        amountEgp,
        paymentReference,
        notes,
      });

      return NextResponse.json({
        success: true,
        pendingApproval: true,
        request: requestRecord,
        tenant,
      });
    }

    const sessionRes = await billingProvider.createCheckoutSession({
      tenantId: tenant.id,
      tenantSlug: tenant.slug,
      targetPlan,
      ownerEmail: auth.session.email,
    });

    const updated = sessionRes.activatedImmediately
      ? erpStore.updateTenant(tenant.id, {
          plan: targetPlan,
          subscriptionStatus: SubscriptionStatus.ACTIVE,
        })
      : tenant;

    return NextResponse.json({
      success: true,
      pendingApproval: false,
      tenant: updated,
      checkout: sessionRes,
    });
  } catch (error) {
    console.error("POST /api/admin/billing error:", error);
    return NextResponse.json({ error: "Failed to update subscription" }, { status: 500 });
  }
}
