import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { requireAdminPermission, writeAuditLog } from "@/lib/admin/audit";
import { createNotification } from "@/lib/notifications/service";
import { CommissionStatus, NotificationCategory, PayoutStatus } from "@prisma/client";

export async function GET(req: NextRequest) {
  const auth = await requireAdminPermission(PERMISSIONS.APPROVE_PAYOUTS);
  if (!auth.ok) return auth.response;

  const status = req.nextUrl.searchParams.get("status") as PayoutStatus | null;

  const payouts = await prisma.payout.findMany({
    where: status ? { status } : undefined,
    orderBy: { requestedAt: "desc" },
    include: {
      farmer: {
        select: {
          id: true,
          userId: true,
          availableBalance: true,
          pendingBalance: true,
          user: { select: { name: true, email: true, phone: true } },
          farm: { select: { name: true, slug: true, district: true } },
        },
      },
      transactions: { orderBy: { createdAt: "desc" } },
    },
  });

  return NextResponse.json({ payouts });
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdminPermission(PERMISSIONS.APPROVE_PAYOUTS);
    if (!auth.ok) return auth.response;

    const body = (await req.json()) as {
      payoutId?: string;
      status?: PayoutStatus;
      externalReference?: string;
      adminNotes?: string;
    };

    if (!body.payoutId || !body.status) {
      return NextResponse.json({ error: "payoutId and status are required" }, { status: 400 });
    }

    const payout = await prisma.payout.findUnique({
      where: { id: body.payoutId },
      include: { farmer: { include: { farm: true } } },
    });
    if (!payout) return NextResponse.json({ error: "Payout not found" }, { status: 404 });

    if (payout.status === PayoutStatus.PAID || payout.status === PayoutStatus.REJECTED) {
      return NextResponse.json(
        { error: `Payout is already finalized (${payout.status})` },
        { status: 400 }
      );
    }

    if (body.status === PayoutStatus.PAID && !body.externalReference?.trim()) {
      return NextResponse.json(
        { error: "External transfer reference is required before marking a payout as PAID" },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.payout.update({
        where: { id: payout.id },
        data: {
          status: body.status!,
          reviewedById: auth.user.id,
          reviewedAt: new Date(),
          adminNotes: body.adminNotes || payout.adminNotes,
          externalReference: body.externalReference?.trim() || payout.externalReference,
          paidAt: body.status === PayoutStatus.PAID ? new Date() : payout.paidAt,
        },
      });

      await tx.payoutTransaction.create({
        data: {
          payoutId: payout.id,
          status: body.status!,
          reference: body.externalReference?.trim() || null,
          note: body.adminNotes || `Admin moved payout to ${body.status}`,
          actorId: auth.user.id,
        },
      });

      if (body.status === PayoutStatus.REJECTED) {
        await tx.farmer.update({
          where: { id: payout.farmerId },
          data: { availableBalance: { increment: payout.amount } },
        });
      }

      if (body.status === PayoutStatus.PAID) {
        await tx.farmer.update({
          where: { id: payout.farmerId },
          data: { totalPaidOut: { increment: payout.amount } },
        });

        const availableComms = await tx.commission.findMany({
          where: { farmerId: payout.farmerId, status: CommissionStatus.AVAILABLE },
          orderBy: { createdAt: "asc" },
        });
        let remaining = Number(payout.amount);
        for (const c of availableComms) {
          if (remaining <= 0) break;
          await tx.commission.update({
            where: { id: c.id },
            data: { status: CommissionStatus.PAID, settledAt: new Date() },
          });
          remaining -= Number(c.netFarmerAmount);
        }
      }
    });

    await createNotification({
      userId: payout.farmer.userId,
      category: NotificationCategory.PAYOUT,
      title: `Payout #${payout.payoutNumber}: ${body.status}`,
      message:
        body.status === PayoutStatus.PAID
          ? `৳ ${Number(payout.amount)} settled via ${payout.method}. Ref: ${body.externalReference}.`
          : body.status === PayoutStatus.REJECTED
          ? `Payout rejected and returned to available balance. ${body.adminNotes || ""}`
          : `Payout status updated to ${body.status}.`,
      linkUrl: "/farmer?tab=payouts",
    });

    await writeAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      action: `PAYOUT_${body.status}`,
      entityType: "Payout",
      entityId: payout.id,
      metadata: {
        payoutNumber: payout.payoutNumber,
        amount: Number(payout.amount),
        externalReference: body.externalReference,
      },
      req,
    });

    return NextResponse.json({ message: `Payout updated to ${body.status}` });
  } catch (err) {
    console.error("Admin payout PATCH error:", err);
    return NextResponse.json({ error: "Failed to process payout" }, { status: 500 });
  }
}
