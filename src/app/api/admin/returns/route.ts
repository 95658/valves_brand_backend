import { NextResponse } from "next/server";
import { AdminRole, ReturnStatus } from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import { erpStore } from "@/lib/erpStore";
import { v } from "@/lib/validation";

const updateReturnSchema = v.object({
  returnId: v.string({ min: 1, max: 120 }),
  status: v.enum(Object.values(ReturnStatus) as [ReturnStatus, ...ReturnStatus[]]),
});

export async function GET(req: Request) {
  const auth = await requireAdminSession([
    AdminRole.OWNER,
    AdminRole.OPERATIONS,
    AdminRole.WAREHOUSE,
  ]);
  if (auth.error) return auth.error;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") || "ALL";

  let returns = erpStore.getReturnRequests(auth.session.tenantId);
  if (status !== "ALL") {
    returns = returns.filter((r) => r.status === status);
  }

  return NextResponse.json({ returns, total: returns.length });
}

export async function PATCH(req: Request) {
  const auth = await requireAdminSession([
    AdminRole.OWNER,
    AdminRole.OPERATIONS,
    AdminRole.WAREHOUSE,
  ]);
  if (auth.error) return auth.error;

  try {
    const body = await req.json().catch(() => null);
    const parsed = updateReturnSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid return update payload", issues: parsed.issues },
        { status: 400 }
      );
    }

    const updated = erpStore.updateReturnRequestStatus(
      parsed.data.returnId,
      auth.session.tenantId,
      parsed.data.status,
      auth.session.name
    );

    return NextResponse.json({ success: true, returnRequest: updated });
  } catch (error) {
    console.error("PATCH /api/admin/returns error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update return request" },
      { status: 400 }
    );
  }
}
