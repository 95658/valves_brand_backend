import { prisma } from "@/lib/prisma";
import { corsOptionsResponse, storeError, storeJson } from "@/lib/cors";
import { serializeStoreProduct } from "@/lib/storeSerializers";
import { resolveTenantFromRequest } from "@/lib/tenantContext";

export async function OPTIONS(req: Request) {
  return corsOptionsResponse(req);
}

export async function GET(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const origin = req.headers.get("origin");

  try {
    const tenant = await resolveTenantFromRequest(req);
    const { slug } = await context.params;
    const normalized = slug.trim();
    if (!normalized) {
      return storeError("INVALID_SLUG", "Product slug is required", 400, { origin });
    }

    const product = await prisma.product.findFirst({
      where: {
        tenantId: tenant.id,
        OR: [
          { slug: normalized },
          { id: normalized },
          { name: { equals: normalized.replace(/-/g, " "), mode: "insensitive" } },
        ],
      },
      include: {
        variants: {
          orderBy: [{ size: "asc" }, { color: "asc" }],
        },
      },
    });

    if (!product) {
      return storeError("PRODUCT_NOT_FOUND", "Product not found", 404, { origin });
    }

    return storeJson(serializeStoreProduct(product, tenant.currency), {
      origin,
    });
  } catch (error) {
    console.error("GET /api/store/products/[slug] error:", error);
    return storeError(
      "STORE_PRODUCT_ERROR",
      "Failed to load product details",
      500,
      { origin }
    );
  }
}
