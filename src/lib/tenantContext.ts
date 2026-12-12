import { headers } from "next/headers";
import { DEFAULT_TENANT_ID, ErpTenant, erpStore } from "@/lib/erpStore";
import { DEFAULT_TENANT_CONFIG, TenantConfig } from "@/lib/tenantConfig";

export interface ResolvedTenant {
  id: string;
  slug: string;
  name: string;
  nameAr?: string;
  currency: string;
  primaryColor: string;
  logoUrl?: string;
  isRootDomain: boolean;
  erpTenant: ErpTenant;
  config: TenantConfig;
}

export function parseHostToTenant(hostHeader: string | null): {
  tenantSlug: string;
  isRootDomain: boolean;
} {
  if (!hostHeader) {
    return { tenantSlug: "valves", isRootDomain: true };
  }

  const host = hostHeader.split(":")[0].trim().toLowerCase();

  // Exact root domains (no subdomain) -> SaaS landing page
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "valves.store" ||
    host === "www.valves.store"
  ) {
    return { tenantSlug: "valves", isRootDomain: true };
  }

  // Subdomain on localhost (e.g. valves.localhost, testbrand.localhost)
  if (host.endsWith(".localhost")) {
    const sub = host.replace(".localhost", "").split(".")[0];
    if (sub && sub !== "www") {
      return { tenantSlug: sub, isRootDomain: false };
    }
    return { tenantSlug: "valves", isRootDomain: true };
  }

  // Multi-part domain (e.g. brand.valves.store or custom domain)
  const parts = host.split(".");
  if (parts.length >= 3 && parts[0] !== "www") {
    return { tenantSlug: parts[0], isRootDomain: false };
  }

  return { tenantSlug: host, isRootDomain: false };
}

export function buildTenantConfig(tenant: ErpTenant): TenantConfig {
  return {
    ...DEFAULT_TENANT_CONFIG,
    id: tenant.id,
    slug: tenant.slug,
    brandName: tenant.name,
    brandNameAr: tenant.nameAr || tenant.name,
    currency: tenant.currency,
    logo: {
      text: tenant.name,
      textAr: tenant.nameAr || tenant.name,
    },
    palette: {
      light: {
        ...DEFAULT_TENANT_CONFIG.palette.light,
        accent: tenant.primaryColor || DEFAULT_TENANT_CONFIG.palette.light.accent,
      },
      dark: {
        ...DEFAULT_TENANT_CONFIG.palette.dark,
        accent: tenant.primaryColor || DEFAULT_TENANT_CONFIG.palette.dark.accent,
      },
    },
  };
}

export function resolveTenantFromSlug(
  slug?: string | null,
  isRootDomain: boolean = false
): ResolvedTenant {
  const erpTenant =
    (slug ? erpStore.getTenantBySlug(slug) : undefined) ||
    erpStore.getTenantById(DEFAULT_TENANT_ID)!;

  return {
    id: erpTenant.id,
    slug: erpTenant.slug,
    name: erpTenant.name,
    nameAr: erpTenant.nameAr,
    currency: erpTenant.currency,
    primaryColor: erpTenant.primaryColor,
    logoUrl: erpTenant.logoUrl,
    isRootDomain,
    erpTenant,
    config: buildTenantConfig(erpTenant),
  };
}

export async function resolveTenantFromRequest(req?: Request): Promise<ResolvedTenant> {
  if (req) {
    const headerSlug = req.headers.get("x-tenant-slug");
    const host = req.headers.get("host");
    const parsed = parseHostToTenant(host);
    const slug = headerSlug || parsed.tenantSlug;
    const isRoot = req.headers.get("x-is-saas-root") === "1" && !headerSlug;
    return resolveTenantFromSlug(slug, isRoot);
  }

  const hdrs = await headers();
  const headerSlug = hdrs.get("x-tenant-slug");
  const isRoot = hdrs.get("x-is-saas-root") === "1";
  const parsed = parseHostToTenant(hdrs.get("host"));
  return resolveTenantFromSlug(headerSlug || parsed.tenantSlug, isRoot);
}
