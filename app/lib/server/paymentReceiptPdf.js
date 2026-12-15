/**
 * # Printable PDF receipt formatter consumed only by /api/billing/receipt/pdf.
 * The caller supplies either freshly verified safe receipt data or the fixed
 * development fixture. This module has no database, network, payment or credit
 * operations. PDFKit writes vector text and rules; no browser/HTML rendering or
 * external assets are needed. Long references wrap and continue on another page.
 * Amounts are stored currency base units. Missing fields remain "Not recorded";
 * invoice line items, coupon savings, GST and business details use only the
 * verified invoice snapshot; no tax or registration details are invented.
 */
import "server-only";
import { PDFDocument } from "pdfkit";

// ============================================================================
// # STORED FACT FORMATTING
// Currency codes avoid the unsupported rupee glyph in PDF's standard Helvetica.
// UTC timestamps include their timezone explicitly, independent of server locale.
// ============================================================================
/** Format recorded timestamps with a fixed timezone; never use today's date as fallback. */
function timestamp(value) {
  const parsed = value ? new Date(value) : null;
  return parsed && Number.isFinite(parsed.getTime())
    ? new Intl.DateTimeFormat("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "UTC",
      }).format(parsed) + " UTC"
    : "Not recorded";
}

/** Describe the recorded billing type and interval without relabeling annual payments. */
function interval(receipt) {
  if (receipt.billingType === "ONE_TIME") return "One-time payment";
  const unit = { DAY: "day", WEEK: "week", MONTH: "month", YEAR: "year" }[
    receipt.intervalType
  ];
  if (!unit) return "Recurring plan (interval not recorded)";
  return receipt.intervals > 1
    ? `Every ${receipt.intervals} ${unit}s`
    : `Per ${unit}`;
}

/** Bound scalar text and preserve PDF-standard punctuation without rendering HTML. */
function text(value) {
  return typeof value === "string" && value.trim()
    ? value.slice(0, 2000)
    : "Not recorded";
}

// ============================================================================
// # VECTOR RECEIPT LAYOUT AND BUFFER OWNERSHIP
// A4 with clear branded header, payment total, detail rows and safe references.
// Stream chunks stay in request memory and are returned only after end. Errors
// reject the caller without returning partial PDFs or exposing internal details.
// ============================================================================
/** Build a neat, printable receipt; preview always carries an explicit fictional warning. */
export function paymentReceiptPdf(receipt, { preview = false } = {}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 44,
      info: {
        Title: preview
          ? "Flawdits fictional receipt preview"
          : "Flawdits payment receipt",
        Author: "Flawdits by Renoweb",
      },
    });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("error", reject);
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    try {
      const width = doc.page.width - 88;
      const ink = "#17243d",
        muted = "#65718a",
        blue = "#285de0";
      let y = 44;
      /** Add a restrained brand header on every continuation page as well. */
      function header() {
        doc
          .font("Helvetica-Bold")
          .fontSize(23)
          .fillColor(blue)
          .text("flawdits.", 44, 40);
        doc
          .font("Helvetica")
          .fontSize(10)
          .fillColor(muted)
          .text("PAYMENT RECEIPT", 340, 47, { width: 210, align: "right" });
        doc
          .moveTo(44, 80)
          .lineTo(44 + width, 80)
          .lineWidth(0.7)
          .strokeColor("#dce4f2")
          .stroke();
        y = 98;
        if (preview) {
          doc.roundedRect(44, y, width, 30, 6).fill("#fff2d6");
          doc
            .font("Helvetica-Bold")
            .fontSize(9)
            .fillColor("#8c5913")
            .text("FICTIONAL PREVIEW - NOT PROOF OF PAYMENT", 55, y + 10, {
              width: width - 22,
            });
          y += 44;
        }
      }
      /** Keep full projected addresses and long resource names readable.
       * Break bounded server strings into small continuation rows so one large
       * address cannot overflow A4 or silently disappear. Each segment is measured
       * with the same font/width used to paint it; continuation pages repeat the
       * branded header. No layout decisions alter stored financial values.
       */
      function row(label, value) {
        const body = text(value);
        const segments = body.match(/[\s\S]{1,600}/g) || [body];
        segments.forEach((segment, index) => {
          const caption = index === 0 ? label : `${label} (continued)`;
          doc.font("Helvetica").fontSize(10);
          const valueHeight = doc.heightOfString(segment, {
            width: width - 160,
          });
          doc.fontSize(9);
          const labelHeight = doc.heightOfString(caption, { width: 148 });
          const height = Math.max(17, valueHeight, labelHeight) + 12;
          if (y + height > doc.page.height - 90) {
            doc.addPage();
            header();
          }
          doc
            .font("Helvetica")
            .fontSize(9)
            .fillColor(muted)
            .text(caption, 44, y, { width: 148 });
          doc
            .font("Helvetica")
            .fontSize(10)
            .fillColor(ink)
            .text(segment, 204, y, { width: width - 160 });
          y += height;
          doc
            .moveTo(44, y - 5)
            .lineTo(44 + width, y - 5)
            .strokeColor("#edf0f6")
            .lineWidth(0.5)
            .stroke();
        });
      }
      /** Reserve space for a heading and its first row on the same page. */
      function section(title) {
        if (y + 85 > doc.page.height - 90) {
          doc.addPage();
          header();
        }
        y += 16;
        doc
          .font("Helvetica-Bold")
          .fontSize(12)
          .fillColor(blue)
          .text(title, 44, y, { width });
        y += 28;
      }
      /** Match stored currency base units; zero is valid, missing is explicit. */
      function money(value) {
        return typeof value === "number" && Number.isFinite(value)
          ? `${receipt.currency} ${value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
          : "Not recorded";
      }
      header();
      doc.roundedRect(44, y, width, 102, 10).fill("#f0f5ff");
      doc
        .font("Helvetica")
        .fontSize(9)
        .fillColor(muted)
        .text(preview ? "FICTIONAL AMOUNT" : "AMOUNT PAID", 61, y + 17);
      const amount =
        Number.isFinite(receipt.amountPaid) && receipt.currency
          ? `${receipt.currency} ${receipt.amountPaid.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
          : "Not recorded";
      doc
        .font("Helvetica-Bold")
        .fontSize(29)
        .fillColor(ink)
        .text(amount, 61, y + 37, { width: width - 32 });
      doc
        .font("Helvetica")
        .fontSize(9)
        .fillColor(muted)
        .text(timestamp(receipt.paidAt), 61, y + 79);
      y += 126;
      row(
        "Payment status",
        preview ? "Fictional preview only" : "Paid and recorded",
      );
      row("Plan", receipt.planName);
      row("Plan reference", receipt.planId);
      row("Billing", interval(receipt));
      row(
        "Purchase type",
        receipt.kind === "subscriptions" ? "Subscription" : "One-time order",
      );
      row("Payment method", receipt.paymentMethod);
      row(
        "Recorded allocation",
        Number.isFinite(receipt.credits)
          ? `${receipt.credits.toLocaleString("en-GB")} credits`
          : null,
      );
      if (receipt.periodStart)
        row("Period starts", timestamp(receipt.periodStart));
      if (receipt.periodEnd) row("Period ends", timestamp(receipt.periodEnd));
      row("Membership status", receipt.membershipStatus);
      // ====================================================================
      // # IMMUTABLE INVOICE BREAKDOWN
      // paymentReceipt has already joined this invoice to the verified ledger,
      // owned reference, application, currency and paid amount. Never substitute
      // current catalog prices or mutable subscription fields for invoice facts:
      // first-cycle coupons/resources must not appear on renewal receipts.
      // All sections reuse row pagination, including long business addresses.
      // ====================================================================
      const invoice = receipt.invoice;
      if (invoice) {
        section("Invoice and payment breakdown");
        row("Invoice number", invoice.number);
        row("Plan price", money(invoice.planOriginalAmount));
        if (invoice.discount > 0) {
          row("Coupon code", invoice.couponCode);
          row("Coupon savings (plan)", `-${money(invoice.discount)}`);
        }
        row("Plan after discount", money(invoice.planNetAmount));
        if (invoice.addonTotal > 0)
          row("One-time add-ons", money(invoice.addonTotal));
        row("Total paid", money(invoice.totalPaid));
        if (invoice.addons?.length) {
          section("Included digital resources");
          invoice.addons.forEach((item, index) => {
            row(
              `Resource ${index + 1}`,
              `${item.name || item.id || "Digital resource"}${item.fileType ? ` (${item.fileType})` : ""}`,
            );
          });
          row(
            "Resource billing",
            "One-time purchase; not charged again on renewal. Access resources from your workspace Downloads page.",
          );
        }
        const tax = invoice.tax;
        if (
          receipt.currency === "INR" &&
          tax?.total !== null &&
          tax?.total !== undefined
        ) {
          section("GST included in payment");
          if (tax.rate !== null) row("GST rate", `${tax.rate}%`);
          row("Before tax", money(tax.base));
          if (tax.cgst > 0) row("CGST", money(tax.cgst));
          if (tax.sgst > 0) row("SGST", money(tax.sgst));
          if (tax.igst > 0) row("IGST", money(tax.igst));
          row("Total GST (included)", money(tax.total));
          row(
            "Tax treatment",
            "GST is included in the total paid above; it is not an additional charge.",
          );
        }
        const customer = invoice.customer;
        if (customer?.gstin || customer?.company || customer?.address) {
          section("Business invoice details");
          if (customer.company) row("Company", customer.company);
          if (customer.gstin) row("GSTIN", customer.gstin);
          if (customer.address) row("Billing address", customer.address);
          if (customer.state) row("State", customer.state);
        }
        const supplier = invoice.supplier;
        if (supplier?.company || supplier?.gstin) {
          section("Supplier details");
          if (supplier.company) row("Supplier", supplier.company);
          if (supplier.gstin) row("Supplier GSTIN", supplier.gstin);
          if (supplier.sac) row("SAC", supplier.sac);
        }
      }
      section("Payment references");
      row("Purchase reference", receipt.reference);
      row("Provider reference", receipt.providerReference);
      row(
        "Payment reference",
        receipt.razorpayPaymentId || receipt.transactionReference,
      );
      if (
        receipt.razorpayPaymentId &&
        receipt.transactionReference &&
        receipt.transactionReference !== receipt.razorpayPaymentId
      )
        row("Transaction reference", receipt.transactionReference);
      if (y + 65 > doc.page.height - 44) {
        doc.addPage();
        header();
      }
      y += 13;
      doc
        .font("Helvetica")
        .fontSize(9)
        .fillColor(muted)
        .text(
          preview
            ? "This development preview is fictional. No payment or credit delivery occurred."
            : "Payment confirmation and credit delivery are separate. Fulfillment for this individual payment has not been verified; your workspace wallet shows the current balance.",
          44,
          y,
          { width, lineGap: 3 },
        );
      doc.end();
    } catch (error) {
      doc.destroy(error);
    }
  });
}
