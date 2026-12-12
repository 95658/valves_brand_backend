import { NextResponse } from "next/server";
import { AdminRole } from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import { erpStore } from "@/lib/erpStore";

export async function PATCH(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession([AdminRole.OWNER, AdminRole.OPERATIONS]);
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const existing = erpStore.getOrderById(id, auth.session.tenantId);
    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const updated = erpStore.verifyOrderPayment(id, auth.session.tenantId);
    return NextResponse.json({ success: true, order: updated });
  } catch (error) {
    console.error("Verify payment error:", error);
    return NextResponse.json({ error: "Failed to verify payment" }, { status: 500 });
  }
}
