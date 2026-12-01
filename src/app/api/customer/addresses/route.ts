import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";
import { addressSchema } from "@/lib/validation/schemas";

async function getCustomer(userId: string) {
  let c = await prisma.customer.findUnique({ where: { userId } });
  if (!c) c = await prisma.customer.create({ data: { userId } });
  return c;
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const customer = await getCustomer(user.id);
  const addresses = await prisma.address.findMany({
    where: { customerId: customer.id },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });
  return NextResponse.json({ addresses });
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const parsed = addressSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0]?.message || "Invalid address" }, { status: 400 });
    }

    const customer = await getCustomer(user.id);
    const data = parsed.data;

    const address = await prisma.$transaction(async (tx) => {
      if (data.isDefault) {
        await tx.address.updateMany({
          where: { customerId: customer.id },
          data: { isDefault: false },
        });
      }
      return tx.address.create({
        data: {
          customerId: customer.id,
          label: data.label,
          recipientName: data.recipientName,
          phone: data.phone,
          district: data.district,
          city: data.city,
          area: data.area,
          street: data.street,
          postalCode: data.postalCode || null,
          deliveryInstructions: data.deliveryInstructions || null,
          deliveryAreaId: data.deliveryAreaId || null,
          isDefault: data.isDefault,
        },
      });
    });

    return NextResponse.json({ address }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to save address" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const customer = await getCustomer(user.id);
    const body = await req.json();

    if (body.setDefaultId) {
      await prisma.$transaction([
        prisma.address.updateMany({ where: { customerId: customer.id }, data: { isDefault: false } }),
        prisma.address.updateMany({
          where: { id: body.setDefaultId, customerId: customer.id },
          data: { isDefault: true },
        }),
      ]);
      const addresses = await prisma.address.findMany({
        where: { customerId: customer.id },
        orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
      });
      return NextResponse.json({ addresses });
    }

    const parsed = addressSchema.safeParse(body);
    if (!parsed.success || !parsed.data.id) {
      return NextResponse.json({ error: "Valid address id and details are required" }, { status: 400 });
    }

    const data = parsed.data;
    const existing = await prisma.address.findFirst({
      where: { id: data.id, customerId: customer.id },
    });
    if (!existing) return NextResponse.json({ error: "Address not found" }, { status: 404 });

    const address = await prisma.$transaction(async (tx) => {
      if (data.isDefault) {
        await tx.address.updateMany({ where: { customerId: customer.id }, data: { isDefault: false } });
      }
      return tx.address.update({
        where: { id: existing.id },
        data: {
          label: data.label,
          recipientName: data.recipientName,
          phone: data.phone,
          district: data.district,
          city: data.city,
          area: data.area,
          street: data.street,
          postalCode: data.postalCode || null,
          deliveryInstructions: data.deliveryInstructions || null,
          isDefault: data.isDefault,
        },
      });
    });

    return NextResponse.json({ address });
  } catch {
    return NextResponse.json({ error: "Failed to update address" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const customer = await getCustomer(user.id);
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Address id required" }, { status: 400 });

  await prisma.address.deleteMany({ where: { id, customerId: customer.id } });
  return NextResponse.json({ deleted: true });
}
