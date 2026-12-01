import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";
import { SubscriptionFrequency, SubscriptionStatus } from "@prisma/client";

export async function GET() {
  const user = await getSessionUser();
  if (!user?.customer) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const subscriptions = await prisma.subscription.findMany({
    where: { customerId: user.customer.id },
    orderBy: { createdAt: "desc" },
    include: {
      items: {
        include: {
          product: {
            include: { images: { take: 1 }, farm: { select: { name: true, slug: true } } },
          },
        },
      },
    },
  });

  return NextResponse.json({ subscriptions });
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    let customer = user.customer;
    if (!customer) customer = await prisma.customer.create({ data: { userId: user.id } });

    const body = await req.json();
    const productIds = Array.isArray(body.productIds) ? (body.productIds as string[]) : [];
    const products = await prisma.product.findMany({
      where: { id: { in: productIds }, status: "ACTIVE", deletedAt: null },
      include: { farm: { select: { name: true } } },
    });

    if (products.length === 0) {
      return NextResponse.json({ error: "Select at least one active product" }, { status: 400 });
    }

    const rawTotal = products.reduce((sum, p) => sum + Number(p.price), 0);
    const discountedTotal = Number((rawTotal * 0.85).toFixed(2));

    const sub = await prisma.subscription.create({
      data: {
        customerId: customer.id,
        title: body.title || "Custom Weekly Harvest Box",
        subtitle: `${products.length} seasonal farm picks • 15% subscriber savings`,
        frequency: (body.frequency as SubscriptionFrequency) || SubscriptionFrequency.WEEKLY,
        status: SubscriptionStatus.ACTIVE,
        deliveryDay: body.deliveryDay || "Friday",
        deliveryTimeSlot: body.deliveryTimeSlot || "08:00 AM - 10:30 AM",
        discountPercent: 15,
        estimatedBoxTotal: discountedTotal,
        nextDispatchDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 4),
        bannerImage: "/images/stitch/img_1fec337dc073.jpg",
        originSummary: Array.from(new Set(products.map((p) => p.farm.name))).join(", "),
        items: {
          create: products.map((p) => ({
            productId: p.id,
            quantity: 1,
            unitLabel: p.unitWeightLabel,
          })),
        },
      },
    });

    return NextResponse.json({ subscription: sub }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create subscription" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user?.customer) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const { id, action, deliveryDay, deliveryTimeSlot, frequency } = body as {
      id?: string;
      action?: "PAUSE" | "RESUME" | "CANCEL" | "SKIP_NEXT" | "UPDATE_PREFS";
      deliveryDay?: string;
      deliveryTimeSlot?: string;
      frequency?: SubscriptionFrequency;
    };

    if (!id) return NextResponse.json({ error: "Subscription id required" }, { status: 400 });

    const sub = await prisma.subscription.findFirst({
      where: { id, customerId: user.customer.id },
    });
    if (!sub) return NextResponse.json({ error: "Subscription not found" }, { status: 404 });

    let data: Record<string, unknown> = {};
    if (action === "PAUSE") data.status = SubscriptionStatus.PAUSED;
    if (action === "RESUME") data.status = SubscriptionStatus.ACTIVE;
    if (action === "CANCEL") data.status = SubscriptionStatus.CANCELLED;
    if (action === "SKIP_NEXT") {
      data.nextDispatchDate = new Date(sub.nextDispatchDate.getTime() + 1000 * 60 * 60 * 24 * 7);
    }
    if (action === "UPDATE_PREFS") {
      if (deliveryDay) data.deliveryDay = deliveryDay;
      if (deliveryTimeSlot) data.deliveryTimeSlot = deliveryTimeSlot;
      if (frequency) data.frequency = frequency;
    }

    const updated = await prisma.subscription.update({ where: { id: sub.id }, data });
    return NextResponse.json({ subscription: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update subscription" }, { status: 500 });
  }
}
