import React from "react";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";
import { ACTIVE_PRODUCT_WHERE, getProductCardInclude, mapProductToCard } from "@/lib/marketplace/queries";
import { FarmStorefrontClient } from "@/components/marketplace/farm-storefront-client";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const farm = await prisma.farm.findUnique({ where: { slug }, select: { name: true, tagline: true } });
  return {
    title: farm?.name || "Farm Storefront",
    description: farm?.tagline || "Explore fresh produce and traceability reports directly from our verified partner farm.",
  };
}

export default async function FarmStorefrontPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [user, productInclude] = await Promise.all([getSessionUser(), getProductCardInclude()]);

  const farm = await prisma.farm.findUnique({
    where: { slug },
    include: {
      farmer: { include: { user: { select: { name: true } } } },
      products: {
        where: { ...ACTIVE_PRODUCT_WHERE },
        orderBy: [{ isFeatured: "desc" }, { totalSold: "desc" }],
        include: productInclude,
      },
      seasonalHarvests: { orderBy: { createdAt: "desc" } },
      reviews: {
        where: { status: "PUBLISHED" },
        orderBy: { createdAt: "desc" },
        take: 16,
        include: {
          product: { select: { name: true } },
          customer: { include: { user: { select: { name: true } } } },
        },
      },
    },
  });

  if (!farm || farm.deletedAt || !farm.isVerified || !farm.isActive) {
    notFound();
  }

  let initialFollowing = false;
  if (user?.customer) {
    const follow = await prisma.farmFollow.findUnique({
      where: { customerId_farmId: { customerId: user.customer.id, farmId: farm.id } },
    });
    initialFollowing = Boolean(follow);
  }

  return (
    <FarmStorefrontClient
      isSignedIn={Boolean(user)}
      initialFollowing={initialFollowing}
      farm={{
        id: farm.id,
        name: farm.name,
        slug: farm.slug,
        tagline: farm.tagline,
        description: farm.description,
        story: farm.story,
        address: farm.address,
        district: farm.district,
        city: farm.city,
        hubName: farm.hubName,
        distanceKm: Number(farm.distanceKm),
        bannerImage: farm.bannerImage,
        profileImage: farm.profileImage,
        contactPhone: farm.contactPhone,
        contactEmail: farm.contactEmail,
        farmingMethods: farm.farmingMethods,
        certifications: farm.certifications,
        isOrganicCertified: farm.isOrganicCertified,
        soilOrganicIndex: farm.soilOrganicIndex,
        waterQualityGrade: farm.waterQualityGrade,
        residueTestResult: farm.residueTestResult,
        labCertReference: farm.labCertReference,
        foundedYear: farm.foundedYear,
        cultivatedAcres: farm.cultivatedAcres,
        deliveryRadiusKm: farm.deliveryRadiusKm,
        freeDeliveryMinOrder: Number(farm.freeDeliveryMinOrder),
        baseDeliveryFee: Number(farm.baseDeliveryFee),
        cutToDoorHours: Number(farm.cutToDoorHours),
        averageRating: Number(farm.averageRating),
        reviewCount: farm.reviewCount,
        followerCount: farm.followerCount,
        farmerName: farm.farmer.user.name,
      }}
      products={farm.products.map((p) => ({
        ...mapProductToCard(p),
        categoryName: p.category.name,
        isSeasonal: p.isSeasonal,
      }))}
      upcomingHarvests={farm.seasonalHarvests.map((h) => ({
        id: h.id,
        varietyName: h.varietyName,
        seasonName: h.seasonName,
        status: h.status,
        brixIndex: h.brixIndex ? Number(h.brixIndex) : null,
        terroirNote: h.terroirNote,
        imageUrl: h.imageUrl,
      }))}
      reviews={farm.reviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        title: r.title,
        comment: r.comment,
        productName: r.product.name,
        customerName: r.customer.user.name,
        createdAt: r.createdAt.toISOString(),
      }))}
    />
  );
}
