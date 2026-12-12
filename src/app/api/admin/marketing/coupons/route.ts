import { NextResponse } from "next/server";
import { erpStore } from "@/lib/erpStore";
import { AdminRole } from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import { v } from "@/lib/validation";

const createCouponSchema = v.object({
  code: v.string({ min: 2, max: 32 }),
  discountPercent: v.number({ int: true, min: 1, max: 90 }).optional(),
  discountEgp: v.number({ positive: true, max: 50000 }).optional(),
  minOrderEgp: v.number({ min: 0, max: 500000 }).optional(),
  usageLimit: v.number({ int: true, positive: true, max: 100000 }).optional(),
  expiresAt: v.string({ max: 64 }).optional(),
});

export async function GET() {
  const auth = await requireAdminSession([AdminRole.OWNER, AdminRole.OPERATIONS]);
  if (auth.error) return auth.error;

  try {
    const coupons = erpStore.getCoupons(auth.session.tenantId);
    return NextResponse.json({ coupons });
  } catch (error) {
    console.error("Coupons get error:", error);
    return NextResponse.json({ error: "Failed to load coupons" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdminSession([AdminRole.OWNER, AdminRole.OPERATIONS]);
  if (auth.error) return auth.error;

  try {
    const body = await req.json().catch(() => null);
    const parsed = createCouponSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid coupon payload", issues: parsed.issues },
        { status: 400 }
      );
    }

    if (!parsed.data.discountPercent && !parsed.data.discountEgp) {
      return NextResponse.json(
        { error: "Either discountPercent or discountEgp must be provided" },
        { status: 400 }
      );
    }

    const coupon = erpStore.createCoupon(
      {
        code: parsed.data.code.toUpperCase(),
        discountPercent: parsed.data.discountPercent,
        discountEgp: parsed.data.discountEgp,
        minOrderEgp: parsed.data.minOrderEgp,
        usageLimit: parsed.data.usageLimit,
        expiresAt: parsed.data.expiresAt,
        active: true,
      },
      auth.session.tenantId
    );

    return NextResponse.json({ success: true, coupon }, { status: 201 });
  } catch (error) {
    console.error("Coupons post error:", error);
    return NextResponse.json({ error: "Failed to create coupon" }, { status: 500 });
  }
}
