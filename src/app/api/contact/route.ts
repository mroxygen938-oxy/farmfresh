import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";
import { contactSchema } from "@/lib/validation/schemas";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Invalid contact form input" },
        { status: 400 }
      );
    }
    const user = await getSessionUser();
    const msg = await prisma.contactMessage.create({
      data: {
        userId: user?.id ?? null,
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parsed.data.phone ?? null,
        topic: parsed.data.topic,
        message: parsed.data.message,
      },
    });
    return NextResponse.json(
      { message: "Thank you! Our Harvest Concierge desk has received your inquiry.", id: msg.id },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Failed to submit inquiry" }, { status: 500 });
  }
}
