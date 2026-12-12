import { NextResponse } from "next/server";
import { erpStore } from "@/lib/erpStore";
import { AdminRole, ExpenseCategory } from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import { v } from "@/lib/validation";

const createExpenseSchema = v.object({
  category: v.enum(
    Object.values(ExpenseCategory) as [ExpenseCategory, ...ExpenseCategory[]]
  ),
  amountEgp: v.number({ positive: true, max: 10_000_000 }),
  incurredDate: v.string({ min: 8, max: 32 }),
  notes: v.string({ max: 500 }).optional(),
});

export async function GET() {
  const auth = await requireAdminSession([AdminRole.OWNER, AdminRole.OPERATIONS]);
  if (auth.error) return auth.error;

  try {
    const expenses = erpStore.getExpenses(auth.session.tenantId);
    return NextResponse.json({ expenses });
  } catch (error) {
    console.error("Expenses get error:", error);
    return NextResponse.json({ error: "Failed to load expenses" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdminSession([AdminRole.OWNER, AdminRole.OPERATIONS]);
  if (auth.error) return auth.error;

  try {
    const body = await req.json().catch(() => null);
    const parsed = createExpenseSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid expense payload", issues: parsed.issues },
        { status: 400 }
      );
    }

    const exp = erpStore.addExpense(
      {
        category: parsed.data.category,
        amountEgp: parsed.data.amountEgp,
        incurredDate: parsed.data.incurredDate,
        notes: parsed.data.notes,
        createdByName: auth.session.name,
      },
      auth.session.tenantId
    );

    return NextResponse.json({ success: true, expense: exp }, { status: 201 });
  } catch (error) {
    console.error("Expenses post error:", error);
    return NextResponse.json({ error: "Failed to create expense" }, { status: 500 });
  }
}
