import React from "react";
import { resolveTenantFromRequest } from "@/lib/tenantContext";
import { SaasLandingPage } from "@/components/SaasLandingPage";
import StorefrontClient from "@/components/StorefrontClient";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ tenant?: string }>;
}) {
  const sp = await searchParams;
  const tenant = await resolveTenantFromRequest();

  if (tenant.isRootDomain && !sp?.tenant) {
    return <SaasLandingPage />;
  }

  return <StorefrontClient initialTenant={tenant.config} />;
}
