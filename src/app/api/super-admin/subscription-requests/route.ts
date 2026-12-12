import { NextResponse } from "next/server";
import { AdminRole } from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import {
  listSubscriptionRequests,
  reviewSubscriptionRequest,
} from "@/lib/platformBilling";
import { v } from "@/lib/validation";

const reviewSchema = v.object({
  requestId: v.string({ min: 1, max: 120 }),
  action: v.enum(["APPROVE", "REJECT"] as const),
});

export async function GET() {
  const auth = await requireAdminSession([AdminRole.SUPER_ADMIN]);
  if (auth.error) return auth.error;

  const requests = await listSubscriptionRequests();
  return NextResponse.json({ requests });
}

export async function PATCH(req: Request) {
  const auth = await requireAdminSession([AdminRole.SUPER_ADMIN]);
  if (auth.error) return auth.error;

  try {
    const body = await req.json().catch(() => null);
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid review payload", issues: parsed.issues },
        { status: 400 }
      );
    }

    const updated = await reviewSubscriptionRequest(
      parsed.data.requestId,
      parsed.data.action
    );
    if (!updated) {
      return NextResponse.json({ error: "Request not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, request: updated });
  } catch (error) {
    console.error("PATCH /api/super-admin/subscription-requests error:", error);
    return NextResponse.json({ error: "Failed to review request" }, { status: 500 });
  }
}
