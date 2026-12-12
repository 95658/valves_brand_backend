import { NextResponse } from "next/server";
import { erpStore } from "@/lib/erpStore";
import { AdminRole, OrderStatus } from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import { v } from "@/lib/validation";

const bulkStatusSchema = v.object({
  orderIds: v.array(v.string({ min: 1, max: 100 }), { min: 1, max: 100 }),
  status: v.enum(Object.values(OrderStatus) as [OrderStatus, ...OrderStatus[]]),
});

export async function POST(req: Request) {
  const auth = await requireAdminSession([AdminRole.OWNER, AdminRole.OPERATIONS, AdminRole.WAREHOUSE]);
  if (auth.error) return auth.error;

  try {
    const body = await req.json().catch(() => null);
    const parsed = bulkStatusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid payload", issues: parsed.issues },
        { status: 400 }
      );
    }

    const updatedOrders = [];
    for (const id of parsed.data.orderIds) {
      try {
        const existing = erpStore.getOrderById(id, auth.session.tenantId);
        if (!existing) continue;
        const order = erpStore.updateOrderStatus(
          id,
          parsed.data.status,
          auth.session.name
        );
        updatedOrders.push(order);
      } catch (err) {
        console.error(`Failed to update ${id}`, err);
      }
    }

    return NextResponse.json({
      success: true,
      updatedCount: updatedOrders.length,
      orders: updatedOrders,
    });
  } catch (error) {
    console.error("Bulk order status update error:", error);
    return NextResponse.json({ error: "Failed to perform bulk update" }, { status: 500 });
  }
}
