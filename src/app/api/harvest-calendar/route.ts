import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";

export async function GET(req: NextRequest) {
  const season = req.nextUrl.searchParams.get("season");
  const produceType = req.nextUrl.searchParams.get("type");

  const items = await prisma.seasonalHarvest.findMany({
    where: {
      ...(season && season !== "All" ? { seasonName: { contains: season, mode: "insensitive" } } : {}),
      ...(produceType && produceType !== "All"
        ? { produceType: { equals: produceType, mode: "insensitive" } }
        : {}),
    },
    orderBy: [{ status: "asc" }, { brixIndex: "desc" }],
    include: {
      farm: { select: { id: true, name: true, slug: true, district: true } },
      category: { select: { id: true, name: true, slug: true } },
      product: { select: { id: true, slug: true, price: true, unit: true, unitWeightLabel: true } },
    },
  });

  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { harvestId?: string };
    if (!body.harvestId) {
      return NextResponse.json({ error: "harvestId is required" }, { status: 400 });
    }

    const updated = await prisma.seasonalHarvest.update({
      where: { id: body.harvestId },
      data: { reservedCount: { increment: 1 } },
    });

    return NextResponse.json({
      id: updated.id,
      reservedCount: updated.reservedCount,
      message: `Pre-harvest interest recorded for ${updated.varietyName}`,
    });
  } catch (err) {
    console.error("Harvest calendar reservation error:", err);
    return NextResponse.json({ error: "Failed to record pre-order reservation" }, { status: 500 });
  }
}
