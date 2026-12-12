import { SubscriptionStatus, TenantPlan } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { erpStore } from "@/lib/erpStore";
import { PLAN_LIMITS } from "@/lib/billing";

export interface PlatformBillingConfig {
  instapayLink: string;
  instapayHandle: string;
  starterPriceEgp: number;
  proPriceEgp: number;
  updatedAt: string;
}

export interface SubscriptionRequestRecord {
  id: string;
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  requestedPlan: TenantPlan;
  amountEgp: number;
  paymentReference: string;
  notes?: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
  reviewedAt?: string;
}

interface PlatformBillingMemory {
  config: PlatformBillingConfig;
  requests: SubscriptionRequestRecord[];
}

declare global {
  // eslint-disable-next-line no-var
  var __platformBillingMemory: PlatformBillingMemory | undefined;
}

function getMemStore(): PlatformBillingMemory {
  if (!globalThis.__platformBillingMemory) {
    globalThis.__platformBillingMemory = {
      config: {
        instapayLink: "",
        instapayHandle: "",
        starterPriceEgp: PLAN_LIMITS[TenantPlan.STARTER].monthlyPriceEgp,
        proPriceEgp: PLAN_LIMITS[TenantPlan.PRO].monthlyPriceEgp,
        updatedAt: new Date().toISOString(),
      },
      requests: [],
    };
  }
  return globalThis.__platformBillingMemory;
}

export async function getPlatformConfig(): Promise<PlatformBillingConfig> {
  const mem = getMemStore();
  if (process.env.DATABASE_URL) {
    try {
      const row = await prisma.platformConfig.findUnique({ where: { id: "default" } });
      if (row) {
        mem.config = {
          instapayLink: row.instapayLink ?? "",
          instapayHandle: row.instapayHandle ?? "",
          starterPriceEgp: row.starterPriceEgp,
          proPriceEgp: row.proPriceEgp,
          updatedAt: row.updatedAt.toISOString(),
        };
      }
    } catch {
      // Fallback to in-memory store if table is not migrated yet
    }
  }
  return mem.config;
}

export async function updatePlatformConfig(
  patch: Partial<Omit<PlatformBillingConfig, "updatedAt">>
): Promise<PlatformBillingConfig> {
  const current = await getPlatformConfig();
  const next: PlatformBillingConfig = {
    instapayLink: patch.instapayLink !== undefined ? patch.instapayLink : current.instapayLink,
    instapayHandle:
      patch.instapayHandle !== undefined ? patch.instapayHandle : current.instapayHandle,
    starterPriceEgp:
      patch.starterPriceEgp !== undefined ? patch.starterPriceEgp : current.starterPriceEgp,
    proPriceEgp: patch.proPriceEgp !== undefined ? patch.proPriceEgp : current.proPriceEgp,
    updatedAt: new Date().toISOString(),
  };

  getMemStore().config = next;

  if (process.env.DATABASE_URL) {
    try {
      const saved = await prisma.platformConfig.upsert({
        where: { id: "default" },
        update: {
          instapayLink: next.instapayLink || null,
          instapayHandle: next.instapayHandle || null,
          starterPriceEgp: next.starterPriceEgp,
          proPriceEgp: next.proPriceEgp,
        },
        create: {
          id: "default",
          instapayLink: next.instapayLink || null,
          instapayHandle: next.instapayHandle || null,
          starterPriceEgp: next.starterPriceEgp,
          proPriceEgp: next.proPriceEgp,
        },
      });
      next.updatedAt = saved.updatedAt.toISOString();
    } catch {
      // In-memory fallback already updated
    }
  }

  return next;
}

export async function getPlanPriceEgp(plan: TenantPlan): Promise<number> {
  if (plan === TenantPlan.FREE) return 0;
  const cfg = await getPlatformConfig();
  return plan === TenantPlan.STARTER ? cfg.starterPriceEgp : cfg.proPriceEgp;
}

export async function createSubscriptionRequest(params: {
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  requestedPlan: TenantPlan;
  amountEgp: number;
  paymentReference: string;
  notes?: string;
}): Promise<SubscriptionRequestRecord> {
  const record: SubscriptionRequestRecord = {
    id: `subreq-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    tenantId: params.tenantId,
    tenantName: params.tenantName,
    tenantSlug: params.tenantSlug,
    requestedPlan: params.requestedPlan,
    amountEgp: params.amountEgp,
    paymentReference: params.paymentReference.trim(),
    notes: params.notes?.trim() || undefined,
    status: "PENDING",
    createdAt: new Date().toISOString(),
  };

  if (process.env.DATABASE_URL) {
    try {
      const created = await prisma.subscriptionPaymentRequest.create({
        data: {
          tenantId: params.tenantId,
          requestedPlan: params.requestedPlan,
          amountEgp: params.amountEgp,
          paymentReference: record.paymentReference,
          notes: record.notes ?? null,
          status: "PENDING",
        },
      });
      record.id = created.id;
      record.createdAt = created.createdAt.toISOString();
    } catch {
      // Fallback to in-memory
    }
  }

  getMemStore().requests.unshift(record);
  return record;
}

export async function listSubscriptionRequests(
  tenantId?: string
): Promise<SubscriptionRequestRecord[]> {
  if (process.env.DATABASE_URL) {
    try {
      const rows = await prisma.subscriptionPaymentRequest.findMany({
        where: tenantId ? { tenantId } : undefined,
        include: { tenant: { select: { name: true, slug: true } } },
        orderBy: { createdAt: "desc" },
      });
      return rows.map((r) => ({
        id: r.id,
        tenantId: r.tenantId,
        tenantName: r.tenant.name,
        tenantSlug: r.tenant.slug,
        requestedPlan: r.requestedPlan,
        amountEgp: r.amountEgp,
        paymentReference: r.paymentReference,
        notes: r.notes ?? undefined,
        status: r.status as SubscriptionRequestRecord["status"],
        createdAt: r.createdAt.toISOString(),
        reviewedAt: r.reviewedAt?.toISOString(),
      }));
    } catch {
      // Fallback to in-memory
    }
  }

  const all = getMemStore().requests;
  return tenantId ? all.filter((r) => r.tenantId === tenantId) : all;
}

export async function reviewSubscriptionRequest(
  requestId: string,
  action: "APPROVE" | "REJECT"
): Promise<SubscriptionRequestRecord | null> {
  const newStatus = action === "APPROVE" ? "APPROVED" : "REJECTED";
  const now = new Date();
  let updatedRecord: SubscriptionRequestRecord | null = null;

  if (process.env.DATABASE_URL) {
    try {
      const existing = await prisma.subscriptionPaymentRequest.findUnique({
        where: { id: requestId },
        include: { tenant: { select: { name: true, slug: true } } },
      });
      if (existing) {
        const updated = await prisma.subscriptionPaymentRequest.update({
          where: { id: requestId },
          data: { status: newStatus, reviewedAt: now },
        });
        if (action === "APPROVE") {
          await prisma.tenant.update({
            where: { id: existing.tenantId },
            data: {
              plan: existing.requestedPlan,
              subscriptionStatus: SubscriptionStatus.ACTIVE,
            },
          });
          erpStore.updateTenant(existing.tenantId, {
            plan: existing.requestedPlan,
            subscriptionStatus: SubscriptionStatus.ACTIVE,
          });
        }
        updatedRecord = {
          id: updated.id,
          tenantId: updated.tenantId,
          tenantName: existing.tenant.name,
          tenantSlug: existing.tenant.slug,
          requestedPlan: updated.requestedPlan,
          amountEgp: updated.amountEgp,
          paymentReference: updated.paymentReference,
          notes: updated.notes ?? undefined,
          status: updated.status as SubscriptionRequestRecord["status"],
          createdAt: updated.createdAt.toISOString(),
          reviewedAt: updated.reviewedAt?.toISOString(),
        };
      }
    } catch {
      // Fallback to in-memory
    }
  }

  const memReq = getMemStore().requests.find((r) => r.id === requestId);
  if (memReq) {
    memReq.status = newStatus;
    memReq.reviewedAt = now.toISOString();
    if (action === "APPROVE") {
      erpStore.updateTenant(memReq.tenantId, {
        plan: memReq.requestedPlan,
        subscriptionStatus: SubscriptionStatus.ACTIVE,
      });
    }
    if (!updatedRecord) updatedRecord = memReq;
  }

  return updatedRecord;
}
