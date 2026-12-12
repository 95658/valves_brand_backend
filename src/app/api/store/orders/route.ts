import {
  CodConfirmationStatus,
  CodSettlementStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  StockMovementReason,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { erpStore } from "@/lib/erpStore";
import { corsOptionsResponse, storeError, storeJson } from "@/lib/cors";
import { v } from "@/lib/validation";
import { resolveTenantFromRequest } from "@/lib/tenantContext";
import { whatsAppProvider } from "@/lib/integrations/whatsapp";

const createOrderSchema = v.object({
  customerName: v.string({ min: 2, max: 120 }),
  customerPhone: v.string({ min: 7, max: 30 }),
  customerEmail: v.string({ max: 160, email: true }).optional(),
  governorate: v.string({ min: 2, max: 80 }),
  city: v.string({ min: 2, max: 80 }),
  address: v.string({ min: 5, max: 300 }),
  notes: v.string({ max: 500 }).optional(),
  paymentMethod: v.enum(["COD", "INSTAPAY"] as const).optional(),
  couponCode: v.string({ min: 2, max: 32 }).optional(),
  items: v.array(
    v.object({
      variantId: v.string({ min: 1, max: 120 }),
      quantity: v.number({ int: true, positive: true, max: 50 }),
    }),
    { min: 1, max: 50 }
  ),
});

class StoreOrderError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number = 400,
    public details?: unknown
  ) {
    super(message);
  }
}

function generateOrderNumber(tenantSlug: string): string {
  const prefix = tenantSlug.slice(0, 3).toUpperCase() || "ORD";
  const rand = Math.floor(1000 + Math.random() * 9000);
  const suffix = Date.now().toString(36).slice(-3).toUpperCase();
  return `${prefix}-${rand}${suffix}`;
}

function buildInstaPayUrl(
  baseLink: string,
  amount: number,
  orderNumber: string
): string {
  const fallback = "https://ipn.eg/S/valves/instapay";
  const raw = (baseLink || fallback).trim();
  const separator = raw.includes("?") ? "&" : "?";
  return `${raw}${separator}amount=${encodeURIComponent(amount)}&ref=${encodeURIComponent(orderNumber)}`;
}

export async function OPTIONS(req: Request) {
  return corsOptionsResponse(req);
}

export async function POST(req: Request) {
  const origin = req.headers.get("origin");

  try {
    const tenant = await resolveTenantFromRequest(req);
    const settings = erpStore.getStoreSettings(tenant.id);
    const body = await req.json().catch(() => null);
    const parsed = createOrderSchema.safeParse(body);

    if (!parsed.success) {
      return storeError("VALIDATION_ERROR", "Invalid order payload", 400, {
        details: parsed.issues,
        origin,
      });
    }

    const input = parsed.data;
    const paymentMethod = (input.paymentMethod || "COD") as PaymentMethod;

    if (paymentMethod === PaymentMethod.COD && !settings.codEnabled) {
      return storeError("PAYMENT_METHOD_DISABLED", "COD is disabled for this store", 400, {
        origin,
      });
    }
    if (paymentMethod === PaymentMethod.INSTAPAY && !settings.instapayEnabled) {
      return storeError("PAYMENT_METHOD_DISABLED", "InstaPay is disabled for this store", 400, {
        origin,
      });
    }

    const qtyByVariant = new Map<string, number>();
    for (const item of input.items) {
      qtyByVariant.set(
        item.variantId,
        (qtyByVariant.get(item.variantId) || 0) + item.quantity
      );
    }
    const variantIds = Array.from(qtyByVariant.keys());

    const paymentStatus =
      paymentMethod === PaymentMethod.INSTAPAY
        ? PaymentStatus.PENDING_VERIFICATION
        : PaymentStatus.UNPAID;

    const orderNumber = generateOrderNumber(tenant.slug);
    let subtotalEgp = 0;
    let discountEgp = 0;
    let shippingFeeEgp = 0;
    let totalEgp = 0;
    let createdAtIso = new Date().toISOString();
    let orderItemsOut: Array<{
      variantId: string;
      sku?: string;
      productName: string;
      size: string;
      color: string;
      quantity: number;
      unitPriceEgp: number;
      unitCostSnapshotEgp: number;
    }> = [];

    if (process.env.DATABASE_URL) {
      const createdOrder = await prisma.$transaction(async (tx) => {
        const variants = await tx.productVariant.findMany({
          where: {
            id: { in: variantIds },
            product: { tenantId: tenant.id },
          },
          include: { product: true },
        });
        const variantMap = new Map(variants.map((vr) => [vr.id, vr]));

        for (const [variantId, qty] of qtyByVariant.entries()) {
          const variant = variantMap.get(variantId);
          if (!variant) {
            throw new StoreOrderError(
              "VARIANT_NOT_FOUND",
              `Variant ${variantId} does not exist for this store`,
              404
            );
          }
          if (variant.stockQty < qty) {
            throw new StoreOrderError(
              "INSUFFICIENT_STOCK",
              `Insufficient stock for ${variant.product.name} (${variant.size} / ${variant.color})`,
              409,
              {
                variantId: variant.id,
                sku: variant.sku,
                requested: qty,
                available: variant.stockQty,
              }
            );
          }

          const dec = await tx.productVariant.updateMany({
            where: { id: variant.id, stockQty: { gte: qty } },
            data: { stockQty: { decrement: qty } },
          });
          if (dec.count !== 1) {
            throw new StoreOrderError(
              "INSUFFICIENT_STOCK",
              `Stock changed during checkout for ${variant.sku}`,
              409
            );
          }

          const unitPrice = Number(variant.retailPriceEgp);
          const unitCost = Number(variant.unitCostEgp);
          subtotalEgp += unitPrice * qty;

          orderItemsOut.push({
            variantId: variant.id,
            sku: variant.sku,
            productName: variant.product.name,
            size: variant.size,
            color: variant.color,
            quantity: qty,
            unitPriceEgp: unitPrice,
            unitCostSnapshotEgp: unitCost,
          });
        }

        let appliedCouponId: string | undefined;
        if (input.couponCode) {
          const normalizedCode = input.couponCode.trim().toUpperCase();
          const coupon = await tx.coupon.findUnique({
            where: { tenantId_code: { tenantId: tenant.id, code: normalizedCode } },
          });
          if (!coupon || !coupon.active) {
            throw new StoreOrderError("INVALID_COUPON", "Coupon code is invalid or inactive", 400);
          }
          if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) {
            throw new StoreOrderError("COUPON_EXPIRED", "Coupon code has expired", 400);
          }
          if (coupon.usageLimit !== null && coupon.usageCount >= coupon.usageLimit) {
            throw new StoreOrderError("COUPON_LIMIT_REACHED", "Coupon usage limit reached", 400);
          }
          if (coupon.minOrderEgp !== null && subtotalEgp < Number(coupon.minOrderEgp)) {
            throw new StoreOrderError(
              "COUPON_MIN_ORDER",
              `Minimum order of ${Number(coupon.minOrderEgp)} ${tenant.currency} required`,
              400
            );
          }
          if (coupon.discountPercent !== null) {
            discountEgp = Math.round((subtotalEgp * coupon.discountPercent) / 100);
          } else if (coupon.discountEgp !== null) {
            discountEgp = Math.min(subtotalEgp, Number(coupon.discountEgp));
          }
          await tx.coupon.update({
            where: { id: coupon.id },
            data: { usageCount: { increment: 1 } },
          });
          appliedCouponId = coupon.id;
        }

        const govFee =
          settings.shippingFeesByGovernorate[input.governorate] ??
          settings.defaultShippingFee;
        shippingFeeEgp = subtotalEgp >= settings.freeShippingThresholdEgp ? 0 : govFee;
        totalEgp = Math.max(0, subtotalEgp - discountEgp + shippingFeeEgp);

        const customer = await tx.customer.upsert({
          where: { tenantId_phone: { tenantId: tenant.id, phone: input.customerPhone } },
          update: {
            name: input.customerName,
            ...(input.customerEmail ? { email: input.customerEmail } : {}),
          },
          create: {
            tenantId: tenant.id,
            name: input.customerName,
            phone: input.customerPhone,
            email: input.customerEmail,
          },
        });

        const order = await tx.order.create({
          data: {
            tenantId: tenant.id,
            customerId: customer.id,
            orderNumber,
            customerName: input.customerName,
            customerPhone: input.customerPhone,
            customerEmail: input.customerEmail,
            governorate: input.governorate,
            city: input.city,
            address: input.address,
            notes: input.notes,
            paymentMethod,
            paymentStatus,
            codConfirmationStatus:
              paymentMethod === PaymentMethod.INSTAPAY
                ? CodConfirmationStatus.CONFIRMED
                : CodConfirmationStatus.PENDING,
            subtotalEgp,
            discountEgp,
            shippingFeeEgp,
            totalEgp,
            couponId: appliedCouponId,
            items: {
              create: orderItemsOut.map((it) => ({
                variantId: it.variantId,
                productName: it.productName,
                size: it.size,
                color: it.color,
                quantity: it.quantity,
                unitPriceEgp: it.unitPriceEgp,
                unitCostSnapshotEgp: it.unitCostSnapshotEgp,
              })),
            },
          },
        });

        await tx.stockMovement.createMany({
          data: orderItemsOut.map((item) => ({
            tenantId: tenant.id,
            variantId: item.variantId,
            changeQty: -item.quantity,
            reason: StockMovementReason.ORDER_CONFIRMED,
            orderId: order.id,
            note: `Storefront order ${order.orderNumber}`,
          })),
        });

        return order;
      });

      createdAtIso = createdOrder.createdAt.toISOString();
    } else {
      // Dev/Mock in-memory fallback when DATABASE_URL is absent
      const tenantVariants = erpStore.getVariants(undefined, false, tenant.id);

      for (const [variantId, qty] of qtyByVariant.entries()) {
        const variant = tenantVariants.find(
          (vr) => vr.id === variantId || vr.sku === variantId || vr.productId === variantId
        );
        if (!variant) {
          throw new StoreOrderError(
            "VARIANT_NOT_FOUND",
            `Variant ${variantId} does not exist for this store`,
            404
          );
        }
        if (variant.stockQty < qty) {
          throw new StoreOrderError(
            "INSUFFICIENT_STOCK",
            `Insufficient stock for ${variant.productName} (${variant.size} / ${variant.color})`,
            409
          );
        }
        erpStore.adjustStock(
          variant.id,
          -qty,
          StockMovementReason.ORDER_CONFIRMED,
          `Storefront order ${orderNumber}`,
          "Storefront"
        );
        subtotalEgp += variant.retailPriceEgp * qty;
        orderItemsOut.push({
          variantId: variant.id,
          sku: variant.sku,
          productName: variant.productName,
          size: variant.size,
          color: variant.color,
          quantity: qty,
          unitPriceEgp: variant.retailPriceEgp,
          unitCostSnapshotEgp: variant.unitCostEgp,
        });
      }

      if (input.couponCode) {
        const normalizedCode = input.couponCode.trim().toUpperCase();
        const coupon = erpStore
          .getCoupons(tenant.id)
          .find((c) => c.code === normalizedCode && c.active);
        if (!coupon) {
          throw new StoreOrderError("INVALID_COUPON", "Coupon code is invalid or inactive", 400);
        }
        if (coupon.discountPercent) {
          discountEgp = Math.round((subtotalEgp * coupon.discountPercent) / 100);
        } else if (coupon.discountEgp) {
          discountEgp = Math.min(subtotalEgp, coupon.discountEgp);
        }
      }

      const govFee =
        settings.shippingFeesByGovernorate[input.governorate] ??
        settings.defaultShippingFee;
      shippingFeeEgp = subtotalEgp >= settings.freeShippingThresholdEgp ? 0 : govFee;
      totalEgp = Math.max(0, subtotalEgp - discountEgp + shippingFeeEgp);

      erpStore.createOrder(
        {
          orderNumber,
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          customerEmail: input.customerEmail,
          governorate: input.governorate,
          city: input.city,
          address: input.address,
          notes: input.notes,
          status: OrderStatus.PENDING,
          paymentMethod,
          paymentStatus,
          codSettlementStatus: CodSettlementStatus.UNCOLLECTED,
          codConfirmationStatus:
            paymentMethod === PaymentMethod.INSTAPAY
              ? CodConfirmationStatus.CONFIRMED
              : CodConfirmationStatus.PENDING,
          subtotalEgp,
          discountEgp,
          shippingFeeEgp,
          totalEgp,
          couponCode: input.couponCode?.toUpperCase(),
          items: orderItemsOut.map((it, idx) => ({
            id: `oi-${Date.now()}-${idx}`,
            orderId: orderNumber,
            variantId: it.variantId,
            sku: it.sku || it.variantId,
            productName: it.productName,
            size: it.size,
            color: it.color,
            quantity: it.quantity,
            unitPriceEgp: it.unitPriceEgp,
            unitCostSnapshotEgp: it.unitCostSnapshotEgp,
          })),
        },
        tenant.id
      );
    }

    // Dispatch WhatsApp COD confirmation if enabled
    let whatsappMeta:
      | { messageId: string; mocked: boolean; confirmUrl: string; cancelUrl: string }
      | undefined;
    if (paymentMethod === PaymentMethod.COD && settings.whatsappCodConfirmEnabled) {
      const urlObj = new URL(req.url);
      const baseUrl = `${urlObj.protocol}//${req.headers.get("host") || urlObj.host}`;
      const waRes = await whatsAppProvider.sendCodConfirmation({
        tenantId: tenant.id,
        tenantSlug: tenant.slug,
        brandName: tenant.name,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        orderNumber,
        totalAmount: totalEgp,
        currency: tenant.currency,
        baseUrl,
        phoneNumberId: settings.whatsappConfig?.phoneNumberId,
      });
      const stored = erpStore.getOrderById(orderNumber, tenant.id);
      if (stored) stored.whatsappMessageId = waRes.messageId;
      whatsappMeta = {
        messageId: waRes.messageId,
        mocked: waRes.mocked,
        confirmUrl: waRes.confirmUrl,
        cancelUrl: waRes.cancelUrl,
      };
    }

    const instapayMeta =
      paymentMethod === PaymentMethod.INSTAPAY
        ? {
            url: buildInstaPayUrl(settings.instapayLink, totalEgp, orderNumber),
            handle: settings.instapayHandle,
            amount: totalEgp,
            currency: tenant.currency,
          }
        : undefined;

    return storeJson(
      {
        orderNumber,
        status: OrderStatus.PENDING,
        paymentMethod,
        paymentStatus,
        currency: tenant.currency,
        subtotalEgp,
        discountEgp,
        shippingFeeEgp,
        totalEgp,
        createdAt: createdAtIso,
        items: orderItemsOut.map((it) => ({
          variantId: it.variantId,
          productName: it.productName,
          size: it.size,
          color: it.color,
          quantity: it.quantity,
          unitPriceEgp: it.unitPriceEgp,
        })),
        ...(instapayMeta ? { instapay: instapayMeta } : {}),
        ...(whatsappMeta ? { whatsapp: whatsappMeta } : {}),
      },
      { status: 201, origin }
    );
  } catch (error) {
    if (error instanceof StoreOrderError) {
      return storeError(error.code, error.message, error.status, {
        details: error.details,
        origin,
      });
    }
    console.error("POST /api/store/orders error:", error);
    return storeError("ORDER_CREATION_FAILED", "Failed to create order", 500, {
      origin,
    });
  }
}
