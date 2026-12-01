import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db/prisma";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: "REQUEST" | "RESET";
      email?: string;
      token?: string;
      newPassword?: string;
    };

    if (body.action === "REQUEST") {
      const email = body.email?.trim().toLowerCase();
      if (!email) return NextResponse.json({ error: "Email is required" }, { status: 400 });

      const user = await prisma.user.findUnique({ where: { email } });
      if (user) {
        const token = crypto.randomBytes(24).toString("hex");
        await prisma.passwordResetToken.create({
          data: {
            email,
            token,
            expiresAt: new Date(Date.now() + 60 * 60 * 1000),
          },
        });
        return NextResponse.json({
          message: "If an account exists, password reset instructions have been created.",
          ...(process.env.NODE_ENV !== "production" ? { devResetToken: token } : {}),
        });
      }
      return NextResponse.json({
        message: "If an account exists, password reset instructions have been created.",
      });
    }

    if (body.action === "RESET") {
      if (!body.token || !body.newPassword || body.newPassword.length < 8) {
        return NextResponse.json(
          { error: "Valid reset token and new password (8+ chars) required" },
          { status: 400 }
        );
      }

      const record = await prisma.passwordResetToken.findUnique({
        where: { token: body.token },
      });
      if (!record || record.usedAt || record.expiresAt < new Date()) {
        return NextResponse.json({ error: "Invalid or expired reset token" }, { status: 400 });
      }

      const passwordHash = await bcrypt.hash(body.newPassword, 12);
      await prisma.$transaction([
        prisma.user.update({
          where: { email: record.email },
          data: { passwordHash },
        }),
        prisma.passwordResetToken.update({
          where: { id: record.id },
          data: { usedAt: new Date() },
        }),
      ]);

      return NextResponse.json({ message: "Password updated successfully. You may now sign in." });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    console.error("Password reset error:", err);
    return NextResponse.json({ error: "Failed to process password reset" }, { status: 500 });
  }
}
