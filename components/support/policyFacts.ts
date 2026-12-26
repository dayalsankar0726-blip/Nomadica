// components/support/policyFacts.ts
// Policy sentences built from the shop rules saved in Website details (/admin/website-details),
// so every support page says the same thing. Server: `policyFacts((await getSiteInfo()).policy)`.
// Client components: `policyFacts(useSiteSettings().policy)`.
import type { PolicyInfo } from "@/lib/settings/site-settings";
import { formatINR } from "@/lib/pricing";

/** Date shown as "Last updated" on support pages that use the built-in text. */
export const POLICY_LAST_UPDATED = "14 November 2026";

export function policyFacts(policy: PolicyInfo) {
  const FEE = formatINR(policy.shippingFee);
  const FREE_FROM = formatINR(policy.freeShippingThreshold);
  /** Nobody pays shipping: no fee, or free from ₹0. */
  const FREE_ALWAYS = policy.shippingFee === 0 || policy.freeShippingThreshold === 0;
  const RETURNS_ON = policy.returnDays > 0;
  const days = (n: number) => `${n} day${n === 1 ? "" : "s"}`;
  const hours = `${policy.damageReportHours} hour${policy.damageReportHours === 1 ? "" : "s"}`;
  const DAMAGE_SHORT = `Damaged or wrong items must be reported within ${hours} of delivery.`;
  return {
    FREE_ALWAYS,
    RETURNS_ON,
    /** How long customers have to ask for a return (damaged items only when returns are off). */
    REQUEST_WITHIN: RETURNS_ON ? days(policy.returnDays) : hours,
    /** One line for product, bag and footer. */
    FREE_SHIPPING_SHORT: FREE_ALWAYS ? "Free shipping on every order" : `Free shipping on orders of ${FREE_FROM} or more`,
    SHIPPING_SHORT: FREE_ALWAYS ? "Free shipping on every order." : `Free shipping on orders of ${FREE_FROM} or more; ${FEE} below that.`,
    RETURNS_SHORT: RETURNS_ON ? `Returns are accepted within ${days(policy.returnDays)} of delivery.` : "Returns are accepted only for damaged or wrong items.",
    DAMAGE_SHORT,
    FEE,
    FREE_FROM,
    SHIPPING_FEE_TEXT: FREE_ALWAYS ? "Shipping is free on every order." : `Shipping is ${FEE} on orders below ${FREE_FROM}, and free on orders of ${FREE_FROM} or more.`,
    DELIVERY_TIME_TEXT: `We pack orders within ${policy.processingDays} business days. Once dispatched, delivery takes ${policy.deliveryDays} business days.`,
    INDIA_ONLY_TEXT: "We currently ship within India only.",
    RETURN_WINDOW_TEXT: RETURNS_ON ? `You can request a return within ${days(policy.returnDays)} of delivery.` : "We accept returns only for damaged, defective or wrong items.",
    DAMAGE_TEXT: `If an item arrives damaged or you receive the wrong item, tell us within ${hours} of delivery, with photos.`,
    REFUND_TEXT: `Approved refunds are processed within ${policy.refundDays} business days to your original payment method. Your bank may take an additional 5–10 business days to show the credit.`,
    CANCEL_TEXT: `You can cancel an order yourself from My Orders until it is packed. Prepaid orders are refunded in full automatically, within ${policy.refundDays} business days. Once an order is packed or dispatched it can no longer be cancelled; you can request a return after delivery instead.${policy.cod ? " The same applies to cash on delivery orders." : ""}`,
    CHANGE_TEXT: "Until your order is packed, you can also lower the quantity of an item or remove an item from My Orders.",
    PAYMENT_METHODS_TEXT: `UPI, credit and debit cards, net banking and wallets (processed securely by Razorpay)${policy.cod ? ", and cash on delivery" : ""}.`,
  };
}

export type PolicyFacts = ReturnType<typeof policyFacts>;
