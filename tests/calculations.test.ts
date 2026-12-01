import { describe, expect, it } from "vitest";
import {
  calculateLineTotal,
  calculateCouponDiscount,
  calculateCommissionSplit,
  calculateVendorDeliveryFee,
  calculateMultiVendorOrderTotals,
  validateInventoryAvailability,
} from "@/lib/calculations";

describe("FarmFresh Financial & Inventory Calculations", () => {
  it("calculates exact line totals without floating-point drift", () => {
    expect(calculateLineTotal(520, 3)).toBe(1560);
    expect(calculateLineTotal(19.99, 3)).toBe(59.97);
  });

  it("calculates percentage and fixed coupons respecting min purchase and max cap", () => {
    const tooSmall = calculateCouponDiscount({
      subtotal: 400,
      discountType: "PERCENTAGE",
      discountValue: 10,
      minPurchaseAmount: 500,
    });
    expect(tooSmall.eligible).toBe(false);
    expect(tooSmall.discountAmount).toBe(0);

    const capped = calculateCouponDiscount({
      subtotal: 4000,
      discountType: "PERCENTAGE",
      discountValue: 15,
      minPurchaseAmount: 500,
      maxDiscountAmount: 300,
    });
    expect(capped.eligible).toBe(true);
    expect(capped.discountAmount).toBe(300);

    const fixed = calculateCouponDiscount({
      subtotal: 850,
      discountType: "FIXED_AMOUNT",
      discountValue: 100,
      minPurchaseAmount: 800,
    });
    expect(fixed.eligible).toBe(true);
    expect(fixed.discountAmount).toBe(100);
  });

  it("calculates exact 85/15 commission splits where net + commission equals gross", () => {
    const split = calculateCommissionSplit(2590, 15);
    expect(split.commissionAmount).toBe(388.5);
    expect(split.farmerNetAmount).toBe(2201.5);
    expect(split.commissionAmount + split.farmerNetAmount).toBe(2590);
  });

  it("applies free delivery threshold per farm", () => {
    expect(calculateVendorDeliveryFee(740, 60, 1000)).toBe(60);
    expect(calculateVendorDeliveryFee(1000, 60, 1000)).toBe(0);
    expect(calculateVendorDeliveryFee(900, 50, 350)).toBe(0);
  });

  it("splits multi-vendor checkout totals proportionally across farms", () => {
    const summary = calculateMultiVendorOrderTotals({
      groups: [
        {
          farmId: "farm-gv",
          commissionRate: 15,
          baseDeliveryFee: 60,
          freeDeliveryThreshold: 1000,
          items: [
            { unitPrice: 520, quantity: 1 },
            { unitPrice: 220, quantity: 1 },
          ],
        },
        {
          farmId: "farm-sh",
          commissionRate: 15,
          baseDeliveryFee: 50,
          freeDeliveryThreshold: 800,
          items: [
            { unitPrice: 380, quantity: 1 },
            { unitPrice: 520, quantity: 1 },
          ],
        },
        {
          farmId: "farm-sa",
          commissionRate: 15,
          baseDeliveryFee: 80,
          freeDeliveryThreshold: 1500,
          items: [{ unitPrice: 950, quantity: 1 }],
        },
      ],
      coupon: {
        discountType: "PERCENTAGE",
        discountValue: 10,
        minPurchaseAmount: 500,
        maxDiscountAmount: 259,
      },
      ecoDepositAmount: 50,
      tipAmount: 50,
    });

    expect(summary.subtotalAmount).toBe(2590);
    expect(summary.discountAmount).toBe(259);
    // GV: 740 (<1000 => 60), SH: 900 (>=800 => 0), SA: 950 (<1500 => 80) => 140
    expect(summary.deliveryFeeTotal).toBe(140);
    expect(summary.grandTotal).toBe(2590 - 259 + 140 + 50 + 50);

    const sumAllocatedDiscounts = summary.vendorSplits.reduce(
      (acc, v) => acc + Math.round(v.discountAllocated * 100),
      0
    );
    expect(sumAllocatedDiscounts).toBe(25900);
  });

  it("validates inventory availability against reserved stock and quantity limits", () => {
    expect(
      validateInventoryAvailability({
        stockQuantity: 10,
        reservedQuantity: 4,
        requestedQuantity: 7,
      }).valid
    ).toBe(false);

    expect(
      validateInventoryAvailability({
        stockQuantity: 10,
        reservedQuantity: 4,
        requestedQuantity: 6,
      }).valid
    ).toBe(true);

    expect(
      validateInventoryAvailability({
        stockQuantity: 10,
        reservedQuantity: 0,
        requestedQuantity: 25,
        maxOrderQty: 20,
      }).valid
    ).toBe(false);
  });
});
