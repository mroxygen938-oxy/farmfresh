import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { requireAdminPermission, writeAuditLog } from "@/lib/admin/audit";
import { createNotification } from "@/lib/notifications/service";
import {
  DocumentVerificationStatus,
  FarmerApplicationStatus,
  NotificationCategory,
} from "@prisma/client";

export async function GET(req: NextRequest) {
  const auth = await requireAdminPermission(PERMISSIONS.MANAGE_FARMERS);
  if (!auth.ok) return auth.response;

  const { searchParams } = req.nextUrl;
  const status = searchParams.get("status") || undefined;
  const q = searchParams.get("q")?.trim() || undefined;

  const farmers = await prisma.farmer.findMany({
    where: {
      ...(status ? { status: status as FarmerApplicationStatus } : {}),
      ...(q
        ? {
            OR: [
              { user: { name: { contains: q, mode: "insensitive" } } },
              { user: { email: { contains: q, mode: "insensitive" } } },
              { farm: { name: { contains: q, mode: "insensitive" } } },
              { farm: { district: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true, status: true, image: true } },
      farm: {
        include: {
          _count: { select: { products: true, sellerOrders: true, followers: true } },
        },
      },
      documents: { orderBy: { createdAt: "desc" } },
      applications: { orderBy: { submittedAt: "desc" }, take: 3 },
    },
  });

  return NextResponse.json({ farmers });
}

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      farmerId?: string;
      action?:
        | "APPROVE"
        | "UNDER_REVIEW"
        | "REJECT"
        | "SUSPEND"
        | "REACTIVATE"
        | "VERIFY_DOCUMENT"
        | "UPDATE_FLAGS";
      reason?: string;
      documentId?: string;
      documentStatus?: DocumentVerificationStatus;
      verifierNotes?: string;
      isFeatured?: boolean;
      isOrganicCertified?: boolean;
      commissionRateOverride?: number | null;
    };

    const permissionNeeded =
      body.action === "APPROVE" || body.action === "REJECT" || body.action === "SUSPEND"
        ? PERMISSIONS.APPROVE_FARMERS
        : PERMISSIONS.MANAGE_FARMERS;

    const auth = await requireAdminPermission(permissionNeeded);
    if (!auth.ok) return auth.response;

    if (!body.farmerId || !body.action) {
      return NextResponse.json({ error: "farmerId and action are required" }, { status: 400 });
    }

    const farmer = await prisma.farmer.findUnique({
      where: { id: body.farmerId },
      include: { user: true, farm: true, applications: { orderBy: { submittedAt: "desc" }, take: 1 } },
    });
    if (!farmer) {
      return NextResponse.json({ error: "Farmer not found" }, { status: 404 });
    }

    if (body.action === "VERIFY_DOCUMENT") {
      if (!body.documentId || !body.documentStatus) {
        return NextResponse.json({ error: "documentId and documentStatus required" }, { status: 400 });
      }
      const doc = await prisma.farmerDocument.update({
        where: { id: body.documentId },
        data: {
          verificationStatus: body.documentStatus,
          verifierNotes: body.verifierNotes ?? null,
        },
      });
      await writeAuditLog({
        actorId: auth.user.id,
        actorEmail: auth.user.email,
        action: `FARMER_DOCUMENT_${body.documentStatus}`,
        entityType: "FarmerDocument",
        entityId: doc.id,
        metadata: { farmerId: farmer.id, type: doc.type, verifierNotes: body.verifierNotes },
        req,
      });
      return NextResponse.json({ document: doc });
    }

    if (body.action === "UPDATE_FLAGS") {
      await prisma.$transaction(async (tx) => {
        if (typeof body.commissionRateOverride !== "undefined") {
          await tx.farmer.update({
            where: { id: farmer.id },
            data: { commissionRateOverride: body.commissionRateOverride },
          });
        }
        if (farmer.farm) {
          await tx.farm.update({
            where: { id: farmer.farm.id },
            data: {
              ...(typeof body.isFeatured === "boolean" ? { isFeatured: body.isFeatured } : {}),
              ...(typeof body.isOrganicCertified === "boolean"
                ? { isOrganicCertified: body.isOrganicCertified }
                : {}),
            },
          });
        }
      });
      await writeAuditLog({
        actorId: auth.user.id,
        actorEmail: auth.user.email,
        action: "FARMER_FLAGS_UPDATED",
        entityType: "Farmer",
        entityId: farmer.id,
        metadata: {
          isFeatured: body.isFeatured,
          isOrganicCertified: body.isOrganicCertified,
          commissionRateOverride: body.commissionRateOverride,
        },
        req,
      });
      return NextResponse.json({ message: "Farmer flags updated" });
    }

    const latestApp = farmer.applications[0];

    await prisma.$transaction(async (tx) => {
      if (body.action === "APPROVE" || body.action === "REACTIVATE") {
        await tx.farmer.update({
          where: { id: farmer.id },
          data: {
            status: FarmerApplicationStatus.APPROVED,
            approvedAt: new Date(),
            suspendedAt: null,
            rejectionReason: null,
          },
        });
        await tx.user.update({
          where: { id: farmer.userId },
          data: { status: "ACTIVE" },
        });
        if (farmer.farm) {
          await tx.farm.update({
            where: { id: farmer.farm.id },
            data: { isVerified: true, isActive: true },
          });
        }
        if (latestApp) {
          await tx.farmerApplication.update({
            where: { id: latestApp.id },
            data: {
              status: FarmerApplicationStatus.APPROVED,
              reviewedById: auth.user.id,
              reviewedAt: new Date(),
              reviewNotes: body.reason || "Approved by marketplace administration",
            },
          });
        }
      } else if (body.action === "UNDER_REVIEW") {
        await tx.farmer.update({
          where: { id: farmer.id },
          data: { status: FarmerApplicationStatus.UNDER_REVIEW },
        });
        if (latestApp) {
          await tx.farmerApplication.update({
            where: { id: latestApp.id },
            data: {
              status: FarmerApplicationStatus.UNDER_REVIEW,
              reviewedById: auth.user.id,
              reviewNotes: body.reason,
            },
          });
        }
      } else if (body.action === "REJECT") {
        await tx.farmer.update({
          where: { id: farmer.id },
          data: {
            status: FarmerApplicationStatus.REJECTED,
            rejectionReason: body.reason || "Documentation requirements not met",
          },
        });
        if (farmer.farm) {
          await tx.farm.update({
            where: { id: farmer.farm.id },
            data: { isVerified: false, isActive: false },
          });
        }
        if (latestApp) {
          await tx.farmerApplication.update({
            where: { id: latestApp.id },
            data: {
              status: FarmerApplicationStatus.REJECTED,
              reviewedById: auth.user.id,
              reviewedAt: new Date(),
              reviewNotes: body.reason || "Rejected",
            },
          });
        }
      } else if (body.action === "SUSPEND") {
        await tx.farmer.update({
          where: { id: farmer.id },
          data: {
            status: FarmerApplicationStatus.SUSPENDED,
            suspendedAt: new Date(),
            rejectionReason: body.reason || "Account suspended by admin",
          },
        });
        if (farmer.farm) {
          await tx.farm.update({
            where: { id: farmer.farm.id },
            data: { isActive: false },
          });
        }
      }
    });

    await createNotification({
      userId: farmer.userId,
      category: NotificationCategory.FARMER_APPLICATION,
      title: `Grower Account Update: ${body.action.replace(/_/g, " ")}`,
      message:
        body.action === "APPROVE" || body.action === "REACTIVATE"
          ? `Congratulations! ${farmer.farm?.name ?? "Your farm"} is approved and active on FarmFresh.`
          : body.reason || `Your grower status changed to ${body.action}.`,
      linkUrl: "/farmer",
    });

    await writeAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      action: `FARMER_${body.action}`,
      entityType: "Farmer",
      entityId: farmer.id,
      metadata: { farmName: farmer.farm?.name, reason: body.reason },
      req,
    });

    return NextResponse.json({ message: `Farmer ${body.action.toLowerCase()} completed` });
  } catch (err) {
    console.error("Admin farmer PATCH error:", err);
    return NextResponse.json({ error: "Failed to update farmer status" }, { status: 500 });
  }
}
