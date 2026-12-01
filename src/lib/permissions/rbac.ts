import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export const PERMISSIONS = {
  MANAGE_CUSTOMERS: "customers.manage",
  MANAGE_FARMERS: "farmers.manage",
  APPROVE_FARMERS: "farmers.approve",
  MANAGE_PRODUCTS: "products.manage",
  MANAGE_CATEGORIES: "categories.manage",
  MANAGE_ORDERS: "orders.manage",
  MANAGE_DELIVERIES: "deliveries.manage",
  MANAGE_PAYMENTS: "payments.manage",
  APPROVE_PAYOUTS: "payouts.approve",
  MANAGE_COUPONS: "coupons.manage",
  MODERATE_REVIEWS: "reviews.moderate",
  MANAGE_CMS: "cms.manage",
  VIEW_ANALYTICS: "analytics.view",
  VIEW_FINANCIAL_REPORTS: "reports.financial",
  MANAGE_SETTINGS: "settings.manage",
  MANAGE_STAFF: "staff.manage",
  VIEW_AUDIT_LOGS: "audit.view",
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ADMIN_ROLES: UserRole[] = ["SUPER_ADMIN", "ADMIN", "STAFF"];

export function isAdminRole(role?: UserRole | string | null): boolean {
  return role === "SUPER_ADMIN" || role === "ADMIN" || role === "STAFF";
}

export async function userHasPermission(
  userId: string,
  role: UserRole,
  permissionKey: PermissionKey
): Promise<boolean> {
  if (role === "SUPER_ADMIN" || role === "ADMIN") {
    return true;
  }
  if (role !== "STAFF") {
    return false;
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      status: true,
      staffRole: {
        select: {
          permissions: {
            where: { granted: true, permission: { key: permissionKey } },
            select: { id: true },
          },
        },
      },
    },
  });

  if (!user || user.status !== "ACTIVE" || !user.staffRole) {
    return false;
  }

  return user.staffRole.permissions.length > 0;
}

export function canAccessRoute(role: UserRole | undefined, requiredRoles: UserRole[]): boolean {
  if (!role) return false;
  return requiredRoles.includes(role);
}
