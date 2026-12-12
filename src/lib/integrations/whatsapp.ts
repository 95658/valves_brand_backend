import { createHmac, timingSafeEqual } from "crypto";

export interface CodConfirmTokenPayload {
  tenantId: string;
  tenantSlug: string;
  orderNumber: string;
  action: "confirm" | "cancel";
  exp: number;
}

export interface WhatsAppSendResult {
  messageId: string;
  mocked: boolean;
  confirmUrl: string;
  cancelUrl: string;
  previewTextEn: string;
  previewTextAr: string;
}

export interface WhatsAppProvider {
  sendCodConfirmation(params: {
    tenantId: string;
    tenantSlug: string;
    brandName: string;
    customerName: string;
    customerPhone: string;
    orderNumber: string;
    totalAmount: number;
    currency: string;
    baseUrl: string;
    phoneNumberId?: string;
  }): Promise<WhatsAppSendResult>;
}

function getTokenSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "valves-cloud-local-session-secret-change-in-prod"
  );
}

export function signCodConfirmToken(
  payload: Omit<CodConfirmTokenPayload, "exp">,
  ttlSeconds: number = 60 * 60 * 48
): string {
  const full: CodConfirmTokenPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(full)).toString("base64url");
  const sig = createHmac("sha256", getTokenSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyCodConfirmToken(token: string): CodConfirmTokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  try {
    const expected = createHmac("sha256", getTokenSecret())
      .update(encoded)
      .digest("base64url");
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as CodConfirmTokenPayload;

    if (
      !parsed.tenantId ||
      !parsed.orderNumber ||
      (parsed.action !== "confirm" && parsed.action !== "cancel") ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

class ModularWhatsAppProvider implements WhatsAppProvider {
  async sendCodConfirmation(params: {
    tenantId: string;
    tenantSlug: string;
    brandName: string;
    customerName: string;
    customerPhone: string;
    orderNumber: string;
    totalAmount: number;
    currency: string;
    baseUrl: string;
    phoneNumberId?: string;
  }): Promise<WhatsAppSendResult> {
    const confirmToken = signCodConfirmToken({
      tenantId: params.tenantId,
      tenantSlug: params.tenantSlug,
      orderNumber: params.orderNumber,
      action: "confirm",
    });
    const cancelToken = signCodConfirmToken({
      tenantId: params.tenantId,
      tenantSlug: params.tenantSlug,
      orderNumber: params.orderNumber,
      action: "cancel",
    });

    const confirmUrl = `${params.baseUrl}/orders/confirm/${confirmToken}`;
    const cancelUrl = `${params.baseUrl}/orders/confirm/${cancelToken}`;

    const previewTextEn = `Hello ${params.customerName}, thank you for ordering from ${params.brandName} (#${params.orderNumber}, COD Total: ${params.totalAmount} ${params.currency}). Confirm dispatch: ${confirmUrl} | Cancel: ${cancelUrl}`;
    const previewTextAr = `أهلاً ${params.customerName}، شكراً لطلبك من ${params.brandName} (طلب #${params.orderNumber} - الإجمالي عند الاستلام: ${params.totalAmount} ${params.currency}). لتأكيد الشحن: ${confirmUrl}`;

    const apiToken = process.env.WHATSAPP_CLOUD_API_TOKEN;
    if (apiToken && params.phoneNumberId) {
      try {
        const res = await fetch(
          `https://graph.facebook.com/v20.0/${params.phoneNumberId}/messages`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${apiToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              to: params.customerPhone.replace(/[^0-9]/g, ""),
              type: "text",
              text: { body: `${previewTextAr}\n\n${previewTextEn}` },
            }),
          }
        );
        const json = await res.json().catch(() => ({}));
        const msgId = json?.messages?.[0]?.id;
        if (res.ok && msgId) {
          return {
            messageId: msgId,
            mocked: false,
            confirmUrl,
            cancelUrl,
            previewTextEn,
            previewTextAr,
          };
        }
      } catch (err) {
        console.warn("[WhatsAppProvider] Live send failed, falling back to mock:", err);
      }
    }

    // Safe Dev/Mock Mode when API keys are absent
    const mockId = `wamid.mock.${Date.now().toString(36)}`;
    console.info(`[WhatsAppProvider:MOCK] -> ${params.customerPhone}: ${previewTextEn}`);
    return {
      messageId: mockId,
      mocked: true,
      confirmUrl,
      cancelUrl,
      previewTextEn,
      previewTextAr,
    };
  }
}

export const whatsAppProvider: WhatsAppProvider = new ModularWhatsAppProvider();
