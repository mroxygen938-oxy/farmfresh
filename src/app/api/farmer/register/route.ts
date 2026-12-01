import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";
import { farmerRegistrationSchema } from "@/lib/validation/schemas";
import { slugify } from "@/lib/utils";
import { notifyAdmins } from "@/lib/notifications/service";
import {
  AccountStatus,
  DocumentType,
  FarmerApplicationStatus,
  NotificationCategory,
  PayoutMethod,
  UserRole,
} from "@prisma/client";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = farmerRegistrationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Invalid farmer application fields" },
        { status: 400 }
      );
    }

    const sessionUser = await getSessionUser();
    const data = parsed.data;
    const documentsInput = Array.isArray(body.documents)
      ? (body.documents as { type?: DocumentType; title: string; fileUrl: string; mimeType?: string }[])
      : [];

    if (!sessionUser && (!data.password || data.password.length < 8)) {
      return NextResponse.json(
        { error: "Password of at least 8 characters is required for new farmer accounts" },
        { status: 400 }
      );
    }

    const email = data.email.toLowerCase().trim();
    if (!sessionUser) {
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        return NextResponse.json({ error: "Email is already registered. Please sign in first." }, { status: 409 });
      }
    }

    const baseSlug = slugify(data.farmName) || `farm-${Date.now()}`;
    const existingSlug = await prisma.farm.findUnique({ where: { slug: baseSlug } });
    const farmSlug = existingSlug ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    const passwordHash = data.password ? await bcrypt.hash(data.password, 10) : undefined;

    const result = await prisma.$transaction(async (tx) => {
      let userId = sessionUser?.id;
      if (!userId) {
        const createdUser = await tx.user.create({
          data: {
            name: data.name.trim(),
            email,
            phone: data.phone.trim(),
            passwordHash,
            role: UserRole.FARMER,
            status: AccountStatus.ACTIVE,
            profile: {
              create: {
                preferredCurrency: "BDT",
              },
            },
          },
        });
        userId = createdUser.id;
      } else {
        await tx.user.update({
          where: { id: userId },
          data: {
            role: sessionUser?.role === UserRole.CUSTOMER ? UserRole.FARMER : sessionUser?.role,
            phone: data.phone.trim(),
          },
        });
      }

      const farmer = await tx.farmer.upsert({
        where: { userId },
        update: {
          status: FarmerApplicationStatus.SUBMITTED,
          payoutMethod: data.payoutMethod as PayoutMethod,
          payoutAccountName: data.payoutAccountName,
          payoutAccountNumber: data.payoutAccountNumber,
        },
        create: {
          userId,
          status: FarmerApplicationStatus.SUBMITTED,
          payoutMethod: data.payoutMethod as PayoutMethod,
          payoutAccountName: data.payoutAccountName,
          payoutAccountNumber: data.payoutAccountNumber,
        },
      });

      const farm = await tx.farm.upsert({
        where: { farmerId: farmer.id },
        update: {
          name: data.farmName.trim(),
          address: data.farmAddress.trim(),
          district: data.district.trim(),
          city: data.city.trim(),
          description: data.description.trim(),
          farmingMethods: data.farmingMethods,
          produceCategories: data.produceCategories,
          bannerImage: body.bannerImage || "/images/stitch/img_d51cca4ab844.jpg",
          profileImage: body.profileImage || "/images/stitch/img_9fb30ca9f284.jpg",
          isVerified: false,
          isActive: false,
        },
        create: {
          farmerId: farmer.id,
          name: data.farmName.trim(),
          slug: farmSlug,
          address: data.farmAddress.trim(),
          district: data.district.trim(),
          city: data.city.trim(),
          description: data.description.trim(),
          farmingMethods: data.farmingMethods,
          produceCategories: data.produceCategories,
          bannerImage: body.bannerImage || "/images/stitch/img_d51cca4ab844.jpg",
          profileImage: body.profileImage || "/images/stitch/img_9fb30ca9f284.jpg",
          contactPhone: data.phone.trim(),
          contactEmail: email,
          isOrganicCertified: data.farmingMethods.some((m) => m.toLowerCase().includes("organic")),
          isVerified: false,
          isActive: false,
        },
      });

      const application = await tx.farmerApplication.create({
        data: {
          farmerId: farmer.id,
          status: FarmerApplicationStatus.SUBMITTED,
          submittedFarmName: farm.name,
          submittedDistrict: farm.district,
          submittedCity: farm.city,
          submittedAddress: farm.address,
          farmingMethods: farm.farmingMethods,
          produceCategories: farm.produceCategories,
          applicationNotes: typeof body.applicationNotes === "string" ? body.applicationNotes : null,
        },
      });

      if (documentsInput.length > 0) {
        await tx.farmerDocument.createMany({
          data: documentsInput.map((doc) => ({
            farmerId: farmer.id,
            applicationId: application.id,
            type: doc.type || DocumentType.ORGANIC_CERTIFICATE,
            title: doc.title || "Verification Document",
            fileUrl: doc.fileUrl,
            mimeType: doc.mimeType || "application/pdf",
          })),
        });
      }

      return { farmer, farm, application };
    });

    await notifyAdmins({
      category: NotificationCategory.FARMER_APPLICATION,
      title: `New Farmer Application: ${result.farm.name}`,
      message: `${data.name} (${data.district}) submitted farm verification for review.`,
      linkUrl: "/admin?tab=farmers",
    });

    return NextResponse.json(
      {
        message: "Farmer application submitted for verification! An administrator will review your documents.",
        applicationId: result.application.id,
        farmSlug: result.farm.slug,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Farmer registration error:", err);
    return NextResponse.json({ error: "Failed to submit farmer application" }, { status: 500 });
  }
}
