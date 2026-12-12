import { NextResponse } from "next/server";
import { erpStore } from "@/lib/erpStore";
import { AdminRole } from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import { v } from "@/lib/validation";

const settleCodSchema = v.object({
  orderId: v.string({ min: 1, max: 120 }),
});

export async function PATCH(req: Request) {
  const auth = await requireAdminSession([AdminRole.OWNER, AdminRole.OPERATIONS]);
  if (auth.error) return auth.error;

  try {
    const body = await req.json().catch(() => null);
    const parsed = settleCodSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "orderId is required", issues: parsed.issues },
        { status: 400 }
      );
    }

    const existing = erpStore.getOrderById(parsed.data.orderId, auth.session.tenantId);
    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const updated = erpStore.settleCod(parsed.data.orderId);
    return NextResponse.json({ success: true, order: updated });
  } catch (error) {
    console.error("Settle COD error:", error);
    return NextResponse.json({ error: "Failed to settle COD" }, { status: 500 });
  }
}
