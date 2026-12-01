"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ChefHat, ShoppingCart, Sparkles, Clock, Users, CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency, cn } from "@/lib/utils";
import { useApp } from "@/components/providers/app-providers";

interface RecipeIngredientView {
  id: string;
  ingredientName: string;
  quantityLabel: string;
  pantryKey: string | null;
  productId: string | null;
  productSlug: string | null;
  productPrice: number | null;
}

interface RecipeView {
  id: string;
  title: string;
  slug: string;
  category: string;
  subtitle: string | null;
  description: string;
  agronomistNote: string | null;
  chefName: string | null;
  farmCollaboration: string | null;
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  servings: number;
  difficulty: string;
  seasonLabel: string | null;
  brixTag: string | null;
  bundlePrice: number | null;
  imageUrl: string | null;
  instructions: string[];
  ingredients: RecipeIngredientView[];
}

export function RecipesClient({ recipes }: { recipes: RecipeView[] }) {
  const { currency, addToCart } = useApp();
  const [category, setCategory] = useState("All");
  const [pantryChecks, setPantryChecks] = useState<string[]>([]);
  const [addingRecipeId, setAddingRecipeId] = useState<string | null>(null);

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(recipes.map((r) => r.category)))],
    [recipes]
  );

  const pantryOptions = useMemo(() => {
    const set = new Set<string>();
    recipes.forEach((r) =>
      r.ingredients.forEach((ing) => {
        if (ing.pantryKey) set.add(ing.pantryKey);
      })
    );
    return Array.from(set);
  }, [recipes]);

  const filtered = useMemo(() => {
    return recipes.filter((r) => {
      if (category !== "All" && r.category !== category) return false;
      if (pantryChecks.length > 0) {
        const recipeKeys = r.ingredients.map((i) => i.pantryKey).filter(Boolean) as string[];
        if (!pantryChecks.some((k) => recipeKeys.includes(k))) return false;
      }
      return true;
    });
  }, [recipes, category, pantryChecks]);

  const handleAddBundle = async (recipe: RecipeView) => {
    const linkedIds = Array.from(
      new Set(recipe.ingredients.map((i) => i.productId).filter(Boolean) as string[])
    );
    if (linkedIds.length === 0) {
      toast.info("Visit our shop to customize ingredients for this recipe.");
      return;
    }
    setAddingRecipeId(recipe.id);
    try {
      let addedCount = 0;
      for (const productId of linkedIds) {
        const ok = await addToCart({ productId, quantity: 1 });
        if (ok) addedCount++;
      }
      if (addedCount > 0) {
        toast.success(`Added ${addedCount} fresh recipe ingredients to your basket!`);
      }
    } finally {
      setAddingRecipeId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-margin py-10 space-y-10">
      {/* Header + Interactive Pantry Matcher */}
      <div className="bg-surface-container-lowest rounded-3xl p-8 border border-outline-variant/30 shadow-sm space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container text-label-sm font-bold">
              <ChefHat className="w-3.5 h-3.5" />
              Culinary Agronomist Pairings
            </span>
            <h1 className="font-headline-lg text-3xl sm:text-4xl font-extrabold text-on-surface">
              Recipes & Seasonal Harvest Pairings
            </h1>
            <p className="text-body-md text-on-surface-variant">
              Discover heritage Bangladeshi and farm-table dishes designed around dawn harvest peaks. Add linked farm ingredients in one click.
            </p>
          </div>
          <Link href="/shop" className="px-5 py-2.5 rounded-xl bg-surface-container text-primary font-label-md font-bold shrink-0">
            Shop All Produce →
          </Link>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={cn(
                "px-3.5 py-1.5 rounded-full text-label-sm font-bold border",
                category === c
                  ? "bg-primary text-on-primary border-primary"
                  : "bg-surface-container-low text-on-surface-variant border-outline-variant/30"
              )}
            >
              {c}
            </button>
          ))}
        </div>

        {/* Pantry Assistant */}
        {pantryOptions.length > 0 && (
          <div className="bg-surface-container-low rounded-2xl p-4 border border-outline-variant/25 space-y-2">
            <p className="text-label-sm font-bold text-primary flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-secondary" />
              Pantry Assistant — Check ingredients you want to cook with:
            </p>
            <div className="flex flex-wrap gap-2">
              {pantryOptions.map((key) => {
                const active = pantryChecks.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() =>
                      setPantryChecks((prev) =>
                        active ? prev.filter((x) => x !== key) : [...prev, key]
                      )
                    }
                    className={cn(
                      "px-3 py-1 rounded-lg text-xs font-semibold border transition-all",
                      active
                        ? "bg-secondary text-on-secondary border-secondary"
                        : "bg-surface-container-lowest text-on-surface-variant border-outline-variant/30"
                    )}
                  >
                    {active ? "✓ " : "+ "}
                    {key.replace(/-/g, " ")}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Recipes Grid */}
      <div className="space-y-8">
        {filtered.map((recipe) => (
          <article
            id={recipe.slug}
            key={recipe.id}
            className="bg-surface-container-lowest rounded-3xl overflow-hidden border border-outline-variant/30 shadow-sm grid grid-cols-1 lg:grid-cols-12"
          >
            <div className="lg:col-span-5 relative min-h-[260px] bg-surface-container">
              <img
                src={recipe.imageUrl || "/images/stitch/img_9ae9c6103b1a.jpg"}
                alt={recipe.title}
                className="w-full h-full object-cover"
              />
              {recipe.brixTag && (
                <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-surface-container-lowest/95 text-primary text-label-sm font-bold shadow-sm">
                  {recipe.brixTag}
                </span>
              )}
            </div>

            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3 text-label-sm font-bold text-secondary">
                  <span>{recipe.category}</span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {recipe.prepTimeMinutes + recipe.cookTimeMinutes} mins total
                  </span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    {recipe.servings} servings
                  </span>
                </div>

                <h2 className="font-headline-md text-2xl font-extrabold text-on-surface">{recipe.title}</h2>
                <p className="text-body-md text-on-surface-variant">{recipe.description}</p>

                {recipe.agronomistNote && (
                  <p className="text-xs italic bg-surface-container-low px-3.5 py-2 rounded-xl border border-outline-variant/25 text-primary">
                    Agronomist Note: {recipe.agronomistNote}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <h3 className="text-label-md font-bold text-on-surface mb-2">Fresh Farm Ingredients</h3>
                    <ul className="space-y-1.5 text-body-sm">
                      {recipe.ingredients.map((ing) => (
                        <li key={ing.id} className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-secondary shrink-0" />
                            {ing.productSlug ? (
                              <Link href={`/products/${ing.productSlug}`} className="font-semibold text-primary hover:underline">
                                {ing.ingredientName}
                              </Link>
                            ) : (
                              <span>{ing.ingredientName}</span>
                            )}
                          </span>
                          <span className="text-xs text-on-surface-variant">{ing.quantityLabel}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {recipe.instructions.length > 0 && (
                    <div>
                      <h3 className="text-label-md font-bold text-on-surface mb-2">Kitchen Steps</h3>
                      <ol className="space-y-1 text-xs text-on-surface-variant list-decimal pl-4">
                        {recipe.instructions.slice(0, 4).map((stepText, idx) => (
                          <li key={idx}>{stepText}</li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-4 border-t border-outline-variant/25 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-on-surface-variant">
                  {recipe.chefName && <span>Chef: {recipe.chefName}</span>}
                  {recipe.farmCollaboration && <span> • Partner: {recipe.farmCollaboration}</span>}
                </div>

                <button
                  type="button"
                  disabled={addingRecipeId === recipe.id}
                  onClick={() => handleAddBundle(recipe)}
                  className="px-5 py-2.5 rounded-xl bg-primary text-on-primary hover:bg-primary-container font-label-md font-bold inline-flex items-center gap-2 transition-colors shadow-sm"
                >
                  {addingRecipeId === recipe.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ShoppingCart className="w-4 h-4" />
                  )}
                  <span>
                    Add Harvest Bundle to Cart
                    {recipe.bundlePrice ? ` (${formatCurrency(recipe.bundlePrice, currency)})` : ""}
                  </span>
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
