import { describe, it, expect } from "vitest";
import {
  calculateMultiVendorOrderTotals,
  calculateCommissionSplit,
  calculateCouponDiscount,
  validateInventoryAvailability,
} from "@/lib/calculations";
import { canAccessRoute, isAdminRole, PERMISSIONS } from "@/lib/permissions/rbac";

describe("FarmFresh Multi-Vendor Checkout & Splitting", () => {
  it("splits suborders cleanly across farms with free shipping threshold & proportional coupon allocation", () => {
    const res = calculateMultiVendorOrderTotals({
      groups: [
        {
          farmId: "farm-green-valley",
          commissionRate: 15,
          baseDeliveryFee: 60,
          freeDeliveryThreshold: 1000,
          items: [{ unitPrice: 500, quantity: 2 }], // 1000 -> free delivery unlocked
        },
        {
          farmId: "farm-sundarbans",
          commissionRate: 15,
          baseDeliveryFee: 80,
          freeDeliveryThreshold: 1200,
          items: [{ unitPrice: 500, quantity: 1 }], // 500 -> below 1200 -> fee 80
        },
      ],
      coupon: {
        discountType: "FIXED_AMOUNT",
        discountValue: 150,
        minPurchaseAmount: 800,
      },
      taxRatePercent: 0,
      ecoDepositAmount: 50,
      tipAmount: 30,
    });

    expect(res.subtotalAmount).toBe(1500);
    expect(res.deliveryFeeTotal).toBe(80);
    expect(res.discountAmount).toBe(150);
    expect(res.grandTotal).toBe(1510); // 1500 + 80 - 150 + 50 + 30
    expect(res.vendorSplits).toHaveLength(2);
    expect(res.vendorSplits[0].deliveryFee).toBe(0);
    expect(res.vendorSplits[1].deliveryFee).toBe(80);

    // 85% grower share on subtotal after proportional discount allocation
    const gv = res.vendorSplits[0];
    expect(gv.discountAllocated).toBe(100);
    expect(gv.commissionAmount + gv.farmerNetAmount).toBeCloseTo(gv.subtotal - gv.discountAllocated, 2);
  });

  it("rejects overselling and enforces min/max quantity limits", () => {
    expect(
      validateInventoryAvailability({
        stockQuantity: 10,
        reservedQuantity: 3,
        requestedQuantity: 8,
      })
    ).toMatchObject({ valid: false });

    expect(
      validateInventoryAvailability({
        stockQuantity: 10,
        reservedQuantity: 3,
        requestedQuantity: 7,
        minOrderQty: 1,
        maxOrderQty: 10,
      })
    ).toMatchObject({ valid: true });
  });

  it("caps percentage coupon discounts when maxDiscountAmount is configured", () => {
    const disc = calculateCouponDiscount({
      subtotal: 4000,
      discountType: "PERCENTAGE",
      discountValue: 15,
      minPurchaseAmount: 500,
      maxDiscountAmount: 400,
    });
    expect(disc.eligible).toBe(true);
    expect(disc.discountAmount).toBe(400);
  });

  it("calculates exact 85/15 commission splits", () => {
    const split = calculateCommissionSplit(1000, 15);
    expect(split.commissionAmount).toBe(150);
    expect(split.farmerNetAmount).toBe(850);
  });
});

describe("RBAC Role & Route Guards", () => {
  it("recognizes admin roles and blocks customer/farmer from admin routes", () => {
    expect(isAdminRole("SUPER_ADMIN")).toBe(true);
    expect(isAdminRole("ADMIN")).toBe(true);
    expect(isAdminRole("STAFF")).toBe(true);
    expect(isAdminRole("FARMER")).toBe(false);
    expect(isAdminRole("CUSTOMER")).toBe(false);

    expect(canAccessRoute("CUSTOMER", ["ADMIN", "STAFF"])).toBe(false);
    expect(canAccessRoute("FARMER", ["FARMER", "ADMIN"])).toBe(true);
    expect(PERMISSIONS.APPROVE_FARMERS).toBe("farmers.approve");
  });
});
