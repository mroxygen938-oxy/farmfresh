import {
  PrismaClient,
  UserRole,
  AccountStatus,
  FarmerApplicationStatus,
  DocumentType,
  DocumentVerificationStatus,
  ProductStatus,
  HarvestWindowType,
  InventoryMovementType,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  DeliveryStatus,
  CouponDiscountType,
  PayoutStatus,
  PayoutMethod,
  CommissionStatus,
  SubscriptionFrequency,
  SubscriptionStatus,
  HarvestCalendarStatus,
  NotificationCategory,
  ReviewStatus,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import { computeAuditHash } from "../src/lib/utils";

const prisma = new PrismaClient();

async function main() {
  if (process.env.ALLOW_DEV_SEED === "false" && !process.argv.includes("--force")) {
    throw new Error("Refusing to run dev seed when ALLOW_DEV_SEED=false without --force");
  }

  console.log("🌱 Seeding FarmFresh agricultural marketplace database...");

  // 1. Permissions & Staff Roles
  const permissionDefs = [
    { key: "customers.manage", name: "Manage Customers", module: "Users", description: "View and manage customer accounts and statuses" },
    { key: "farmers.manage", name: "Manage Farmers", module: "Farmers", description: "View, suspend, and reactivate farmer stores" },
    { key: "farmers.approve", name: "Approve Farmer Applications", module: "Farmers", description: "Review farmer verification documents and approve/reject applications" },
    { key: "products.manage", name: "Manage Products", module: "Catalog", description: "Moderate, edit, or suspend marketplace produce listings" },
    { key: "categories.manage", name: "Manage Categories", module: "Catalog", description: "Create and organize botanical categories and terroir taxonomy" },
    { key: "orders.manage", name: "Manage Orders", module: "Operations", description: "View parent/seller orders and manage status transitions" },
    { key: "deliveries.manage", name: "Manage Cold-Chain Deliveries", module: "Logistics", description: "Assign fleet vans, update tracking checkpoints, manage delivery areas" },
    { key: "payments.manage", name: "Manage Payments & Refunds", module: "Finance", description: "Review payments, transactions, and process refund requests" },
    { key: "payouts.approve", name: "Approve & Disburse Payouts", module: "Finance", description: "Approve, process, and record payout settlement references" },
    { key: "coupons.manage", name: "Manage Coupons", module: "Marketing", description: "Create and toggle promo vouchers" },
    { key: "reviews.moderate", name: "Moderate Reviews", module: "Community", description: "Hide or restore customer reviews" },
    { key: "cms.manage", name: "Manage CMS & Content", module: "CMS", description: "Edit banners, pages, recipes, FAQs, and seasonal calendar" },
    { key: "analytics.view", name: "View Analytics", module: "Analytics", description: "Access marketplace performance dashboards" },
    { key: "reports.financial", name: "Export Financial Reports", module: "Finance", description: "Access and export financial and payout reports" },
    { key: "settings.manage", name: "Manage System Settings", module: "Governance", description: "Edit marketplace commission, currency, tax, and moderation settings" },
    { key: "staff.manage", name: "Manage Staff & Roles", module: "Governance", description: "Invite staff and configure RBAC permission matrices" },
    { key: "audit.view", name: "View Audit Logs", module: "Governance", description: "Inspect immutable administrative audit logs" },
  ];

  const permissionRecords = await Promise.all(
    permissionDefs.map((p) =>
      prisma.permission.upsert({
        where: { key: p.key },
        update: { name: p.name, module: p.module, description: p.description },
        create: p,
      })
    )
  );
  const permByKey = Object.fromEntries(permissionRecords.map((p) => [p.key, p]));

  const rolesDef = [
    {
      name: "Super Admin",
      slug: "super-admin",
      tier: 0,
      isSystem: true,
      description: "Full system oversight, escrow governance, staff RBAC, and emergency overrides",
      keys: permissionDefs.map((p) => p.key),
    },
    {
      name: "Admin",
      slug: "admin",
      tier: 1,
      isSystem: true,
      description: "Marketplace operations, farmer approvals, catalog moderation, and analytics",
      keys: permissionDefs.map((p) => p.key),
    },
    {
      name: "Operations Manager",
      slug: "operations-manager",
      tier: 2,
      isSystem: false,
      description: "Lab certifications, cold-chain fleet dispatch, farmer audits, and order fulfillment",
      keys: [
        "farmers.manage",
        "farmers.approve",
        "products.manage",
        "orders.manage",
        "deliveries.manage",
        "analytics.view",
        "audit.view",
      ],
    },
    {
      name: "Finance Manager",
      slug: "finance-manager",
      tier: 2,
      isSystem: false,
      description: "85% farmer escrow payout approvals, payment reconciliation, and financial reports",
      keys: [
        "payments.manage",
        "payouts.approve",
        "coupons.manage",
        "reports.financial",
        "analytics.view",
        "audit.view",
      ],
    },
    {
      name: "Product Manager",
      slug: "product-manager",
      tier: 3,
      isSystem: false,
      description: "Botanical categories, seasonal harvest calendar, recipes, and CMS content",
      keys: ["products.manage", "categories.manage", "cms.manage", "reviews.moderate", "analytics.view"],
    },
    {
      name: "Customer Support",
      slug: "customer-support",
      tier: 4,
      isSystem: false,
      description: "Customer inquiries, order assistance, and review moderation",
      keys: ["customers.manage", "orders.manage", "reviews.moderate"],
    },
  ];

  const roleRecords: Record<string, { id: string }> = {};
  for (const r of rolesDef) {
    const role = await prisma.staffRole.upsert({
      where: { slug: r.slug },
      update: { name: r.name, tier: r.tier, description: r.description, isSystem: r.isSystem },
      create: { name: r.name, slug: r.slug, tier: r.tier, description: r.description, isSystem: r.isSystem },
    });
    roleRecords[r.slug] = role;
    for (const k of r.keys) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permByKey[k].id } },
        update: { granted: true },
        create: { roleId: role.id, permissionId: permByKey[k].id, granted: true },
      });
    }
  }

  // 2. System Settings
  const defaultSettings = [
    {
      key: "marketplace_info",
      group: "general",
      description: "Core marketplace identity and brand copy",
      value: {
        name: "FarmFresh",
        tagline: "Fresh From the Farm. Delivered to You.",
        supportEmail: "hello@farmfresh.com.bd",
        supportPhone: "+880 9612-445566",
        whatsappCare: "+880 1711-829471",
        announcementText: "Fresh harvest is here — discover what's growing near you.",
      },
    },
    {
      key: "commission_settings",
      group: "finance",
      description: "Default platform fee and farmer direct payout split",
      value: {
        defaultCommissionPercent: 15,
        farmerGuaranteePercent: 85,
        minPayoutAmount: 500,
        autoDisbursalCron: "23:30 BST",
      },
    },
    {
      key: "currency_settings",
      group: "finance",
      description: "Primary currency and exchange rate configuration",
      value: {
        defaultCurrency: "BDT",
        supportedCurrencies: ["BDT", "USD"],
        usdExchangeRate: 120,
      },
    },
    {
      key: "tax_settings",
      group: "finance",
      description: "Tax configuration for agricultural produce",
      value: {
        taxEnabled: false,
        defaultTaxRatePercent: 0,
        vatIncludedInPrice: true,
      },
    },
    {
      key: "moderation_settings",
      group: "security",
      description: "Farmer onboarding and product publishing rules",
      value: {
        requireFarmerApprovalBeforeSelling: true,
        requireProductModeration: false,
        maxColdChainTempCelsius: 6.0,
        ecoDepositPerOrder: 50,
      },
    },
  ];

  for (const s of defaultSettings) {
    await prisma.systemSetting.upsert({
      where: { key: s.key },
      update: { value: s.value, group: s.group, description: s.description },
      create: s,
    });
  }

  // 3. Delivery Areas
  const deliveryAreasData = [
    {
      zoneCode: "DHAKA-CORE",
      name: "Dhaka Metropolitan Core",
      district: "Dhaka",
      areas: ["Gulshan", "Banani", "Dhanmondi", "Uttara", "Mirpur", "Bashundhara R/A", "Baridhara", "Tejgaon"],
      baseFee: 40,
      freeThreshold: 800,
      estimatedHours: "3.5 - 4.5 hrs",
      morningSlotLabel: "8:30 AM - 11:30 AM",
      afternoonSlotLabel: "4:00 PM - 7:30 PM",
    },
    {
      zoneCode: "GREATER-DHAKA",
      name: "Greater Dhaka & Peri-Urban Hubs",
      district: "Gazipur",
      areas: ["Savar", "Narayanganj", "Gazipur Sadar", "Purbachal", "Ashulia", "Tongi"],
      baseFee: 60,
      freeThreshold: 1000,
      estimatedHours: "4.0 - 5.5 hrs",
      morningSlotLabel: "9:00 AM - 12:00 PM",
      afternoonSlotLabel: "5:00 PM - 8:30 PM",
    },
    {
      zoneCode: "CHITTAGONG-METRO",
      name: "Chittagong Metropolitan",
      district: "Chattogram",
      areas: ["Agrabad", "Nasirabad", "GEC Circle", "Panchlaish", "Khulshi", "Halishahar"],
      baseFee: 70,
      freeThreshold: 1200,
      estimatedHours: "Overnight Cold Shuttle",
      morningSlotLabel: "7:00 AM - 10:30 AM",
      afternoonSlotLabel: "4:30 PM - 8:00 PM",
    },
    {
      zoneCode: "REGIONAL-RARITY",
      name: "Inter-District Regional Cold Freight",
      district: "Khulna",
      areas: ["Khulna", "Sylhet", "Rajshahi", "Bogura", "Jessore"],
      baseFee: 80,
      freeThreshold: 1500,
      estimatedHours: "24 - 36 hrs",
      morningSlotLabel: "10:00 AM - 2:00 PM",
      afternoonSlotLabel: "2:00 PM - 6:00 PM",
    },
  ];

  const deliveryAreaMap: Record<string, { id: string }> = {};
  for (const area of deliveryAreasData) {
    const rec = await prisma.deliveryArea.upsert({
      where: { zoneCode: area.zoneCode },
      update: area,
      create: area,
    });
    deliveryAreaMap[area.zoneCode] = rec;
  }

  // 4. Users (Admin, Staff, Farmers, Customers)
  const [adminHash, staffHash, farmerHash, customerHash] = await Promise.all([
    bcrypt.hash("Admin@FarmFresh2025!", 10),
    bcrypt.hash("Staff@FarmFresh2025!", 10),
    bcrypt.hash("Farmer@FarmFresh2025!", 10),
    bcrypt.hash("Customer@FarmFresh2025!", 10),
  ]);

  const adminUser = await prisma.user.upsert({
    where: { email: "admin@farmfresh.com.bd" },
    update: { name: "Rahim Chowdhury", role: UserRole.SUPER_ADMIN, staffRoleId: roleRecords["super-admin"].id },
    create: {
      name: "Rahim Chowdhury",
      email: "admin@farmfresh.com.bd",
      phone: "+8801700112233",
      passwordHash: adminHash,
      role: UserRole.SUPER_ADMIN,
      status: AccountStatus.ACTIVE,
      emailVerified: new Date(),
      image: "/images/stitch/img_bf2b7b40e40f.jpg",
      staffRoleId: roleRecords["super-admin"].id,
      profile: {
        create: {
          bio: "Chief Operations & Agronomy Oversight",
          assignedHub: "Central HQ (Dhaka)",
          twoFactorEnabled: true,
          twoFactorMethod: "TOTP Auth",
        },
      },
    },
  });

  const agronomistStaff = await prisma.user.upsert({
    where: { email: "farhana@farmfresh.com.bd" },
    update: { name: "Dr. Farhana Yasmin", role: UserRole.STAFF, staffRoleId: roleRecords["operations-manager"].id },
    create: {
      name: "Dr. Farhana Yasmin",
      email: "farhana@farmfresh.com.bd",
      phone: "+8801700223344",
      passwordHash: staffHash,
      role: UserRole.STAFF,
      status: AccountStatus.ACTIVE,
      emailVerified: new Date(),
      image: "/images/stitch/img_4392aeeaa2c3.jpg",
      staffRoleId: roleRecords["operations-manager"].id,
      profile: {
        create: {
          bio: "Chief Agronomist & QA Lead — BAU & SRDI Soil Testing",
          assignedHub: "BAU Agronomy Node",
          twoFactorEnabled: true,
          twoFactorMethod: "YubiKey 5C",
        },
      },
    },
  });

  const financeStaff = await prisma.user.upsert({
    where: { email: "nusrat@farmfresh.com.bd" },
    update: { name: "Nusrat Jahan", role: UserRole.STAFF, staffRoleId: roleRecords["finance-manager"].id },
    create: {
      name: "Nusrat Jahan",
      email: "nusrat@farmfresh.com.bd",
      phone: "+8801700334455",
      passwordHash: staffHash,
      role: UserRole.STAFF,
      status: AccountStatus.ACTIVE,
      emailVerified: new Date(),
      image: "/images/stitch/img_4d0ee90da707.jpg",
      staffRoleId: roleRecords["finance-manager"].id,
      profile: {
        create: {
          bio: "Escrow Settlement Officer — 85% Direct Grower Payouts",
          assignedHub: "Finance & Treasury",
          twoFactorEnabled: true,
          twoFactorMethod: "YubiKey Bio",
        },
      },
    },
  });

  // Customers
  const saberaUser = await prisma.user.upsert({
    where: { email: "sabera@farmfresh.com.bd" },
    update: { name: "Dr. Sabera Zaki", role: UserRole.CUSTOMER },
    create: {
      name: "Dr. Sabera Zaki",
      email: "sabera@farmfresh.com.bd",
      phone: "+8801711829471",
      passwordHash: customerHash,
      role: UserRole.CUSTOMER,
      status: AccountStatus.ACTIVE,
      emailVerified: new Date(),
      image: "/images/stitch/img_811727740b01.jpg",
      profile: {
        create: {
          preferredDeliveryZone: "Gulshan / Banani (Zone A)",
          preferredCurrency: "BDT",
          whatsappAlerts: true,
          smsAlerts: true,
          coldChainAlerts: true,
        },
      },
      customer: {
        create: {
          loyaltyPoints: 485,
          ecoCreditBalance: 250,
          plasticSavedKg: 48.5,
          patronTier: "Verified Harvest Patron • Tier 1",
          dietaryPreferences: "Zero-pesticide heirloom produce, low-glycemic greens",
        },
      },
    },
  });

  const tanvirUser = await prisma.user.upsert({
    where: { email: "tanvir@farmfresh.com.bd" },
    update: { name: "Tanvir Ahmed", role: UserRole.CUSTOMER },
    create: {
      name: "Tanvir Ahmed",
      email: "tanvir@farmfresh.com.bd",
      phone: "+8801811223344",
      passwordHash: customerHash,
      role: UserRole.CUSTOMER,
      status: AccountStatus.ACTIVE,
      emailVerified: new Date(),
      image: "/images/stitch/img_38eeb3389a5b.jpg",
      profile: {
        create: {
          preferredDeliveryZone: "Dhanmondi / Lalmatia",
          preferredCurrency: "BDT",
        },
      },
      customer: {
        create: {
          loyaltyPoints: 140,
          ecoCreditBalance: 100,
          plasticSavedKg: 12.2,
          patronTier: "Household Member",
        },
      },
    },
  });

  const saberaCustomer = await prisma.customer.findUniqueOrThrow({ where: { userId: saberaUser.id } });
  const tanvirCustomer = await prisma.customer.findUniqueOrThrow({ where: { userId: tanvirUser.id } });

  // Addresses
  const existingSaberaAddr = await prisma.address.findFirst({ where: { customerId: saberaCustomer.id } });
  const saberaAddress =
    existingSaberaAddr ??
    (await prisma.address.create({
      data: {
        customerId: saberaCustomer.id,
        label: "Default Residence",
        recipientName: "Dr. Sabera Zaki",
        phone: "+8801711829471",
        district: "Dhaka",
        city: "Dhaka",
        area: "Gulshan-2",
        street: "House 12/A, Road 45, Apartment 4B (Lift Access)",
        postalCode: "1212",
        deliveryInstructions: "Ring apartment 4B bell directly; collect refundable cold packs.",
        deliveryAreaId: deliveryAreaMap["DHAKA-CORE"].id,
        isDefault: true,
      },
    }));

  const existingTanvirAddr = await prisma.address.findFirst({ where: { customerId: tanvirCustomer.id } });
  const tanvirAddress =
    existingTanvirAddr ??
    (await prisma.address.create({
      data: {
        customerId: tanvirCustomer.id,
        label: "Home",
        recipientName: "Tanvir Ahmed",
        phone: "+8801811223344",
        district: "Dhaka",
        city: "Dhaka",
        area: "Dhanmondi",
        street: "Road 8A, House 24",
        postalCode: "1209",
        deliveryAreaId: deliveryAreaMap["DHAKA-CORE"].id,
        isDefault: true,
      },
    }));

  // 5. Categories (8 Stitch Botanical Categories)
  const categoriesData = [
    {
      name: "Crisp Vegetables",
      slug: "crisp-vegetables",
      bengaliName: "টাটকা সবজি",
      botanicalName: "Solanaceae & Cruciferae",
      terroirOrigin: "Gazipur & Tangail Alluvial Plains",
      description: "Broccoli, heirloom tomatoes, bell peppers, and sweet baby cucumbers picked before sunrise.",
      imageUrl: "/images/stitch/img_8dfc2ac67c9a.jpg",
      sortOrder: 1,
      isFeatured: true,
    },
    {
      name: "Fresh Fruits",
      slug: "fresh-fruits",
      bengaliName: "তাজা ফলমূল",
      botanicalName: "Rutaceae & Rosaceae",
      terroirOrigin: "Rajshahi, Jessore & Tangail Hills",
      description: "Tree-ripened mangoes, sweet hill strawberries, crisp apples, and aromatic Sylhet Satkora.",
      imageUrl: "/images/stitch/img_9e1074288320.jpg",
      sortOrder: 2,
      isFeatured: true,
    },
    {
      name: "Leafy Greens",
      slug: "leafy-greens",
      bengaliName: "শাক-সবজি",
      botanicalName: "Amaranthaceae & Brassicaceae",
      terroirOrigin: "Savar Riverbed Alluvium",
      description: "Lal Shak, Pui Shak, Palong, curly Tuscan kale, and hydro-cooled baby spinach.",
      imageUrl: "/images/stitch/img_4e42a6636414.jpg",
      sortOrder: 3,
      isFeatured: true,
    },
    {
      name: "100% Organic",
      slug: "organic-certified",
      bengaliName: "সম্পূর্ণ অর্গানিক",
      botanicalName: "SRDI Zero-Residue Certified",
      terroirOrigin: "Multi-Hub Living Soil Plots",
      description: "Lab-tested 0.00 ppm synthetic pesticide harvests cultivated strictly with vermicompost.",
      imageUrl: "/images/stitch/img_0d8c7e7bf15f.jpg",
      sortOrder: 4,
      isFeatured: true,
    },
    {
      name: "Seasonal Harvest",
      slug: "seasonal-harvest",
      bengaliName: "মৌসুমি ফসল",
      botanicalName: "Peak Micro-Climate Yields",
      terroirOrigin: "Jessore & Bogura Heritage Belts",
      description: "Autumn & winter specials including golden squash, persimmons, Nolen Gur, and heirloom cauliflower.",
      imageUrl: "/images/stitch/img_54edacefc3a3.jpg",
      sortOrder: 5,
      isFeatured: true,
    },
    {
      name: "Fresh Herbs",
      slug: "fresh-herbs",
      bengaliName: "তাজা মশলা ও পাতা",
      botanicalName: "Lamiaceae & Apiaceae",
      terroirOrigin: "Gazipur Shade Tunnels",
      description: "Sweet Thai basil, aromatic coriander, mountain mint, and rosemary cut with living roots.",
      imageUrl: "/images/stitch/img_c93c2469b5fb.jpg",
      sortOrder: 6,
      isFeatured: true,
    },
    {
      name: "Root Vegetables",
      slug: "root-vegetables",
      bengaliName: "মাটির নিচের ফসল",
      botanicalName: "Zingiberaceae & Tubers",
      terroirOrigin: "Bogura & Rangpur Sandy Loam",
      description: "Golden sweet potatoes, French breakfast radishes, hill turmeric, and native ginger.",
      imageUrl: "/images/stitch/img_c2c0a5e42472.jpg",
      sortOrder: 7,
      isFeatured: true,
    },
    {
      name: "Dairy & Honey",
      slug: "dairy-and-honey",
      bengaliName: "খাঁটি মধু ও দুগ্ধ",
      botanicalName: "Wild Nectar & Pasture Dairy",
      terroirOrigin: "Sundarbans Delta & Rangpur Pastures",
      description: "Unfiltered Sundarbans Khalisi honey, grass-fed farm butter, and pasture-raised eggs.",
      imageUrl: "/images/stitch/img_37cb1a000765.jpg",
      sortOrder: 8,
      isFeatured: true,
    },
  ];

  const categories: Record<string, { id: string; name: string; slug: string }> = {};
  for (const c of categoriesData) {
    const rec = await prisma.category.upsert({
      where: { slug: c.slug },
      update: c,
      create: c,
    });
    categories[c.slug] = rec;
  }

  // 6. Farmers & Farms (5 Approved + 1 Pending Application)
  const farmsSeed = [
    {
      email: "tariqul@farmfresh.com.bd",
      userName: "Tariqul Islam",
      userPhone: "+8801711100011",
      userImage: "/images/stitch/img_ef605be4e27b.jpg",
      appStatus: FarmerApplicationStatus.APPROVED,
      payoutMethod: PayoutMethod.BKASH,
      payoutAccountNumber: "01711000111",
      availableBalance: 32682,
      pendingBalance: 8450,
      totalPaidOut: 107450,
      farm: {
        name: "Green Valley Organics",
        slug: "green-valley-organics",
        tagline: "Verified Master Regenerative Grower",
        description: "Specializing in zero-pesticide heirloom tomatoes, crunchy bell peppers, and natural bio-fertilizer compost techniques.",
        story:
          "My grandfather cultivated this land in 1968. In 2014, my wife Nasreen and I committed to stopping every synthetic insecticide and petroleum fertilizer forever. Today Green Valley Organics relies on aerobic vermicompost, wild neem emulsions, and 12 native flowering border corridors.",
        address: "Plot #42, Mirzapur Road, Kaliganj, Gazipur Sadar",
        district: "Gazipur",
        city: "Gazipur",
        hubName: "Gazipur Cold Node",
        distanceKm: 14,
        bannerImage: "/images/stitch/img_aaaf9deec71d.jpg",
        profileImage: "/images/stitch/img_ef605be4e27b.jpg",
        logoImage: "/images/stitch/img_36b4d8fa7f32.jpg",
        contactPhone: "+8801711100011",
        contactEmail: "tariqul@greenvalleyorganics.bd",
        farmingMethods: ["100% Certified Organic", "Regenerative Living Soil", "Zero Synthetic Residue"],
        produceCategories: ["Crisp Vegetables", "Fresh Herbs", "100% Organic"],
        certifications: ["SRDI Living Soil Level 4", "BAU Zero-Residue 2025"],
        isOrganicCertified: true,
        isVerified: true,
        isFeatured: true,
        soilOrganicIndex: 98,
        waterQualityGrade: "Grade A",
        residueTestResult: "0.00 ppm (Clean)",
        labCertReference: "GF-2025-081",
        foundedYear: 1968,
        cultivatedAcres: 42,
        freeDeliveryMinOrder: 1000,
        baseDeliveryFee: 60,
        cutToDoorHours: 3.5,
        averageRating: 4.96,
        reviewCount: 420,
        followerCount: 1840,
      },
    },
    {
      email: "maria@farmfresh.com.bd",
      userName: "Maria Santos",
      userPhone: "+8801711100022",
      userImage: "/images/stitch/img_968611ef50d0.jpg",
      appStatus: FarmerApplicationStatus.APPROVED,
      payoutMethod: PayoutMethod.BANK_TRANSFER,
      payoutAccountNumber: "11029480012",
      availableBalance: 24190,
      pendingBalance: 5200,
      totalPaidOut: 84200,
      farm: {
        name: "Sunrise Hills Agro",
        slug: "sunrise-hills-agro",
        tagline: "Permaculture & Highland Brassicas",
        description: "Pioneering permaculture and regenerative soil enrichment with cold-hardy brassicas, sweet strawberries, and artisan greens.",
        story:
          "Situated along the elevated Madhupur forest terraces in Tangail, Sunrise Hills Agro captures morning hill mist to grow sweet Romanesco, purple cauliflower, and hill-terrace strawberries without chemical sprays.",
        address: "Hill Terrace Sector 3, Madhupur Belt",
        district: "Tangail",
        city: "Tangail",
        hubName: "Tangail Sub-Hub",
        distanceKm: 35,
        bannerImage: "/images/stitch/img_a324f3925d24.jpg",
        profileImage: "/images/stitch/img_208957005ebc.jpg",
        logoImage: "/images/stitch/img_968611ef50d0.jpg",
        contactPhone: "+8801711100022",
        contactEmail: "hello@sunrisehillsagro.bd",
        farmingMethods: ["Regenerative Living Soil", "100% Certified Organic"],
        produceCategories: ["Crisp Vegetables", "Fresh Fruits", "Seasonal Harvest"],
        certifications: ["Regenerative Soil Certified", "GAP Tested"],
        isOrganicCertified: true,
        isVerified: true,
        isFeatured: true,
        soilOrganicIndex: 95,
        waterQualityGrade: "Grade A",
        residueTestResult: "0.00 ppm (Clean)",
        labCertReference: "SH-2025-114",
        foundedYear: 2016,
        cultivatedAcres: 65,
        freeDeliveryMinOrder: 800,
        baseDeliveryFee: 50,
        cutToDoorHours: 4.5,
        averageRating: 4.88,
        reviewCount: 190,
        followerCount: 1120,
      },
    },
    {
      email: "mawla@farmfresh.com.bd",
      userName: "Mawla Box",
      userPhone: "+8801711100033",
      userImage: "/images/stitch/img_27f312e4bb6b.jpg",
      appStatus: FarmerApplicationStatus.APPROVED,
      payoutMethod: PayoutMethod.BKASH,
      payoutAccountNumber: "01711000333",
      availableBalance: 41500,
      pendingBalance: 9800,
      totalPaidOut: 145000,
      farm: {
        name: "Sundarbans Apiary Collective",
        slug: "sundarbans-apiary-collective",
        tagline: "Single-Origin Wild Mangrove Honey",
        description: "Traditional Mowal harvesters supplying raw unfiltered Khalisi wildflower honey, honeycomb, and medicinal propolis.",
        story:
          "Working alongside third-generation mangrove honey collectors in Satkhira & Khulna, our cooperative cold-settles every batch in stainless steel and glass jars so active pollen enzymes remain untouched.",
        address: "Mangrove Fringe Depot, Shyamnagar",
        district: "Khulna",
        city: "Satkhira",
        hubName: "Khulna Mangrove Hub",
        distanceKm: 110,
        bannerImage: "/images/stitch/img_f0c33bf410e1.jpg",
        profileImage: "/images/stitch/img_27f312e4bb6b.jpg",
        logoImage: "/images/stitch/img_d2171dde1e3d.jpg",
        contactPhone: "+8801711100033",
        contactEmail: "apiary@sundarbanscollective.bd",
        farmingMethods: ["Pesticide-Free Bio Reserve", "Heritage & Heirloom Crops"],
        produceCategories: ["Dairy & Honey", "100% Organic"],
        certifications: ["Pure Wild Harvest", "BSTI & Purity Lab Certified"],
        isOrganicCertified: true,
        isVerified: true,
        isFeatured: true,
        soilOrganicIndex: 99,
        waterQualityGrade: "Mangrove Pure",
        residueTestResult: "100% Pure Nectar",
        labCertReference: "SA-2025-042",
        foundedYear: 2011,
        cultivatedAcres: 120,
        freeDeliveryMinOrder: 1500,
        baseDeliveryFee: 80,
        cutToDoorHours: 24.0,
        averageRating: 4.95,
        reviewCount: 342,
        followerCount: 2150,
      },
    },
    {
      email: "karim@farmfresh.com.bd",
      userName: "Abdul Karim",
      userPhone: "+8801711100044",
      userImage: "/images/stitch/img_56f1e4f774ad.jpg",
      appStatus: FarmerApplicationStatus.APPROVED,
      payoutMethod: PayoutMethod.NAGAD,
      payoutAccountNumber: "01811000444",
      availableBalance: 16800,
      pendingBalance: 3200,
      totalPaidOut: 62400,
      farm: {
        name: "Orchard Blossom Heritage",
        slug: "orchard-blossom-heritage",
        tagline: "Tree-Ripened Fruit & Date Palm Artisans",
        description: "Heritage Jessore fruit orchards cultivating sweet butter pears, Kazi guava, seasonal mangoes, and winter Nolen Gur.",
        story:
          "Across 80 acres of fertile Jessore alluvial soil, we never pick fruit green for cold storage or carbide ripening. Every crate is harvested only after refractometer sugar checks pass peak Brix levels.",
        address: "Jessore Basin Orchard Lane 7",
        district: "Jessore",
        city: "Jessore",
        hubName: "Jessore Alluvial Hub",
        distanceKm: 58,
        bannerImage: "/images/stitch/img_6a342c475675.jpg",
        profileImage: "/images/stitch/img_56f1e4f774ad.jpg",
        logoImage: "/images/stitch/img_168473bab573.jpg",
        contactPhone: "+8801711100044",
        contactEmail: "orchard@orchardblossom.bd",
        farmingMethods: ["Heritage & Heirloom Crops", "100% Certified Organic"],
        produceCategories: ["Fresh Fruits", "Seasonal Harvest"],
        certifications: ["Zero Carbide Guarantee", "SRDI Clean Soil"],
        isOrganicCertified: true,
        isVerified: true,
        isFeatured: false,
        soilOrganicIndex: 94,
        waterQualityGrade: "Grade A",
        residueTestResult: "0.00 ppm (Clean)",
        labCertReference: "OB-2025-019",
        foundedYear: 1998,
        cultivatedAcres: 80,
        freeDeliveryMinOrder: 1200,
        baseDeliveryFee: 70,
        cutToDoorHours: 12.0,
        averageRating: 4.94,
        reviewCount: 240,
        followerCount: 980,
      },
    },
    {
      email: "hasan@farmfresh.com.bd",
      userName: "Hasan Mahmud",
      userPhone: "+8801711100055",
      userImage: "/images/stitch/img_34edb46a9c17.jpg",
      appStatus: FarmerApplicationStatus.APPROVED,
      payoutMethod: PayoutMethod.BKASH,
      payoutAccountNumber: "01711000555",
      availableBalance: 19400,
      pendingBalance: 4100,
      totalPaidOut: 71900,
      farm: {
        name: "Riverbend Hydroponics",
        slug: "riverbend-hydroponics",
        tagline: "Zero-Soil UV-Filtered Aquaponics",
        description: "Climate-controlled shade tunnels producing baby bok choy, butterhead lettuce, Japanese cucumbers, and living microgreens.",
        story:
          "Using deep-aquifer mineral water and solar misting along the Narsingdi river bend, we deliver triple-washed, ultra-crisp leafy greens within 4 hours of harvest.",
        address: "Sadar Eco Tunnel Park, Narsingdi",
        district: "Narsingdi",
        city: "Narsingdi",
        hubName: "Gazipur Cold Node",
        distanceKm: 21,
        bannerImage: "/images/stitch/img_0b686de8aa48.jpg",
        profileImage: "/images/stitch/img_34edb46a9c17.jpg",
        logoImage: "/images/stitch/img_193145a1a47c.jpg",
        contactPhone: "+8801711100055",
        contactEmail: "grow@riverbendhydro.bd",
        farmingMethods: ["Hydroponic & Aquaponics", "Pesticide-Free Bio Reserve"],
        produceCategories: ["Leafy Greens", "Crisp Vegetables", "Fresh Herbs"],
        certifications: ["Zero Soil Residue", "UV Aquifer Certified"],
        isOrganicCertified: true,
        isVerified: true,
        isFeatured: false,
        soilOrganicIndex: 96,
        waterQualityGrade: "UV Grade A+",
        residueTestResult: "0.00 ppm (Clean)",
        labCertReference: "RH-2025-064",
        foundedYear: 2020,
        cultivatedAcres: 18,
        freeDeliveryMinOrder: 900,
        baseDeliveryFee: 50,
        cutToDoorHours: 4.0,
        averageRating: 4.89,
        reviewCount: 165,
        followerCount: 870,
      },
    },
  ];

  const farmsBySlug: Record<string, { id: string; farmerId: string; name: string; slug: string }> = {};

  for (const f of farmsSeed) {
    const u = await prisma.user.upsert({
      where: { email: f.email },
      update: { name: f.userName, role: UserRole.FARMER, image: f.userImage },
      create: {
        name: f.userName,
        email: f.email,
        phone: f.userPhone,
        passwordHash: farmerHash,
        role: UserRole.FARMER,
        status: AccountStatus.ACTIVE,
        emailVerified: new Date(),
        image: f.userImage,
      },
    });

    const farmer = await prisma.farmer.upsert({
      where: { userId: u.id },
      update: {
        status: f.appStatus,
        payoutMethod: f.payoutMethod,
        payoutAccountName: f.userName,
        payoutAccountNumber: f.payoutAccountNumber,
        availableBalance: f.availableBalance,
        pendingBalance: f.pendingBalance,
        totalPaidOut: f.totalPaidOut,
        approvedAt: new Date("2024-06-01"),
      },
      create: {
        userId: u.id,
        status: f.appStatus,
        payoutMethod: f.payoutMethod,
        payoutAccountName: f.userName,
        payoutAccountNumber: f.payoutAccountNumber,
        availableBalance: f.availableBalance,
        pendingBalance: f.pendingBalance,
        totalPaidOut: f.totalPaidOut,
        approvedAt: new Date("2024-06-01"),
      },
    });

    const farm = await prisma.farm.upsert({
      where: { slug: f.farm.slug },
      update: { ...f.farm, farmerId: farmer.id },
      create: { ...f.farm, farmerId: farmer.id },
    });

    farmsBySlug[f.farm.slug] = { id: farm.id, farmerId: farmer.id, name: farm.name, slug: farm.slug };

    // Ensure at least one verified application & document exist
    const existingApp = await prisma.farmerApplication.findFirst({ where: { farmerId: farmer.id } });
    if (!existingApp) {
      const app = await prisma.farmerApplication.create({
        data: {
          farmerId: farmer.id,
          status: FarmerApplicationStatus.APPROVED,
          submittedFarmName: f.farm.name,
          submittedDistrict: f.farm.district,
          submittedCity: f.farm.city,
          submittedAddress: f.farm.address,
          farmingMethods: f.farm.farmingMethods,
          produceCategories: f.farm.produceCategories,
          applicationNotes: "Verified SRDI organic farm cluster with solar cold-storage sorting shed.",
          reviewNotes: "Lab residue test 0.00 ppm confirmed by Dr. Farhana Yasmin.",
          reviewedById: agronomistStaff.id,
          reviewedAt: new Date("2024-06-01"),
        },
      });
      await prisma.farmerDocument.create({
        data: {
          farmerId: farmer.id,
          applicationId: app.id,
          type: DocumentType.LAB_REPORT,
          title: `Soil & Residue Lab Certificate #${f.farm.labCertReference}`,
          fileUrl: "/images/stitch/img_0d8c7e7bf15f.jpg",
          mimeType: "image/jpeg",
          verificationStatus: DocumentVerificationStatus.VERIFIED,
          verifierNotes: "Zero organophosphates detected.",
        },
      });
    }
  }

  // Pending Farmer Application for Admin Approval testing
  const pendingFarmerUser = await prisma.user.upsert({
    where: { email: "joynal@farmfresh.com.bd" },
    update: { name: "M. A. Kashem", role: UserRole.FARMER },
    create: {
      name: "M. A. Kashem",
      email: "joynal@farmfresh.com.bd",
      phone: "+8801711100099",
      passwordHash: farmerHash,
      role: UserRole.FARMER,
      status: AccountStatus.ACTIVE,
      emailVerified: new Date(),
      image: "/images/stitch/img_8399a292cf5d.jpg",
    },
  });

  const pendingFarmer = await prisma.farmer.upsert({
    where: { userId: pendingFarmerUser.id },
    update: { status: FarmerApplicationStatus.SUBMITTED },
    create: {
      userId: pendingFarmerUser.id,
      status: FarmerApplicationStatus.SUBMITTED,
      payoutMethod: PayoutMethod.BKASH,
      payoutAccountName: "M. A. Kashem",
      payoutAccountNumber: "01711000999",
    },
  });

  await prisma.farm.upsert({
    where: { slug: "padma-river-alluvium" },
    update: { isVerified: false, isActive: false },
    create: {
      farmerId: pendingFarmer.id,
      name: "Padma River Alluvium",
      slug: "padma-river-alluvium",
      tagline: "Ancient Black Rice & Cold-Pressed Mustard",
      description: "River-silt smallholder cooperative in Faridpur applying for FarmFresh verified grower onboarding.",
      address: "Char Bhadrasan Belt, Faridpur",
      district: "Faridpur",
      city: "Faridpur",
      hubName: "Padma Alluvial Node",
      distanceKm: 72,
      bannerImage: "/images/stitch/img_5761fd1552a4.jpg",
      profileImage: "/images/stitch/img_11f227f9b0d4.jpg",
      farmingMethods: ["Regenerative Living Soil", "Heritage & Heirloom Crops"],
      produceCategories: ["Seasonal Harvest", "Root Vegetables"],
      certifications: ["SRDI Soil Carbon 2.91%"],
      isOrganicCertified: true,
      isVerified: false,
      isFeatured: false,
      isActive: false,
      soilOrganicIndex: 94,
    },
  });

  const existingPendingApp = await prisma.farmerApplication.findFirst({ where: { farmerId: pendingFarmer.id } });
  if (!existingPendingApp) {
    const pApp = await prisma.farmerApplication.create({
      data: {
        farmerId: pendingFarmer.id,
        status: FarmerApplicationStatus.SUBMITTED,
        submittedFarmName: "Padma River Alluvium",
        submittedDistrict: "Faridpur",
        submittedCity: "Faridpur",
        submittedAddress: "Char Bhadrasan Belt, Faridpur",
        farmingMethods: ["Regenerative Living Soil", "Heritage & Heirloom Crops"],
        produceCategories: ["Seasonal Harvest", "Root Vegetables"],
        applicationNotes: "Soil organic carbon measured at 2.91% (Pristine Grade). Ready for inspection.",
      },
    });
    await prisma.farmerDocument.create({
      data: {
        farmerId: pendingFarmer.id,
        applicationId: pApp.id,
        type: DocumentType.ORGANIC_CERTIFICATE,
        title: "SRDI Soil Carbon & Organic Field Verification",
        fileUrl: "/images/stitch/img_5761fd1552a4.jpg",
        mimeType: "image/jpeg",
        verificationStatus: DocumentVerificationStatus.PENDING,
      },
    });
  }

  // 7. Products with Variants & Inventory
  const productsSeed = [
    {
      slug: "heirloom-sun-ripened-rainbow-tomatoes",
      sku: "FF-GV-001",
      farmSlug: "green-valley-organics",
      categorySlug: "crisp-vegetables",
      name: "Heirloom Sun-Ripened Rainbow Tomatoes",
      shortDescription: "Grown exclusively with heirloom seeds saved since 2014. Crisp, sweet acidic profile.",
      description:
        "Sun-ripened Rainbow Cherry and Beefsteak tomatoes grown in vermicompost-enriched Gazipur loam beds without synthetic pesticides or ripening agents. Hand-plucked at dawn when refractometer sugar reaches 8.4° Brix.",
      price: 520,
      compareAtPrice: 580,
      unit: "kg",
      unitWeightLabel: "1 kg pack",
      stock: 180,
      isFeatured: true,
      isSeasonal: true,
      isBestSeller: true,
      harvestWindow: HarvestWindowType.HARVESTED_TODAY,
      harvestTimeLabel: "Harvested Today, 05:45 AM",
      harvestCoordinates: "23.9882° N, 90.3781° E",
      brixIndex: 8.4,
      freshnessScore: 98,
      originDistrict: "Gazipur",
      plotReference: "Green Valley Plot 3-B, Gazipur",
      storageInstructions:
        "Do NOT place heirloom tomatoes immediately into cold refrigeration. Keep stem-side down at 15–20°C away from direct sunlight for peak flavor for 4 days.",
      culinaryNotes: "Ideal for Bengali roasted garlic chokha, fresh burrata salads, and slow-simmered sauces.",
      labCertNumber: "#GF-2025-081",
      images: [
        "/images/stitch/img_ffc8ce605737.jpg",
        "/images/stitch/img_182888062f6a.jpg",
        "/images/stitch/img_100ca8ff6ae9.jpg",
        "/images/stitch/img_25f20925039b.jpg",
        "/images/stitch/img_f1eb2d21dc05.jpg",
      ],
      variants: [
        { name: "500g Sampler", unitLabel: "500g", price: 260, stockQty: 90, badge: "Snack Size", isDefault: false },
        { name: "1 kg Fresh Pack", unitLabel: "1 kg", price: 520, compareAtPrice: 580, stockQty: 180, badge: "Popular", isDefault: true },
        { name: "2.5 kg Family Box", unitLabel: "2.5 kg", price: 1250, compareAtPrice: 1300, stockQty: 45, badge: "-5% Off", isDefault: false },
        { name: "5 kg Field Crate", unitLabel: "5 kg", price: 2340, compareAtPrice: 2600, stockQty: 25, badge: "-10% Off", isDefault: false },
      ],
    },
    {
      slug: "sweet-romanesco-artisan-kale",
      sku: "FF-SH-002",
      farmSlug: "sunrise-hills-agro",
      categorySlug: "crisp-vegetables",
      name: "Crisp Romanesco & Artisan Kale",
      shortDescription: "500g • Nutty fractal florets paired with vitamin-dense Tuscan kale.",
      description:
        "Vibrant geometric spiral Romanesco cauliflower grown in Tangail highland shade canopies alongside tender crinkled Lacinato Tuscan kale. Hydro-cooled immediately after cutting.",
      price: 380,
      compareAtPrice: 420,
      unit: "pack",
      unitWeightLabel: "600g pack",
      stock: 45,
      isFeatured: true,
      isSeasonal: true,
      isBestSeller: true,
      harvestWindow: HarvestWindowType.HARVESTED_TODAY,
      harvestTimeLabel: "Harvested Today, 05:00 AM",
      harvestCoordinates: "24.2513° N, 89.9167° E",
      brixIndex: 7.9,
      freshnessScore: 96,
      originDistrict: "Tangail",
      plotReference: "Tunnel #2 • Tangail",
      storageInstructions: "Store unwashed in breathable cornstarch bag inside crisper drawer at 4°C for up to 6 days.",
      culinaryNotes: "Char-roast with cold-pressed mustard oil, sea salt, and toasted sesame.",
      labCertNumber: "#SH-2025-114",
      images: ["/images/stitch/img_28e72a2fd05a.jpg", "/images/stitch/img_970f7c853afd.jpg"],
      variants: [
        { name: "600g Cut Bundle", unitLabel: "600g pack", price: 380, stockQty: 45, badge: "Popular", isDefault: true },
        { name: "1.2 kg Double Pack", unitLabel: "1.2 kg", price: 720, compareAtPrice: 760, stockQty: 22, badge: "Save 5%", isDefault: false },
      ],
    },
    {
      slug: "sweet-honeycrisp-apples",
      sku: "FF-OB-003",
      farmSlug: "orchard-blossom-heritage",
      categorySlug: "fresh-fruits",
      name: "Sweet Honeycrisp Apples",
      shortDescription: "1.5 kg • Extra crisp, wax-free orchard harvest with natural blush.",
      description:
        "Unwaxed, pesticide-free orchard apples picked at full maturity with crisp juicy flesh and bright sweet-tart flavor.",
      price: 680,
      compareAtPrice: 750,
      unit: "bag",
      unitWeightLabel: "1.5 kg bag",
      stock: 64,
      isFeatured: true,
      isSeasonal: false,
      isBestSeller: true,
      harvestWindow: HarvestWindowType.HARVESTED_YESTERDAY,
      harvestTimeLabel: "Harvested Yesterday",
      harvestCoordinates: "23.1634° N, 89.2182° E",
      brixIndex: 13.8,
      freshnessScore: 97,
      originDistrict: "Jessore",
      plotReference: "Orchard Block C • Jessore",
      storageInstructions: "Keep refrigerated at 2–4°C in ventilated drawer for up to 14 days.",
      culinaryNotes: "Zero artificial wax coating — eat straight with skin on.",
      labCertNumber: "#OB-2025-019",
      images: ["/images/stitch/img_f36169b244ea.jpg", "/images/stitch/img_3c737bc45c96.jpg"],
      variants: [
        { name: "1.5 kg Bag", unitLabel: "1.5 kg", price: 680, stockQty: 64, badge: "Wax-Free", isDefault: true },
        { name: "3 kg Family Crate", unitLabel: "3 kg", price: 1290, compareAtPrice: 1360, stockQty: 20, badge: "-5% Off", isDefault: false },
      ],
    },
    {
      slug: "organic-hass-avocados",
      sku: "FF-OB-004",
      farmSlug: "orchard-blossom-heritage",
      categorySlug: "fresh-fruits",
      name: "Organic Hass Avocados",
      shortDescription: "4 pcs • Buttery rich flesh, naturally tree-matured.",
      description:
        "Creamy, high-oleic orchard Hass avocados cultivated sustainably without synthetic fungicides. Ready to slice within 1–2 days at room temperature.",
      price: 640,
      compareAtPrice: 700,
      unit: "pack",
      unitWeightLabel: "4 pcs pack",
      stock: 8,
      isFeatured: true,
      isSeasonal: true,
      isBestSeller: false,
      harvestWindow: HarvestWindowType.HARVESTED_YESTERDAY,
      harvestTimeLabel: "Low Stock • 8 packs left",
      brixIndex: 6.2,
      freshnessScore: 95,
      originDistrict: "Jessore",
      plotReference: "South Terrace • Jessore",
      storageInstructions: "Ripen on kitchen counter; refrigerate once gentle pressure yields.",
      labCertNumber: "#OB-2025-024",
      images: ["/images/stitch/img_cf04faeae0ae.jpg", "/images/stitch/img_04bac74b0dc3.jpg"],
      variants: [{ name: "4 pcs Pack", unitLabel: "4 pcs", price: 640, stockQty: 8, badge: "Fast Selling", isDefault: true }],
    },
    {
      slug: "wildflower-raw-comb-honey",
      sku: "FF-SA-005",
      farmSlug: "sundarbans-apiary-collective",
      categorySlug: "dairy-and-honey",
      name: "Wildflower Raw Comb Honey",
      shortDescription: "500g Glass Hex Jar • Unheated mangrove Khalisi nectar with beeswax.",
      description:
        "100% pure, cold-extracted wild Sundarbans mangrove honey harvested by certified Mowal keepers. Packed with live pollen enzymes and edible honeycomb.",
      price: 950,
      compareAtPrice: 1100,
      unit: "jar",
      unitWeightLabel: "500g glass jar",
      stock: 52,
      isFeatured: true,
      isSeasonal: false,
      isBestSeller: true,
      harvestWindow: HarvestWindowType.YEAR_ROUND,
      harvestTimeLabel: "Raw & Unfiltered",
      brixIndex: 81.5,
      freshnessScore: 99,
      originDistrict: "Khulna",
      plotReference: "Lot #MGW-24-88 • Sundarbans",
      storageInstructions: "Store tightly sealed at room temperature. Natural crystallization confirms purity.",
      labCertNumber: "#SA-2025-042",
      images: ["/images/stitch/img_5ad4152952b6.jpg", "/images/stitch/img_6f11594ab50a.jpg"],
      variants: [
        { name: "500g Hex Jar", unitLabel: "500g jar", price: 950, stockQty: 52, badge: "Pollen Intact", isDefault: true },
        { name: "1 kg Apiary Reserve", unitLabel: "1 kg jar", price: 1800, compareAtPrice: 1900, stockQty: 18, badge: "Best Value", isDefault: false },
      ],
    },
    {
      slug: "crisp-japanese-baby-cucumbers",
      sku: "FF-RH-006",
      farmSlug: "riverbend-hydroponics",
      categorySlug: "crisp-vegetables",
      name: "Crisp Japanese Baby Cucumbers",
      shortDescription: "1 kg • Thin-skinned, seedless crunch with morning blossoms attached.",
      description:
        "Hydro-soil tunnel Japanese snack cucumbers picked early morning with delicate blossoms intact. Naturally sweet and refreshing with zero bitterness.",
      price: 280,
      unit: "kg",
      unitWeightLabel: "1 kg pack",
      stock: 90,
      isFeatured: false,
      isSeasonal: false,
      isBestSeller: true,
      harvestWindow: HarvestWindowType.HARVESTED_TODAY,
      harvestTimeLabel: "Harvested 6h ago",
      brixIndex: 4.8,
      freshnessScore: 98,
      originDistrict: "Narsingdi",
      plotReference: "Hydro Tunnel #1",
      storageInstructions: "Keep cool at 8–10°C; consume within 5 days for peak crunch.",
      labCertNumber: "#RH-2025-064",
      images: ["/images/stitch/img_ebc60c1445e4.jpg", "/images/stitch/img_8cc0d0f1dc1b.jpg"],
    },
    {
      slug: "coriander-sweet-thai-basil-bundle",
      sku: "FF-GV-007",
      farmSlug: "green-valley-organics",
      categorySlug: "fresh-herbs",
      name: "Coriander & Sweet Thai Basil (Dawn Bundle)",
      shortDescription: "350g dual bunch • Living root-spun wrap, intensely aromatic.",
      description:
        "Hand-cut at dawn from our Gazipur shaded herb beds and hydro-cooled in spring water with roots wrapped in damp jute to retain full volatile oils.",
      price: 210,
      unit: "bundle",
      unitWeightLabel: "350g dual bunch",
      stock: 75,
      isFeatured: true,
      isSeasonal: false,
      isBestSeller: true,
      harvestWindow: HarvestWindowType.HARVESTED_TODAY,
      harvestTimeLabel: "Dawn Harvest (3h ago)",
      brixIndex: 5.1,
      freshnessScore: 99,
      originDistrict: "Gazipur",
      plotReference: "Herb Garden East",
      storageInstructions: "Stand stems upright in a glass with 2cm cool water or wrap in damp muslin.",
      labCertNumber: "#GF-2025-085",
      images: ["/images/stitch/img_140fb4d98543.jpg", "/images/stitch/img_7eec5dfbb60a.jpg"],
    },
    {
      slug: "organic-sweet-strawberries-tangail",
      sku: "FF-SH-008",
      farmSlug: "sunrise-hills-agro",
      categorySlug: "fresh-fruits",
      name: "Organic Sweet Strawberries (Tangail Hill)",
      shortDescription: "400g cushioned tray • Picked at 80% natural blush, Brix 9.2°.",
      description:
        "Ruby-red hill strawberries cultivated on raised pine-straw mulch beds in Tangail. Packed in ventilated cushioned trays to protect fragile berries.",
      price: 520,
      compareAtPrice: 590,
      unit: "box",
      unitWeightLabel: "400g punnet",
      stock: 34,
      isFeatured: true,
      isSeasonal: true,
      isBestSeller: true,
      harvestWindow: HarvestWindowType.HARVESTED_TODAY,
      harvestTimeLabel: "First Bloom • Brix 9.2°",
      brixIndex: 9.2,
      freshnessScore: 97,
      originDistrict: "Tangail",
      plotReference: "Hill Terrace Plot 4",
      storageInstructions: "Keep refrigerated at 2–4°C; rinse gently right before eating.",
      labCertNumber: "#SH-2025-119",
      images: ["/images/stitch/img_c9ebaee2b032.jpg", "/images/stitch/img_a0f3c9d8d8fa.jpg"],
    },
    {
      slug: "golden-bell-pepper-trio",
      sku: "FF-GV-009",
      farmSlug: "green-valley-organics",
      categorySlug: "crisp-vegetables",
      name: "Golden Bell Pepper Trio",
      shortDescription: "3 pcs pack • Thick-walled red, yellow, and orange shade-grown peppers.",
      description:
        "Crisp, vitamin-C-rich sweet bell peppers grown under insect-mesh shade houses without chemical sprays.",
      price: 460,
      unit: "pack",
      unitWeightLabel: "3 pcs pack",
      stock: 60,
      isFeatured: false,
      isSeasonal: false,
      isBestSeller: false,
      harvestWindow: HarvestWindowType.HARVESTED_TODAY,
      harvestTimeLabel: "Cut 3h Ago",
      brixIndex: 7.2,
      freshnessScore: 97,
      originDistrict: "Gazipur",
      plotReference: "Covered Shade House",
      storageInstructions: "Store dry in crisper drawer for 7–10 days.",
      labCertNumber: "#GF-2025-089",
      images: ["/images/stitch/img_0690687f5feb.jpg", "/images/stitch/img_95730fbb935d.jpg"],
    },
    {
      slug: "butterhead-boston-lettuce",
      sku: "FF-RH-010",
      farmSlug: "riverbend-hydroponics",
      categorySlug: "leafy-greens",
      name: "Butterhead Boston Lettuce",
      shortDescription: "1 living head • Silky buttery leaves grown in UV-filtered aquaponics.",
      description:
        "Whole living head of velvety Butterhead lettuce triple-rinsed in chilled spring water and sealed in compostable breathable wrap.",
      price: 190,
      unit: "head",
      unitWeightLabel: "1 whole head",
      stock: 32,
      isFeatured: false,
      isSeasonal: false,
      isBestSeller: false,
      harvestWindow: HarvestWindowType.HARVESTED_TODAY,
      harvestTimeLabel: "Hydro-Organic Cut",
      brixIndex: 4.5,
      freshnessScore: 98,
      originDistrict: "Narsingdi",
      plotReference: "Deep Well Aquaponics",
      storageInstructions: "Keep chilled at 3–5°C.",
      labCertNumber: "#RH-2025-070",
      images: ["/images/stitch/img_b1de9809369e.jpg", "/images/stitch/img_7ac4d9534762.jpg"],
    },
    {
      slug: "cold-pressed-raw-mustard-oil",
      sku: "FF-GV-011",
      farmSlug: "green-valley-organics",
      categorySlug: "organic-certified",
      name: "Cold-Pressed Raw Mustard Oil (Ghani)",
      shortDescription: "500ml amber glass • Single-press wooden ghani extraction, pungent & unrefined.",
      description:
        "Traditional wooden bullock-ghani cold-pressed yellow & black Maghi mustard oil. Unrefined, zero hexane solvents, rich in natural allyl isothiocyanate aroma.",
      price: 650,
      unit: "bottle",
      unitWeightLabel: "500ml glass bottle",
      stock: 40,
      isFeatured: true,
      isSeasonal: false,
      isBestSeller: true,
      harvestWindow: HarvestWindowType.YEAR_ROUND,
      harvestTimeLabel: "Batch #14 Fresh Pressed",
      freshnessScore: 99,
      originDistrict: "Gazipur",
      plotReference: "Cold Press Ghani Shed",
      storageInstructions: "Store away from direct heat in dark cabinet.",
      labCertNumber: "#GF-2025-092",
      images: ["/images/stitch/img_0d474f391a1d.jpg", "/images/stitch/img_3a889a2b24cd.jpg"],
    },
    {
      slug: "sweet-french-breakfast-radish",
      sku: "FF-GV-012",
      farmSlug: "green-valley-organics",
      categorySlug: "root-vegetables",
      name: "Sweet French Breakfast Radish",
      shortDescription: "400g bunch • Crisp peppery-sweet pink roots with edible tops.",
      description:
        "Freshly pulled pink-and-white cylindrical radishes from dark living soil beds. Tender crunch with peppery-sweet finish.",
      price: 220,
      unit: "bunch",
      unitWeightLabel: "400g bunch",
      stock: 55,
      isFeatured: false,
      isSeasonal: true,
      isBestSeller: false,
      harvestWindow: HarvestWindowType.HARVESTED_TODAY,
      harvestTimeLabel: "Living Soil Harvest",
      brixIndex: 5.4,
      freshnessScore: 96,
      originDistrict: "Gazipur",
      plotReference: "Raised Bed #8",
      storageInstructions: "Separate tops from roots before refrigerating.",
      labCertNumber: "#GF-2025-095",
      images: ["/images/stitch/img_c7bab34552fc.jpg"],
    },
    {
      slug: "deshi-red-spinach-lal-shak",
      sku: "FF-SH-013",
      farmSlug: "sunrise-hills-agro",
      categorySlug: "leafy-greens",
      name: "Deshi Red Spinach (Lal Shak)",
      shortDescription: "300g tender bunch • Iron-rich crimson amaranth cut at sunrise.",
      description:
        "Tender young red amaranth shoots harvested before flowering for delicate texture and deep earthy sweetness.",
      price: 85,
      unit: "bunch",
      unitWeightLabel: "300g bunch",
      stock: 20,
      isFeatured: false,
      isSeasonal: false,
      isBestSeller: true,
      harvestWindow: HarvestWindowType.HARVESTED_TODAY,
      harvestTimeLabel: "Harvested 05:30 AM",
      freshnessScore: 98,
      originDistrict: "Tangail",
      plotReference: "Alluvial Bed #12",
      storageInstructions: "Wash gently right before cooking; keep chilled.",
      labCertNumber: "#SH-2025-122",
      images: ["/images/stitch/img_4389db888475.jpg", "/images/stitch/img_52b46e5115d1.jpg"],
    },
    {
      slug: "artisanal-nolen-gur-patali",
      sku: "FF-OB-014",
      farmSlug: "orchard-blossom-heritage",
      categorySlug: "seasonal-harvest",
      name: "Artisanal Jessore Nolen Gur (Clay Jar)",
      shortDescription: "900g clay jar • First-tap winter date palm jaggery, zero sugar added.",
      description:
        "Morning-tapped Khejur date palm sap slow-reduced in wide clay pans over earthen hearths by master Jessore Gachhis. Rich caramel smokiness.",
      price: 780,
      compareAtPrice: 850,
      unit: "jar",
      unitWeightLabel: "900g clay jar",
      stock: 27,
      isFeatured: true,
      isSeasonal: true,
      isBestSeller: true,
      harvestWindow: HarvestWindowType.PRE_ORDER,
      harvestTimeLabel: "Winter First Tap",
      brixIndex: 88.0,
      freshnessScore: 99,
      originDistrict: "Jessore",
      plotReference: "Jessore Palm Grove #3",
      storageInstructions: "Refrigerate after opening to preserve delicate floral date-palm aroma.",
      labCertNumber: "#OB-2025-031",
      images: ["/images/stitch/img_984f1fec5d95.jpg", "/images/stitch/img_2db7b96f05d6.jpg"],
    },
    {
      slug: "tender-dwarf-bok-choy",
      sku: "FF-RH-015",
      farmSlug: "riverbend-hydroponics",
      categorySlug: "leafy-greens",
      name: "Tender Dwarf Bok Choy",
      shortDescription: "500g bunch • Hydro-circulated baby stems, sweet & crisp.",
      description:
        "Clean-stem dwarf bok choy rinsed in chilled spring water for quick stir-fries and broths.",
      price: 140,
      unit: "bunch",
      unitWeightLabel: "500g bunch",
      stock: 68,
      isFeatured: false,
      isSeasonal: true,
      isBestSeller: false,
      harvestWindow: HarvestWindowType.HARVESTED_TODAY,
      harvestTimeLabel: "Cut 4h ago • Chilled",
      brixIndex: 5.0,
      freshnessScore: 98,
      originDistrict: "Narsingdi",
      plotReference: "Hydro Tunnel #3",
      storageInstructions: "Keep refrigerated at 4°C.",
      labCertNumber: "#RH-2025-074",
      images: ["/images/stitch/img_020eb8f35af8.jpg"],
    },
    {
      slug: "pasture-free-range-brown-eggs",
      sku: "FF-SH-016",
      farmSlug: "sunrise-hills-agro",
      categorySlug: "dairy-and-honey",
      name: "Pasture Free-Range Brown Eggs (12-Pack)",
      shortDescription: "12 eggs • Deep golden yolks, antibiotic & hormone free.",
      description:
        "Foraged pasture hens raised on organic clover, flax, and marigold greens in Tangail.",
      price: 240,
      unit: "carton",
      unitWeightLabel: "12 eggs carton",
      stock: 80,
      isFeatured: false,
      isSeasonal: false,
      isBestSeller: true,
      harvestWindow: HarvestWindowType.HARVESTED_TODAY,
      harvestTimeLabel: "Collected This Morning",
      freshnessScore: 99,
      originDistrict: "Tangail",
      plotReference: "Pasture Coop East",
      storageInstructions: "Store cool in dry pantry or refrigerator.",
      labCertNumber: "#SH-2025-130",
      images: ["/images/stitch/img_891008e7f0be.jpg", "/images/stitch/img_c6f11168c30f.jpg"],
    },
  ];

  const productsBySlug: Record<string, { id: string; name: string; price: number; farmId: string; unitWeightLabel: string }> = {};

  for (const p of productsSeed) {
    const farmInfo = farmsBySlug[p.farmSlug];
    const catInfo = categories[p.categorySlug];
    const existing = await prisma.product.findUnique({ where: { slug: p.slug } });

    let prod;
    if (!existing) {
      prod = await prisma.product.create({
        data: {
          farmId: farmInfo.id,
          categoryId: catInfo.id,
          name: p.name,
          slug: p.slug,
          sku: p.sku,
          shortDescription: p.shortDescription,
          description: p.description,
          price: p.price,
          compareAtPrice: p.compareAtPrice ?? null,
          unit: p.unit,
          unitWeightLabel: p.unitWeightLabel,
          status: ProductStatus.ACTIVE,
          isOrganic: true,
          isFeatured: p.isFeatured,
          isSeasonal: p.isSeasonal,
          isBestSeller: p.isBestSeller,
          harvestWindow: p.harvestWindow,
          harvestTimeLabel: p.harvestTimeLabel,
          harvestCoordinates: p.harvestCoordinates,
          brixIndex: p.brixIndex ?? null,
          freshnessScore: p.freshnessScore,
          originDistrict: p.originDistrict,
          plotReference: p.plotReference,
          storageInstructions: p.storageInstructions,
          culinaryNotes: p.culinaryNotes,
          labCertNumber: p.labCertNumber,
          averageRating: 4.9,
          reviewCount: 24,
          totalSold: 120,
          images: {
            create: p.images.map((url, idx) => ({
              url,
              alt: p.name,
              isPrimary: idx === 0,
              sortOrder: idx,
            })),
          },
          variants: p.variants
            ? {
                create: p.variants.map((v) => ({
                  name: v.name,
                  unitLabel: v.unitLabel,
                  price: v.price,
                  compareAtPrice:
                    "compareAtPrice" in v && typeof v.compareAtPrice === "number"
                      ? v.compareAtPrice
                      : null,
                  stockQty: v.stockQty,
                  badge: v.badge,
                  isDefault: v.isDefault,
                })),
              }
            : undefined,
          inventory: {
            create: {
              stockQuantity: p.stock,
              reservedQuantity: 0,
              lowStockThreshold: 15,
              lastRestockedAt: new Date(),
              movements: {
                create: {
                  type: InventoryMovementType.INITIAL_STOCK,
                  quantityDelta: p.stock,
                  previousQty: 0,
                  newQty: p.stock,
                  reason: "Initial morning harvest intake",
                  actorId: adminUser.id,
                },
              },
            },
          },
        },
      });
    } else {
      prod = existing;
    }

    productsBySlug[p.slug] = {
      id: prod.id,
      name: prod.name,
      price: Number(prod.price),
      farmId: prod.farmId,
      unitWeightLabel: prod.unitWeightLabel,
    };
  }

  // 8. Seasonal Harvest Calendar Entries
  const seasonalCount = await prisma.seasonalHarvest.count();
  if (seasonalCount === 0) {
    await prisma.seasonalHarvest.createMany({
      data: [
        {
          productId: productsBySlug["heirloom-sun-ripened-rainbow-tomatoes"].id,
          farmId: farmsBySlug["green-valley-organics"].id,
          categoryId: categories["crisp-vegetables"].id,
          varietyName: "Rainbow Cherry Tomatoes",
          produceType: "Vegetable",
          seasonName: "Late Autumn / Pre-Winter",
          status: HarvestCalendarStatus.AVAILABLE_NOW,
          brixIndex: 10.4,
          activeMonths: [9, 10, 11, 12, 1],
          peakMonths: [11, 12],
          projectedYieldKg: 420,
          reservedCount: 84,
          terroirNote: "Gazipur Loam Bed #4",
          imageUrl: "/images/stitch/img_44966fe1e653.jpg",
        },
        {
          productId: productsBySlug["sweet-romanesco-artisan-kale"].id,
          farmId: farmsBySlug["sunrise-hills-agro"].id,
          categoryId: categories["crisp-vegetables"].id,
          varietyName: "Sicilian Purple & Romanesco Brassicas",
          produceType: "Vegetable",
          seasonName: "Late Autumn / Pre-Winter",
          status: HarvestCalendarStatus.IN_3_7_DAYS,
          brixIndex: 7.8,
          activeMonths: [11, 12, 1, 2],
          peakMonths: [12, 1],
          projectedYieldKg: 280,
          reservedCount: 62,
          terroirNote: "Tangail Shade Canopy #2",
          imageUrl: "/images/stitch/img_3ca642422f64.jpg",
        },
        {
          productId: productsBySlug["sweet-honeycrisp-apples"].id,
          farmId: farmsBySlug["orchard-blossom-heritage"].id,
          categoryId: categories["fresh-fruits"].id,
          varietyName: "Winter French Butter Pears & Orchard Apples",
          produceType: "Fruit",
          seasonName: "Upcoming (Winter / Spring)",
          status: HarvestCalendarStatus.PRE_ORDER_OPEN,
          brixIndex: 14.2,
          activeMonths: [11, 12, 1],
          peakMonths: [12],
          projectedYieldKg: 350,
          reservedCount: 112,
          terroirNote: "Jessore Basin Orchard",
          imageUrl: "/images/stitch/img_831e6cbbcefd.jpg",
        },
        {
          productId: productsBySlug["artisanal-nolen-gur-patali"].id,
          farmId: farmsBySlug["orchard-blossom-heritage"].id,
          categoryId: categories["seasonal-harvest"].id,
          varietyName: "Artisanal Nolen Gur (Liquid Amber & Patali)",
          produceType: "Artisanal",
          seasonName: "Late Autumn / Pre-Winter",
          status: HarvestCalendarStatus.PRE_ORDER_OPEN,
          brixIndex: 88.0,
          activeMonths: [11, 12, 1, 2],
          peakMonths: [12, 1],
          projectedYieldKg: 600,
          reservedCount: 185,
          terroirNote: "Jessore Wild Palm Taps",
          imageUrl: "/images/stitch/img_984f1fec5d95.jpg",
        },
        {
          productId: productsBySlug["organic-sweet-strawberries-tangail"].id,
          farmId: farmsBySlug["sunrise-hills-agro"].id,
          categoryId: categories["fresh-fruits"].id,
          varietyName: "Organic Sweet Hill Strawberries",
          produceType: "Fruit",
          seasonName: "Upcoming (Winter / Spring)",
          status: HarvestCalendarStatus.AVAILABLE_NOW,
          brixIndex: 9.2,
          activeMonths: [11, 12, 1, 2, 3],
          peakMonths: [1, 2],
          projectedYieldKg: 190,
          reservedCount: 95,
          terroirNote: "Tangail Madhupur Terraces",
          imageUrl: "/images/stitch/img_b27f0675c2a3.jpg",
        },
      ],
    });
  }

  // 9. Coupons
  const couponsSeed = [
    {
      code: "HARVEST10",
      title: "10% Seasonal Harvest Savings",
      description: "10% off on orders above ৳ 500 (max discount ৳ 300)",
      discountType: CouponDiscountType.PERCENTAGE,
      discountValue: 10,
      minPurchaseAmount: 500,
      maxDiscountAmount: 300,
      usageLimit: 500,
      perCustomerLimit: 5,
      isActive: true,
    },
    {
      code: "ORGANIC100",
      title: "৳ 100 Off Direct Farm Basket",
      description: "Flat ৳ 100 discount on organic produce orders of ৳ 800+",
      discountType: CouponDiscountType.FIXED_AMOUNT,
      discountValue: 100,
      minPurchaseAmount: 800,
      usageLimit: 300,
      perCustomerLimit: 3,
      isActive: true,
    },
    {
      code: "DAWN15",
      title: "15% Early Harvest Subscriber Offer",
      description: "15% off on baskets above ৳ 1,200 (max ৳ 450)",
      discountType: CouponDiscountType.PERCENTAGE,
      discountValue: 15,
      minPurchaseAmount: 1200,
      maxDiscountAmount: 450,
      usageLimit: 200,
      perCustomerLimit: 2,
      isActive: true,
    },
  ];
  for (const c of couponsSeed) {
    await prisma.coupon.upsert({ where: { code: c.code }, update: c, create: c });
  }

  // 10. Multi-Vendor Sample Order (#FF-89421-DH) + Delivered Order (#FF-88302-DH)
  const existingOrder1 = await prisma.order.findUnique({ where: { orderNumber: "FF-89421-DH" } });
  if (!existingOrder1) {
    const o1 = await prisma.order.create({
      data: {
        orderNumber: "FF-89421-DH",
        idempotencyKey: "seed-order-ff-89421-dh",
        customerId: saberaCustomer.id,
        addressId: saberaAddress.id,
        shippingAddressSnapshot: {
          recipientName: "Dr. Sabera Zaki",
          phone: "+8801711829471",
          street: "House 12/A, Road 45, Apartment 4B",
          area: "Gulshan-2",
          city: "Dhaka",
          district: "Dhaka",
        },
        couponCode: "HARVEST10",
        currency: "BDT",
        subtotalAmount: 2590,
        deliveryFeeTotal: 140,
        discountAmount: 259,
        taxAmount: 0,
        ecoDepositAmount: 50,
        tipAmount: 50,
        grandTotal: 2571,
        paymentMethod: PaymentMethod.CASH_ON_DELIVERY,
        paymentStatus: PaymentStatus.PENDING,
        orderStatus: OrderStatus.OUT_FOR_DELIVERY,
        deliveryOtpCode: "4821",
        deliveryInstructions: "Ring apartment 4B bell directly. Returnable cold packs ready.",
        payments: {
          create: {
            method: PaymentMethod.CASH_ON_DELIVERY,
            provider: "cod",
            status: PaymentStatus.PENDING,
            amount: 2571,
            providerReference: "COD-FF-89421-DH",
            transactions: {
              create: {
                eventType: "PAYMENT_INITIATED",
                status: PaymentStatus.PENDING,
                amount: 2571,
                verifiedSignature: true,
              },
            },
          },
        },
      },
    });

    // Suborder 1: Green Valley Organics (Out for Delivery)
    const so1 = await prisma.sellerOrder.create({
      data: {
        subOrderNumber: "FF-89421-DH-1",
        orderId: o1.id,
        farmId: farmsBySlug["green-valley-organics"].id,
        farmerId: farmsBySlug["green-valley-organics"].farmerId,
        subtotalAmount: 730,
        deliveryFee: 60,
        discountAllocated: 73,
        commissionRate: 15,
        commissionAmount: 98.55,
        farmerNetAmount: 558.45,
        fulfillmentStatus: OrderStatus.OUT_FOR_DELIVERY,
        deliverySlotLabel: "Today Afternoon Express (03:30 PM - 05:30 PM)",
        deliveryWindow: "03:30 PM - 05:30 PM",
        customerNote: "Select slightly firmer rainbow tomatoes",
        confirmedAt: new Date(Date.now() - 1000 * 60 * 240),
        packedAt: new Date(Date.now() - 1000 * 60 * 150),
        items: {
          create: [
            {
              productId: productsBySlug["heirloom-sun-ripened-rainbow-tomatoes"].id,
              productName: "Heirloom Sun-Ripened Rainbow Tomatoes",
              unitLabel: "1 kg pack",
              unitPrice: 520,
              quantity: 1,
              lineTotal: 520,
              harvestStamp: "Harvested Today, 05:45 AM",
            },
            {
              productId: productsBySlug["coriander-sweet-thai-basil-bundle"].id,
              productName: "Coriander & Sweet Thai Basil (Dawn Bundle)",
              unitLabel: "350g dual bunch",
              unitPrice: 210,
              quantity: 1,
              lineTotal: 210,
              harvestStamp: "Dawn Harvest",
            },
          ],
        },
        commission: {
          create: {
            farmerId: farmsBySlug["green-valley-organics"].farmerId,
            grossAmount: 657,
            commissionRate: 15,
            commissionAmount: 98.55,
            netFarmerAmount: 558.45,
            status: CommissionStatus.PENDING,
          },
        },
      },
    });

    await prisma.delivery.create({
      data: {
        sellerOrderId: so1.id,
        trackingCode: "TRK-EV04-89421A",
        courierProvider: "FarmFresh Cold Fleet",
        driverName: "Rafiqul Islam",
        driverPhone: "+8801700998877",
        vehicleCode: "Van #EV-04",
        chamberTempCelsius: 4.2,
        humidityPercent: 88,
        status: DeliveryStatus.OUT_FOR_DELIVERY,
        estimatedArrival: new Date(Date.now() + 1000 * 60 * 45),
        events: {
          create: [
            {
              status: DeliveryStatus.PENDING_DISPATCH,
              title: "Harvested at Dawn (Dew Pick)",
              description: "Brix 8.4° verified on Gazipur Loam Plot 3-B",
              location: "Green Valley Organics, Gazipur",
              tempCelsius: 4.0,
              recordedAt: new Date(Date.now() - 1000 * 60 * 300),
            },
            {
              status: DeliveryStatus.PICKED_UP,
              title: "Ozone Washed & Bio-Packed",
              description: "Sealed in ventilated compostable cornstarch trays",
              location: "Gazipur Cold Node",
              tempCelsius: 3.8,
              recordedAt: new Date(Date.now() - 1000 * 60 * 180),
            },
            {
              status: DeliveryStatus.OUT_FOR_DELIVERY,
              title: "Chilled Van #EV-04 En Route",
              description: "Crossing Airport Rd Flyover toward Gulshan-2",
              location: "Banani / Gulshan Corridor",
              tempCelsius: 4.2,
              recordedAt: new Date(Date.now() - 1000 * 60 * 35),
            },
          ],
        },
      },
    });

    // Suborder 2: Sunrise Hills Agro (Packed)
    const so2 = await prisma.sellerOrder.create({
      data: {
        subOrderNumber: "FF-89421-DH-2",
        orderId: o1.id,
        farmId: farmsBySlug["sunrise-hills-agro"].id,
        farmerId: farmsBySlug["sunrise-hills-agro"].farmerId,
        subtotalAmount: 900,
        deliveryFee: 0,
        discountAllocated: 90,
        commissionRate: 15,
        commissionAmount: 121.5,
        farmerNetAmount: 688.5,
        fulfillmentStatus: OrderStatus.PACKED,
        deliverySlotLabel: "Tomorrow Morning Express (08:00 AM - 10:00 AM)",
        deliveryWindow: "08:00 AM - 10:00 AM",
        confirmedAt: new Date(Date.now() - 1000 * 60 * 200),
        packedAt: new Date(Date.now() - 1000 * 60 * 60),
        items: {
          create: [
            {
              productId: productsBySlug["sweet-romanesco-artisan-kale"].id,
              productName: "Crisp Romanesco & Artisan Kale",
              unitLabel: "600g pack",
              unitPrice: 380,
              quantity: 1,
              lineTotal: 380,
              harvestStamp: "Harvested 05:00 AM",
            },
            {
              productId: productsBySlug["organic-sweet-strawberries-tangail"].id,
              productName: "Organic Sweet Strawberries (Tangail Hill)",
              unitLabel: "400g punnet",
              unitPrice: 520,
              quantity: 1,
              lineTotal: 520,
              harvestStamp: "First Bloom • Brix 9.2°",
            },
          ],
        },
        commission: {
          create: {
            farmerId: farmsBySlug["sunrise-hills-agro"].farmerId,
            grossAmount: 810,
            commissionRate: 15,
            commissionAmount: 121.5,
            netFarmerAmount: 688.5,
            status: CommissionStatus.PENDING,
          },
        },
      },
    });

    await prisma.delivery.create({
      data: {
        sellerOrderId: so2.id,
        trackingCode: "TRK-DH904-89421B",
        courierProvider: "FarmFresh Intercity Shuttle",
        driverName: "Kabir Hossain",
        vehicleCode: "Van #DH-904",
        chamberTempCelsius: 4.1,
        humidityPercent: 85,
        status: DeliveryStatus.PENDING_DISPATCH,
        events: {
          create: [
            {
              status: DeliveryStatus.PENDING_DISPATCH,
              title: "Chilled Pre-Cooling Chamber",
              description: "Packed in hydro-cooled punnets awaiting 3:00 PM shuttle",
              location: "Tangail Sub-Hub",
              tempCelsius: 4.1,
            },
          ],
        },
      },
    });

    // Suborder 3: Sundarbans Apiary Collective
    const so3 = await prisma.sellerOrder.create({
      data: {
        subOrderNumber: "FF-89421-DH-3",
        orderId: o1.id,
        farmId: farmsBySlug["sundarbans-apiary-collective"].id,
        farmerId: farmsBySlug["sundarbans-apiary-collective"].farmerId,
        subtotalAmount: 960,
        deliveryFee: 80,
        discountAllocated: 96,
        commissionRate: 15,
        commissionAmount: 129.6,
        farmerNetAmount: 734.4,
        fulfillmentStatus: OrderStatus.PREPARING,
        deliverySlotLabel: "Overnight Chilled Regional Freight",
        items: {
          create: [
            {
              productId: productsBySlug["wildflower-raw-comb-honey"].id,
              productName: "Wildflower Raw Comb Honey",
              unitLabel: "500g glass jar",
              unitPrice: 950,
              quantity: 1,
              lineTotal: 950,
              harvestStamp: "Batch #MGW-24-88",
            },
          ],
        },
        commission: {
          create: {
            farmerId: farmsBySlug["sundarbans-apiary-collective"].farmerId,
            grossAmount: 864,
            commissionRate: 15,
            commissionAmount: 129.6,
            netFarmerAmount: 734.4,
            status: CommissionStatus.PENDING,
          },
        },
      },
    });

    await prisma.delivery.create({
      data: {
        sellerOrderId: so3.id,
        trackingCode: "TRK-KHN-89421C",
        courierProvider: "FarmFresh Inter-District Cold Freight",
        chamberTempCelsius: 14.0,
        status: DeliveryStatus.PENDING_DISPATCH,
      },
    });
  }

  // Delivered Order (#FF-88302-DH) for history & verified reviews
  const existingOrder2 = await prisma.order.findUnique({ where: { orderNumber: "FF-88302-DH" } });
  if (!existingOrder2) {
    const deliveredDate = new Date(Date.now() - 1000 * 60 * 60 * 24 * 6);
    const o2 = await prisma.order.create({
      data: {
        orderNumber: "FF-88302-DH",
        idempotencyKey: "seed-order-ff-88302-dh",
        customerId: saberaCustomer.id,
        addressId: saberaAddress.id,
        shippingAddressSnapshot: {
          recipientName: "Dr. Sabera Zaki",
          phone: "+8801711829471",
          street: "House 12/A, Road 45, Apartment 4B",
          area: "Gulshan-2",
          city: "Dhaka",
          district: "Dhaka",
        },
        currency: "BDT",
        subtotalAmount: 1170,
        deliveryFeeTotal: 0,
        discountAmount: 0,
        grandTotal: 1170,
        paymentMethod: PaymentMethod.CASH_ON_DELIVERY,
        paymentStatus: PaymentStatus.PAID,
        orderStatus: OrderStatus.DELIVERED,
        placedAt: deliveredDate,
        payments: {
          create: {
            method: PaymentMethod.CASH_ON_DELIVERY,
            provider: "cod",
            status: PaymentStatus.PAID,
            amount: 1170,
            providerReference: "COD-FF-88302-DH",
            paidAt: deliveredDate,
          },
        },
      },
    });

    const soDelivered = await prisma.sellerOrder.create({
      data: {
        subOrderNumber: "FF-88302-DH-1",
        orderId: o2.id,
        farmId: farmsBySlug["green-valley-organics"].id,
        farmerId: farmsBySlug["green-valley-organics"].farmerId,
        subtotalAmount: 1170,
        deliveryFee: 0,
        commissionRate: 15,
        commissionAmount: 175.5,
        farmerNetAmount: 994.5,
        fulfillmentStatus: OrderStatus.DELIVERED,
        confirmedAt: deliveredDate,
        packedAt: deliveredDate,
        deliveredAt: deliveredDate,
        items: {
          create: [
            {
              productId: productsBySlug["heirloom-sun-ripened-rainbow-tomatoes"].id,
              productName: "Heirloom Sun-Ripened Rainbow Tomatoes",
              unitLabel: "1 kg pack",
              unitPrice: 520,
              quantity: 1,
              lineTotal: 520,
            },
            {
              productId: productsBySlug["cold-pressed-raw-mustard-oil"].id,
              productName: "Cold-Pressed Raw Mustard Oil (Ghani)",
              unitLabel: "500ml glass bottle",
              unitPrice: 650,
              quantity: 1,
              lineTotal: 650,
            },
          ],
        },
        commission: {
          create: {
            farmerId: farmsBySlug["green-valley-organics"].farmerId,
            grossAmount: 1170,
            commissionRate: 15,
            commissionAmount: 175.5,
            netFarmerAmount: 994.5,
            status: CommissionStatus.AVAILABLE,
            settledAt: deliveredDate,
          },
        },
      },
    });

    await prisma.delivery.create({
      data: {
        sellerOrderId: soDelivered.id,
        trackingCode: "TRK-EV04-88302A",
        driverName: "Rafiqul Islam",
        vehicleCode: "Van #EV-04",
        chamberTempCelsius: 3.9,
        status: DeliveryStatus.DELIVERED,
        deliveredAt: deliveredDate,
        recipientSignedBy: "Dr. Sabera Zaki",
      },
    });
  }

  // 11. Subscriptions for Dr. Sabera Zaki
  const subCount = await prisma.subscription.count({ where: { customerId: saberaCustomer.id } });
  if (subCount === 0) {
    await prisma.subscription.create({
      data: {
        customerId: saberaCustomer.id,
        title: "Gazipur Organic Kitchen Essentials Box",
        subtitle: "Standing Weekly Harvest Basket (Estimated 4.2 kg)",
        frequency: SubscriptionFrequency.WEEKLY,
        status: SubscriptionStatus.ACTIVE,
        deliveryDay: "Friday",
        deliveryTimeSlot: "08:00 AM - 10:30 AM",
        discountPercent: 15,
        estimatedBoxTotal: 780,
        nextDispatchDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 3),
        bannerImage: "/images/stitch/img_1fec337dc073.jpg",
        originSummary: "Green Valley Organics (Gazipur) & Tangail Micro-Growers",
        items: {
          create: [
            {
              productId: productsBySlug["heirloom-sun-ripened-rainbow-tomatoes"].id,
              quantity: 1,
              unitLabel: "1 kg pack",
            },
            {
              productId: productsBySlug["deshi-red-spinach-lal-shak"].id,
              quantity: 2,
              unitLabel: "300g bunch",
            },
            {
              productId: productsBySlug["coriander-sweet-thai-basil-bundle"].id,
              quantity: 1,
              unitLabel: "350g dual bunch",
            },
          ],
        },
      },
    });

    await prisma.subscription.create({
      data: {
        customerId: saberaCustomer.id,
        title: "Artisanal Sundarbans & Terroir Reserve",
        subtitle: "Specialty Raw Honey & Nolen Gur Bi-Weekly Drop",
        frequency: SubscriptionFrequency.BIWEEKLY,
        status: SubscriptionStatus.ACTIVE,
        deliveryDay: "Tuesday",
        deliveryTimeSlot: "09:00 AM - 11:30 AM",
        discountPercent: 10,
        estimatedBoxTotal: 940,
        nextDispatchDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 6),
        bannerImage: "/images/stitch/img_fd981341f49f.jpg",
        originSummary: "Sundarbans Apiary Collective & Jessore Heritage Date Groves",
        items: {
          create: [
            {
              productId: productsBySlug["wildflower-raw-comb-honey"].id,
              quantity: 1,
              unitLabel: "500g glass jar",
            },
          ],
        },
      },
    });
  }

  // 12. Payouts (History + Pending Request for Admin Payout Workflow)
  const payoutCount = await prisma.payout.count();
  if (payoutCount === 0) {
    await prisma.payout.create({
      data: {
        payoutNumber: "PAY-2025-1001",
        farmerId: farmsBySlug["green-valley-organics"].farmerId,
        amount: 42110,
        method: PayoutMethod.BKASH,
        accountDetails: { accountNumber: "01711000111", accountName: "Tariqul Islam" },
        status: PayoutStatus.PAID,
        externalReference: "BK8829141",
        reviewedById: financeStaff.id,
        reviewedAt: new Date(Date.now() - 1000 * 60 * 60 * 48),
        paidAt: new Date(Date.now() - 1000 * 60 * 60 * 46),
        transactions: {
          create: [
            { status: PayoutStatus.REQUESTED, note: "Farmer requested settlement", actorId: adminUser.id },
            { status: PayoutStatus.PAID, reference: "BK8829141", note: "Disbursed via bKash Merchant Wallet", actorId: financeStaff.id },
          ],
        },
      },
    });

    await prisma.payout.create({
      data: {
        payoutNumber: "PAY-2025-1002",
        farmerId: farmsBySlug["sunrise-hills-agro"].farmerId,
        amount: 12450,
        method: PayoutMethod.BANK_TRANSFER,
        accountDetails: { accountNumber: "11029480012", accountName: "Maria Santos", bankName: "City Bank Bangladesh" },
        status: PayoutStatus.REQUESTED,
        farmerNotes: "Weekly settlement request for Tangail brassica & strawberry batches",
        transactions: {
          create: [{ status: PayoutStatus.REQUESTED, note: "Submitted from Farmer Portal" }],
        },
      },
    });
  }

  // 13. Reviews
  const reviewCount = await prisma.review.count();
  if (reviewCount === 0) {
    await prisma.review.createMany({
      data: [
        {
          customerId: saberaCustomer.id,
          productId: productsBySlug["heirloom-sun-ripened-rainbow-tomatoes"].id,
          farmId: farmsBySlug["green-valley-organics"].id,
          title: "Unmatched vine-ripened aroma",
          comment:
            "The sweetness of the heirloom tomatoes harvested that very morning took me back to my grandfather's garden. You simply cannot buy this vitality in city supermarkets.",
          rating: 5,
          status: ReviewStatus.PUBLISHED,
        },
        {
          customerId: tanvirCustomer.id,
          productId: productsBySlug["heirloom-sun-ripened-rainbow-tomatoes"].id,
          farmId: farmsBySlug["green-valley-organics"].id,
          title: "Zero bruised fruit, peak Brix flavor",
          comment:
            "Delivered by 4 PM on the very same day they were harvested. Tender skin, crisp cornstarch packaging, subscribed for weekly reorders.",
          rating: 5,
          status: ReviewStatus.PUBLISHED,
        },
        {
          customerId: saberaCustomer.id,
          productId: productsBySlug["cold-pressed-raw-mustard-oil"].id,
          farmId: farmsBySlug["green-valley-organics"].id,
          title: "Authentic wooden ghani punch",
          comment:
            "Tariqul bhai's stone-ground raw mustard oil has that sharp, clean punch that transforms simple Bengali bhortas.",
          rating: 5,
          status: ReviewStatus.PUBLISHED,
        },
      ],
    });
  }

  // 14. Recipes & Pairings
  const recipeCount = await prisma.recipe.count();
  if (recipeCount === 0) {
    await prisma.recipe.create({
      data: {
        title: "Gazipur Heirloom Rainbow Tomato & Roasted Garlic Chokha with Cold-Pressed Mustard Oil",
        slug: "gazipur-heirloom-rainbow-tomato-garlic-chokha",
        category: "Traditional Bengali Heirlooms",
        subtitle: "Recipe of the Week • Green Valley Organics × Chef Tanvir Hasan",
        description:
          "Char-roasted sweet heirloom yellow, green zebras, and crimson tomatoes mashed lovingly with slow-roasted country garlic cloves, fiery green bird's eye chilies, and pungent raw wood-pressed mustard oil.",
        agronomistNote:
          "Heirloom tomatoes picked at 8.4° Brix richness have peak lycopene content and natural citric balance. Pairing them with cold-pressed unrefined mustard oil increases lipid-soluble carotenoid bio-absorption by 320%.",
        chefName: "Chef Tanvir Hasan",
        farmCollaboration: "Green Valley Organics × Chef Tanvir Hasan",
        prepTimeMinutes: 15,
        cookTimeMinutes: 10,
        servings: 4,
        difficulty: "Easy",
        seasonLabel: "Late Winter / Spring Harvest",
        brixTag: "8.4° Brix Richness",
        bundlePrice: 480,
        imageUrl: "/images/stitch/img_9ae9c6103b1a.jpg",
        instructions: [
          "Score the base of 750g whole Heirloom Rainbow Tomatoes and char-roast over cast iron until skins blister and aromatic juices bubble.",
          "Slow-roast whole native garlic cloves in the same pan until golden and soft.",
          "Peel roasted skins gently, mash coarsely by hand in an earthenware bowl with chopped bird's eye chilies and flaky sea salt.",
          "Fold in fresh dawn coriander leaves and finish generously with 2 tbsp Cold-Pressed Raw Mustard Oil.",
        ],
        tags: ["Peak Harvest Now", "Traditional Bengali Heirlooms", "100% Plant-Based"],
        isFeatured: true,
        ingredients: {
          create: [
            {
              productId: productsBySlug["heirloom-sun-ripened-rainbow-tomatoes"].id,
              ingredientName: "Heirloom Rainbow Tomatoes",
              quantityLabel: "750g",
              pantryKey: "tomatoes",
            },
            {
              productId: productsBySlug["cold-pressed-raw-mustard-oil"].id,
              ingredientName: "Cold-Pressed Raw Mustard Oil",
              quantityLabel: "250ml",
              pantryKey: "mustardoil",
            },
            {
              productId: productsBySlug["coriander-sweet-thai-basil-bundle"].id,
              ingredientName: "Dawn Coriander Leaves",
              quantityLabel: "1 Bunch",
              pantryKey: "coriander",
            },
          ],
        },
      },
    });

    await prisma.recipe.create({
      data: {
        title: "Tangail Sweet Romanesco & Tuscan Kale Warm Shorshe Salad",
        slug: "tangail-sweet-romanesco-tuscan-kale-warm-salad",
        category: "Peak Harvest Now",
        subtitle: "15-Min High-Antioxidant Harvest Bowl",
        description:
          "Flash-steamed fractal romanesco spiked with aromatic freshly stone-ground mustard paste, crisp Tuscan kale ribbons, and lemon zest.",
        agronomistNote: "Light steaming for under 4 minutes preserves sulforaphane enzymes in Tangail brassicas.",
        chefName: "Dr. Farhana Sultana",
        farmCollaboration: "Sunrise Hills Agro",
        prepTimeMinutes: 10,
        cookTimeMinutes: 5,
        servings: 2,
        difficulty: "Easy",
        seasonLabel: "Winter Harvest",
        brixTag: "Peak Crunch",
        bundlePrice: 390,
        imageUrl: "/images/stitch/img_2f664abcb3f4.jpg",
        instructions: [
          "Cut Romanesco into bite-sized fractal florets and ribbon-slice Tuscan kale leaves.",
          "Steam florets for 3 minutes until bright emerald, then toss warm with kale, raw mustard oil, and lemon.",
        ],
        tags: ["Peak Harvest Now", "Quick 20-Min Dinners", "100% Plant-Based"],
        isFeatured: false,
        ingredients: {
          create: [
            {
              productId: productsBySlug["sweet-romanesco-artisan-kale"].id,
              ingredientName: "Crisp Romanesco & Artisan Kale",
              quantityLabel: "600g",
              pantryKey: "romanesco",
            },
            {
              productId: productsBySlug["cold-pressed-raw-mustard-oil"].id,
              ingredientName: "Raw Mustard Oil",
              quantityLabel: "2 tbsp",
              pantryKey: "mustardoil",
            },
          ],
        },
      },
    });

    await prisma.recipe.create({
      data: {
        title: "Jessore Nolen Gur & Coconut Malpua with Wild Honey Glaze",
        slug: "jessore-nolen-gur-coconut-malpua-wild-honey",
        category: "Traditional Bengali Heirlooms",
        subtitle: "Limited Winter Batch • Heirloom Dessert",
        description:
          "Crisp-edged semolina cushions soaked in warm morning-tapped date palm sap reduction and Sundarbans Khalisi honey.",
        chefName: "Chef Tanvir Hasan",
        farmCollaboration: "Orchard Blossom Heritage × Sundarbans Apiary",
        prepTimeMinutes: 15,
        cookTimeMinutes: 20,
        servings: 6,
        difficulty: "Medium",
        seasonLabel: "Winter",
        brixTag: "88° Brix Nolen Gur",
        bundlePrice: 720,
        imageUrl: "/images/stitch/img_8bac8e46eb9a.jpg",
        instructions: [
          "Whisk semolina, rice flour, and fresh grated coconut into a pourable batter and rest 15 minutes.",
          "Simmer Jessore Nolen Gur with water and cardamom into a glossy syrup.",
          "Pan-fry golden malpuas and steep in warm syrup; drizzle with raw Sundarbans honey before serving.",
        ],
        tags: ["Traditional Bengali Heirlooms", "Ferments & Preserves"],
        isFeatured: false,
        ingredients: {
          create: [
            {
              productId: productsBySlug["artisanal-nolen-gur-patali"].id,
              ingredientName: "Artisanal Jessore Nolen Gur",
              quantityLabel: "500g",
              pantryKey: "gur",
            },
            {
              productId: productsBySlug["wildflower-raw-comb-honey"].id,
              ingredientName: "Wildflower Raw Comb Honey",
              quantityLabel: "250g",
              pantryKey: "honey",
            },
          ],
        },
      },
    });
  }

  // 15. FAQs, Banners, CMS Pages, Notifications, Audit Logs
  const faqCount = await prisma.fAQ.count();
  if (faqCount === 0) {
    await prisma.fAQ.createMany({
      data: [
        {
          category: "Delivery",
          question: "Why does my cart calculate separate delivery fees for items from different farms?",
          answer:
            "FarmFresh operates zero central holding warehouses. Each farmer packs freshly cut produce directly at their farm gate and dispatches via dedicated temperature-calibrated cold vans. Crossing each farm's free-delivery threshold unlocks free cold-chain delivery for that farm.",
          sortOrder: 1,
        },
        {
          category: "Delivery",
          question: "What are the daily order cut-off times for morning versus evening deliveries?",
          answer:
            "Orders placed before 10:30 PM qualify for the next morning's 5:00 AM dawn harvest and arrive between 8:30 AM and 11:30 AM. Morning orders placed before 12:30 PM arrive via afternoon express between 4:00 PM and 7:30 PM.",
          sortOrder: 2,
        },
        {
          category: "Products",
          question: "How do you verify produce is 100% pesticide and formalin-free in Bangladesh?",
          answer:
            "Every partner farm undergoes a 45-day onboarding inspection plus quarterly soil and water lab assays with BAU & SRDI agronomists. Random harvest batches are scanned via spectrophotometer for 0.00 ppm organophosphates, formalin, and carbide.",
          sortOrder: 3,
        },
        {
          category: "Payments",
          question: "What payment methods are supported, and is Cash on Delivery permitted?",
          answer:
            "Cash on Harvest Delivery (COD) is fully active across all zones so you can inspect crispness before paying. bKash, Nagad, Rocket, and SSLCommerz card gateways are architecturally supported and activate when merchant credentials are configured.",
          sortOrder: 4,
        },
        {
          category: "Returns",
          question: "How does the 100% Crisp & Sweet Guarantee and Eco-Deposit return work?",
          answer:
            "Inspect your sealed crate at delivery. If any produce appears bruised or sub-peak, report it within 2 hours for an instant replacement or credit. Hand back reusable cornstarch cartons and gel packs to earn ৳ 50 eco-credit.",
          sortOrder: 5,
        },
        {
          category: "Farmers",
          question: "How do local growers register and receive payouts?",
          answer:
            "Farmers submit their farm profile, farming methods, and verification documents through the Become a Seller flow. Once approved by our agronomy review board, 85% of every order's net produce value flows to the farmer's wallet for bank or bKash payout.",
          sortOrder: 6,
        },
      ],
    });
  }

  const bannerCount = await prisma.banner.count();
  if (bannerCount === 0) {
    await prisma.banner.createMany({
      data: [
        {
          placement: "HOMEPAGE_HERO",
          badgeText: "MORNING HARVEST CYCLE ACTIVE",
          title: "Fresh From the Farm. Delivered to You.",
          subtitle:
            "Discover fresh fruits, crisp organic vegetables, and seasonal produce harvested today directly from certified local farmers in your area. Zero warehouses, zero wax, peak natural flavor.",
          ctaLabel: "Shop Fresh Produce",
          ctaHref: "/shop",
          imageUrl: "/images/stitch/img_c0cc288d5dfe.jpg",
          sortOrder: 1,
          isActive: true,
        },
        {
          placement: "SEASONAL_SPOTLIGHT",
          badgeText: "PEAK FLAVOR CALENDAR",
          title: "Harvest of the Season: Golden Squash & Persimmons",
          subtitle:
            "Late autumn brings nutrient-dense sweet squash varieties and sun-cured golden persimmons straight from Jessore micro-climates. Limited 2-week harvest window.",
          ctaLabel: "Order Seasonal Crate",
          ctaHref: "/harvest-calendar",
          imageUrl: "/images/stitch/img_3e0b2f0bc8ec.jpg",
          sortOrder: 2,
          isActive: true,
        },
      ],
    });
  }

  const cmsPagesData = [
    {
      slug: "about-us",
      title: "Rethinking the Plate from Living Soil to Your Table.",
      subtitle: "The Agricultural Paradigm Shift across Bangladesh",
      heroImage: "/images/stitch/img_061b7d5d5bc7.jpg",
      content:
        "In Bangladesh, conventional supply chains drag food through 4 to 6 exploitative middlemen—arotdars, regional dalals, and multi-tier wholesale mandis. FarmFresh dismantled the pipeline with zero-warehouse harvest-to-order cold-chain logistics, routing 85%+ of retail value directly to verified growers.",
    },
    {
      slug: "delivery-guidelines",
      title: "Delivery Zones & Direct-from-Farm Timetables",
      subtitle: "2°C - 6°C Constant Cold-Chain Protocol",
      content:
        "We operate zero central holding warehouses. Produce is picked at dawn, packed in farm-side eutectic refrigeration, and transported directly to Dhaka Metropolitan, Greater Dhaka, Chattagong, and regional hubs.",
    },
    {
      slug: "terms",
      title: "Terms & Conditions of Direct Trade",
      subtitle: "Marketplace Agreement",
      content:
        "FarmFresh connects customers directly with verified agricultural producers. Prices are set transparently by partner farms with zero hidden wholesale markups.",
    },
    {
      slug: "privacy",
      title: "Privacy Policy",
      subtitle: "Data Protection & Account Security",
      content:
        "We collect only the contact, delivery, and order information required to fulfill farm-direct deliveries and maintain auditable financial records.",
    },
    {
      slug: "refund-policy",
      title: "Refund & Crispness Guarantee Policy",
      subtitle: "100% Produce Perfection Guarantee",
      content:
        "Customers may inspect produce at delivery and request instant replacement or credit within 2 hours for any damaged or sub-peak harvest items.",
    },
    {
      slug: "return-policy",
      title: "Return & Circular Packaging Policy",
      subtitle: "Zero Single-Use Plastic Initiative",
      content:
        "Return reusable cornstarch thermal crates and eutectic gel packs to any FarmFresh courier for an automatic ৳ 50 eco-deposit credit.",
    },
    {
      slug: "seller-terms",
      title: "Verified Grower & Seller Terms",
      subtitle: "Agronomic Integrity & 85% Direct Payout Charter",
      content:
        "Partner farms commit to zero synthetic chemical residues, transparent harvest timestamps, and accurate inventory management. Approved farms retain 85% of net produce sales.",
    },
  ];

  for (const page of cmsPagesData) {
    await prisma.cMSPage.upsert({
      where: { slug: page.slug },
      update: page,
      create: page,
    });
  }

  // Notifications
  const notifCount = await prisma.notification.count();
  if (notifCount === 0) {
    await prisma.notification.createMany({
      data: [
        {
          userId: saberaUser.id,
          category: NotificationCategory.DELIVERY,
          title: "Cold Van #EV-04 En Route",
          message: "Your Green Valley Organics box from Order #FF-89421-DH is crossing Banani at 4.2°C.",
          linkUrl: "/orders/FF-89421-DH",
        },
        {
          userId: adminUser.id,
          category: NotificationCategory.FARMER_APPLICATION,
          title: "New Farmer Onboarding Application",
          message: "Padma River Alluvium (Faridpur) submitted SRDI soil verification documents for review.",
          linkUrl: "/admin?tab=farmers",
        },
        {
          userId: adminUser.id,
          category: NotificationCategory.PAYOUT,
          title: "Payout Request #PAY-2025-1002",
          message: "Sunrise Hills Agro requested a ৳ 12,450 payout via City Bank BEFTN.",
          linkUrl: "/admin?tab=payouts",
        },
      ],
    });
  }

  // Initial Audit Log
  const auditCount = await prisma.auditLog.count();
  if (auditCount === 0) {
    await prisma.auditLog.create({
      data: {
        actorId: agronomistStaff.id,
        actorEmail: agronomistStaff.email,
        action: "LAB_CERTIFICATE_APPROVED",
        entityType: "Farm",
        entityId: farmsBySlug["green-valley-organics"].id,
        metadata: { certificate: "GF-2025-081", residuePpm: "0.00" },
        hash: computeAuditHash({ action: "LAB_CERTIFICATE_APPROVED", cert: "GF-2025-081" }),
      },
    });
  }

  console.log("✅ Seed completed successfully!");
}

main()
  .catch((e) => {
    console.error("❌ Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
