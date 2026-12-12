import { NextResponse } from "next/server";
import { erpStore } from "@/lib/erpStore";
import { requireAdminSession } from "@/lib/auth";
import { AdminRole } from "@prisma/client";

export async function GET(req: Request) {
  const auth = await requireAdminSession([AdminRole.OWNER, AdminRole.OPERATIONS, AdminRole.WAREHOUSE]);
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") || "ALL";
    const paymentMethod = searchParams.get("paymentMethod") || "ALL";
    const paymentStatus = searchParams.get("paymentStatus") || "ALL";
    const governorate = searchParams.get("governorate") || "ALL";
    const query = searchParams.get("query") || "";

    let orders = erpStore.getOrders({
      tenantId: auth.session.tenantId,
      status,
      paymentMethod,
      governorate,
      query,
    });

    if (paymentStatus !== "ALL") {
      orders = orders.filter((o) => o.paymentStatus === paymentStatus);
    }

    return NextResponse.json({
      orders,
      total: orders.length,
    });
  } catch (error) {
    console.error("Orders list error:", error);
    return NextResponse.json({ error: "Failed to load orders" }, { status: 500 });
  }
}
