import { NextResponse } from "next/server";
import { erpStore } from "@/lib/erpStore";
import { requireAdminSession } from "@/lib/auth";
import { AdminRole } from "@prisma/client";

export async function GET(req: Request) {
  const auth = await requireAdminSession([AdminRole.OWNER, AdminRole.OPERATIONS, AdminRole.WAREHOUSE]);
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(req.url);
    const variantId = searchParams.get("variantId") || undefined;

    const movements = erpStore.getMovements(variantId, auth.session.tenantId);

    return NextResponse.json({
      movements,
      total: movements.length,
    });
  } catch (error) {
    console.error("Stock movements error:", error);
    return NextResponse.json({ error: "Failed to load movements" }, { status: 500 });
  }
}
