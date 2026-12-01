/**
 * Deterministic decimal-safe financial and inventory calculation utilities.
 * All currency math is scaled to integer paisa/cents (x 100) to avoid IEEE 754 drift.
 */

export function toCents(amount: number | string): number {
  const num = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(num)) {
    throw new Error(`Invalid monetary value: ${amount}`);
  }
  return Math.round(num * 100);
}

export function fromCents(cents: number): number {
  return Number((cents / 100).toFixed(2));
}

export function calculateLineTotal(unitPrice: number, quantity: number): number {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new Error("Quantity must be a positive integer");
  }
  if (unitPrice < 0) {
    throw new Error("Unit price cannot be negative");
  }
  return fromCents(toCents(unitPrice) * quantity);
}

export interface CouponCalculationInput {
  subtotal: number;
  discountType: "PERCENTAGE" | "FIXED_AMOUNT";
  discountValue: number;
  minPurchaseAmount?: number;
  maxDiscountAmount?: number | null;
}

export interface CouponCalculationResult {
  eligible: boolean;
  reason?: string;
  discountAmount: number;
}

export function calculateCouponDiscount(
  input: CouponCalculationInput
): CouponCalculationResult {
  const subtotalCents = toCents(input.subtotal);
  const minPurchaseCents = toCents(input.minPurchaseAmount ?? 0);

  if (subtotalCents <= 0) {
    return { eligible: false, reason: "Cart subtotal must be greater than zero", discountAmount: 0 };
  }

  if (subtotalCents < minPurchaseCents) {
    return {
      eligible: false,
      reason: `Minimum purchase of ৳ ${fromCents(minPurchaseCents)} required`,
      discountAmount: 0,
    };
  }

  let discountCents = 0;
  if (input.discountType === "PERCENTAGE") {
    discountCents = Math.round((subtotalCents * input.discountValue) / 100);
  } else {
    discountCents = toCents(input.discountValue);
  }

  if (input.maxDiscountAmount != null) {
    const maxCents = toCents(input.maxDiscountAmount);
    if (discountCents > maxCents) {
      discountCents = maxCents;
    }
  }

  if (discountCents > subtotalCents) {
    discountCents = subtotalCents;
  }

  return {
    eligible: true,
    discountAmount: fromCents(discountCents),
  };
}

export interface CommissionSplitResult {
  grossAmount: number;
  commissionRate: number;
  commissionAmount: number;
  farmerNetAmount: number;
}

export function calculateCommissionSplit(
  grossAmount: number,
  commissionRatePercent = 15
): CommissionSplitResult {
  if (grossAmount < 0) {
    throw new Error("Gross amount cannot be negative");
  }
  if (commissionRatePercent < 0 || commissionRatePercent > 100) {
    throw new Error("Commission rate must be between 0 and 100");
  }
  const grossCents = toCents(grossAmount);
  const commissionCents = Math.round((grossCents * commissionRatePercent) / 100);
  const farmerNetCents = grossCents - commissionCents;

  return {
    grossAmount: fromCents(grossCents),
    commissionRate: commissionRatePercent,
    commissionAmount: fromCents(commissionCents),
    farmerNetAmount: fromCents(farmerNetCents),
  };
}

export function calculateVendorDeliveryFee(
  farmSubtotal: number,
  baseFee: number,
  freeThreshold: number,
  overrideSlotFee?: number | null
): number {
  if (freeThreshold > 0 && toCents(farmSubtotal) >= toCents(freeThreshold)) {
    return 0;
  }
  const fee = overrideSlotFee != null ? overrideSlotFee : baseFee;
  return fromCents(Math.max(0, toCents(fee)));
}

export interface VendorCartGroupInput {
  farmId: string;
  commissionRate: number;
  baseDeliveryFee: number;
  freeDeliveryThreshold: number;
  selectedSlotFee?: number | null;
  items: {
    unitPrice: number;
    quantity: number;
  }[];
}

export interface VendorSplitSummary {
  farmId: string;
  subtotal: number;
  deliveryFee: number;
  discountAllocated: number;
  commissionRate: number;
  commissionAmount: number;
  farmerNetAmount: number;
}

export interface MultiVendorCheckoutSummary {
  subtotalAmount: number;
  deliveryFeeTotal: number;
  discountAmount: number;
  taxAmount: number;
  ecoDepositAmount: number;
  tipAmount: number;
  grandTotal: number;
  vendorSplits: VendorSplitSummary[];
}

export function calculateMultiVendorOrderTotals(params: {
  groups: VendorCartGroupInput[];
  coupon?: Omit<CouponCalculationInput, "subtotal"> | null;
  taxRatePercent?: number;
  ecoDepositAmount?: number;
  tipAmount?: number;
}): MultiVendorCheckoutSummary {
  const rawSubtotals = params.groups.map((group) => {
    const groupCents = group.items.reduce(
      (sum, item) => sum + toCents(item.unitPrice) * item.quantity,
      0
    );
    return { group, cents: groupCents };
  });

  const totalSubtotalCents = rawSubtotals.reduce((sum, g) => sum + g.cents, 0);
  const subtotalAmount = fromCents(totalSubtotalCents);

  let discountCents = 0;
  if (params.coupon && totalSubtotalCents > 0) {
    const res = calculateCouponDiscount({
      subtotal: subtotalAmount,
      ...params.coupon,
    });
    if (res.eligible) {
      discountCents = toCents(res.discountAmount);
    }
  }

  let allocatedDiscountSoFar = 0;
  const vendorSplits: VendorSplitSummary[] = rawSubtotals.map((entry, idx) => {
    const isLast = idx === rawSubtotals.length - 1;
    let shareDiscountCents = 0;
    if (discountCents > 0 && totalSubtotalCents > 0) {
      if (isLast) {
        shareDiscountCents = discountCents - allocatedDiscountSoFar;
      } else {
        shareDiscountCents = Math.round((discountCents * entry.cents) / totalSubtotalCents);
        allocatedDiscountSoFar += shareDiscountCents;
      }
    }

    const groupSubtotal = fromCents(entry.cents);
    const deliveryFee = calculateVendorDeliveryFee(
      groupSubtotal,
      entry.group.baseDeliveryFee,
      entry.group.freeDeliveryThreshold,
      entry.group.selectedSlotFee
    );

    const netGrossForCommission = fromCents(Math.max(0, entry.cents - shareDiscountCents));
    const commission = calculateCommissionSplit(
      netGrossForCommission,
      entry.group.commissionRate
    );

    return {
      farmId: entry.group.farmId,
      subtotal: groupSubtotal,
      deliveryFee,
      discountAllocated: fromCents(shareDiscountCents),
      commissionRate: commission.commissionRate,
      commissionAmount: commission.commissionAmount,
      farmerNetAmount: commission.farmerNetAmount,
    };
  });

  const deliveryFeeTotalCents = vendorSplits.reduce(
    (sum, s) => sum + toCents(s.deliveryFee),
    0
  );
  const taxableCents = Math.max(0, totalSubtotalCents - discountCents);
  const taxRate = params.taxRatePercent ?? 0;
  const taxCents = Math.round((taxableCents * taxRate) / 100);
  const ecoDepositCents = toCents(params.ecoDepositAmount ?? 0);
  const tipCents = toCents(params.tipAmount ?? 0);

  const grandTotalCents =
    taxableCents + deliveryFeeTotalCents + taxCents + ecoDepositCents + tipCents;

  return {
    subtotalAmount,
    deliveryFeeTotal: fromCents(deliveryFeeTotalCents),
    discountAmount: fromCents(discountCents),
    taxAmount: fromCents(taxCents),
    ecoDepositAmount: fromCents(ecoDepositCents),
    tipAmount: fromCents(tipCents),
    grandTotal: fromCents(grandTotalCents),
    vendorSplits,
  };
}

export function validateInventoryAvailability(params: {
  stockQuantity: number;
  reservedQuantity?: number;
  requestedQuantity: number;
  minOrderQty?: number;
  maxOrderQty?: number;
}): { valid: boolean; available: number; reason?: string } {
  const available = Math.max(0, params.stockQuantity - (params.reservedQuantity ?? 0));
  if (params.requestedQuantity <= 0 || !Number.isInteger(params.requestedQuantity)) {
    return { valid: false, available, reason: "Quantity must be at least 1" };
  }
  if (params.minOrderQty && params.requestedQuantity < params.minOrderQty) {
    return {
      valid: false,
      available,
      reason: `Minimum order quantity is ${params.minOrderQty}`,
    };
  }
  if (params.maxOrderQty && params.requestedQuantity > params.maxOrderQty) {
    return {
      valid: false,
      available,
      reason: `Maximum order quantity is ${params.maxOrderQty}`,
    };
  }
  if (params.requestedQuantity > available) {
    return {
      valid: false,
      available,
      reason: available === 0 ? "Out of stock" : `Only ${available} units remaining`,
    };
  }
  return { valid: true, available };
}
