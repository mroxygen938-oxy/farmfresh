import { prisma } from "@/lib/db/prisma";
import { getAvailablePaymentMethods } from "@/lib/payments/provider";
import { getDeliveryAreasList } from "@/lib/marketplace/queries";

export async function loadCheckoutPageData(user: { id: string; name: string; phone: string | null }) {
  let customer = await prisma.customer.findUnique({ where: { userId: user.id } });
  if (!customer) {
    customer = await prisma.customer.create({ data: { userId: user.id } });
  }

  const [addresses, deliveryAreas, taxSetting] = await Promise.all([
    prisma.address.findMany({
      where: { customerId: customer.id },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    }),
    getDeliveryAreasList(),
    prisma.systemSetting.findUnique({ where: { key: "tax_settings" } }),
  ]);

  const taxObj =
    (taxSetting?.value as { taxEnabled?: boolean; defaultTaxRatePercent?: number } | null) || {};
  const taxRatePercent = taxObj.taxEnabled ? Number(taxObj.defaultTaxRatePercent || 0) : 0;

  return {
    initialAddresses: addresses,
    deliveryAreas,
    paymentMethods: getAvailablePaymentMethods(),
    taxRatePercent,
    userName: user.name,
    userPhone: user.phone,
  };
}
