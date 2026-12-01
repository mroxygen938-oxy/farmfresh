import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Sign in to follow farms" }, { status: 401 });

    let customer = user.customer;
    if (!customer) customer = await prisma.customer.create({ data: { userId: user.id } });

    const { slug } = await context.params;
    const farm = await prisma.farm.findUnique({ where: { slug } });
    if (!farm) return NextResponse.json({ error: "Farm not found" }, { status: 404 });

    const existing = await prisma.farmFollow.findUnique({
      where: { customerId_farmId: { customerId: customer.id, farmId: farm.id } },
    });

    let following = false;
    if (existing) {
      await prisma.$transaction([
        prisma.farmFollow.delete({ where: { id: existing.id } }),
        prisma.farm.update({ where: { id: farm.id }, data: { followerCount: { decrement: 1 } } }),
      ]);
    } else {
      await prisma.$transaction([
        prisma.farmFollow.create({ data: { customerId: customer.id, farmId: farm.id } }),
        prisma.farm.update({ where: { id: farm.id }, data: { followerCount: { increment: 1 } } }),
      ]);
      following = true;
    }

    const updated = await prisma.farm.findUnique({ where: { id: farm.id }, select: { followerCount: true } });
    return NextResponse.json({ following, followerCount: updated?.followerCount ?? farm.followerCount });
  } catch {
    return NextResponse.json({ error: "Failed to update follow state" }, { status: 500 });
  }
}
