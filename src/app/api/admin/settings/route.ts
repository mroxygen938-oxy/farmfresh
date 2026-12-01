import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { requireAdminPermission, writeAuditLog } from "@/lib/admin/audit";
import { Prisma } from "@prisma/client";

export async function GET() {
  const auth = await requireAdminPermission(PERMISSIONS.MANAGE_SETTINGS);
  if (!auth.ok) return auth.response;

  const [settings, deliveryAreas] = await Promise.all([
    prisma.systemSetting.findMany({ orderBy: [{ group: "asc" }, { key: "asc" }] }),
    prisma.deliveryArea.findMany({ orderBy: { zoneCode: "asc" } }),
  ]);

  return NextResponse.json({ settings, deliveryAreas });
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdminPermission(PERMISSIONS.MANAGE_SETTINGS);
    if (!auth.ok) return auth.response;

    const body = (await req.json()) as {
      key?: string;
      value?: Record<string, unknown>;
      group?: string;
      description?: string;
      deliveryAreaId?: string;
      baseFee?: number;
      freeThreshold?: number;
      isActive?: boolean;
    };

    if (body.deliveryAreaId) {
      const updatedArea = await prisma.deliveryArea.update({
        where: { id: body.deliveryAreaId },
        data: {
          ...(typeof body.baseFee === "number" ? { baseFee: body.baseFee } : {}),
          ...(typeof body.freeThreshold === "number" ? { freeThreshold: body.freeThreshold } : {}),
          ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
        },
      });
      await writeAuditLog({
        actorId: auth.user.id,
        actorEmail: auth.user.email,
        action: "DELIVERY_AREA_UPDATED",
        entityType: "DeliveryArea",
        entityId: updatedArea.id,
        metadata: { zoneCode: updatedArea.zoneCode, baseFee: Number(updatedArea.baseFee) },
        req,
      });
      return NextResponse.json({ deliveryArea: updatedArea });
    }

    if (!body.key || !body.value) {
      return NextResponse.json({ error: "Setting key and value are required" }, { status: 400 });
    }

    const setting = await prisma.systemSetting.upsert({
      where: { key: body.key },
      update: {
        value: body.value as Prisma.InputJsonValue,
        ...(body.group ? { group: body.group } : {}),
        ...(body.description ? { description: body.description } : {}),
      },
      create: {
        key: body.key,
        value: body.value as Prisma.InputJsonValue,
        group: body.group || "general",
        description: body.description || null,
      },
    });

    await writeAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      action: "SYSTEM_SETTING_UPDATED",
      entityType: "SystemSetting",
      entityId: setting.id,
      metadata: { key: setting.key, value: body.value },
      req,
    });

    return NextResponse.json({ setting });
  } catch (err) {
    console.error("Admin settings PATCH error:", err);
    return NextResponse.json({ error: "Failed to save system setting" }, { status: 500 });
  }
}
