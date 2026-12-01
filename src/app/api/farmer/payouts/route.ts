import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";
import { payoutRequestSchema } from "@/lib/validation/schemas";
import { generateReference } from "@/lib/utils";
import { notifyAdmins } from "@/lib/notifications/service";
import { NotificationCategory, PayoutMethod, PayoutStatus } from "@prisma/client";

export async function GET() {
  const user = await getSessionUser();
  if (!user || (user.role !== "FARMER" && user.role !== "ADMIN" && user.role !== "SUPER_ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const farmer = await prisma.farmer.findUnique({ where: { userId: user.id } });
  if (!farmer) return NextResponse.json({ error: "Farmer not found" }, { status: 404 });

  const payouts = await prisma.payout.findMany({
    where: { farmerId: farmer.id },
    orderBy: { requestedAt: "desc" },
    include: { transactions: { orderBy: { createdAt: "desc" } } },
  });

  return NextResponse.json({
    availableBalance: Number(farmer.availableBalance),
    pendingBalance: Number(farmer.pendingBalance),
    totalPaidOut: Number(farmer.totalPaidOut),
    payouts,
  });
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user || (user.role !== "FARMER" && user.role !== "ADMIN" && user.role !== "SUPER_ADMIN")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const farmer = await prisma.farmer.findUnique({
      where: { userId: user.id },
      include: { farm: true },
    });
    if (!farmer) return NextResponse.json({ error: "Farmer not found" }, { status: 404 });

    const body = await req.json();
    const parsed = payoutRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0]?.message || "Invalid payout request" }, { status: 400 });
    }

    const d = parsed.data;
    const minSetting = await prisma.systemSetting.findUnique({ where: { key: "commission_settings" } });
    const minPayout = Number((minSetting?.value as { minPayoutAmount?: number } | null)?.minPayoutAmount) || 500;
    if (d.amount < minPayout) {
      return NextResponse.json({ error: `Minimum payout request is ৳ ${minPayout}` }, { status: 400 });
    }

    const payoutNumber = generateReference("PAY");

    const payout = await prisma.$transaction(async (tx) => {
      const updatedFarmer = await tx.farmer.updateMany({
        where: {
          id: farmer.id,
          availableBalance: { gte: d.amount },
        },
        data: {
          availableBalance: { decrement: d.amount },
        },
      });

      if (updatedFarmer.count === 0) {
        throw new Error("Insufficient available balance for this payout request");
      }

      return tx.payout.create({
        data: {
          payoutNumber,
          farmerId: farmer.id,
          amount: d.amount,
          method: d.method as PayoutMethod,
          accountDetails: {
            accountNumber: d.accountNumber,
            accountName: d.accountName,
          },
          status: PayoutStatus.REQUESTED,
          farmerNotes: d.farmerNotes || null,
          transactions: {
            create: {
              status: PayoutStatus.REQUESTED,
              note: "Payout requested via Farmer Portal",
              actorId: user.id,
            },
          },
        },
      });
    });

    await notifyAdmins({
      category: NotificationCategory.PAYOUT,
      title: `New Payout Request #${payout.payoutNumber}`,
      message: `${farmer.farm?.name || user.name} requested ৳ ${d.amount} via ${d.method}.`,
      linkUrl: "/admin?tab=payouts",
    });

    return NextResponse.json({ payout }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to submit payout request";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
