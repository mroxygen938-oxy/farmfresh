import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db/prisma";
import { signUpSchema } from "@/lib/validation/schemas";
import { AccountStatus, UserRole } from "@prisma/client";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = signUpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Invalid registration details" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const phone = parsed.data.phone?.trim() || null;

    const existingEmail = await prisma.user.findUnique({ where: { email } });
    if (existingEmail) {
      return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
    }
    if (phone) {
      const existingPhone = await prisma.user.findUnique({ where: { phone } });
      if (existingPhone) {
        return NextResponse.json({ error: "An account with this mobile number already exists" }, { status: 409 });
      }
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const role = parsed.data.role === "FARMER" ? UserRole.FARMER : UserRole.CUSTOMER;

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name: parsed.data.name.trim(),
          email,
          phone,
          passwordHash,
          role,
          status: AccountStatus.ACTIVE,
          profile: {
            create: {
              preferredDeliveryZone: parsed.data.preferredDeliveryZone || "Dhaka Metropolitan",
              preferredCurrency: "BDT",
            },
          },
        },
      });

      if (role === UserRole.CUSTOMER) {
        await tx.customer.create({
          data: { userId: created.id },
        });
      } else {
        await tx.farmer.create({
          data: {
            userId: created.id,
            status: "DRAFT",
          },
        });
      }

      return created;
    });

    return NextResponse.json(
      {
        message: "Account created successfully",
        user: { id: user.id, name: user.name, email: user.email, role: user.role },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Registration error:", err);
    return NextResponse.json({ error: "Failed to register account" }, { status: 500 });
  }
}
