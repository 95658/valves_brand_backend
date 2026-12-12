import { ReturnType } from "@prisma/client";
import { erpStore } from "@/lib/erpStore";
import { corsOptionsResponse, storeError, storeJson } from "@/lib/cors";
import { resolveTenantFromRequest } from "@/lib/tenantContext";
import { v } from "@/lib/validation";

const createReturnSchema = v.object({
  orderNumber: v.string({ min: 3, max: 64 }),
  phone: v.string({ min: 6, max: 30 }),
  type: v.enum(["EXCHANGE", "RETURN"] as const),
  reason: v.string({ min: 3, max: 500 }),
  requestedVariantId: v.string({ max: 120 }).optional(),
});

function phonesMatch(a: string, b: string): boolean {
  const normA = a.replace(/\D/g, "").slice(-9);
  const normB = b.replace(/\D/g, "").slice(-9);
  return normA.length >= 7 && normA === normB;
}

export async function OPTIONS(req: Request) {
  return corsOptionsResponse(req);
}

export async function GET(req: Request) {
  const origin = req.headers.get("origin");
  const tenant = await resolveTenantFromRequest(req);
  const { searchParams } = new URL(req.url);
  const orderNumber = (searchParams.get("orderNumber") || "").trim().toUpperCase();
  const phone = (searchParams.get("phone") || "").trim();

  if (!orderNumber || !phone) {
    return storeError("VALIDATION_ERROR", "orderNumber and phone are required", 400, {
      origin,
    });
  }

  const order = erpStore.getOrderById(orderNumber, tenant.id);
  if (!order || !phonesMatch(order.customerPhone, phone)) {
    return storeError("ORDER_NOT_FOUND", "No matching order found for this phone number", 404, {
      origin,
    });
  }

  const availableVariants = erpStore
    .getVariants(undefined, false, tenant.id)
    .filter((vr) => vr.stockQty > 0)
    .map((vr) => ({
      id: vr.id,
      sku: vr.sku,
      productName: vr.productName,
      size: vr.size,
      color: vr.color,
      stockQty: vr.stockQty,
    }));

  return storeJson(
    {
      order: {
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        status: order.status,
        totalEgp: order.totalEgp,
        items: order.items,
      },
      availableExchangeVariants: availableVariants,
    },
    { origin }
  );
}

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  try {
    const tenant = await resolveTenantFromRequest(req);
    const body = await req.json().catch(() => null);
    const parsed = createReturnSchema.safeParse(body);

    if (!parsed.success) {
      return storeError("VALIDATION_ERROR", "Invalid return request payload", 400, {
        details: parsed.issues,
        origin,
      });
    }

    const input = parsed.data;
    const order = erpStore.getOrderById(input.orderNumber.toUpperCase(), tenant.id);
    if (!order || !phonesMatch(order.customerPhone, input.phone)) {
      return storeError("ORDER_NOT_FOUND", "Order number and phone do not match", 404, {
        origin,
      });
    }

    let requestedVariantLabel: string | undefined;
    if (input.type === "EXCHANGE") {
      if (!input.requestedVariantId) {
        return storeError("VARIANT_REQUIRED", "Select a replacement size/variant for exchange", 400, {
          origin,
        });
      }
      const variant = erpStore.getVariantById(input.requestedVariantId, tenant.id);
      if (!variant || variant.stockQty < 1) {
        return storeError("OUT_OF_STOCK", "Requested replacement size is out of stock", 409, {
          origin,
        });
      }
      requestedVariantLabel = `${variant.productName} (${variant.size} / ${variant.color})`;
    }

    const settings = erpStore.getStoreSettings(tenant.id);
    const created = erpStore.createReturnRequest({
      tenantId: tenant.id,
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      type: input.type as ReturnType,
      reason: input.reason,
      requestedVariantId: input.requestedVariantId,
      requestedVariantLabel,
      shippingFee: settings.defaultShippingFee,
    });

    return storeJson(created, { status: 201, origin });
  } catch (error) {
    console.error("POST /api/store/returns error:", error);
    return storeError("RETURN_REQUEST_FAILED", "Failed to create return request", 500, {
      origin,
    });
  }
}
