import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { corsOptionsResponse, storeError, storeJson } from "@/lib/cors";
import { serializeStoreProduct } from "@/lib/storeSerializers";
import { resolveTenantFromRequest } from "@/lib/tenantContext";

export async function OPTIONS(req: Request) {
  return corsOptionsResponse(req);
}

export async function GET(req: Request) {
  const origin = req.headers.get("origin");

  try {
    const tenant = await resolveTenantFromRequest(req);
    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category")?.trim();
    const size = searchParams.get("size")?.trim();
    const search = searchParams.get("search")?.trim();
    const sort = searchParams.get("sort")?.trim() || "featured";

    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, parseInt(searchParams.get("limit") || "20", 10) || 20)
    );
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      tenantId: tenant.id,
    };

    if (category && category.toLowerCase() !== "all") {
      where.collection = { equals: category, mode: "insensitive" };
    }

    if (size) {
      where.variants = {
        some: {
          size: { equals: size, mode: "insensitive" },
          stockQty: { gt: 0 },
        },
      };
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { nameAr: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
        { tag: { contains: search, mode: "insensitive" } },
      ];
    }

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          variants: {
            orderBy: [{ size: "asc" }, { color: "asc" }],
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.product.count({ where }),
    ]);

    const serialized = products.map((p) =>
      serializeStoreProduct(p, tenant.currency)
    );

    if (sort === "price-asc") {
      serialized.sort((a, b) => a.price - b.price);
    } else if (sort === "price-desc") {
      serialized.sort((a, b) => b.price - a.price);
    }

    return storeJson(serialized, {
      origin,
      meta: {
        tenantSlug: tenant.slug,
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error("GET /api/store/products error:", error);
    return storeError(
      "STORE_PRODUCTS_ERROR",
      "Failed to fetch storefront products",
      500,
      { origin }
    );
  }
}
