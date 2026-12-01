import { prisma } from "@/lib/db/prisma";
import { ProductCardData } from "@/components/marketplace/product-card";
import { FarmCardData } from "@/components/marketplace/farm-card";
import { Prisma } from "@prisma/client";

export type ProductWithRelations = Prisma.ProductGetPayload<{
  include: {
    farm: { select: { id: true; name: true; slug: true; district: true; distanceKm: true; isVerified: true; isActive: true } };
    category: { select: { id: true; name: true; slug: true } };
    images: { orderBy: { sortOrder: "asc" } };
    inventory: { select: { stockQuantity: true; reservedQuantity: true } };
    variants: { orderBy: { isDefault: "desc" } };
  };
}>;

export function mapProductToCard(p: {
  id: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  price: Prisma.Decimal | number;
  compareAtPrice: Prisma.Decimal | number | null;
  unitWeightLabel: string;
  isOrganic: boolean;
  harvestTimeLabel: string | null;
  averageRating: Prisma.Decimal | number;
  reviewCount: number;
  images: { url: string }[];
  inventory: { stockQuantity: number; reservedQuantity: number } | null;
  farm: {
    name: string;
    slug: string;
    district: string;
    distanceKm: Prisma.Decimal | number;
  };
}): ProductCardData {
  const stockAvailable = p.inventory
    ? Math.max(0, p.inventory.stockQuantity - p.inventory.reservedQuantity)
    : 0;

  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    shortDescription: p.shortDescription,
    price: Number(p.price),
    compareAtPrice: p.compareAtPrice ? Number(p.compareAtPrice) : null,
    unitWeightLabel: p.unitWeightLabel,
    isOrganic: p.isOrganic,
    harvestTimeLabel: p.harvestTimeLabel,
    averageRating: Number(p.averageRating),
    reviewCount: p.reviewCount,
    stockAvailable,
    imageUrl: p.images[0]?.url || "/images/stitch/img_e95e6bc759c5.jpg",
    farm: {
      name: p.farm.name,
      slug: p.farm.slug,
      district: p.farm.district,
      distanceKm: Number(p.farm.distanceKm),
    },
  };
}

export function mapFarmToCard(f: {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  description: string;
  district: string;
  distanceKm: Prisma.Decimal | number;
  bannerImage: string | null;
  profileImage: string | null;
  isOrganicCertified: boolean;
  isVerified: boolean;
  averageRating: Prisma.Decimal | number;
  reviewCount: number;
  farmingMethods: string[];
  farmer: { user: { name: string } };
  _count: { products: number };
}): FarmCardData {
  return {
    id: f.id,
    name: f.name,
    slug: f.slug,
    tagline: f.tagline,
    description: f.description,
    district: f.district,
    distanceKm: Number(f.distanceKm),
    bannerImage: f.bannerImage,
    profileImage: f.profileImage,
    farmerName: f.farmer.user.name,
    isOrganicCertified: f.isOrganicCertified,
    isVerified: f.isVerified,
    averageRating: Number(f.averageRating),
    reviewCount: f.reviewCount,
    productCount: f._count.products,
    farmingMethods: f.farmingMethods,
  };
}

export const ACTIVE_PRODUCT_WHERE: Prisma.ProductWhereInput = {
  deletedAt: null,
  status: "ACTIVE",
  farm: {
    deletedAt: null,
    isActive: true,
    isVerified: true,
  },
};

export async function getProductCardInclude() {
  return {
    farm: {
      select: {
        id: true,
        name: true,
        slug: true,
        district: true,
        distanceKm: true,
        isVerified: true,
        isActive: true,
      },
    },
    category: {
      select: { id: true, name: true, slug: true },
    },
    images: {
      orderBy: { sortOrder: "asc" as const },
      take: 2,
    },
    inventory: {
      select: { stockQuantity: true, reservedQuantity: true },
    },
  };
}

export async function getDeliveryAreasList() {
  const areas = await prisma.deliveryArea.findMany({
    where: { isActive: true },
    orderBy: { zoneCode: "asc" },
  });
  return areas.map((a) => ({
    ...a,
    baseFee: Number(a.baseFee),
    freeThreshold: Number(a.freeThreshold),
  }));
}
