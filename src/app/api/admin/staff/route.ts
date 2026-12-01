import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db/prisma";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { requireAdminPermission, writeAuditLog } from "@/lib/admin/audit";
import { AccountStatus, UserRole } from "@prisma/client";

export async function GET() {
  const auth = await requireAdminPermission(PERMISSIONS.MANAGE_STAFF);
  if (!auth.ok) return auth.response;

  const [staffUsers, roles, permissions, auditLogs] = await Promise.all([
    prisma.user.findMany({
      where: { role: { in: [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.STAFF] }, deletedAt: null },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        staffRoleId: true,
        staffRole: { select: { id: true, name: true, slug: true, tier: true } },
        createdAt: true,
      },
    }),
    prisma.staffRole.findMany({
      orderBy: { tier: "asc" },
      include: {
        permissions: { include: { permission: true } },
        _count: { select: { users: true } },
      },
    }),
    prisma.permission.findMany({ orderBy: [{ module: "asc" }, { key: "asc" }] }),
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
  ]);

  return NextResponse.json({ staffUsers, roles, permissions, auditLogs });
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminPermission(PERMISSIONS.MANAGE_STAFF);
    if (!auth.ok) return auth.response;

    const body = (await req.json()) as {
      name?: string;
      email?: string;
      password?: string;
      role?: "STAFF" | "ADMIN";
      staffRoleId?: string;
    };

    if (!body.name || !body.email || !body.password || body.password.length < 8) {
      return NextResponse.json(
        { error: "Name, valid email, and password (8+ chars) are required" },
        { status: 400 }
      );
    }

    const email = body.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: "User with this email already exists" }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(body.password, 12);
    const created = await prisma.user.create({
      data: {
        name: body.name.trim(),
        email,
        passwordHash,
        role: body.role === "ADMIN" ? UserRole.ADMIN : UserRole.STAFF,
        status: AccountStatus.ACTIVE,
        staffRoleId: body.staffRoleId || null,
      },
      select: { id: true, name: true, email: true, role: true, status: true, staffRoleId: true },
    });

    await writeAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      action: "STAFF_MEMBER_CREATED",
      entityType: "User",
      entityId: created.id,
      metadata: { email: created.email, role: created.role },
      req,
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (err) {
    console.error("Admin staff POST error:", err);
    return NextResponse.json({ error: "Failed to add staff member" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdminPermission(PERMISSIONS.MANAGE_STAFF);
    if (!auth.ok) return auth.response;

    const body = (await req.json()) as {
      action?: "TOGGLE_PERMISSION" | "UPDATE_STAFF";
      roleId?: string;
      permissionId?: string;
      granted?: boolean;
      userId?: string;
      staffRoleId?: string | null;
      status?: AccountStatus;
    };

    if (body.action === "TOGGLE_PERMISSION" && body.roleId && body.permissionId) {
      const rp = await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: body.roleId,
            permissionId: body.permissionId,
          },
        },
        update: { granted: Boolean(body.granted) },
        create: {
          roleId: body.roleId,
          permissionId: body.permissionId,
          granted: Boolean(body.granted),
        },
      });

      await writeAuditLog({
        actorId: auth.user.id,
        actorEmail: auth.user.email,
        action: "ROLE_PERMISSION_CHANGED",
        entityType: "RolePermission",
        entityId: rp.id,
        metadata: { roleId: body.roleId, permissionId: body.permissionId, granted: body.granted },
        req,
      });

      return NextResponse.json({ rolePermission: rp });
    }

    if (body.action === "UPDATE_STAFF" && body.userId) {
      if (body.userId === auth.user.id && body.status === AccountStatus.SUSPENDED) {
        return NextResponse.json({ error: "Cannot suspend your own account" }, { status: 400 });
      }
      const updated = await prisma.user.update({
        where: { id: body.userId },
        data: {
          ...(typeof body.staffRoleId !== "undefined" ? { staffRoleId: body.staffRoleId } : {}),
          ...(body.status ? { status: body.status } : {}),
        },
        select: { id: true, name: true, email: true, role: true, status: true, staffRoleId: true },
      });

      await writeAuditLog({
        actorId: auth.user.id,
        actorEmail: auth.user.email,
        action: "STAFF_MEMBER_UPDATED",
        entityType: "User",
        entityId: updated.id,
        metadata: { status: updated.status, staffRoleId: updated.staffRoleId },
        req,
      });

      return NextResponse.json({ user: updated });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    console.error("Admin staff PATCH error:", err);
    return NextResponse.json({ error: "Failed to update staff or permissions" }, { status: 500 });
  }
}
