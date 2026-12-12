import { prisma } from "@/lib/prisma";
import { corsOptionsResponse, storeError, storeJson } from "@/lib/cors";
import { resolveTenantFromRequest } from "@/lib/tenantContext";

export async function OPTIONS(req: Request) {
  return corsOptionsResponse(req);
}

export async function GET(
  req: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  const origin = req.headers.get("origin");

  try {
    const tenant = await resolveTenantFromRequest(req);
    const { orderNumber } = await context.params;
    const normalized = orderNumber.trim().toUpperCase();
    if (!normalized) {
      return storeError("INVALID_ORDER_NUMBER", "Order number is required", 400, {
        origin,
      });
    }

    const order = await prisma.order.findUnique({
      where: {
        tenantId_orderNumber: {
          tenantId: tenant.id,
          orderNumber: normalized,
        },
      },
      include: {
        items: {
          select: {
            id: true,
            variantId: true,
            productName: true,
            size: true,
            color: true,
            quantity: true,
            unitPriceEgp: true,
          },
        },
      },
    });

    if (!order) {
      return storeError("ORDER_NOT_FOUND", "Order not found", 404, { origin });
    }

    return storeJson(
      {
        orderNumber: order.orderNumber,
        status: order.status,
        paymentMethod: order.paymentMethod,
        codSettlementStatus: order.codSettlementStatus,
        governorate: order.governorate,
        city: order.city,
        currency: tenant.currency,
        subtotalEgp: Number(order.subtotalEgp),
        discountEgp: Number(order.discountEgp),
        shippingFeeEgp: Number(order.shippingFeeEgp),
        totalEgp: Number(order.totalEgp),
        deliveredAt: order.deliveredAt?.toISOString() ?? null,
        createdAt: order.createdAt.toISOString(),
        updatedAt: order.updatedAt.toISOString(),
        items: order.items.map((it) => ({
          id: it.id,
          variantId: it.variantId,
          productName: it.productName,
          size: it.size,
          color: it.color,
          quantity: it.quantity,
          unitPriceEgp: Number(it.unitPriceEgp),
        })),
      },
      { origin }
    );
  } catch (error) {
    console.error("GET /api/store/orders/[orderNumber] error:", error);
    return storeError(
      "ORDER_LOOKUP_FAILED",
      "Failed to retrieve order tracking information",
      500,
      { origin }
    );
  }
}
