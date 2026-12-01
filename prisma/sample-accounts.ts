import bcrypt from "bcryptjs";
import {
  AccountStatus,
  FarmerApplicationStatus,
  HarvestWindowType,
  InventoryMovementType,
  PayoutMethod,
  PrismaClient,
  ProductStatus,
  UserRole,
} from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("Test@1234", 10);

  // 1. Sample Customer Account
  const customerUser = await prisma.user.upsert({
    where: { email: "customer@test.com" },
    update: { passwordHash, role: UserRole.CUSTOMER, status: AccountStatus.ACTIVE, deletedAt: null },
    create: {
      name: "Sample Customer",
      email: "customer@test.com",
      phone: "+8801700001001",
      passwordHash,
      role: UserRole.CUSTOMER,
      status: AccountStatus.ACTIVE,
      emailVerified: new Date(),
      phoneVerified: new Date(),
      profile: {
        create: {
          preferredDeliveryZone: "Dhaka Metro — Gulshan / Banani",
          preferredCurrency: "BDT",
        },
      },
    },
  });

  const customer = await prisma.customer.upsert({
    where: { userId: customerUser.id },
    update: {},
    create: {
      userId: customerUser.id,
      dietaryPreferences: "Organic heirloom produce & raw wild honey",
    },
  });

  const existingAddr = await prisma.address.findFirst({ where: { customerId: customer.id } });
  if (!existingAddr) {
    await prisma.address.create({
      data: {
        customerId: customer.id,
        label: "Home",
        recipientName: "Sample Customer",
        phone: "+8801700001001",
        district: "Dhaka",
        city: "Dhaka North",
        area: "Banani",
        street: "Road 11, House 42, Apt 4B",
        postalCode: "1213",
        isDefault: true,
      },
    });
  }

  // 2. Sample Approved Farmer / Seller Account + Storefront + 2 Active Products
  const farmerUser = await prisma.user.upsert({
    where: { email: "farmer@test.com" },
    update: { passwordHash, role: UserRole.FARMER, status: AccountStatus.ACTIVE, deletedAt: null },
    create: {
      name: "Sample Farmer",
      email: "farmer@test.com",
      phone: "+8801700002002",
      passwordHash,
      role: UserRole.FARMER,
      status: AccountStatus.ACTIVE,
      emailVerified: new Date(),
      phoneVerified: new Date(),
      profile: {
        create: {
          preferredCurrency: "BDT",
        },
      },
    },
  });

  const farmer = await prisma.farmer.upsert({
    where: { userId: farmerUser.id },
    update: {
      status: FarmerApplicationStatus.APPROVED,
      approvedAt: new Date(),
    },
    create: {
      userId: farmerUser.id,
      status: FarmerApplicationStatus.APPROVED,
      approvedAt: new Date(),
      payoutMethod: PayoutMethod.BKASH,
      payoutAccountName: "Sample Farmer",
      payoutAccountNumber: "01700002002",
      availableBalance: 4500,
      pendingBalance: 1200,
      totalPaidOut: 8500,
    },
  });

  const farm = await prisma.farm.upsert({
    where: { farmerId: farmer.id },
    update: { isVerified: true, isActive: true, deletedAt: null },
    create: {
      farmerId: farmer.id,
      name: "Bengal Harvest Cooperative",
      slug: "bengal-harvest-cooperative",
      tagline: "Regenerative Alluvial Crops & Heirloom Roots from Bogura",
      description:
        "Verified multi-family cooperative cultivating chemical-free potatoes, aromatic roots, and crisp dawn vegetables in Bogura.",
      story:
        "Testing storefront for Bengal Harvest Cooperative. Every morning harvest leaves Bogura in chilled crates directly toward Dhaka kitchens.",
      address: "Plot 14, Shibganj Alluvial Zone",
      district: "Bogura",
      city: "Shibganj",
      hubName: "Gazipur Cold Hub",
      distanceKm: 32,
      bannerImage: "/images/stitch/img_d51cca4ab844.jpg",
      profileImage: "/images/stitch/img_8399a292cf5d.jpg",
      contactPhone: "+8801700002002",
      contactEmail: "farmer@test.com",
      farmingMethods: ["Certified Organic", "Vermicompost Living Soil"],
      produceCategories: ["Vegetables", "Roots & Tubers"],
      certifications: ["Bangladesh Organic GAP"],
      isOrganicCertified: true,
      isVerified: true,
      isActive: true,
      baseDeliveryFee: 60,
      freeDeliveryMinOrder: 900,
    },
  });

  const rootCategory = await prisma.category.findFirst({
    where: { deletedAt: null },
    orderBy: { sortOrder: "asc" },
  });

  if (rootCategory) {
    const sampleProducts = [
      {
        slug: "sample-bogura-red-potatoes",
        name: "Bogura Heirloom Red Deshi Potatoes",
        price: 95,
        unitWeightLabel: "1 kg burlap pack",
        imageUrl: "/images/stitch/img_b8ea615c74e8.jpg",
        stock: 60,
      },
      {
        slug: "sample-organic-crispy-carrots",
        name: "Dew-Picked Sweet Winter Carrots",
        price: 120,
        unitWeightLabel: "750g fresh bunch",
        imageUrl: "/images/stitch/img_c2c0a5e42472.jpg",
        stock: 45,
      },
    ];

    for (const sp of sampleProducts) {
      const existingProd = await prisma.product.findUnique({ where: { slug: sp.slug } });
      if (!existingProd) {
        await prisma.product.create({
          data: {
            farmId: farm.id,
            categoryId: rootCategory.id,
            name: sp.name,
            slug: sp.slug,
            shortDescription: "Freshly harvested organic test produce ready for cart & checkout.",
            description:
              "Grown without synthetic fertilizers by Bengal Harvest Cooperative for FarmFresh multi-vendor marketplace testing.",
            price: sp.price,
            unit: "kg",
            unitWeightLabel: sp.unitWeightLabel,
            status: ProductStatus.ACTIVE,
            isOrganic: true,
            isSeasonal: true,
            harvestWindow: HarvestWindowType.HARVESTED_TODAY,
            harvestTimeLabel: "Harvested Today 05:30 AM",
            originDistrict: "Bogura",
            images: { create: [{ url: sp.imageUrl, alt: sp.name, isPrimary: true, sortOrder: 0 }] },
            inventory: {
              create: {
                stockQuantity: sp.stock,
                lowStockThreshold: 10,
                lastRestockedAt: new Date(),
                movements: {
                  create: {
                    type: InventoryMovementType.INITIAL_STOCK,
                    quantityDelta: sp.stock,
                    previousQty: 0,
                    newQty: sp.stock,
                    reason: "Sample test account seed stock",
                    actorId: farmerUser.id,
                  },
                },
              },
            },
          },
        });
      }
    }
  }

  // 3. Sample Admin Account
  const adminUser = await prisma.user.upsert({
    where: { email: "admin@test.com" },
    update: { passwordHash, role: UserRole.ADMIN, status: AccountStatus.ACTIVE, deletedAt: null },
    create: {
      name: "Sample Marketplace Admin",
      email: "admin@test.com",
      phone: "+8801700003003",
      passwordHash,
      role: UserRole.ADMIN,
      status: AccountStatus.ACTIVE,
      emailVerified: new Date(),
      phoneVerified: new Date(),
      profile: {
        create: {
          preferredCurrency: "BDT",
        },
      },
    },
  });

  // Verify password hashes work via bcrypt.compare
  const checks = await Promise.all([
    bcrypt.compare("Test@1234", customerUser.passwordHash || ""),
    bcrypt.compare("Test@1234", farmerUser.passwordHash || ""),
    bcrypt.compare("Test@1234", adminUser.passwordHash || ""),
  ]);

  console.log("Sample test accounts ready:", {
    customer: { email: customerUser.email, role: customerUser.role, passwordValid: checks[0] },
    farmer: {
      email: farmerUser.email,
      role: farmerUser.role,
      farmStatus: farmer.status,
      farmSlug: farm.slug,
      passwordValid: checks[1],
    },
    admin: { email: adminUser.email, role: adminUser.role, passwordValid: checks[2] },
  });
}

main()
  .catch((err) => {
    console.error("Failed creating sample accounts:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
