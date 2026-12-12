import { NextResponse } from "next/server";
import { erpStore } from "@/lib/erpStore";
import { AdminRole, StockMovementReason } from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import { v } from "@/lib/validation";

const adjustStockSchema = v.object({
  variantId: v.string({ min: 1, max: 120 }),
  changeQty: v.number({ int: true, min: -10000, max: 10000 }),
  reason: v.enum(
    Object.values(StockMovementReason) as [StockMovementReason, ...StockMovementReason[]]
  ),
  note: v.string({ max: 500 }).optional(),
});

export async function POST(req: Request) {
  const auth = await requireAdminSession([AdminRole.OWNER, AdminRole.WAREHOUSE]);
  if (auth.error) return auth.error;

  try {
    const body = await req.json().catch(() => null);
    const parsed = adjustStockSchema.safeParse(body);

    if (!parsed.success || parsed.data?.changeQty === 0) {
      return NextResponse.json(
        {
          error: "Invalid stock adjustment payload (changeQty must be a non-zero integer)",
          issues: parsed.success ? [{ path: "body.changeQty", message: "Must be non-zero" }] : parsed.issues,
        },
        { status: 400 }
      );
    }

    const existing = erpStore.getVariantById(parsed.data.variantId, auth.session.tenantId);
    if (!existing) {
      return NextResponse.json({ error: "Variant not found" }, { status: 404 });
    }

    const updated = erpStore.adjustStock(
      parsed.data.variantId,
      parsed.data.changeQty,
      parsed.data.reason,
      parsed.data.note,
      auth.session.name
    );

    return NextResponse.json({
      success: true,
      variant: updated,
    });
  } catch (error) {
    console.error("Adjust stock error:", error);
    return NextResponse.json({ error: "Failed to adjust stock" }, { status: 500 });
  }
}
