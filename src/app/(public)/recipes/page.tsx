import React from "react";
import { Metadata } from "next";
import { prisma } from "@/lib/db/prisma";
import { RecipesClient } from "@/components/marketplace/recipes-client";

export const metadata: Metadata = {
  title: "Recipes & Harvest Pairings",
  description: "Explore chef recipes paired with fresh verified Bangladeshi farm harvests.",
};

export const dynamic = "force-dynamic";

export default async function RecipesPage() {
  const recipes = await prisma.recipe.findMany({
    where: { isPublished: true },
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
    include: {
      ingredients: {
        include: {
          product: { select: { id: true, slug: true, price: true } },
        },
      },
    },
  });

  return (
    <RecipesClient
      recipes={recipes.map((r) => ({
        id: r.id,
        title: r.title,
        slug: r.slug,
        category: r.category,
        subtitle: r.subtitle,
        description: r.description,
        agronomistNote: r.agronomistNote,
        chefName: r.chefName,
        farmCollaboration: r.farmCollaboration,
        prepTimeMinutes: r.prepTimeMinutes,
        cookTimeMinutes: r.cookTimeMinutes,
        servings: r.servings,
        difficulty: r.difficulty,
        seasonLabel: r.seasonLabel,
        brixTag: r.brixTag,
        bundlePrice: r.bundlePrice ? Number(r.bundlePrice) : null,
        imageUrl: r.imageUrl,
        instructions: r.instructions,
        ingredients: r.ingredients.map((ing) => ({
          id: ing.id,
          ingredientName: ing.ingredientName,
          quantityLabel: ing.quantityLabel,
          pantryKey: ing.pantryKey,
          productId: ing.productId,
          productSlug: ing.product?.slug ?? null,
          productPrice: ing.product ? Number(ing.product.price) : null,
        })),
      }))}
    />
  );
}
