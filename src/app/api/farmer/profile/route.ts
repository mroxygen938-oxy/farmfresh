import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";
import { PayoutMethod } from "@prisma/client";

export async function PATCH(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user || (user.role !== "FARMER" && user.role !== "ADMIN" && user.role !== "SUPER_ADMIN")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const farmer = await prisma.farmer.findUnique({
      where: { userId: user.id },
      include: { farm: true },
    });
    if (!farmer?.farm) return NextResponse.json({ error: "Farm profile not found" }, { status: 404 });

    const body = await req.json();

    const [updatedFarm] = await prisma.$transaction([
      prisma.farm.update({
        where: { id: farmer.farm.id },
        data: {
          name: typeof body.name === "string" && body.name.length >= 2 ? body.name.trim() : undefined,
          tagline: typeof body.tagline === "string" ? body.tagline.trim() : undefined,
          description: typeof body.description === "string" ? body.description.trim() : undefined,
          story: typeof body.story === "string" ? body.story.trim() : undefined,
          address: typeof body.address === "string" ? body.address.trim() : undefined,
          district: typeof body.district === "string" ? body.district.trim() : undefined,
          city: typeof body.city === "string" ? body.city.trim() : undefined,
          contactPhone: typeof body.contactPhone === "string" ? body.contactPhone.trim() : undefined,
          contactEmail: typeof body.contactEmail === "string" ? body.contactEmail.trim() : undefined,
          bannerImage: typeof body.bannerImage === "string" ? body.bannerImage : undefined,
          profileImage: typeof body.profileImage === "string" ? body.profileImage : undefined,
          baseDeliveryFee: body.baseDeliveryFee != null ? Number(body.baseDeliveryFee) : undefined,
          freeDeliveryMinOrder: body.freeDeliveryMinOrder != null ? Number(body.freeDeliveryMinOrder) : undefined,
          farmingMethods: Array.isArray(body.farmingMethods) ? body.farmingMethods : undefined,
          certifications: Array.isArray(body.certifications) ? body.certifications : undefined,
        },
      }),
      prisma.farmer.update({
        where: { id: farmer.id },
        data: {
          payoutMethod: body.payoutMethod ? (body.payoutMethod as PayoutMethod) : undefined,
          payoutAccountName: typeof body.payoutAccountName === "string" ? body.payoutAccountName : undefined,
          payoutAccountNumber: typeof body.payoutAccountNumber === "string" ? body.payoutAccountNumber : undefined,
        },
      }),
    ]);

    return NextResponse.json({ farm: updatedFarm });
  } catch {
    return NextResponse.json({ error: "Failed to update farm profile" }, { status: 500 });
  }
}
