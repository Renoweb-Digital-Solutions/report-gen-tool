/**
 * # Fixed fictional receipt shared by the development page and its PDF download.
 * This server-only fixture never reads a payment/account or creates a charge.
 * Production returns null regardless of browser query values, preventing preview
 * selectors from substituting for live receipt authentication and verification.
 */
import "server-only";

/** Return fresh fictional data only in development; no client-supplied fields are used. */
export function paymentPreviewReceipt() {
  if (process.env.NODE_ENV !== "development") return null;
  return {
    reference: "sub_PREVIEW_ONLY",
    kind: "subscriptions",
    providerReference: "sub_FICTIONAL",
    razorpayPaymentId: "pay_FICTIONAL",
    transactionReference: "pay_FICTIONAL",
    amountPaid: 9999,
    currency: "INR",
    paidAt: "2026-12-04T10:00:00Z",
    planName: "Fictional Flawdits Annual Preview",
    planId: "preview_only",
    billingType: "SUBSCRIPTION",
    intervalType: "YEAR",
    intervals: 1,
    credits: 1200,
    periodStart: "2026-12-04T10:00:00Z",
    periodEnd: "2027-12-04T10:00:00Z",
    membershipStatus: "ACTIVE",
    paymentMethod: "UPI",
    creditDelivery: "not_verified",
  };
}
