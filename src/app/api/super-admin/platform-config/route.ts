import { NextResponse } from "next/server";
import { AdminRole } from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import { getPlatformConfig, updatePlatformConfig } from "@/lib/platformBilling";
import { v } from "@/lib/validation";

const updatePlatformConfigSchema = v.object({
  instapayLink: v.string({ max: 400 }).optional(),
  instapayHandle: v.string({ max: 120 }).optional(),
  starterPriceEgp: v.number({ min: 0, max: 100000 }).optional(),
  proPriceEgp: v.number({ min: 0, max: 100000 }).optional(),
});

export async function GET() {
  const auth = await requireAdminSession([AdminRole.SUPER_ADMIN]);
  if (auth.error) return auth.error;

  const config = await getPlatformConfig();
  return NextResponse.json({ config });
}

export async function PATCH(req: Request) {
  const auth = await requireAdminSession([AdminRole.SUPER_ADMIN]);
  if (auth.error) return auth.error;

  try {
    const body = await req.json().catch(() => null);
    const parsed = updatePlatformConfigSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid platform config", issues: parsed.issues },
        { status: 400 }
      );
    }

    const updated = await updatePlatformConfig(parsed.data);
    return NextResponse.json({ success: true, config: updated });
  } catch (error) {
    console.error("PATCH /api/super-admin/platform-config error:", error);
    return NextResponse.json({ error: "Failed to save platform config" }, { status: 500 });
  }
}
