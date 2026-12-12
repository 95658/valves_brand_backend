import { SubscriptionStatus, TenantPlan } from "@prisma/client";

export interface PlanSpec {
  plan: TenantPlan;
  monthlyPriceEgp: number;
  maxProducts: number; // -1 = unlimited
  maxOrdersPerMonth: number; // -1 = unlimited
}

export const PLAN_LIMITS: Record<TenantPlan, PlanSpec> = {
  [TenantPlan.FREE]: {
    plan: TenantPlan.FREE,
    monthlyPriceEgp: 0,
    maxProducts: 15,
    maxOrdersPerMonth: 50,
  },
  [TenantPlan.STARTER]: {
    plan: TenantPlan.STARTER,
    monthlyPriceEgp: 950,
    maxProducts: 100,
    maxOrdersPerMonth: 500,
  },
  [TenantPlan.PRO]: {
    plan: TenantPlan.PRO,
    monthlyPriceEgp: 2400,
    maxProducts: -1,
    maxOrdersPerMonth: -1,
  },
};

export interface BillingCheckoutResult {
  checkoutUrl: string;
  providerRef: string;
  activatedImmediately: boolean;
}

export interface BillingProvider {
  readonly providerName: string;
  createCheckoutSession(params: {
    tenantId: string;
    tenantSlug: string;
    targetPlan: TenantPlan;
    ownerEmail: string;
  }): Promise<BillingCheckoutResult>;
  getSubscriptionStatus(tenantId: string): Promise<SubscriptionStatus>;
}

/**
 * Default pluggable billing adapter.
 * Swap with PaymobBillingProvider or LemonSqueezyBillingProvider in production.
 */
class PluggableBillingProvider implements BillingProvider {
  readonly providerName = "Paymob / LemonSqueezy Adapter";

  async createCheckoutSession(params: {
    tenantId: string;
    tenantSlug: string;
    targetPlan: TenantPlan;
    ownerEmail: string;
  }): Promise<BillingCheckoutResult> {
    return {
      checkoutUrl: `/admin/billing?upgraded=${params.targetPlan}`,
      providerRef: `sub_${params.tenantSlug}_${Date.now().toString(36)}`,
      activatedImmediately: true,
    };
  }

  async getSubscriptionStatus(): Promise<SubscriptionStatus> {
    return SubscriptionStatus.ACTIVE;
  }
}

export const billingProvider: BillingProvider = new PluggableBillingProvider();
