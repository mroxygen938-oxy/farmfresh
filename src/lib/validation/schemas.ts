import { z } from "zod";

export const signInSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const signUpSchema = z.object({
  name: z.string().min(2, "Full name must be at least 2 characters").max(100),
  email: z.string().email("Enter a valid email address"),
  phone: z.string().min(8, "Enter a valid phone number").max(20).optional().or(z.literal("")),
  password: z.string().min(8, "Password must be at least 8 characters"),
  preferredDeliveryZone: z.string().optional(),
  role: z.enum(["CUSTOMER", "FARMER"]).default("CUSTOMER"),
});

export const farmerRegistrationSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().min(8).max(20),
  password: z.string().min(8).optional(),
  farmName: z.string().min(3, "Farm name is required").max(120),
  farmAddress: z.string().min(5, "Farm address is required"),
  district: z.string().min(2, "District is required"),
  city: z.string().min(2, "City is required"),
  description: z.string().min(20, "Describe your farm and practices (min 20 characters)"),
  farmingMethods: z.array(z.string()).min(1, "Select at least one farming method"),
  produceCategories: z.array(z.string()).min(1, "Select at least one category"),
  payoutMethod: z.enum(["BKASH", "NAGAD", "ROCKET", "BANK_TRANSFER"]).default("BKASH"),
  payoutAccountName: z.string().min(2),
  payoutAccountNumber: z.string().min(6),
});

export const addressSchema = z.object({
  id: z.string().optional(),
  label: z.string().min(1).max(40).default("Home"),
  recipientName: z.string().min(2).max(100),
  phone: z.string().min(8).max(20),
  district: z.string().min(2),
  city: z.string().min(2),
  area: z.string().min(2),
  street: z.string().min(3),
  postalCode: z.string().optional(),
  deliveryInstructions: z.string().max(400).optional(),
  deliveryAreaId: z.string().optional(),
  isDefault: z.boolean().default(false),
});

export const productSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(3, "Product name is required").max(150),
  categoryId: z.string().min(1, "Category is required"),
  shortDescription: z.string().max(240).optional(),
  description: z.string().min(10, "Description must be at least 10 characters"),
  price: z.coerce.number().positive("Price must be greater than 0"),
  compareAtPrice: z.coerce.number().nonnegative().optional().nullable(),
  unit: z.string().min(1).max(30).default("kg"),
  unitWeightLabel: z.string().min(1).max(60).default("1 kg pack"),
  stockQuantity: z.coerce.number().int().min(0).default(0),
  lowStockThreshold: z.coerce.number().int().min(0).default(10),
  minOrderQty: z.coerce.number().int().min(1).default(1),
  maxOrderQty: z.coerce.number().int().min(1).default(20),
  isOrganic: z.boolean().default(true),
  isSeasonal: z.boolean().default(false),
  harvestWindow: z.enum(["HARVESTED_TODAY", "HARVESTED_YESTERDAY", "PRE_ORDER", "YEAR_ROUND"]).default("HARVESTED_TODAY"),
  harvestTimeLabel: z.string().optional(),
  brixIndex: z.coerce.number().min(0).max(100).optional().nullable(),
  storageInstructions: z.string().optional(),
  culinaryNotes: z.string().optional(),
  imageUrl: z.string().optional(),
  status: z.enum(["DRAFT", "ACTIVE", "INACTIVE"]).default("ACTIVE"),
});

export const inventoryAdjustSchema = z.object({
  productId: z.string().min(1),
  type: z.enum(["RESTOCK", "MANUAL_ADJUSTMENT", "SPOILAGE_WRITE_OFF"]),
  quantityDelta: z.coerce.number().int().refine((n) => n !== 0, "Adjustment cannot be zero"),
  reason: z.string().min(2).max(200),
});

export const cartAddSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().optional().nullable(),
  quantity: z.coerce.number().int().min(1).max(50).default(1),
});

export const checkoutSchema = z.object({
  idempotencyKey: z.string().min(8),
  addressId: z.string().min(1, "Select or create a delivery address"),
  paymentMethod: z.enum(["CASH_ON_DELIVERY", "BKASH", "NAGAD", "ROCKET", "CARD"]).default("CASH_ON_DELIVERY"),
  couponCode: z.string().optional().nullable(),
  contactlessOtpEnabled: z.boolean().default(true),
  deliveryInstructions: z.string().max(500).optional(),
  ecoDepositIncluded: z.boolean().default(false),
  tipAmount: z.coerce.number().min(0).max(5000).default(0),
  vendorSlots: z.record(
    z.string(),
    z.object({
      slotType: z.enum(["EXPRESS", "ECO_BATCH", "MORNING"]).optional(),
      slotLabel: z.string(),
      window: z.string().optional(),
      note: z.string().max(300).optional(),
    })
  ).optional(),
});

export const reviewSchema = z.object({
  productId: z.string().min(1),
  orderId: z.string().optional(),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().max(120).optional(),
  comment: z.string().min(5, "Write at least 5 characters").max(1500),
});

export const payoutRequestSchema = z.object({
  amount: z.coerce.number().positive("Payout amount must be greater than zero"),
  method: z.enum(["BKASH", "NAGAD", "ROCKET", "BANK_TRANSFER"]),
  accountNumber: z.string().min(5, "Account number is required"),
  accountName: z.string().min(2, "Account holder name is required"),
  farmerNotes: z.string().max(300).optional(),
});

export const couponSchema = z.object({
  id: z.string().optional(),
  code: z.string().min(3).max(32).transform((v) => v.toUpperCase().trim()),
  title: z.string().min(3).max(100),
  description: z.string().max(250).optional(),
  discountType: z.enum(["PERCENTAGE", "FIXED_AMOUNT"]),
  discountValue: z.coerce.number().positive(),
  minPurchaseAmount: z.coerce.number().min(0).default(0),
  maxDiscountAmount: z.coerce.number().positive().optional().nullable(),
  usageLimit: z.coerce.number().int().positive().optional().nullable(),
  isActive: z.boolean().default(true),
  expiresAt: z.string().optional().nullable(),
});

export const contactSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().optional(),
  topic: z.string().min(2).max(100),
  message: z.string().min(10).max(2000),
});
