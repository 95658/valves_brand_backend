import { Product, ProductVariant } from "@prisma/client";

export type ProductWithVariants = Product & {
  variants: ProductVariant[];
};

const COLOR_HEX_MAP: Record<string, string> = {
  "Obsidian Black": "#09090b",
  "Titanium Charcoal": "#27272a",
  "Concrete Ash": "#71717a",
  "Sage Olive": "#3e4839",
  "Platinum Frost": "#EFECE6",
  "Oxidized Copper Accent": "#A64B2A",
  "Cairo Limestone": "#EAE4D9",
  "Carbon Matte": "#141416",
};

export function toProductSlug(name: string, id: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base ? `${base}-${id}` : id;
}

export function serializeStoreProduct(
  product: ProductWithVariants,
  currency: string = "EGP"
) {
  const variants = product.variants.map((v) => ({
    id: v.id,
    sku: v.sku,
    size: v.size,
    color: v.color,
    fabricGsm: v.fabricGsm,
    dropTag: v.dropTag,
    retailPriceEgp: Number(v.retailPriceEgp),
    stockQty: v.stockQty,
    lowStock: v.stockQty > 0 && v.stockQty <= v.lowStockThreshold,
    inStock: v.stockQty > 0,
  }));

  const sizes = Array.from(new Set(variants.map((v) => v.size)));
  const colorNames = Array.from(new Set(variants.map((v) => v.color)));
  const colors = colorNames.map((name) => ({
    name,
    hex: COLOR_HEX_MAP[name] || "#09090b",
  }));

  const prices = variants.map((v) => v.retailPriceEgp);
  const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
  const totalStock = variants.reduce((sum, v) => sum + v.stockQty, 0);
  const primaryGsm = variants[0]?.fabricGsm ?? 460;

  return {
    id: product.id,
    slug: product.id,
    name: product.name,
    nameAr: product.nameAr,
    collection: product.collection,
    tag: product.tag,
    description: product.description,
    details: Array.isArray(product.details) ? (product.details as string[]) : [],
    image: product.image,
    gallery: Array.isArray(product.gallery)
      ? (product.gallery as string[])
      : [product.image],
    price: minPrice,
    currency,
    fabricGsm: `${primaryGsm} GSM`,
    sizes,
    colors,
    totalStock,
    inStock: totalStock > 0,
    variants,
  };
}
