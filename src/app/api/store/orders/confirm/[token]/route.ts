import { CodConfirmationStatus } from "@prisma/client";
import { erpStore } from "@/lib/erpStore";
import { verifyCodConfirmToken } from "@/lib/integrations/whatsapp";
import { corsOptionsResponse, storeError, storeJson } from "@/lib/cors";

export async function OPTIONS(req: Request) {
  return corsOptionsResponse(req);
}

export async function GET(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const origin = req.headers.get("origin");
  const { token } = await context.params;

  const payload = verifyCodConfirmToken(token);
  if (!payload) {
    return storeError("INVALID_TOKEN", "Confirmation link is invalid or expired", 400, {
      origin,
    });
  }

  try {
    const targetStatus =
      payload.action === "confirm"
        ? CodConfirmationStatus.CONFIRMED
        : CodConfirmationStatus.CANCELLED_BY_CUSTOMER;

    const updated = erpStore.updateCodConfirmation(
      payload.orderNumber,
      payload.tenantId,
      targetStatus,
      "One-Tap WhatsApp Link"
    );

    return storeJson(
      {
        orderNumber: updated.orderNumber,
        status: updated.status,
        codConfirmationStatus: updated.codConfirmationStatus,
      },
      { origin }
    );
  } catch (error) {
    console.error("GET /api/store/orders/confirm/[token] error:", error);
    return storeError("CONFIRM_FAILED", "Order not found or could not be updated", 404, {
      origin,
    });
  }
}
