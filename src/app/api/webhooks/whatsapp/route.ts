import { NextResponse } from "next/server";
import { CodConfirmationStatus } from "@prisma/client";
import { erpStore } from "@/lib/erpStore";
import { resolveTenantFromRequest } from "@/lib/tenantContext";
import { v } from "@/lib/validation";

const whatsappWebhookSchema = v.object({
  orderNumber: v.string({ min: 3, max: 64 }),
  action: v.enum(["CONFIRM", "CANCEL"] as const),
});

export async function POST(req: Request) {
  try {
    const tenant = await resolveTenantFromRequest(req);
    const body = await req.json().catch(() => null);

    // Support both Meta Cloud button-reply format and direct JSON { orderNumber, action }
    let orderNumber = body?.orderNumber;
    let action = body?.action;

    const buttonId: string | undefined =
      body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0]?.interactive?.button_reply?.id;
    if (buttonId && (buttonId.startsWith("CONFIRM_") || buttonId.startsWith("CANCEL_"))) {
      const [act, ord] = buttonId.split("_");
      action = act;
      orderNumber = ord;
    }

    const parsed = whatsappWebhookSchema.safeParse({ orderNumber, action });
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid WhatsApp webhook payload", issues: parsed.issues },
        { status: 400 }
      );
    }

    const targetStatus =
      parsed.data.action === "CONFIRM"
        ? CodConfirmationStatus.CONFIRMED
        : CodConfirmationStatus.CANCELLED_BY_CUSTOMER;

    const updated = erpStore.updateCodConfirmation(
      parsed.data.orderNumber.toUpperCase(),
      tenant.id,
      targetStatus,
      "WhatsApp Webhook"
    );

    return NextResponse.json({
      success: true,
      orderNumber: updated.orderNumber,
      status: updated.status,
      codConfirmationStatus: updated.codConfirmationStatus,
    });
  } catch (error) {
    console.error("POST /api/webhooks/whatsapp error:", error);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
