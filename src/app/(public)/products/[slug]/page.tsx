import React from "react";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";
import {
  ACTIVE_PRODUCT_WHERE,
  getProductCardInclude,
  mapProductToCard,
} from "@/lib/marketplace/queries";
import { ProductDetailClient } from "@/components/product/product-detail-client";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await prisma.product.findUnique({
    where: { slug },
    select: { name: true, shortDescription: true },
  });
  return {
    title: product?.name || "Produce Details",
    description: product?.shortDescription || "Fresh verified harvest directly from local partner farms.",
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [user, productInclude] = await Promise.all([getSessionUser(), getProductCardInclude()]);

  const product = await prisma.product.findUnique({
    where: { slug },
    include: {
      farm: {
        include: {
          farmer: { include: { user: { select: { name: true } } } },
        },
      },
      category: { select: { id: true, name: true, slug: true } },
      images: { orderBy: { sortOrder: "asc" } },
      variants: { orderBy: { isDefault: "desc" } },
      inventory: true,
      reviews: {
        where: { status: "PUBLISHED" },
        orderBy: { createdAt: "desc" },
        include: {
          customer: { include: { user: { select: { name: true } } } },
        },
      },
    },
  });

  if (!product || product.deletedAt || !product.farm.isVerified || !product.farm.isActive) {
    notFound();
  }

  const [moreFromFarm, similarProducts] = await Promise.all([
    prisma.product.findMany({
      where: {
        ...ACTIVE_PRODUCT_WHERE,
        farmId: product.farmId,
        id: { not: product.id },
      },
      take: 4,
      include: productInclude,
    }),
    prisma.product.findMany({
      where: {
        ...ACTIVE_PRODUCT_WHERE,
        categoryId: product.categoryId,
        id: { not: product.id },
      },
      take: 4,
      include: productInclude,
    }),
  ]);

  const stockAvailable = product.inventory
    ? Math.max(0, product.inventory.stockQuantity - product.inventory.reservedQuantity)
    : 0;

  return (
    <ProductDetailClient
      isSignedIn={Boolean(user)}
      product={{
        id: product.id,
        name: product.name,
        slug: product.slug,
        shortDescription: product.shortDescription,
        description: product.description,
        price: Number(product.price),
        compareAtPrice: product.compareAtPrice ? Number(product.compareAtPrice) : null,
        unitWeightLabel: product.unitWeightLabel,
        minOrderQty: product.minOrderQty,
        maxOrderQty: product.maxOrderQty,
        isOrganic: product.isOrganic,
        isSeasonal: product.isSeasonal,
        harvestWindow: product.harvestWindow,
        harvestTimeLabel: product.harvestTimeLabel,
        harvestCoordinates: product.harvestCoordinates,
        brixIndex: product.brixIndex ? Number(product.brixIndex) : null,
        freshnessScore: product.freshnessScore,
        originDistrict: product.originDistrict,
        plotReference: product.plotReference,
        storageInstructions: product.storageInstructions,
        culinaryNotes: product.culinaryNotes,
        labCertNumber: product.labCertNumber,
        averageRating: Number(product.averageRating),
        reviewCount: product.reviewCount,
        stockAvailable,
        images: product.images.map((i) => ({ id: i.id, url: i.url, alt: i.alt })),
        variants: product.variants.map((v) => ({
          id: v.id,
          label: `${v.name} (${v.unitLabel})`,
          weightGrams: null,
          price: Number(v.price),
          compareAtPrice: v.compareAtPrice ? Number(v.compareAtPrice) : null,
          stockQty: v.stockQty,
        })),
        category: { name: product.category.name, slug: product.category.slug },
        farm: {
          id: product.farm.id,
          name: product.farm.name,
          slug: product.farm.slug,
          district: product.farm.district,
          distanceKm: Number(product.farm.distanceKm),
          profileImage: product.farm.profileImage,
          farmerName: product.farm.farmer.user.name,
          averageRating: Number(product.farm.averageRating),
          isOrganicCertified: product.farm.isOrganicCertified,
          cutToDoorHours: Number(product.farm.cutToDoorHours),
        },
      }}
      reviews={product.reviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        title: r.title,
        comment: r.comment,
        isVerifiedPurchase: r.isVerifiedPurchase,
        createdAt: r.createdAt.toISOString(),
        customerName: r.customer.user.name,
      }))}
      moreFromFarm={moreFromFarm.map(mapProductToCard)}
      similarProducts={similarProducts.map(mapProductToCard)}
    />
  );
}
