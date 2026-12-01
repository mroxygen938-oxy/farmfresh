import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { requireAdminPermission, writeAuditLog } from "@/lib/admin/audit";
import { slugify } from "@/lib/utils";
import { HarvestCalendarStatus } from "@prisma/client";

type CmsEntity = "banner" | "page" | "faq" | "recipe" | "seasonal";

export async function GET() {
  const auth = await requireAdminPermission(PERMISSIONS.MANAGE_CMS);
  if (!auth.ok) return auth.response;

  const [banners, pages, faqs, recipes, seasonalHarvests] = await Promise.all([
    prisma.banner.findMany({ orderBy: [{ placement: "asc" }, { sortOrder: "asc" }] }),
    prisma.cMSPage.findMany({ orderBy: { slug: "asc" } }),
    prisma.fAQ.findMany({ orderBy: [{ category: "asc" }, { sortOrder: "asc" }] }),
    prisma.recipe.findMany({
      orderBy: { createdAt: "desc" },
      include: { ingredients: true },
    }),
    prisma.seasonalHarvest.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        farm: { select: { id: true, name: true, slug: true } },
        category: { select: { id: true, name: true } },
      },
    }),
  ]);

  return NextResponse.json({ banners, pages, faqs, recipes, seasonalHarvests });
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminPermission(PERMISSIONS.MANAGE_CMS);
    if (!auth.ok) return auth.response;

    const body = (await req.json()) as { entity: CmsEntity; data: Record<string, unknown> };
    const { entity, data } = body;

    if (entity === "banner") {
      const banner = await prisma.banner.create({
        data: {
          placement: String(data.placement || "HOMEPAGE_HERO"),
          badgeText: data.badgeText ? String(data.badgeText) : null,
          title: String(data.title || "Untitled Banner"),
          subtitle: data.subtitle ? String(data.subtitle) : null,
          ctaLabel: data.ctaLabel ? String(data.ctaLabel) : null,
          ctaHref: data.ctaHref ? String(data.ctaHref) : null,
          imageUrl: data.imageUrl ? String(data.imageUrl) : "/images/stitch/img_01.jpg",
          sortOrder: Number(data.sortOrder ?? 0),
          isActive: Boolean(data.isActive ?? true),
        },
      });
      await writeAuditLog({
        actorId: auth.user.id,
        actorEmail: auth.user.email,
        action: "BANNER_CREATED",
        entityType: "Banner",
        entityId: banner.id,
        req,
      });
      return NextResponse.json({ banner }, { status: 201 });
    }

    if (entity === "faq") {
      const faq = await prisma.fAQ.create({
        data: {
          category: String(data.category || "Delivery & Cold Chain"),
          question: String(data.question || ""),
          answer: String(data.answer || ""),
          sortOrder: Number(data.sortOrder ?? 0),
          isPublished: Boolean(data.isPublished ?? true),
        },
      });
      return NextResponse.json({ faq }, { status: 201 });
    }

    if (entity === "page") {
      const slug = slugify(String(data.slug || data.title || "page"));
      const page = await prisma.cMSPage.upsert({
        where: { slug },
        update: {
          title: String(data.title || "Page"),
          subtitle: data.subtitle ? String(data.subtitle) : null,
          content: String(data.content || ""),
          heroImage: data.heroImage ? String(data.heroImage) : null,
          isPublished: Boolean(data.isPublished ?? true),
        },
        create: {
          slug,
          title: String(data.title || "Page"),
          subtitle: data.subtitle ? String(data.subtitle) : null,
          content: String(data.content || ""),
          heroImage: data.heroImage ? String(data.heroImage) : null,
          isPublished: Boolean(data.isPublished ?? true),
        },
      });
      return NextResponse.json({ page }, { status: 201 });
    }

    if (entity === "seasonal") {
      const seasonal = await prisma.seasonalHarvest.create({
        data: {
          farmId: String(data.farmId),
          categoryId: data.categoryId ? String(data.categoryId) : null,
          productId: data.productId ? String(data.productId) : null,
          varietyName: String(data.varietyName || "Seasonal Crop"),
          produceType: String(data.produceType || "Fruit"),
          seasonName: String(data.seasonName || "Summer Peak"),
          status: (data.status as HarvestCalendarStatus) || HarvestCalendarStatus.AVAILABLE_NOW,
          brixIndex: data.brixIndex ? Number(data.brixIndex) : null,
          activeMonths: Array.isArray(data.activeMonths) ? (data.activeMonths as number[]) : [4, 5, 6],
          peakMonths: Array.isArray(data.peakMonths) ? (data.peakMonths as number[]) : [5, 6],
          projectedYieldKg: data.projectedYieldKg ? Number(data.projectedYieldKg) : 250,
          terroirNote: data.terroirNote ? String(data.terroirNote) : null,
          imageUrl: data.imageUrl ? String(data.imageUrl) : "/images/stitch/img_10.jpg",
        },
      });
      return NextResponse.json({ seasonal }, { status: 201 });
    }

    if (entity === "recipe") {
      const baseSlug = slugify(String(data.title || "harvest-recipe"));
      const recipe = await prisma.recipe.create({
        data: {
          title: String(data.title || "Seasonal Pairing"),
          slug: `${baseSlug}-${Date.now().toString().slice(-4)}`,
          category: String(data.category || "Harvest Pairings"),
          subtitle: data.subtitle ? String(data.subtitle) : null,
          description: String(data.description || ""),
          agronomistNote: data.agronomistNote ? String(data.agronomistNote) : null,
          prepTimeMinutes: Number(data.prepTimeMinutes ?? 15),
          cookTimeMinutes: Number(data.cookTimeMinutes ?? 20),
          servings: Number(data.servings ?? 4),
          difficulty: String(data.difficulty || "Easy"),
          imageUrl: data.imageUrl ? String(data.imageUrl) : "/images/stitch/img_25.jpg",
          instructions: Array.isArray(data.instructions) ? (data.instructions as string[]) : [],
          isFeatured: Boolean(data.isFeatured ?? false),
          isPublished: Boolean(data.isPublished ?? true),
        },
      });
      return NextResponse.json({ recipe }, { status: 201 });
    }

    return NextResponse.json({ error: "Unsupported CMS entity" }, { status: 400 });
  } catch (err) {
    console.error("Admin CMS POST error:", err);
    return NextResponse.json({ error: "Failed to save CMS item" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdminPermission(PERMISSIONS.MANAGE_CMS);
    if (!auth.ok) return auth.response;

    const body = (await req.json()) as {
      entity: CmsEntity;
      id: string;
      data: Record<string, unknown>;
    };
    const { entity, id, data } = body;
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

    if (entity === "banner") {
      const banner = await prisma.banner.update({
        where: { id },
        data: {
          ...(typeof data.isActive === "boolean" ? { isActive: data.isActive } : {}),
          ...(data.title ? { title: String(data.title) } : {}),
          ...(typeof data.subtitle !== "undefined" ? { subtitle: String(data.subtitle || "") } : {}),
          ...(typeof data.ctaLabel !== "undefined" ? { ctaLabel: String(data.ctaLabel || "") } : {}),
          ...(typeof data.ctaHref !== "undefined" ? { ctaHref: String(data.ctaHref || "") } : {}),
        },
      });
      return NextResponse.json({ banner });
    }

    if (entity === "faq") {
      const faq = await prisma.fAQ.update({
        where: { id },
        data: {
          ...(data.question ? { question: String(data.question) } : {}),
          ...(data.answer ? { answer: String(data.answer) } : {}),
          ...(typeof data.isPublished === "boolean" ? { isPublished: data.isPublished } : {}),
        },
      });
      return NextResponse.json({ faq });
    }

    if (entity === "page") {
      const page = await prisma.cMSPage.update({
        where: { id },
        data: {
          ...(data.title ? { title: String(data.title) } : {}),
          ...(typeof data.subtitle !== "undefined" ? { subtitle: String(data.subtitle || "") } : {}),
          ...(typeof data.content === "string" ? { content: data.content } : {}),
          ...(typeof data.isPublished === "boolean" ? { isPublished: data.isPublished } : {}),
        },
      });
      return NextResponse.json({ page });
    }

    if (entity === "seasonal") {
      const seasonal = await prisma.seasonalHarvest.update({
        where: { id },
        data: {
          ...(data.status ? { status: data.status as HarvestCalendarStatus } : {}),
          ...(data.varietyName ? { varietyName: String(data.varietyName) } : {}),
          ...(data.seasonName ? { seasonName: String(data.seasonName) } : {}),
          ...(typeof data.brixIndex === "number" ? { brixIndex: data.brixIndex } : {}),
        },
      });
      return NextResponse.json({ seasonal });
    }

    if (entity === "recipe") {
      const recipe = await prisma.recipe.update({
        where: { id },
        data: {
          ...(typeof data.isPublished === "boolean" ? { isPublished: data.isPublished } : {}),
          ...(typeof data.isFeatured === "boolean" ? { isFeatured: data.isFeatured } : {}),
          ...(data.title ? { title: String(data.title) } : {}),
        },
      });
      return NextResponse.json({ recipe });
    }

    return NextResponse.json({ error: "Unsupported entity" }, { status: 400 });
  } catch (err) {
    console.error("Admin CMS PATCH error:", err);
    return NextResponse.json({ error: "Failed to update CMS item" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminPermission(PERMISSIONS.MANAGE_CMS);
  if (!auth.ok) return auth.response;

  const entity = req.nextUrl.searchParams.get("entity") as CmsEntity | null;
  const id = req.nextUrl.searchParams.get("id");
  if (!entity || !id) return NextResponse.json({ error: "entity and id required" }, { status: 400 });

  if (entity === "banner") await prisma.banner.delete({ where: { id } });
  else if (entity === "faq") await prisma.fAQ.delete({ where: { id } });
  else if (entity === "seasonal") await prisma.seasonalHarvest.delete({ where: { id } });
  else if (entity === "recipe") await prisma.recipe.delete({ where: { id } });
  else if (entity === "page") await prisma.cMSPage.delete({ where: { id } });

  await writeAuditLog({
    actorId: auth.user.id,
    actorEmail: auth.user.email,
    action: `CMS_${entity.toUpperCase()}_DELETED`,
    entityType: entity,
    entityId: id,
    req,
  });

  return NextResponse.json({ message: "Deleted" });
}
