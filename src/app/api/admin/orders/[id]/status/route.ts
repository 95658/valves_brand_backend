import { NextResponse } from "next/server";
import { erpStore } from "@/lib/erpStore";
import { AdminRole, OrderStatus } from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import { v } from "@/lib/validation";

const updateStatusSchema = v.object({
  status: v.enum(Object.values(OrderStatus) as [OrderStatus, ...OrderStatus[]]),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession([AdminRole.OWNER, AdminRole.OPERATIONS, AdminRole.WAREHOUSE]);
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const body = await req.json().catch(() => null);
    const parsed = updateStatusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request payload", issues: parsed.issues },
        { status: 400 }
      );
    }

    const existing = erpStore.getOrderById(id, auth.session.tenantId);
    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const updated = erpStore.updateOrderStatus(
      id,
      parsed.data.status,
      auth.session.name
    );

    return NextResponse.json({
      success: true,
      order: updated,
    });
  } catch (error) {
    console.error("Order status update error:", error);
    return NextResponse.json(
      { error: "Failed to update order status" },
      { status: 500 }
    );
  }
}
