import { NextResponse } from "next/server";
import { erpStore } from "@/lib/erpStore";
import { AdminRole } from "@prisma/client";
import { requireAdminSession } from "@/lib/auth";
import { v } from "@/lib/validation";

const updateSettingsSchema = v.object({
  instapayEnabled: v.boolean().optional(),
  instapayLink: v.string({ max: 300 }).optional(),
  instapayHandle: v.string({ max: 120 }).optional(),
  codEnabled: v.boolean().optional(),
  freeShippingThresholdEgp: v.number({ min: 0, max: 100000 }).optional(),
  standardShippingFeeEgp: v.number({ min: 0, max: 10000 }).optional(),
  defaultShippingFee: v.number({ min: 0, max: 10000 }).optional(),
  expressDeliveryHours: v.string({ min: 1, max: 64 }).optional(),
  dispatchHub: v.string({ min: 1, max: 160 }).optional(),
  autoStockDeduction: v.boolean().optional(),
  lowStockGlobalThreshold: v.number({ int: true, min: 0, max: 1000 }).optional(),
  whatsappCodConfirmEnabled: v.boolean().optional(),
  whatsappTemplateName: v.string({ max: 120 }).optional(),
  whatsappPhoneNumberId: v.string({ max: 120 }).optional(),
  governorates: v
    .array(
      v.object({
        name: v.string({ min: 1, max: 120 }),
        fee: v.number({ min: 0, max: 10000 }),
        active: v.boolean(),
      }),
      { min: 1, max: 50 }
    )
    .optional(),
});

function serializeSettings(s: ReturnType<typeof erpStore.getStoreSettings>) {
  return {
    ...s,
    governorates: Object.entries(s.shippingFeesByGovernorate).map(([name, fee]) => ({
      name,
      fee,
      active: true,
    })),
  };
}

export async function GET() {
  const auth = await requireAdminSession([AdminRole.OWNER, AdminRole.OPERATIONS]);
  if (auth.error) return auth.error;

  const current = erpStore.getStoreSettings(auth.session.tenantId);
  const users = erpStore.getAdminUsers(auth.session.tenantId).map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
  }));

  return NextResponse.json({
    settings: serializeSettings(current),
    adminUsers: users,
  });
}

export async function PUT(req: Request) {
  const auth = await requireAdminSession([AdminRole.OWNER]);
  if (auth.error) return auth.error;

  try {
    const body = await req.json().catch(() => null);
    const parsed = updateSettingsSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid settings payload", issues: parsed.issues },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const current = erpStore.getStoreSettings(auth.session.tenantId);

    const shippingFeesByGovernorate = d.governorates
      ? Object.fromEntries(d.governorates.map((g) => [g.name, g.fee]))
      : current.shippingFeesByGovernorate;

    const updated = erpStore.updateStoreSettings(auth.session.tenantId, {
      ...(d.instapayEnabled !== undefined ? { instapayEnabled: d.instapayEnabled } : {}),
      ...(d.instapayLink !== undefined ? { instapayLink: d.instapayLink } : {}),
      ...(d.instapayHandle !== undefined ? { instapayHandle: d.instapayHandle } : {}),
      ...(d.codEnabled !== undefined ? { codEnabled: d.codEnabled } : {}),
      ...(d.freeShippingThresholdEgp !== undefined
        ? { freeShippingThresholdEgp: d.freeShippingThresholdEgp }
        : {}),
      ...(d.standardShippingFeeEgp !== undefined
        ? {
            standardShippingFeeEgp: d.standardShippingFeeEgp,
            defaultShippingFee: d.standardShippingFeeEgp,
          }
        : {}),
      ...(d.defaultShippingFee !== undefined
        ? {
            defaultShippingFee: d.defaultShippingFee,
            standardShippingFeeEgp: d.defaultShippingFee,
          }
        : {}),
      ...(d.expressDeliveryHours !== undefined
        ? { expressDeliveryHours: d.expressDeliveryHours }
        : {}),
      ...(d.dispatchHub !== undefined ? { dispatchHub: d.dispatchHub } : {}),
      ...(d.autoStockDeduction !== undefined
        ? { autoStockDeduction: d.autoStockDeduction }
        : {}),
      ...(d.lowStockGlobalThreshold !== undefined
        ? { lowStockGlobalThreshold: d.lowStockGlobalThreshold }
        : {}),
      ...(d.whatsappCodConfirmEnabled !== undefined
        ? { whatsappCodConfirmEnabled: d.whatsappCodConfirmEnabled }
        : {}),
      whatsappConfig: {
        ...current.whatsappConfig,
        ...(d.whatsappTemplateName !== undefined
          ? { templateName: d.whatsappTemplateName }
          : {}),
        ...(d.whatsappPhoneNumberId !== undefined
          ? {
              phoneNumberId: d.whatsappPhoneNumberId,
              mockMode: !d.whatsappPhoneNumberId,
            }
          : {}),
      },
      shippingFeesByGovernorate,
    });

    return NextResponse.json({
      success: true,
      settings: serializeSettings(updated),
    });
  } catch (error) {
    console.error("Settings put error:", error);
    return NextResponse.json({ error: "Failed to update settings" }, { status: 500 });
  }
}
