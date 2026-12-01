import { NotificationCategory, UserRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export async function createNotification(params: {
  userId: string;
  category: NotificationCategory;
  title: string;
  message: string;
  linkUrl?: string;
}) {
  return prisma.notification.create({
    data: {
      userId: params.userId,
      category: params.category,
      title: params.title,
      message: params.message,
      linkUrl: params.linkUrl,
      channel: "IN_APP",
    },
  });
}

export async function notifyAdmins(params: {
  category: NotificationCategory;
  title: string;
  message: string;
  linkUrl?: string;
}) {
  const admins = await prisma.user.findMany({
    where: {
      role: { in: [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.STAFF] },
      status: "ACTIVE",
      deletedAt: null,
    },
    select: { id: true },
  });

  if (admins.length === 0) return;

  await prisma.notification.createMany({
    data: admins.map((admin) => ({
      userId: admin.id,
      category: params.category,
      title: params.title,
      message: params.message,
      linkUrl: params.linkUrl,
      channel: "IN_APP",
    })),
  });
}
