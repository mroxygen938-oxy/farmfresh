import { PaymentMethod, PaymentStatus } from "@prisma/client";
import crypto from "crypto";

export interface PaymentInitRequest {
  orderId: string;
  orderNumber: string;
  amount: number;
  currency: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  idempotencyKey: string;
}

export interface PaymentInitResult {
  success: boolean;
  provider: string;
  status: PaymentStatus;
  providerReference?: string;
  redirectUrl?: string;
  message: string;
}

export interface PaymentGatewayProvider {
  id: string;
  method: PaymentMethod;
  displayName: string;
  isConfigured(): boolean;
  initiatePayment(req: PaymentInitRequest): Promise<PaymentInitResult>;
  verifyCallback(payload: Record<string, unknown>, signature?: string): Promise<{
    verified: boolean;
    status: PaymentStatus;
    gatewayTxId?: string;
  }>;
}

class CashOnDeliveryProvider implements PaymentGatewayProvider {
  id = "cod";
  method = PaymentMethod.CASH_ON_DELIVERY;
  displayName = "Cash on Harvest Delivery";

  isConfigured() {
    return process.env.PAYMENT_COD_ENABLED !== "false";
  }

  async initiatePayment(req: PaymentInitRequest): Promise<PaymentInitResult> {
    return {
      success: true,
      provider: this.id,
      status: PaymentStatus.PENDING,
      providerReference: `COD-${req.orderNumber}`,
      message: "Cash on Delivery confirmed. Pay courier upon fresh harvest inspection.",
    };
  }

  async verifyCallback() {
    return { verified: true, status: PaymentStatus.PAID };
  }
}

class ConfiguredGatewayAdapter implements PaymentGatewayProvider {
  constructor(
    public id: string,
    public method: PaymentMethod,
    public displayName: string,
    private enabledEnvKey: string,
    private credentialEnvKeys: string[]
  ) {}

  isConfigured(): boolean {
    if (process.env[this.enabledEnvKey] !== "true") {
      return false;
    }
    return this.credentialEnvKeys.every((key) => Boolean(process.env[key]));
  }

  async initiatePayment(): Promise<PaymentInitResult> {
    if (!this.isConfigured()) {
      return {
        success: false,
        provider: this.id,
        status: PaymentStatus.FAILED,
        message: `${this.displayName} gateway is not configured in this environment. Please use Cash on Delivery.`,
      };
    }
    throw new Error(`${this.displayName} live API integration requires active merchant credentials.`);
  }

  async verifyCallback(payload: Record<string, unknown>, signature?: string) {
    if (!this.isConfigured() || !signature) {
      return { verified: false, status: PaymentStatus.FAILED };
    }
    const secret = process.env[this.credentialEnvKeys[1]] || "";
    const expected = crypto
      .createHmac("sha256", secret)
      .update(JSON.stringify(payload))
      .digest("hex");

    const verified = crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expected)
    );
    return {
      verified,
      status: verified ? PaymentStatus.PAID : PaymentStatus.FAILED,
      gatewayTxId: typeof payload.trxID === "string" ? payload.trxID : undefined,
    };
  }
}

const providers: Record<PaymentMethod, PaymentGatewayProvider> = {
  [PaymentMethod.CASH_ON_DELIVERY]: new CashOnDeliveryProvider(),
  [PaymentMethod.BKASH]: new ConfiguredGatewayAdapter(
    "bkash",
    PaymentMethod.BKASH,
    "bKash Tokenized Checkout",
    "BKASH_ENABLED",
    ["BKASH_APP_KEY", "BKASH_APP_SECRET", "BKASH_USERNAME", "BKASH_PASSWORD"]
  ),
  [PaymentMethod.NAGAD]: new ConfiguredGatewayAdapter(
    "nagad",
    PaymentMethod.NAGAD,
    "Nagad Direct Payment",
    "NAGAD_ENABLED",
    ["NAGAD_MERCHANT_ID", "NAGAD_PRIVATE_KEY"]
  ),
  [PaymentMethod.ROCKET]: new ConfiguredGatewayAdapter(
    "rocket",
    PaymentMethod.ROCKET,
    "Rocket DBBL Mobile Banking",
    "ROCKET_ENABLED",
    ["SSLCOMMERZ_STORE_ID", "SSLCOMMERZ_STORE_PASSWD"]
  ),
  [PaymentMethod.CARD]: new ConfiguredGatewayAdapter(
    "sslcommerz_card",
    PaymentMethod.CARD,
    "Credit / Debit Card (SSLCommerz)",
    "SSLCOMMERZ_ENABLED",
    ["SSLCOMMERZ_STORE_ID", "SSLCOMMERZ_STORE_PASSWD"]
  ),
};

export function getPaymentProvider(method: PaymentMethod): PaymentGatewayProvider {
  return providers[method];
}

export function getAvailablePaymentMethods() {
  return Object.values(providers).map((p) => ({
    method: p.method,
    id: p.id,
    displayName: p.displayName,
    enabled: p.isConfigured(),
  }));
}
