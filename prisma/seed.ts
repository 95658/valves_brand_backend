import {
  PrismaClient,
  AdminRole,
  TenantPlan,
  SubscriptionStatus,
  ExpenseCategory,
} from "@prisma/client";
import { PRODUCTS } from "../src/data/products";

const prisma = new PrismaClient();

async function main() {
  // 1. Upsert default VALVES Tenant (#1)
  const valvesTenant = await prisma.tenant.upsert({
    where: { slug: "valves" },
    update: {},
    create: {
      id: "tenant-valves-default",
      name: "VALVES",
      slug: "valves",
      primaryColor: "#A64B2A",
      currency: "EGP",
      plan: TenantPlan.PRO,
      subscriptionStatus: SubscriptionStatus.ACTIVE,
      themeConfig: {
        brandName: "VALVES",
        brandNameAr: "فالفز",
        tagline: "Architectural streetwear & minimalist casuals. Cairo, Egypt.",
        taglineAr: "أزياء ستريتوير معمارية وأساسيات مريحة. القاهرة، مصر.",
      },
    },
  });

  // 2. StoreSettings for VALVES
  await prisma.storeSettings.upsert({
    where: { tenantId: valvesTenant.id },
    update: {},
    create: {
      tenantId: valvesTenant.id,
      freeShippingThresholdEgp: 2000,
      standardShippingFeeEgp: 75,
    },
  });

  // 3. Admin Users (Owner, Operations, Warehouse, Super Admin)
  const adminSeeds = [
    {
      email: "owner@valves.eg",
      name: "Ahmed Abdelfatah",
      role: AdminRole.OWNER,
      passwordHash: "valves-owner-2026",
    },
    {
      email: "ops@valves.eg",
      name: "Laila Sherif",
      role: AdminRole.OPERATIONS,
      passwordHash: "valves-ops-2026",
    },
    {
      email: "wh@valves.eg",
      name: "Mahmoud Hassan",
      role: AdminRole.WAREHOUSE,
      passwordHash: "valves-wh-2026",
    },
    {
      email: "super@valves.eg",
      name: "Platform Super Admin",
      role: AdminRole.SUPER_ADMIN,
      passwordHash: "valves-super-2026",
    },
  ];

  for (const admin of adminSeeds) {
    await prisma.adminUser.upsert({
      where: {
        tenantId_email: {
          tenantId: valvesTenant.id,
          email: admin.email,
        },
      },
      update: {},
      create: {
        tenantId: valvesTenant.id,
        email: admin.email,
        name: admin.name,
        role: admin.role,
        passwordHash: admin.passwordHash,
      },
    });
  }

  // 4. Products & Variants
  const sizes = ["S", "M", "L", "XL"];
  for (const prod of PRODUCTS) {
    const dbProduct = await prisma.product.upsert({
      where: {
        tenantId_slug: {
          tenantId: valvesTenant.id,
          slug: prod.id,
        },
      },
      update: {},
      create: {
        tenantId: valvesTenant.id,
        slug: prod.id,
        name: prod.name,
        collection: prod.collection,
        tag: prod.tag,
        description: prod.description,
        details: prod.details,
        image: prod.image,
        gallery: prod.gallery,
      },
    });

    const gsmNumber = parseInt(prod.fabricGsm.replace(/\D/g, ""), 10) || 460;
    const costRatio = prod.price > 1800 ? 0.35 : 0.42;
    const unitCost = Math.round(prod.price * costRatio);

    for (const color of prod.colors) {
      const colSlug = color.name.split(" ")[0].toUpperCase().substring(0, 3);
      for (const sz of prod.sizes.length ? prod.sizes : sizes) {
        const sku = `VLV-${prod.id.replace("v-", "").toUpperCase()}-${colSlug}-${sz}`;
        await prisma.productVariant.upsert({
          where: {
            productId_sku: {
              productId: dbProduct.id,
              sku,
            },
          },
          update: {},
          create: {
            productId: dbProduct.id,
            sku,
            size: sz,
            color: color.name,
            fabricGsm: gsmNumber,
            dropTag: prod.tag || "DROP 01",
            retailPriceEgp: prod.price,
            unitCostEgp: unitCost,
            stockQty: 12,
            lowStockThreshold: 4,
          },
        });
      }
    }
  }

  // 5. Default Coupons
  await prisma.coupon.upsert({
    where: {
      tenantId_code: {
        tenantId: valvesTenant.id,
        code: "VALVES10",
      },
    },
    update: {},
    create: {
      tenantId: valvesTenant.id,
      code: "VALVES10",
      discountPercent: 10,
      minOrderEgp: 1500,
      usageLimit: 500,
      active: true,
    },
  });

  // 6. Initial Expense sample
  const existingExpenses = await prisma.expense.count({
    where: { tenantId: valvesTenant.id },
  });
  if (existingExpenses === 0) {
    await prisma.expense.create({
      data: {
        tenantId: valvesTenant.id,
        category: ExpenseCategory.META_ADS,
        amountEgp: 14500,
        incurredDate: new Date(),
        notes: "DROP 01 Launch Campaign",
      },
    });
  }

  console.log(`Seeded VALVES tenant (${valvesTenant.id}) successfully.`);
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
