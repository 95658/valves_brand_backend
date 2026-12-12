import {
  AdminRole,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  CodSettlementStatus,
  CodConfirmationStatus,
  StockMovementReason,
  ExpenseCategory,
  AnalyticsEventType,
  TenantPlan,
  SubscriptionStatus,
  ReturnType,
  ReturnStatus,
} from "@prisma/client";
import { PRODUCTS } from "@/data/products";

export const DEFAULT_TENANT_ID = "tenant-valves-default";

export interface ErpTenant {
  id: string;
  name: string;
  nameAr?: string;
  slug: string;
  customDomain?: string;
  logoUrl?: string;
  primaryColor: string;
  currency: string;
  plan: TenantPlan;
  subscriptionStatus: SubscriptionStatus;
  trialEndsAt?: string;
  createdAt: string;
}

export interface ErpProductVariant {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  size: string;
  color: string;
  fabricGsm: number;
  dropTag: string;
  retailPriceEgp: number;
  unitCostEgp: number;
  stockQty: number;
  lowStockThreshold: number;
  updatedAt: string;
}

export interface ErpStockMovement {
  id: string;
  variantId: string;
  sku: string;
  productName: string;
  changeQty: number;
  reason: StockMovementReason;
  orderId?: string;
  adminUserName?: string;
  note?: string;
  createdAt: string;
}

export interface ErpOrderItem {
  id: string;
  orderId: string;
  variantId?: string;
  sku: string;
  productName: string;
  size: string;
  color: string;
  quantity: number;
  unitPriceEgp: number;
  unitCostSnapshotEgp: number;
}

export interface ErpOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  governorate: string;
  city: string;
  address: string;
  notes?: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentReference?: string;
  paymentProofUrl?: string;
  codSettlementStatus: CodSettlementStatus;
  codConfirmationStatus: CodConfirmationStatus;
  whatsappMessageId?: string;
  subtotalEgp: number;
  discountEgp: number;
  shippingFeeEgp: number;
  totalEgp: number;
  couponCode?: string;
  deliveredAt?: string;
  settledAt?: string;
  createdAt: string;
  updatedAt: string;
  items: ErpOrderItem[];
}

export interface ErpExpense {
  id: string;
  category: ExpenseCategory;
  amountEgp: number;
  incurredDate: string; // YYYY-MM-DD
  notes?: string;
  createdByName: string;
  createdAt: string;
}

export interface ErpAnalyticsEvent {
  id: string;
  sessionId: string;
  eventType: AnalyticsEventType;
  pagePath: string;
  productId?: string;
  orderId?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  referrer?: string;
  deviceType?: string;
  createdAt: string;
}

export interface ErpCoupon {
  id: string;
  code: string;
  discountPercent?: number;
  discountEgp?: number;
  minOrderEgp?: number;
  usageLimit?: number;
  usageCount: number;
  expiresAt?: string;
  active: boolean;
}

export interface ErpReturnRequest {
  id: string;
  tenantId: string;
  orderId: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  type: ReturnType;
  reason: string;
  requestedVariantId?: string;
  requestedVariantLabel?: string;
  status: ReturnStatus;
  shippingFee: number;
  createdAt: string;
  updatedAt: string;
}

export interface TenantStoreSettings {
  tenantId: string;
  instapayEnabled: boolean;
  instapayLink: string;
  instapayHandle: string;
  codEnabled: boolean;
  freeShippingThresholdEgp: number;
  standardShippingFeeEgp: number;
  defaultShippingFee: number;
  expressDeliveryHours: string;
  dispatchHub: string;
  autoStockDeduction: boolean;
  lowStockGlobalThreshold: number;
  shippingFeesByGovernorate: Record<string, number>;
  whatsappCodConfirmEnabled: boolean;
  whatsappConfig: {
    phoneNumberId?: string;
    templateName?: string;
    mockMode: boolean;
  };
}

export interface ErpAdminUser {
  id: string;
  tenantId: string;
  name: string;
  email: string;
  role: AdminRole;
  password: string;
}

// -------------------------------------------------------------
// SEED GENERATION FOR REALISTIC PRODUCTION DEV EXPERIENCE
// -------------------------------------------------------------

function generateInitialVariants(): ErpProductVariant[] {
  const list: ErpProductVariant[] = [];
  const sizes = ["S", "M", "L", "XL", "XXL"];

  PRODUCTS.forEach((prod) => {
    const costRatio = prod.price > 1800 ? 0.35 : 0.42;
    const unitCost = Math.round(prod.price * costRatio);
    const gsmNumber = parseInt(prod.fabricGsm.replace(/\D/g, "")) || 460;

    prod.colors.forEach((col) => {
      const colSlug = col.name.split(" ")[0].toUpperCase().substring(0, 3);
      sizes.forEach((sz, idx) => {
        const idSlug = prod.id.replace("v-", "").toUpperCase();
        const sku = `VLV-${idSlug}-${colSlug}-${sz}`;
        // Realistic varied stock level
        const stockQty = Math.max(0, 14 - (idx * 3) + ((prod.name.length + col.name.length) % 7));
        list.push({
          id: `var-${sku}`,
          productId: prod.id,
          productName: prod.name,
          sku,
          size: sz,
          color: col.name,
          fabricGsm: gsmNumber,
          dropTag: prod.tag || "DROP 01",
          retailPriceEgp: prod.price,
          unitCostEgp: unitCost,
          stockQty,
          lowStockThreshold: 4,
          updatedAt: new Date().toISOString(),
        });
      });
    });
  });

  return list;
}

function generateInitialOrders(variants: ErpProductVariant[]): ErpOrder[] {
  const governorates = ["Cairo", "Giza", "Alexandria", "Dakahlia (Mansoura)", "Red Sea (Hurghada)", "Assiut"];
  const citiesMap: Record<string, string[]> = {
    Cairo: ["New Cairo", "Maadi", "Zamalek", "Heliopolis", "Nasr City"],
    Giza: ["Sheikh Zayed", "6th of October", "Dokki", "Mohandessin"],
    Alexandria: ["Smouha", "Gleem", "Kafr Abdo", "Roushdy"],
    "Dakahlia (Mansoura)": ["Mansoura Downtown", "Toriel", "Gomhoria"],
    "Red Sea (Hurghada)": ["El Gouna", "Sahl Hasheesh", "Hurghada Marina"],
    Assiut: ["Assiut University District", "Nasser City"],
  };

  const statuses: OrderStatus[] = [
    OrderStatus.DELIVERED,
    OrderStatus.DELIVERED,
    OrderStatus.SHIPPED,
    OrderStatus.CONFIRMED,
    OrderStatus.PACKED,
    OrderStatus.PENDING,
    OrderStatus.RETURNED,
    OrderStatus.CANCELLED,
  ];

  const clientNames = [
    "Omar El-Sayed", "Kareem Tarek", "Youssef Mansour", "Nourhan El-Shamy",
    "Ahmed Zaki", "Salma Khater", "Mostafa Gad", "Farida Rostom",
    "Mahmoud Ezzat", "Zeina Abdel-Rahman", "Tamer Hosny", "Dina Shokry",
    "Hussein Radwan", "Sherif Bahaa", "Mariam Fahmy", "Tarek El-Kady",
  ];

  const orders: ErpOrder[] = [];
  const now = new Date();

  for (let i = 0; i < 48; i++) {
    const orderDate = new Date(now.getTime() - i * (14 * 60 * 60 * 1000) - ((i % 5) * 45 * 60 * 1000));
    const gov = governorates[i % governorates.length];
    const cities = citiesMap[gov] || ["Downtown"];
    const city = cities[i % cities.length];
    const client = clientNames[i % clientNames.length];
    const status = i < 3 ? OrderStatus.PENDING : statuses[i % statuses.length];
    const isCod = i % 4 !== 1;
    const paymentMethod = isCod ? PaymentMethod.COD : PaymentMethod.INSTAPAY;

    let codSettlementStatus: CodSettlementStatus = CodSettlementStatus.UNCOLLECTED;
    let paymentStatus: PaymentStatus = PaymentStatus.UNPAID;
    let codConfirmationStatus: CodConfirmationStatus = CodConfirmationStatus.PENDING;

    if (paymentMethod === PaymentMethod.COD) {
      if (status === OrderStatus.DELIVERED) {
        codSettlementStatus = i % 2 === 0 ? CodSettlementStatus.SETTLED : CodSettlementStatus.WITH_COURIER;
        paymentStatus = i % 2 === 0 ? PaymentStatus.PAID : PaymentStatus.UNPAID;
        codConfirmationStatus = CodConfirmationStatus.CONFIRMED;
      } else if (status === OrderStatus.SHIPPED || status === OrderStatus.CONFIRMED) {
        codSettlementStatus = status === OrderStatus.SHIPPED ? CodSettlementStatus.WITH_COURIER : CodSettlementStatus.UNCOLLECTED;
        codConfirmationStatus = CodConfirmationStatus.CONFIRMED;
      } else if (status === OrderStatus.CANCELLED) {
        codConfirmationStatus = CodConfirmationStatus.CANCELLED_BY_CUSTOMER;
      }
    } else {
      paymentStatus = status === OrderStatus.PENDING ? PaymentStatus.PENDING_VERIFICATION : PaymentStatus.PAID;
      codSettlementStatus = paymentStatus === PaymentStatus.PAID ? CodSettlementStatus.SETTLED : CodSettlementStatus.UNCOLLECTED;
      codConfirmationStatus = CodConfirmationStatus.CONFIRMED;
    }

    // Pick 1-3 items
    const itemCount = (i % 3) + 1;
    const items: ErpOrderItem[] = [];
    let subtotal = 0;

    for (let j = 0; j < itemCount; j++) {
      const v = variants[(i * 3 + j * 7) % variants.length];
      const qty = (j % 2) + 1;
      subtotal += v.retailPriceEgp * qty;
      items.push({
        id: `item-${i}-${j}`,
        orderId: `VLV-${8900 - i}`,
        variantId: v.id,
        sku: v.sku,
        productName: v.productName,
        size: v.size,
        color: v.color,
        quantity: qty,
        unitPriceEgp: v.retailPriceEgp,
        unitCostSnapshotEgp: v.unitCostEgp,
      });
    }

    const discount = i % 5 === 0 ? Math.round(subtotal * 0.1) : 0;
    const shippingFee = subtotal >= 2000 ? 0 : 75;
    const total = subtotal - discount + shippingFee;

    orders.push({
      id: `ord-${8900 - i}`,
      orderNumber: `VLV-${8900 - i}`,
      customerName: client,
      customerPhone: `+20 10${Math.floor(10000000 + Math.random() * 90000000)}`,
      customerEmail: `${client.toLowerCase().replace(/[^a-z]/g, "")}@example.com`,
      governorate: gov,
      city,
      address: `Building ${12 + (i % 30)}, Road ${100 + (i * 2)}, District ${1 + (i % 5)}`,
      notes: i % 4 === 0 ? "Please call 1 hour prior to arrival." : undefined,
      status,
      paymentMethod,
      paymentStatus,
      paymentReference: paymentMethod === PaymentMethod.INSTAPAY ? `IPN-${8900 - i}` : undefined,
      codSettlementStatus,
      codConfirmationStatus,
      subtotalEgp: subtotal,
      discountEgp: discount,
      shippingFeeEgp: shippingFee,
      totalEgp: total,
      couponCode: discount > 0 ? "VALVES10" : undefined,
      deliveredAt: status === OrderStatus.DELIVERED ? new Date(orderDate.getTime() + 48 * 3600000).toISOString() : undefined,
      settledAt: codSettlementStatus === CodSettlementStatus.SETTLED ? new Date(orderDate.getTime() + 72 * 3600000).toISOString() : undefined,
      createdAt: orderDate.toISOString(),
      updatedAt: orderDate.toISOString(),
      items,
    });
  }

  return orders;
}

function generateInitialExpenses(): ErpExpense[] {
  const expenses: ErpExpense[] = [
    {
      id: "exp-01",
      category: ExpenseCategory.META_ADS,
      amountEgp: 14500,
      incurredDate: new Date(Date.now() - 3 * 86400000).toISOString().split("T")[0],
      notes: "Instagram Reels & Feed Conversion Campaign - DROP 01 Launch",
      createdByName: "Ahmed Abdelfatah (Owner)",
      createdAt: new Date().toISOString(),
    },
    {
      id: "exp-02",
      category: ExpenseCategory.TIKTOK_ADS,
      amountEgp: 8200,
      incurredDate: new Date(Date.now() - 5 * 86400000).toISOString().split("T")[0],
      notes: "Spark Ads on 460 GSM Heavyweight Texture video showcase",
      createdByName: "Ahmed Abdelfatah (Owner)",
      createdAt: new Date().toISOString(),
    },
    {
      id: "exp-03",
      category: ExpenseCategory.PACKAGING,
      amountEgp: 6400,
      incurredDate: new Date(Date.now() - 8 * 86400000).toISOString().split("T")[0],
      notes: "Custom matte black rigid boxes & embossed heavy tissue paper",
      createdByName: "Operations Lead",
      createdAt: new Date().toISOString(),
    },
    {
      id: "exp-04",
      category: ExpenseCategory.STUDIO,
      amountEgp: 9500,
      incurredDate: new Date(Date.now() - 14 * 86400000).toISOString().split("T")[0],
      notes: "Architectural Concrete Studio Rental + Editorial Lighting in Downtown Cairo",
      createdByName: "Ahmed Abdelfatah (Owner)",
      createdAt: new Date().toISOString(),
    },
    {
      id: "exp-05",
      category: ExpenseCategory.PRODUCTION,
      amountEgp: 32000,
      incurredDate: new Date(Date.now() - 20 * 86400000).toISOString().split("T")[0],
      notes: "Cairo Yarn Milling Batch 02 - 460 GSM French Terry replenishment",
      createdByName: "Warehouse Manager",
      createdAt: new Date().toISOString(),
    },
    {
      id: "exp-06",
      category: ExpenseCategory.MISC,
      amountEgp: 1850,
      incurredDate: new Date(Date.now() - 2 * 86400000).toISOString().split("T")[0],
      notes: "Atelier courier dispatch and Bosta express packaging tape",
      createdByName: "Operations Lead",
      createdAt: new Date().toISOString(),
    },
  ];
  return expenses;
}

function generateInitialMovements(variants: ErpProductVariant[]): ErpStockMovement[] {
  const movements: ErpStockMovement[] = [];
  variants.slice(0, 15).forEach((v, idx) => {
    movements.push({
      id: `mov-${idx}-1`,
      variantId: v.id,
      sku: v.sku,
      productName: v.productName,
      changeQty: 25,
      reason: StockMovementReason.RESTOCK,
      adminUserName: "Warehouse Lead",
      note: "Initial Batch Delivery from Cairo Mill",
      createdAt: new Date(Date.now() - (idx + 5) * 86400000).toISOString(),
    });

    if (idx % 3 === 0) {
      movements.push({
        id: `mov-${idx}-2`,
        variantId: v.id,
        sku: v.sku,
        productName: v.productName,
        changeQty: -2,
        reason: StockMovementReason.ORDER_CONFIRMED,
        orderId: `VLV-${8920 - idx}`,
        note: `Order VLV-${8920 - idx} dispatched`,
        createdAt: new Date(Date.now() - idx * 43200000).toISOString(),
      });
    }
  });

  return movements;
}

function generateInitialAnalytics(): ErpAnalyticsEvent[] {
  const events: ErpAnalyticsEvent[] = [];
  const sources = [
    { src: "instagram", med: "cpc", camp: "drop01_reels" },
    { src: "tiktok", med: "spark_ad", camp: "heavyweight_texture" },
    { src: "direct", med: "none", camp: "none" },
    { src: "meta_ads", med: "paid_social", camp: "retargeting_cart" },
    { src: "google", med: "organic", camp: "brand_search" },
  ];
  const paths = ["/", "/#collection", "/#materials", "/cart", "/checkout"];
  const devices = ["mobile", "mobile", "desktop", "mobile", "tablet"];

  const now = Date.now();
  for (let i = 0; i < 280; i++) {
    const timestamp = new Date(now - i * (28 * 60 * 1000));
    const s = sources[i % sources.length];
    const path = paths[i % paths.length];
    const device = devices[i % devices.length];

    let eventType: AnalyticsEventType = AnalyticsEventType.PAGE_VIEW;
    if (i % 7 === 0) eventType = AnalyticsEventType.PRODUCT_VIEW;
    else if (i % 13 === 0) eventType = AnalyticsEventType.ADD_TO_BAG;
    else if (i % 29 === 0) eventType = AnalyticsEventType.BEGIN_CHECKOUT;
    else if (i % 53 === 0) eventType = AnalyticsEventType.PURCHASE;

    events.push({
      id: `evt-${i}`,
      sessionId: `sess-${Math.floor(i / 4)}-${s.src}`,
      eventType,
      pagePath: path,
      productId: eventType !== AnalyticsEventType.PAGE_VIEW ? "v-stw-01" : undefined,
      orderId: eventType === AnalyticsEventType.PURCHASE ? `VLV-${8920 - (i % 20)}` : undefined,
      utmSource: s.src,
      utmMedium: s.med,
      utmCampaign: s.camp,
      deviceType: device,
      createdAt: timestamp.toISOString(),
    });
  }

  return events;
}

// -------------------------------------------------------------
// IN-MEMORY SINGLETON STORE (WITH PRISMA PARALLEL PERSISTENCE)
// -------------------------------------------------------------

class ErpDataStore {
  private tenants: ErpTenant[] = [];
  private settingsByTenant: Map<string, TenantStoreSettings> = new Map();
  private returnRequests: ErpReturnRequest[] = [];
  private variants: (ErpProductVariant & { tenantId?: string })[] = [];
  private orders: (ErpOrder & { tenantId?: string })[] = [];
  private expenses: (ErpExpense & { tenantId?: string })[] = [];
  private movements: (ErpStockMovement & { tenantId?: string })[] = [];
  private analytics: (ErpAnalyticsEvent & { tenantId?: string })[] = [];
  private coupons: (ErpCoupon & { tenantId?: string })[] = [];
  private adminUsers: ErpAdminUser[] = [];
  private initialized: boolean = false;

  constructor() {
    this.init();
  }

  private init() {
    if (this.initialized) return;
    this.tenants = [
      {
        id: DEFAULT_TENANT_ID,
        name: "VALVES",
        nameAr: "فالفز",
        slug: "valves",
        primaryColor: "#A64B2A",
        currency: "EGP",
        plan: TenantPlan.PRO,
        subscriptionStatus: SubscriptionStatus.ACTIVE,
        createdAt: new Date(Date.now() - 45 * 86400000).toISOString(),
      },
    ];
    this.settingsByTenant.set(DEFAULT_TENANT_ID, this.createDefaultSettings(DEFAULT_TENANT_ID, "valves"));
    this.variants = generateInitialVariants().map((v) => ({
      ...v,
      tenantId: DEFAULT_TENANT_ID,
    }));
    this.orders = generateInitialOrders(this.variants).map((o) => ({
      ...o,
      tenantId: DEFAULT_TENANT_ID,
    }));
    this.expenses = generateInitialExpenses().map((e) => ({
      ...e,
      tenantId: DEFAULT_TENANT_ID,
    }));
    this.movements = generateInitialMovements(this.variants).map((m) => ({
      ...m,
      tenantId: DEFAULT_TENANT_ID,
    }));
    this.analytics = generateInitialAnalytics().map((a) => ({
      ...a,
      tenantId: DEFAULT_TENANT_ID,
    }));
    this.coupons = [
      {
        id: "cp-1",
        tenantId: DEFAULT_TENANT_ID,
        code: "VALVES10",
        discountPercent: 10,
        minOrderEgp: 1500,
        usageLimit: 500,
        usageCount: 78,
        active: true,
      },
      {
        id: "cp-2",
        tenantId: DEFAULT_TENANT_ID,
        code: "VIP200",
        discountEgp: 200,
        minOrderEgp: 2000,
        usageLimit: 100,
        usageCount: 32,
        active: true,
      },
      {
        id: "cp-3",
        tenantId: DEFAULT_TENANT_ID,
        code: "FIRSTDROP",
        discountPercent: 15,
        minOrderEgp: 2500,
        usageLimit: 200,
        usageCount: 114,
        active: true,
      },
    ];

    this.adminUsers = [
      {
        id: "usr-owner",
        tenantId: DEFAULT_TENANT_ID,
        name: "Ahmed Abdelfatah",
        email: "owner@valves.eg",
        role: AdminRole.OWNER,
        password: "valves-owner-2026",
      },
      {
        id: "usr-ops",
        tenantId: DEFAULT_TENANT_ID,
        name: "Laila Sherif",
        email: "ops@valves.eg",
        role: AdminRole.OPERATIONS,
        password: "valves-ops-2026",
      },
      {
        id: "usr-wh",
        tenantId: DEFAULT_TENANT_ID,
        name: "Mahmoud Hassan",
        email: "wh@valves.eg",
        role: AdminRole.WAREHOUSE,
        password: "valves-wh-2026",
      },
      {
        id: "usr-super",
        tenantId: DEFAULT_TENANT_ID,
        name: "Platform Super Admin",
        email: "super@valves.eg",
        role: AdminRole.SUPER_ADMIN,
        password: "valves-super-2026",
      },
    ];

    this.initialized = true;
  }

  // --- TENANTS ---
  public listTenants(): ErpTenant[] {
    return [...this.tenants];
  }

  public getTenantBySlug(slug: string): ErpTenant | undefined {
    const normalized = slug.trim().toLowerCase();
    return this.tenants.find(
      (t) =>
        t.slug.toLowerCase() === normalized ||
        t.customDomain?.toLowerCase() === normalized
    );
  }

  public getTenantById(id: string): ErpTenant | undefined {
    return this.tenants.find((t) => t.id === id);
  }

  public provisionTenant(input: {
    name: string;
    nameAr?: string;
    slug: string;
    primaryColor: string;
    currency: string;
    logoUrl?: string;
    ownerName: string;
    ownerEmail: string;
    ownerPassword: string;
  }): { tenant: ErpTenant; adminUser: ErpAdminUser } {
    const slug = input.slug.trim().toLowerCase();
    if (this.tenants.some((t) => t.slug === slug)) {
      throw new Error(`Subdomain '${slug}' is already taken`);
    }

    const tenant: ErpTenant = {
      id: `tenant-${slug}-${Date.now().toString(36)}`,
      name: input.name.trim(),
      nameAr: input.nameAr?.trim(),
      slug,
      logoUrl: input.logoUrl?.trim() || undefined,
      primaryColor: input.primaryColor || "#A64B2A",
      currency: input.currency || "EGP",
      plan: TenantPlan.FREE,
      subscriptionStatus: SubscriptionStatus.ACTIVE,
      trialEndsAt: new Date(Date.now() + 14 * 86400000).toISOString(),
      createdAt: new Date().toISOString(),
    };

    const adminUser: ErpAdminUser = {
      id: `usr-${Date.now().toString(36)}`,
      tenantId: tenant.id,
      name: input.ownerName.trim(),
      email: input.ownerEmail.trim().toLowerCase(),
      role: AdminRole.OWNER,
      password: input.ownerPassword,
    };

    this.tenants.push(tenant);
    this.adminUsers.push(adminUser);
    return { tenant, adminUser };
  }

  public updateTenant(
    id: string,
    patch: Partial<Pick<ErpTenant, "plan" | "subscriptionStatus" | "primaryColor" | "currency">>
  ): ErpTenant {
    const t = this.tenants.find((item) => item.id === id);
    if (!t) throw new Error("Tenant not found");
    Object.assign(t, patch);
    return t;
  }

  private createDefaultSettings(tenantId: string, slug: string): TenantStoreSettings {
    return {
      tenantId,
      instapayEnabled: true,
      instapayLink: `https://ipn.eg/S/${slug}/instapay`,
      instapayHandle: `${slug}@instapay`,
      codEnabled: true,
      freeShippingThresholdEgp: 2000,
      standardShippingFeeEgp: 75,
      defaultShippingFee: 75,
      expressDeliveryHours: "24-48h",
      dispatchHub: "Cairo Atelier & Maadi Fulfillment Hub",
      autoStockDeduction: true,
      lowStockGlobalThreshold: 4,
      shippingFeesByGovernorate: {
        Cairo: 65,
        Giza: 65,
        Alexandria: 75,
        "Delta (Mansoura / Tanta)": 85,
        "Canal Cities (Suez / Ismailia / Port Said)": 85,
        "Upper Egypt (Assiut / Luxor / Aswan)": 110,
        "Red Sea & Sinai (El Gouna / Sharm)": 125,
      },
      whatsappCodConfirmEnabled: true,
      whatsappConfig: {
        phoneNumberId: "",
        templateName: "cod_order_confirm_bilingual",
        mockMode: true,
      },
    };
  }

  public getStoreSettings(tenantId: string = DEFAULT_TENANT_ID): TenantStoreSettings {
    const existing = this.settingsByTenant.get(tenantId);
    if (existing) return existing;
    const tenant = this.getTenantById(tenantId);
    const created = this.createDefaultSettings(tenantId, tenant?.slug || "store");
    this.settingsByTenant.set(tenantId, created);
    return created;
  }

  public updateStoreSettings(
    tenantId: string,
    patch: Partial<Omit<TenantStoreSettings, "tenantId">>
  ): TenantStoreSettings {
    const current = this.getStoreSettings(tenantId);
    const updated: TenantStoreSettings = {
      ...current,
      ...patch,
      shippingFeesByGovernorate: patch.shippingFeesByGovernorate
        ? { ...patch.shippingFeesByGovernorate }
        : current.shippingFeesByGovernorate,
      whatsappConfig: patch.whatsappConfig
        ? { ...current.whatsappConfig, ...patch.whatsappConfig }
        : current.whatsappConfig,
    };
    this.settingsByTenant.set(tenantId, updated);
    return updated;
  }

  // --- ADMIN USERS & AUTH ---
  public getAdminUsers(tenantId: string = DEFAULT_TENANT_ID): ErpAdminUser[] {
    return this.adminUsers.filter((u) => u.tenantId === tenantId);
  }

  public authenticate(
    email: string,
    pass: string,
    tenantId?: string
  ): ErpAdminUser | null {
    const normalizedEmail = email.trim().toLowerCase();
    const user = this.adminUsers.find((u) => {
      if (u.email.toLowerCase() !== normalizedEmail) return false;
      if (u.role === AdminRole.SUPER_ADMIN) return true;
      if (tenantId && u.tenantId !== tenantId) return false;
      return true;
    });
    if (!user) return null;
    if (user.password === pass) {
      return user;
    }
    return null;
  }

  // --- VARIANTS / INVENTORY ---
  public getVariants(
    search?: string,
    lowStockOnly?: boolean,
    tenantId: string = DEFAULT_TENANT_ID
  ): ErpProductVariant[] {
    let res = this.variants.filter((v) => (v.tenantId || DEFAULT_TENANT_ID) === tenantId);
    if (search) {
      const q = search.toLowerCase();
      res = res.filter(
        (v) =>
          v.sku.toLowerCase().includes(q) ||
          v.productName.toLowerCase().includes(q) ||
          v.color.toLowerCase().includes(q) ||
          v.size.toLowerCase().includes(q)
      );
    }
    if (lowStockOnly) {
      res = res.filter((v) => v.stockQty <= v.lowStockThreshold);
    }
    return res;
  }

  public getVariantById(id: string, tenantId: string = DEFAULT_TENANT_ID): ErpProductVariant | undefined {
    return this.variants.find(
      (v) => (v.tenantId || DEFAULT_TENANT_ID) === tenantId && (v.id === id || v.sku === id)
    );
  }

  public adjustStock(
    variantId: string,
    changeQty: number,
    reason: StockMovementReason,
    note?: string,
    adminUserName: string = "Admin"
  ): ErpProductVariant {
    const v = this.variants.find((item) => item.id === variantId || item.sku === variantId);
    if (!v) throw new Error(`Variant ${variantId} not found`);

    const newQty = Math.max(0, v.stockQty + changeQty);
    v.stockQty = newQty;
    v.updatedAt = new Date().toISOString();

    const movement: ErpStockMovement = {
      id: `mov-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      variantId: v.id,
      sku: v.sku,
      productName: v.productName,
      changeQty,
      reason,
      note,
      adminUserName,
      createdAt: new Date().toISOString(),
    };
    this.movements.unshift(movement);

    return v;
  }

  public getMovements(variantId?: string, tenantId: string = DEFAULT_TENANT_ID): ErpStockMovement[] {
    const scoped = this.movements.filter((m) => (m.tenantId || DEFAULT_TENANT_ID) === tenantId);
    if (!variantId) return scoped;
    return scoped.filter((m) => m.variantId === variantId);
  }

  // --- ORDERS ---
  public getOrders(params?: {
    tenantId?: string;
    status?: string;
    paymentMethod?: string;
    governorate?: string;
    query?: string;
  }): ErpOrder[] {
    const tenantId = params?.tenantId || DEFAULT_TENANT_ID;
    let res = this.orders.filter((o) => (o.tenantId || DEFAULT_TENANT_ID) === tenantId);
    if (params?.status && params.status !== "ALL") {
      res = res.filter((o) => o.status === params.status);
    }
    if (params?.paymentMethod && params.paymentMethod !== "ALL") {
      res = res.filter((o) => o.paymentMethod === params.paymentMethod);
    }
    if (params?.governorate && params.governorate !== "ALL") {
      res = res.filter((o) => o.governorate.toLowerCase().includes(params.governorate!.toLowerCase()));
    }
    if (params?.query) {
      const q = params.query.toLowerCase();
      res = res.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerPhone.toLowerCase().includes(q) ||
          o.city.toLowerCase().includes(q)
      );
    }
    return res.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public getOrderById(id: string, tenantId: string = DEFAULT_TENANT_ID): ErpOrder | undefined {
    return this.orders.find(
      (o) => (o.tenantId || DEFAULT_TENANT_ID) === tenantId && (o.id === id || o.orderNumber === id)
    );
  }

  public updateOrderStatus(
    orderId: string,
    newStatus: OrderStatus,
    adminUserName: string = "Admin"
  ): ErpOrder {
    const order = this.getOrderById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);

    const oldStatus = order.status;
    order.status = newStatus;
    order.updatedAt = new Date().toISOString();

    if (newStatus === OrderStatus.DELIVERED) {
      order.deliveredAt = new Date().toISOString();
      if (order.paymentMethod === PaymentMethod.COD && order.codSettlementStatus === CodSettlementStatus.UNCOLLECTED) {
        order.codSettlementStatus = CodSettlementStatus.WITH_COURIER;
      }
    }

    // Atomic Stock deduction on Confirmation
    if (oldStatus !== OrderStatus.CONFIRMED && newStatus === OrderStatus.CONFIRMED) {
      order.items.forEach((item) => {
        if (item.variantId) {
          try {
            this.adjustStock(
              item.variantId,
              -item.quantity,
              StockMovementReason.ORDER_CONFIRMED,
              `Order ${order.orderNumber} confirmed`,
              adminUserName
            );
          } catch (e) {
            console.error("Stock adjust failed for item", item.sku, e);
          }
        }
      });
    }

    // Atomic Stock restoration on Return or Cancellation
    if (
      (oldStatus === OrderStatus.CONFIRMED || oldStatus === OrderStatus.PACKED || oldStatus === OrderStatus.SHIPPED || oldStatus === OrderStatus.DELIVERED) &&
      (newStatus === OrderStatus.CANCELLED || newStatus === OrderStatus.RETURNED)
    ) {
      const reason = newStatus === OrderStatus.RETURNED ? StockMovementReason.ORDER_RETURNED : StockMovementReason.ORDER_CANCELLED;
      order.items.forEach((item) => {
        if (item.variantId) {
          try {
            this.adjustStock(
              item.variantId,
              item.quantity,
              reason,
              `Restock from Order ${order.orderNumber} (${newStatus})`,
              adminUserName
            );
          } catch (e) {
            console.error("Stock restore failed for item", item.sku, e);
          }
        }
      });
    }

    return order;
  }

  public settleCod(orderId: string): ErpOrder {
    const order = this.getOrderById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);
    order.codSettlementStatus = CodSettlementStatus.SETTLED;
    order.settledAt = new Date().toISOString();
    order.updatedAt = new Date().toISOString();
    return order;
  }

  public createOrder(
    data: Omit<ErpOrder, "id" | "createdAt" | "updatedAt">,
    tenantId: string = DEFAULT_TENANT_ID
  ): ErpOrder {
    const order: ErpOrder & { tenantId?: string } = {
      ...data,
      tenantId,
      id: `ord-${Date.now()}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.orders.unshift(order);
    return order;
  }

  public submitPaymentProof(
    orderNumber: string,
    tenantId: string,
    proof: { paymentReference?: string; paymentProofUrl?: string }
  ): ErpOrder {
    const order = this.getOrderById(orderNumber, tenantId);
    if (!order) throw new Error("Order not found");
    if (proof.paymentReference) order.paymentReference = proof.paymentReference;
    if (proof.paymentProofUrl) order.paymentProofUrl = proof.paymentProofUrl;
    order.paymentStatus = PaymentStatus.PENDING_VERIFICATION;
    order.updatedAt = new Date().toISOString();
    return order;
  }

  public verifyOrderPayment(orderId: string, tenantId: string): ErpOrder {
    const order = this.getOrderById(orderId, tenantId);
    if (!order) throw new Error("Order not found");
    order.paymentStatus = PaymentStatus.PAID;
    order.codSettlementStatus = CodSettlementStatus.SETTLED;
    order.settledAt = new Date().toISOString();
    order.updatedAt = new Date().toISOString();
    return order;
  }

  public updateCodConfirmation(
    orderNumber: string,
    tenantId: string,
    confirmation: CodConfirmationStatus,
    actorName: string = "Customer (WhatsApp)"
  ): ErpOrder {
    const order = this.getOrderById(orderNumber, tenantId);
    if (!order) throw new Error("Order not found");
    order.codConfirmationStatus = confirmation;
    order.updatedAt = new Date().toISOString();
    if (confirmation === CodConfirmationStatus.CONFIRMED && order.status === OrderStatus.PENDING) {
      return this.updateOrderStatus(order.id, OrderStatus.CONFIRMED, actorName);
    }
    if (confirmation === CodConfirmationStatus.CANCELLED_BY_CUSTOMER) {
      return this.updateOrderStatus(order.id, OrderStatus.CANCELLED, actorName);
    }
    return order;
  }

  // --- RETURNS & EXCHANGES ---
  public getReturnRequests(tenantId: string = DEFAULT_TENANT_ID): ErpReturnRequest[] {
    return this.returnRequests
      .filter((r) => r.tenantId === tenantId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public createReturnRequest(input: {
    tenantId: string;
    orderId: string;
    orderNumber: string;
    customerName: string;
    customerPhone: string;
    type: ReturnType;
    reason: string;
    requestedVariantId?: string;
    requestedVariantLabel?: string;
    shippingFee?: number;
  }): ErpReturnRequest {
    const req: ErpReturnRequest = {
      id: `ret-${Date.now().toString(36)}`,
      tenantId: input.tenantId,
      orderId: input.orderId,
      orderNumber: input.orderNumber,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      type: input.type,
      reason: input.reason,
      requestedVariantId: input.requestedVariantId,
      requestedVariantLabel: input.requestedVariantLabel,
      status: ReturnStatus.PENDING,
      shippingFee: input.shippingFee ?? 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.returnRequests.unshift(req);
    return req;
  }

  public updateReturnRequestStatus(
    returnId: string,
    tenantId: string,
    newStatus: ReturnStatus,
    adminName: string = "Admin"
  ): ErpReturnRequest {
    const ret = this.returnRequests.find(
      (r) => r.id === returnId && r.tenantId === tenantId
    );
    if (!ret) throw new Error("Return request not found");

    const prevStatus = ret.status;
    ret.status = newStatus;
    ret.updatedAt = new Date().toISOString();

    // When approving an EXCHANGE, reserve 1 unit of requestedVariantId
    if (
      prevStatus === ReturnStatus.PENDING &&
      newStatus === ReturnStatus.APPROVED &&
      ret.type === ReturnType.EXCHANGE &&
      ret.requestedVariantId
    ) {
      this.adjustStock(
        ret.requestedVariantId,
        -1,
        StockMovementReason.ORDER_CONFIRMED,
        `Reserved for Exchange ${ret.id} (${ret.orderNumber})`,
        adminName
      );
    }

    // When marking COMPLETED, restore original order items to stock
    if (prevStatus !== ReturnStatus.COMPLETED && newStatus === ReturnStatus.COMPLETED) {
      const order = this.getOrderById(ret.orderId, tenantId);
      if (order) {
        order.items.forEach((it) => {
          if (it.variantId) {
            try {
              this.adjustStock(
                it.variantId,
                it.quantity,
                StockMovementReason.ORDER_RETURNED,
                `Return completed (${ret.id}) for ${order.orderNumber}`,
                adminName
              );
            } catch {
              // ignore missing variant
            }
          }
        });
        if (ret.type === ReturnType.RETURN) {
          order.status = OrderStatus.RETURNED;
        }
      }
    }

    return ret;
  }

  // --- EXPENSES ---
  public getExpenses(tenantId: string = DEFAULT_TENANT_ID): ErpExpense[] {
    return this.expenses
      .filter((e) => (e.tenantId || DEFAULT_TENANT_ID) === tenantId)
      .sort(
        (a, b) => new Date(b.incurredDate).getTime() - new Date(a.incurredDate).getTime()
      );
  }

  public addExpense(
    data: Omit<ErpExpense, "id" | "createdAt">,
    tenantId: string = DEFAULT_TENANT_ID
  ): ErpExpense {
    const exp: ErpExpense & { tenantId?: string } = {
      ...data,
      tenantId,
      id: `exp-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    this.expenses.unshift(exp);
    return exp;
  }

  // --- ANALYTICS ---
  public recordAnalyticsEvent(
    event: Omit<ErpAnalyticsEvent, "id" | "createdAt">,
    tenantId: string = DEFAULT_TENANT_ID
  ): ErpAnalyticsEvent {
    const evt: ErpAnalyticsEvent & { tenantId?: string } = {
      ...event,
      tenantId,
      id: `evt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      createdAt: new Date().toISOString(),
    };
    this.analytics.unshift(evt);
    return evt;
  }

  public getAnalyticsEvents(
    limit = 500,
    tenantId: string = DEFAULT_TENANT_ID
  ): ErpAnalyticsEvent[] {
    return this.analytics
      .filter((a) => (a.tenantId || DEFAULT_TENANT_ID) === tenantId)
      .slice(0, limit);
  }

  // --- COUPONS ---
  public getCoupons(tenantId: string = DEFAULT_TENANT_ID): ErpCoupon[] {
    return this.coupons.filter((c) => (c.tenantId || DEFAULT_TENANT_ID) === tenantId);
  }

  public createCoupon(
    data: Omit<ErpCoupon, "id" | "usageCount">,
    tenantId: string = DEFAULT_TENANT_ID
  ): ErpCoupon {
    const cp: ErpCoupon & { tenantId?: string } = {
      ...data,
      tenantId,
      id: `cp-${Date.now()}`,
      usageCount: 0,
    };
    this.coupons.unshift(cp);
    return cp;
  }
}

// Global singleton instance
declare global {
  // eslint-disable-next-line no-var
  var __erpStore: ErpDataStore | undefined;
}

export const erpStore = globalThis.__erpStore || new ErpDataStore();

if (process.env.NODE_ENV !== "production") {
  globalThis.__erpStore = erpStore;
}
