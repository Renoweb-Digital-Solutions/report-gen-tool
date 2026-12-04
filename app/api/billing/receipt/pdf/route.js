/**
 * # Account-private PDF receipt download used by PaymentResult.
 * Recheck live ownership/status and positive ledger evidence on every real export;
 * never accept receipt fields from the browser. Development preview uses a fixed
 * server fixture and is labeled fictional. No charge, credit grant or write runs.
 */
import { paymentReceipt } from "@/app/lib/server/paymentReceipt";
import { paymentReceiptPdf } from "@/app/lib/server/paymentReceiptPdf";
import { paymentPreviewReceipt } from "@/app/lib/server/paymentPreview";
import { BillingError } from "@/app/lib/server/payments";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Return a freshly verified PDF attachment; pending/failed purchases cannot export paid receipts. */
export async function GET(request) {
  const headers = {
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow",
  };
  try {
    const preview =
      new URL(request.url).searchParams.get("preview") === "1"
        ? paymentPreviewReceipt()
        : null;
    const result = preview
      ? { status: "success", receipt: preview }
      : await paymentReceipt(request);
    if (result.status !== "success")
      throw new BillingError(
        "A receipt can be downloaded once payment is confirmed.",
        409,
      );
    const bytes = await paymentReceiptPdf(result.receipt, {
      preview: Boolean(preview),
    });
    const reference = result.receipt.reference
      .replace(/[^A-Za-z0-9_-]/g, "")
      .slice(0, 100);
    return new Response(bytes, {
      headers: {
        ...headers,
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="flawdits-${preview ? "preview-" : ""}receipt-${reference}.pdf"`,
      },
    });
  } catch (error) {
    return Response.json(
      {
        detail:
          error instanceof BillingError
            ? error.message
            : "Your receipt PDF could not be created. Please try again.",
      },
      { status: error instanceof BillingError ? error.status : 503, headers },
    );
  }
}
