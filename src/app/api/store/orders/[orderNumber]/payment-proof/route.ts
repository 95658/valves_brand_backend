import { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { erpStore } from "@/lib/erpStore";
import { corsOptionsResponse, storeError, storeJson } from "@/lib/cors";
import { resolveTenantFromRequest } from "@/lib/tenantContext";
import { v } from "@/lib/validation";

const paymentProofSchema = v.object({
  paymentReference: v.string({ min: 2, max: 120 }).optional(),
  paymentProofUrl: v.string({ max: 500 }).optional(),
});

export async function OPTIONS(req: Request) {
  return corsOptionsResponse(req);
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  const origin = req.headers.get("origin");

  try {
    const tenant = await resolveTenantFromRequest(req);
    const { orderNumber } = await context.params;
    const normalized = orderNumber.trim().toUpperCase();

    const body = await req.json().catch(() => null);
    const parsed = paymentProofSchema.safeParse(body);

    if (!parsed.success || (!parsed.data.paymentReference && !parsed.data.paymentProofUrl)) {
      return storeError(
        "VALIDATION_ERROR",
        "Provide paymentReference or paymentProofUrl",
        400,
        { origin }
      );
    }

    let updatedErpOrder = null;
    try {
      updatedErpOrder = erpStore.submitPaymentProof(normalized, tenant.id, {
        paymentReference: parsed.data.paymentReference,
        paymentProofUrl: parsed.data.paymentProofUrl,
      });
    } catch {
      // Check Prisma if not in erpStore
    }

    if (process.env.DATABASE_URL) {
      const dbOrder = await prisma.order.findUnique({
        where: {
          tenantId_orderNumber: {
            tenantId: tenant.id,
            orderNumber: normalized,
          },
        },
      });
      if (dbOrder) {
        await prisma.order.update({
          where: { id: dbOrder.id },
          data: {
            paymentStatus: PaymentStatus.PENDING_VERIFICATION,
            ...(parsed.data.paymentReference
              ? { paymentReference: parsed.data.paymentReference }
              : {}),
            ...(parsed.data.paymentProofUrl
              ? { paymentProofUrl: parsed.data.paymentProofUrl }
              : {}),
          },
        });
      } else if (!updatedErpOrder) {
        return storeError("ORDER_NOT_FOUND", "Order not found", 404, { origin });
      }
    } else if (!updatedErpOrder) {
      return storeError("ORDER_NOT_FOUND", "Order not found", 404, { origin });
    }

    return storeJson(
      {
        orderNumber: normalized,
        paymentStatus: PaymentStatus.PENDING_VERIFICATION,
        paymentReference: parsed.data.paymentReference ?? null,
        paymentProofUrl: parsed.data.paymentProofUrl ?? null,
      },
      { origin }
    );
  } catch (error) {
    console.error("PATCH /api/store/orders/[orderNumber]/payment-proof error:", error);
    return storeError("PROOF_SUBMIT_FAILED", "Failed to submit payment proof", 500, {
      origin,
    });
  }
}
