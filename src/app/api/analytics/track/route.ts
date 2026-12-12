import { NextResponse } from "next/server";
import { erpStore } from "@/lib/erpStore";
import { prisma } from "@/lib/prisma";
import { AnalyticsEventType } from "@prisma/client";
import { v } from "@/lib/validation";
import { corsOptionsResponse, getCorsHeaders } from "@/lib/cors";
import { resolveTenantFromRequest } from "@/lib/tenantContext";

const trackEventSchema = v.object({
  sessionId: v.string({ min: 1, max: 128 }),
  eventType: v.enum(
    Object.values(AnalyticsEventType) as [AnalyticsEventType, ...AnalyticsEventType[]]
  ),
  pagePath: v.string({ min: 1, max: 256 }),
  productId: v.string({ max: 128 }).optional(),
  orderId: v.string({ max: 128 }).optional(),
  utmSource: v.string({ max: 128 }).optional(),
  utmMedium: v.string({ max: 128 }).optional(),
  utmCampaign: v.string({ max: 128 }).optional(),
  referrer: v.string({ max: 512 }).optional(),
  deviceType: v.string({ max: 64 }).optional(),
});

export async function OPTIONS(req: Request) {
  return corsOptionsResponse(req);
}

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  try {
    const body = await req.json().catch(() => null);
    const parsed = trackEventSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid analytics event payload", issues: parsed.issues },
        { status: 400, headers: getCorsHeaders(origin) }
      );
    }

    const tenant = await resolveTenantFromRequest(req);
    const payload = parsed.data;
    const recorded = erpStore.recordAnalyticsEvent(
      {
        sessionId: payload.sessionId,
        eventType: payload.eventType,
        pagePath: payload.pagePath,
        productId: payload.productId,
        orderId: payload.orderId,
        utmSource: payload.utmSource,
        utmMedium: payload.utmMedium,
        utmCampaign: payload.utmCampaign,
        referrer: payload.referrer,
        deviceType: payload.deviceType || "desktop",
      },
      tenant.id
    );

    // Best-effort PostgreSQL persistence when DATABASE_URL is configured
    if (process.env.DATABASE_URL) {
      prisma.analyticsEvent
        .create({
          data: {
            tenantId: tenant.id,
            sessionId: payload.sessionId,
            eventType: payload.eventType,
            pagePath: payload.pagePath,
            productId: payload.productId,
            orderId: payload.orderId,
            utmSource: payload.utmSource,
            utmMedium: payload.utmMedium,
            utmCampaign: payload.utmCampaign,
            referrer: payload.referrer,
            deviceType: payload.deviceType || "desktop",
          },
        })
        .catch((err) => console.error("Prisma analytics persist failed:", err));
    }

    return NextResponse.json(
      { success: true, eventId: recorded.id },
      { headers: getCorsHeaders(origin) }
    );
  } catch (error) {
    console.error("Analytics track error:", error);
    return NextResponse.json(
      { error: "Failed to record event" },
      { status: 500, headers: getCorsHeaders(origin) }
    );
  }
}
