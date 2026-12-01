import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      image: user.image,
      profile: user.profile,
      customer: user.customer,
    },
  });
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const body = await req.json();

    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.user.update({
        where: { id: user.id },
        data: {
          name: typeof body.name === "string" && body.name.trim().length >= 2 ? body.name.trim() : undefined,
          phone: typeof body.phone === "string" ? body.phone.trim() || null : undefined,
          image: typeof body.image === "string" ? body.image : undefined,
        },
      });

      await tx.userProfile.upsert({
        where: { userId: user.id },
        update: {
          preferredDeliveryZone: typeof body.preferredDeliveryZone === "string" ? body.preferredDeliveryZone : undefined,
          whatsappAlerts: typeof body.whatsappAlerts === "boolean" ? body.whatsappAlerts : undefined,
          smsAlerts: typeof body.smsAlerts === "boolean" ? body.smsAlerts : undefined,
          coldChainAlerts: typeof body.coldChainAlerts === "boolean" ? body.coldChainAlerts : undefined,
        },
        create: {
          userId: user.id,
          preferredDeliveryZone: body.preferredDeliveryZone || "Dhaka Metropolitan",
        },
      });

      if (user.customer && typeof body.dietaryPreferences === "string") {
        await tx.customer.update({
          where: { id: user.customer.id },
          data: { dietaryPreferences: body.dietaryPreferences },
        });
      }

      return u;
    });

    return NextResponse.json({ message: "Profile updated", user: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
