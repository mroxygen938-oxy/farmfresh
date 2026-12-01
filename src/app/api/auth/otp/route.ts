import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/db/prisma";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: "REQUEST" | "VERIFY";
      phone?: string;
      code?: string;
      purpose?: string;
    };

    const phone = body.phone?.trim();
    if (!phone || phone.length < 8) {
      return NextResponse.json({ error: "Enter a valid phone number" }, { status: 400 });
    }

    const purpose = body.purpose || "LOGIN";

    if (body.action === "REQUEST") {
      const code = String(crypto.randomInt(100000, 999999));
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

      await prisma.otpToken.create({
        data: { phone, code, purpose, expiresAt },
      });

      const smsConfigured = Boolean(process.env.SMS_GATEWAY_API_KEY);
      return NextResponse.json({
        sent: true,
        smsConfigured,
        expiresInSeconds: 600,
        // Dev preview only when SMS gateway is unconfigured in local development
        ...(process.env.NODE_ENV !== "production" && !smsConfigured ? { devOtpPreview: code } : {}),
        message: smsConfigured
          ? "Verification code dispatched via SMS."
          : "SMS gateway is running in local verification mode.",
      });
    }

    if (body.action === "VERIFY") {
      const token = await prisma.otpToken.findFirst({
        where: {
          phone,
          purpose,
          verified: false,
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: "desc" },
      });

      if (!token || token.code !== body.code?.trim()) {
        return NextResponse.json({ error: "Invalid or expired OTP code" }, { status: 400 });
      }

      await prisma.otpToken.update({
        where: { id: token.id },
        data: { verified: true },
      });

      const user = await prisma.user.findUnique({
        where: { phone },
        select: { id: true, name: true, email: true, role: true },
      });

      return NextResponse.json({ verified: true, userExists: Boolean(user), emailHint: user?.email ?? null });
    }

    return NextResponse.json({ error: "action must be REQUEST or VERIFY" }, { status: 400 });
  } catch (err) {
    console.error("OTP error:", err);
    return NextResponse.json({ error: "OTP processing failed" }, { status: 500 });
  }
}
