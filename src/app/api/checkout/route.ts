import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth";
import { checkoutSchema } from "@/lib/validation/schemas";
import {
  calculateLineTotal,
  calculateMultiVendorOrderTotals,
  validateInventoryAvailability,
} from "@/lib/calculations";
import { getPaymentProvider } from "@/lib/payments/provider";
import { generateReference } from "@/lib/utils";
import { createNotification } from "@/lib/notifications/service";
import {
  CommissionStatus,
  DeliveryStatus,
  InventoryMovementType,
  NotificationCategory,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@prisma/client";

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Please sign in to place an order" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Invalid checkout details" },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Prevent duplicate submissions using idempotencyKey
    const existingByIdempotency = await prisma.order.findUnique({
      where: { idempotencyKey: data.idempotencyKey },
      select: { orderNumber: true, id: true },
    });
    if (existingByIdempotency) {
      return NextResponse.json({
        orderNumber: existingByIdempotency.orderNumber,
        orderId: existingByIdempotency.id,
        duplicate: true,
      });
    }

    let customer = await prisma.customer.findUnique({ where: { userId: user.id } });
    if (!customer) {
      customer = await prisma.customer.create({ data: { userId: user.id } });
    }

    const address = await prisma.address.findFirst({
      where: { id: data.addressId, customerId: customer.id },
    });
    if (!address) {
      return NextResponse.json({ error: "Selected delivery address was not found" }, { status: 404 });
    }

    // Validate payment provider configuration upfront (never fake unconfigured online gateways!)
    const paymentMethod = data.paymentMethod as PaymentMethod;
    const paymentProvider = getPaymentProvider(paymentMethod);
    if (!paymentProvider.isConfigured()) {
      return NextResponse.json(
        {
          error: `${paymentProvider.displayName} is not configured in this environment. Please choose Cash on Harvest Delivery.`,
        },
        { status: 400 }
      );
    }

    // Read active cart items from authoritative DB records
    const cart = await prisma.cart.findUnique({
      where: { customerId: customer.id },
      include: {
        items: {
          where: { savedForLater: false },
          include: {
            variant: true,
            product: {
              include: {
                inventory: true,
                farm: {
                  include: {
                    farmer: { include: { user: { select: { id: true, name: true } } } },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      return NextResponse.json({ error: "Your harvest basket is empty" }, { status: 400 });
    }

    // Fetch commission setting & moderation rule
    const commissionSetting = await prisma.systemSetting.findUnique({
      where: { key: "commission_settings" },
    });
    const defaultCommissionPercent =
      Number((commissionSetting?.value as { defaultCommissionPercent?: number } | null)?.defaultCommissionPercent) || 15;

    const taxSetting = await prisma.systemSetting.findUnique({ where: { key: "tax_settings" } });
    const taxObj = (taxSetting?.value as { taxEnabled?: boolean; defaultTaxRatePercent?: number } | null) || {};
    const taxRatePercent = taxObj.taxEnabled ? Number(taxObj.defaultTaxRatePercent || 0) : 0;

    // Group items by Farm & verify farm approval & inventory
    const groupedByFarm = new Map<string, typeof cart.items>();
    for (const item of cart.items) {
      const { product } = item;
      if (product.deletedAt || product.status !== "ACTIVE") {
        return NextResponse.json(
          { error: `${product.name} is no longer available` },
          { status: 400 }
        );
      }
      if (!product.farm.isActive || (!product.farm.isVerified && !product.farm.farmer.allowUnapprovedSell)) {
        return NextResponse.json(
          { error: `Farm "${product.farm.name}" is not approved for sales` },
          { status: 400 }
        );
      }
      const stockQty = item.variant ? item.variant.stockQty : product.inventory?.stockQuantity ?? 0;
      const reservedQty = item.variant ? 0 : product.inventory?.reservedQuantity ?? 0;
      const invCheck = validateInventoryAvailability({
        stockQuantity: stockQty,
        reservedQuantity: reservedQty,
        requestedQuantity: item.quantity,
        minOrderQty: product.minOrderQty,
        maxOrderQty: product.maxOrderQty,
      });
      if (!invCheck.valid) {
        return NextResponse.json(
          { error: `${product.name}: ${invCheck.reason}` },
          { status: 400 }
        );
      }

      const list = groupedByFarm.get(product.farmId) ?? [];
      list.push(item);
      groupedByFarm.set(product.farmId, list);
    }

    // Server-side coupon validation
    let couponRecord: Awaited<ReturnType<typeof prisma.coupon.findUnique>> = null;
    if (data.couponCode && data.couponCode.trim().length > 0) {
      const normalized = data.couponCode.toUpperCase().trim();
      couponRecord = await prisma.coupon.findUnique({ where: { code: normalized } });
      if (!couponRecord || !couponRecord.isActive) {
        return NextResponse.json({ error: "Coupon code is invalid or inactive" }, { status: 400 });
      }
      const now = new Date();
      if ((couponRecord.startsAt && couponRecord.startsAt > now) || (couponRecord.expiresAt && couponRecord.expiresAt < now)) {
        return NextResponse.json({ error: "Coupon code has expired" }, { status: 400 });
      }
      if (couponRecord.usageLimit && couponRecord.usedCount >= couponRecord.usageLimit) {
        return NextResponse.json({ error: "Coupon usage limit reached" }, { status: 400 });
      }
      const usedByCustomer = await prisma.couponUsage.count({
        where: { couponId: couponRecord.id, customerId: customer.id },
      });
      if (usedByCustomer >= couponRecord.perCustomerLimit) {
        return NextResponse.json({ error: "Coupon per-customer limit reached" }, { status: 400 });
      }
    }

    const groupsInput = Array.from(groupedByFarm.entries()).map(([farmId, items]) => {
      const farm = items[0].product.farm;
      const rate = farm.farmer.commissionRateOverride
        ? Number(farm.farmer.commissionRateOverride)
        : defaultCommissionPercent;

      const baseFee = Number(farm.baseDeliveryFee);
      const chosenSlot = data.vendorSlots?.[farmId];
      const selectedSlotFee =
        chosenSlot?.slotType === "ECO_BATCH" ? Math.max(30, baseFee - 20) : baseFee;

      return {
        farmId,
        commissionRate: rate,
        baseDeliveryFee: baseFee,
        freeDeliveryThreshold: Number(farm.freeDeliveryMinOrder),
        selectedSlotFee,
        items: items.map((i) => ({
          unitPrice: i.variant ? Number(i.variant.price) : Number(i.product.price),
          quantity: i.quantity,
        })),
      };
    });

    const summary = calculateMultiVendorOrderTotals({
      groups: groupsInput,
      coupon: couponRecord
        ? {
            discountType: couponRecord.discountType,
            discountValue: Number(couponRecord.discountValue),
            minPurchaseAmount: Number(couponRecord.minPurchaseAmount),
            maxDiscountAmount: couponRecord.maxDiscountAmount ? Number(couponRecord.maxDiscountAmount) : null,
          }
        : null,
      taxRatePercent,
      ecoDepositAmount: data.ecoDepositIncluded ? 50 : 0,
      tipAmount: data.tipAmount,
    });

    const orderNumber = generateReference("FF");
    const otpCode = Math.floor(1000 + Math.random() * 9000).toString();

    const createdOrder = await prisma.$transaction(async (tx) => {
      // 1. Atomically deduct inventory (prevents overselling under concurrent requests!)
      for (const item of cart.items) {
        if (item.variantId) {
          const updatedVariant = await tx.productVariant.updateMany({
            where: { id: item.variantId, stockQty: { gte: item.quantity } },
            data: { stockQty: { decrement: item.quantity } },
          });
          if (updatedVariant.count === 0) {
            throw new Error(`Insufficient stock for ${item.product.name} (${item.variant?.name})`);
          }
        }

        const inv = item.product.inventory;
        if (inv) {
          const updatedInv = await tx.inventory.updateMany({
            where: {
              productId: item.productId,
              stockQuantity: { gte: item.quantity },
            },
            data: { stockQuantity: { decrement: item.quantity } },
          });
          if (updatedInv.count === 0) {
            throw new Error(`Insufficient stock for ${item.product.name}`);
          }

          await tx.inventoryMovement.create({
            data: {
              inventoryId: inv.id,
              type: InventoryMovementType.ORDER_DEDUCTION,
              quantityDelta: -item.quantity,
              previousQty: inv.stockQuantity,
              newQty: inv.stockQuantity - item.quantity,
              reason: `Order ${orderNumber}`,
              referenceId: orderNumber,
              actorId: user.id,
            },
          });
        }

        await tx.product.update({
          where: { id: item.productId },
          data: { totalSold: { increment: item.quantity } },
        });
      }

      // 2. Create Parent Order
      const order = await tx.order.create({
        data: {
          orderNumber,
          idempotencyKey: data.idempotencyKey,
          customerId: customer.id,
          addressId: address.id,
          shippingAddressSnapshot: {
            recipientName: address.recipientName,
            phone: address.phone,
            street: address.street,
            area: address.area,
            city: address.city,
            district: address.district,
            postalCode: address.postalCode,
          },
          couponId: couponRecord?.id ?? null,
          couponCode: couponRecord && summary.discountAmount > 0 ? couponRecord.code : null,
          currency: "BDT",
          subtotalAmount: summary.subtotalAmount,
          deliveryFeeTotal: summary.deliveryFeeTotal,
          discountAmount: summary.discountAmount,
          taxAmount: summary.taxAmount,
          ecoDepositAmount: summary.ecoDepositAmount,
          tipAmount: summary.tipAmount,
          grandTotal: summary.grandTotal,
          paymentMethod,
          paymentStatus: PaymentStatus.PENDING,
          orderStatus: OrderStatus.ORDER_PLACED,
          contactlessOtpEnabled: data.contactlessOtpEnabled,
          deliveryOtpCode: otpCode,
          deliveryInstructions: data.deliveryInstructions || address.deliveryInstructions || null,
        },
      });

      // 3. Create Seller Suborders, Order Items, Commissions & Delivery Records
      let idx = 1;
      for (const [farmId, items] of groupedByFarm.entries()) {
        const split = summary.vendorSplits.find((v) => v.farmId === farmId)!;
        const farm = items[0].product.farm;
        const slotCfg = data.vendorSlots?.[farmId];
        const subOrderNumber = `${orderNumber}-${idx++}`;

        const sellerOrder = await tx.sellerOrder.create({
          data: {
            subOrderNumber,
            orderId: order.id,
            farmId,
            farmerId: farm.farmerId,
            subtotalAmount: split.subtotal,
            deliveryFee: split.deliveryFee,
            discountAllocated: split.discountAllocated,
            commissionRate: split.commissionRate,
            commissionAmount: split.commissionAmount,
            farmerNetAmount: split.farmerNetAmount,
            fulfillmentStatus: OrderStatus.ORDER_PLACED,
            deliverySlotLabel: slotCfg?.slotLabel || "Next Morning Dawn Dispatch",
            deliveryWindow: slotCfg?.window || "08:30 AM - 11:30 AM",
            customerNote: slotCfg?.note || items.find((i) => i.farmNote)?.farmNote || null,
            items: {
              create: items.map((item) => {
                const unitPrice = item.variant ? Number(item.variant.price) : Number(item.product.price);
                return {
                  productId: item.productId,
                  variantId: item.variantId,
                  productName: item.product.name,
                  unitLabel: item.variant ? item.variant.unitLabel : item.product.unitWeightLabel,
                  unitPrice,
                  quantity: item.quantity,
                  lineTotal: calculateLineTotal(unitPrice, item.quantity),
                  harvestStamp: item.product.harvestTimeLabel,
                };
              }),
            },
          },
        });

        await tx.commission.create({
          data: {
            sellerOrderId: sellerOrder.id,
            farmerId: farm.farmerId,
            grossAmount: Math.max(0, split.subtotal - split.discountAllocated),
            commissionRate: split.commissionRate,
            commissionAmount: split.commissionAmount,
            netFarmerAmount: split.farmerNetAmount,
            status: CommissionStatus.PENDING,
          },
        });

        await tx.farmer.update({
          where: { id: farm.farmerId },
          data: { pendingBalance: { increment: split.farmerNetAmount } },
        });

        await tx.delivery.create({
          data: {
            sellerOrderId: sellerOrder.id,
            trackingCode: generateReference("TRK"),
            courierProvider: "FarmFresh Cold Fleet",
            status: DeliveryStatus.PENDING_DISPATCH,
            events: {
              create: {
                status: DeliveryStatus.PENDING_DISPATCH,
                title: "Order Received at Farm Gate",
                description: `${farm.name} queued for fresh harvest cutting`,
                location: `${farm.district} Cold Hub`,
              },
            },
          },
        });
      }

      // 4. Initialize Payment via Payment Provider
      const paymentInit = await paymentProvider.initiatePayment({
        orderId: order.id,
        orderNumber: order.orderNumber,
        amount: summary.grandTotal,
        currency: "BDT",
        customerName: address.recipientName,
        customerPhone: address.phone,
        customerEmail: user.email,
        idempotencyKey: data.idempotencyKey,
      });

      if (!paymentInit.success) {
        throw new Error(paymentInit.message);
      }

      await tx.payment.create({
        data: {
          orderId: order.id,
          method: paymentMethod,
          provider: paymentInit.provider,
          status: paymentInit.status,
          amount: summary.grandTotal,
          currency: "BDT",
          providerReference: paymentInit.providerReference,
          idempotencyKey: data.idempotencyKey,
          transactions: {
            create: {
              eventType: "PAYMENT_INITIATED",
              status: paymentInit.status,
              amount: summary.grandTotal,
              gatewayTxId: paymentInit.providerReference,
              verifiedSignature: true,
            },
          },
        },
      });

      // 5. Record Coupon Usage
      if (couponRecord && summary.discountAmount > 0) {
        await tx.couponUsage.create({
          data: {
            couponId: couponRecord.id,
            customerId: customer.id,
            orderId: order.id,
            discountApplied: summary.discountAmount,
          },
        });
        await tx.coupon.update({
          where: { id: couponRecord.id },
          data: { usedCount: { increment: 1 } },
        });
      }

      // 6. Clear active cart items
      await tx.cartItem.deleteMany({
        where: { cartId: cart.id, savedForLater: false },
      });

      return order;
    });

    // Notify Customer & Farmers outside transaction
    await createNotification({
      userId: user.id,
      category: NotificationCategory.ORDER,
      title: `Order #${createdOrder.orderNumber} Placed`,
      message: `Your harvest order across ${groupedByFarm.size} farm(s) is confirmed for fresh cutting.`,
      linkUrl: `/orders/${createdOrder.orderNumber}`,
    });

    for (const [, items] of groupedByFarm.entries()) {
      const farmerUserId = items[0].product.farm.farmer.user.id;
      await createNotification({
        userId: farmerUserId,
        category: NotificationCategory.ORDER,
        title: `New Farm Order #${createdOrder.orderNumber}`,
        message: `${items.length} fresh produce item(s) ordered from ${items[0].product.farm.name}.`,
        linkUrl: "/farmer?tab=orders",
      });
    }

    return NextResponse.json(
      {
        orderNumber: createdOrder.orderNumber,
        orderId: createdOrder.id,
        grandTotal: Number(createdOrder.grandTotal),
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Checkout failed";
    console.error("Checkout error:", err);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
