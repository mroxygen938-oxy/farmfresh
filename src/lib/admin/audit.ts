import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { isAdminRole, PermissionKey, userHasPermission } from "@/lib/permissions/rbac";
import { prisma } from "@/lib/db/prisma";
import { computeAuditHash } from "@/lib/utils";
import { Prisma } from "@prisma/client";

export async function requireAdminPermission(permission: PermissionKey) {
  const user = await getSessionUser();
  if (!user) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }
  if (!isAdminRole(user.role)) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Forbidden: admin role required" }, { status: 403 }),
    };
  }
  const permitted = await userHasPermission(user.id, user.role, permission);
  if (!permitted) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: `Forbidden: missing permission ${permission}` },
        { status: 403 }
      ),
    };
  }
  return { ok: true as const, user };
}

export async function writeAuditLog(params: {
  actorId?: string | null;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  req?: NextRequest;
}) {
  const timestamp = new Date().toISOString();
  const payload = {
    actorId: params.actorId ?? null,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId ?? null,
    metadata: params.metadata ?? {},
    timestamp,
  };
  const hash = computeAuditHash(payload);
  const ipAddress =
    params.req?.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    params.req?.headers.get("x-real-ip") ||
    "127.0.0.1";

  return prisma.auditLog.create({
    data: {
      actorId: params.actorId ?? undefined,
      actorEmail: params.actorEmail ?? undefined,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId ?? undefined,
      metadata: (params.metadata ?? {}) as Prisma.InputJsonValue,
      ipAddress,
      hash,
    },
  });
}
