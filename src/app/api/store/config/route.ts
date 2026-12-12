import { corsOptionsResponse, storeJson } from "@/lib/cors";
import { erpStore } from "@/lib/erpStore";
import { resolveTenantFromRequest } from "@/lib/tenantContext";

export async function OPTIONS(req: Request) {
  return corsOptionsResponse(req);
}

export async function GET(req: Request) {
  const origin = req.headers.get("origin");
  const tenant = await resolveTenantFromRequest(req);
  const settings = erpStore.getStoreSettings(tenant.id);

  return storeJson(
    {
      tenantSlug: tenant.slug,
      brandName: tenant.name,
      currency: tenant.currency,
      codEnabled: settings.codEnabled,
      instapayEnabled: settings.instapayEnabled,
      instapayLink: settings.instapayLink,
      instapayHandle: settings.instapayHandle,
      freeShippingThresholdEgp: settings.freeShippingThresholdEgp,
      defaultShippingFee: settings.defaultShippingFee,
      shippingFeesByGovernorate: settings.shippingFeesByGovernorate,
      whatsappCodConfirmEnabled: settings.whatsappCodConfirmEnabled,
    },
    { origin }
  );
}
