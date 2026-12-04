/**
 * # Private payment result route, reached by Razorpay callback or hosted return.
 * Query values select references only; PaymentResult reads the authenticated
 * verified receipt endpoint. Development preview is fictional and server-gated.
 * No provider signature, customer data, charge, or credit grant executes here.
 */
import PaymentResult from "./PaymentResult";
// # Share one fixed fictional fixture with the development-only PDF download.
import { paymentPreviewReceipt } from "@/app/lib/server/paymentPreview";
export const metadata = {
  title: "Your payment | Flawdits",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export const dynamic = "force-dynamic";

/** Resolve SDK/legacy return selectors, with an explicit development-only preview. */
export default async function PaymentSuccessPage({ searchParams }) {
  const query = await searchParams;
  const single = (value) => (typeof value === "string" ? value : "");
  if (process.env.NODE_ENV === "development" && single(query.preview) === "1") {
    return (
      <PaymentResult
        kind="subscriptions"
        reference="sub_PREVIEW_ONLY"
        paymentId=""
        previewReceipt={paymentPreviewReceipt()}
      />
    );
  }
  const kind =
    single(query.kind) ||
    (query.sub_id ? "subscriptions" : query.order_id ? "orders" : "");
  return (
    <PaymentResult
      kind={kind}
      reference={
        single(query.id) || single(query.sub_id) || single(query.order_id)
      }
      paymentId={single(query.paymentId)}
    />
  );
}
