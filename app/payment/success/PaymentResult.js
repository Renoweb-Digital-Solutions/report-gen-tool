"use client";
/**
 * # Verified payment result experience: receipt, next steps and Renoweb Store.
 * Server evidence alone selects success; callback/query selectors cannot activate
 * a plan. Poll at most eight times within 90 seconds, never create another charge.
 * Unmount/account/reference changes abort requests and discard old receipt state.
 * Motion is decorative, short and reduced-motion aware. Preview data only comes
 * from the development-only server branch in page.js and never calls the API.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import ReceiptBreakdown from "./ReceiptBreakdown";
import {
  Check,
  CheckCheck,
  Copy,
  CreditCard,
  Download,
  Layers3,
  Loader2,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import {
  readPaymentReceipt,
  downloadPaymentReceipt,
} from "@/app/features/billing/api";
import {
  BillingHeader,
  StoreCard,
  money,
  date,
  cadence,
} from "@/app/features/billing/BillingElements";
import { refreshCredits } from "@/app/features/credits/api";
import b from "@/app/features/billing/BillingSettings.module.css";
import s from "./PaymentResult.module.css";

// ============================================================================
// # SAFE COPY FEEDBACK AND DISPLAY FACTS
// Only safe projected references are copyable. No signatures, full card details,
// provider payloads or customer contact values are available to this component.
// ============================================================================
/** Copy an optional reference with bounded feedback and complete timer cleanup. */
function Reference({ label, value }) {
  const [message, setMessage] = useState("");
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  /** Clipboard failure remains visible; it never changes or retries the payment. */
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setMessage("Copied");
    } catch {
      setMessage("Copy unavailable");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(""), 1800);
  }
  if (!value) return null;
  return (
    <div className={s.reference}>
      <div>
        <span>{label}</span>
        <code>{value}</code>
      </div>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy ${label}`}
        title={message || `Copy ${label}`}
      >
        {message === "Copied" ? <CheckCheck size={16} /> : <Copy size={16} />}
      </button>
      <span className={b.srOnly} role="status">
        {message}
      </span>
    </div>
  );
}

/** Poll safe receipt evidence and render each verification state independently. */
export default function PaymentResult({
  kind,
  reference,
  paymentId,
  previewReceipt = null,
}) {
  const valid =
    ["subscriptions", "orders"].includes(kind) &&
    /^[A-Za-z0-9_-]{1,200}$/.test(reference || "") &&
    (!paymentId || /^pay_[A-Za-z0-9]{1,100}$/.test(paymentId));
  const key = JSON.stringify([kind, reference, paymentId]);
  const [snapshot, setSnapshot] = useState(null);
  const [phase, setPhase] = useState(valid ? "checking" : "invalid");
  const [error, setError] = useState("");
  const [manual, setManual] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const downloadingRef = useRef(false);
  const downloadRequest = useRef(null);
  const downloadUrl = useRef(null);
  const downloadTimer = useRef(null);

  // # Export resources belong to this receipt/account view. Stop network work
  // and revoke temporary blob URLs on reference change, logout and unmount.
  useEffect(() => {
    /** Cancel only the read-only export; the purchase itself is never changed. */
    function clearDownload() {
      downloadRequest.current?.abort();
      clearTimeout(downloadTimer.current);
      if (downloadUrl.current) URL.revokeObjectURL(downloadUrl.current);
      downloadUrl.current = null;
      downloadingRef.current = false;
    }
    setDownloading(false);
    setDownloadError("");
    window.addEventListener("auth-expired", clearDownload);
    return () => {
      clearDownload();
      window.removeEventListener("auth-expired", clearDownload);
    };
  }, [key]);

  /** Download a freshly verified server PDF, keeping failures separate from payment status. */
  async function downloadReceipt() {
    if (downloadingRef.current) return;
    const controller = new AbortController();
    downloadRequest.current = controller;
    downloadingRef.current = true;
    setDownloading(true);
    setDownloadError("");
    try {
      const blob = await downloadPaymentReceipt(kind, reference, paymentId, {
        preview: Boolean(previewReceipt),
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      clearTimeout(downloadTimer.current);
      if (downloadUrl.current) URL.revokeObjectURL(downloadUrl.current);
      const url = URL.createObjectURL(blob);
      downloadUrl.current = url;
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `flawdits-${previewReceipt ? "preview-" : ""}receipt-${reference.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 100)}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      // # Delay revocation briefly so the browser can begin its download, then
      // release the PDF buffer instead of retaining it for the page's lifetime.
      downloadTimer.current = setTimeout(() => {
        URL.revokeObjectURL(url);
        if (downloadUrl.current === url) downloadUrl.current = null;
      }, 1500);
    } catch (failure) {
      if (!controller.signal.aborted)
        setDownloadError(
          failure.message || "Your receipt could not be downloaded.",
        );
    } finally {
      if (downloadRequest.current === controller) {
        downloadingRef.current = false;
        if (!controller.signal.aborted) setDownloading(false);
      }
    }
  }

  // ========================================================================
  // # BOUNDED READ-ONLY VERIFICATION
  // Read immediately, then every five seconds while pending. Every request has
  // a 12-second cap within the shared 90-second observation budget. Account events
  // abort requests and clear private data before any new identity is consulted.
  // ========================================================================
  useEffect(() => {
    if (previewReceipt || !valid) return;
    const controller = new AbortController();
    let active = true,
      timer,
      reads = 0;
    const deadline = Date.now() + 90000;
    setSnapshot(null);
    setPhase("checking");
    setError("");
    setManual(false);
    /** Discard an old account's receipt immediately after session revocation. */
    const signedOut = () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
      setSnapshot(null);
      setPhase("signedout");
    };
    /** Cross-tab account switches require an explicit fresh verification request. */
    const storage = (event) => {
      if (event.key === "flawdits_user_session_hint") {
        signedOut();
        setError("Your account changed. Recheck after signing in.");
      }
    };
    window.addEventListener("auth-expired", signedOut);
    window.addEventListener("storage", storage);
    /** Read evidence only; a pending or failed result must never initiate checkout. */
    async function read() {
      reads += 1;
      try {
        const remaining = deadline - Date.now();
        if (remaining <= 0) {
          setManual(true);
          return;
        }
        const signal = AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(Math.min(12000, remaining)),
        ]);
        const data = await readPaymentReceipt(
          kind,
          reference,
          paymentId,
          signal,
        );
        if (!active) return;
        if (
          !["success", "pending", "failed"].includes(data.status) ||
          !data.receipt ||
          data.receipt.reference !== reference ||
          data.receipt.kind !== kind
        )
          throw new Error("Your receipt could not be verified.");
        setSnapshot({ key, data });
        setPhase(data.status);
        if (data.status === "success") refreshCredits();
        if (data.status === "pending") {
          if (reads < 8 && Date.now() + 5000 < deadline)
            timer = setTimeout(read, 5000);
          else setManual(true);
        }
      } catch (failure) {
        if (!active) return;
        setPhase(
          failure.status === 401
            ? "signedout"
            : [404, 422].includes(failure.status)
              ? "invalid"
              : "unavailable",
        );
        setError(
          failure.name === "TimeoutError"
            ? "The receipt check timed out. You can safely recheck."
            : failure.message,
        );
        setManual(true);
      }
    }
    read();
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
      window.removeEventListener("auth-expired", signedOut);
      window.removeEventListener("storage", storage);
    };
  }, [attempt, key, kind, paymentId, previewReceipt, reference, valid]);

  const view = previewReceipt
    ? { status: "success", receipt: previewReceipt }
    : snapshot?.key === key
      ? snapshot.data
      : null;
  const state = !valid ? "invalid" : previewReceipt ? "success" : phase;
  const receipt = view?.receipt;
  const success = state === "success";
  const titles = {
    checking: "A moment for certainty.",
    pending: "Good things take a moment.",
    success: "You're all set.",
    failed: "Payment wasn't completed.",
    invalid: "Let's find the right receipt.",
    signedout: "Your receipt is private.",
    unavailable: "A little pause. Nothing lost.",
  };
  const descriptions = {
    checking:
      "We're checking your payment against the recorded purchase and transaction.",
    pending: manual
      ? "Payment is not confirmed yet. Automatic checks have paused; you can safely recheck without another charge."
      : "We're waiting for a recorded successful payment. An authorization alone doesn't confirm a purchase.",
    success: "Payment confirmed. Your next chapter looks good on you.",
    failed:
      "This payment or checkout has ended without a verified successful receipt. Review your billing activity before starting again.",
    invalid:
      "Open payment details from your billing activity, or sign in with the account that made this purchase.",
    signedout:
      "Sign in to the account that made this purchase to view the verified details.",
    unavailable:
      "We couldn't confirm payment details right now. Rechecking only reads your receipt; it never charges you again.",
  };
  return (
    <div className={`${b.page} ${s.resultPage}`}>
      <BillingHeader />
      <main className={s.container}>
        {previewReceipt && (
          <div className={s.preview} role="note">
            <Sparkles size={16} /> DEVELOPMENT PREVIEW ? Fictional receipt. No
            payment or credit delivery occurred.
          </div>
        )}
        <section className={s.hero} aria-labelledby="payment-heading">
          <span className={b.eyebrow}>
            <ShieldCheck size={14} />{" "}
            {success ? "A VERIFIED STEP FORWARD" : "PAYMENT VERIFICATION"}
          </span>
          <div className={`${s.stateIcon} ${success ? s.successIcon : ""}`}>
            {success ? (
              <Check size={34} strokeWidth={2.2} />
            ) : ["checking", "pending"].includes(state) ? (
              <Loader2 size={29} className={b.spin} />
            ) : state === "failed" ? (
              <X size={29} />
            ) : (
              <LockKeyhole size={27} />
            )}
          </div>
          <h1 id="payment-heading">{titles[state]}</h1>
          <p>{descriptions[state]}</p>
          {/* # A single CSS celebration runs briefly, with no timer/audio/interaction.
          Reduced-motion users receive the final static checkmark only. */}
          {success && (
            <div className={s.celebration} aria-hidden="true">
              {Array.from({ length: 14 }, (_, index) => (
                <span
                  key={index}
                  style={{
                    "--i": index,
                    "--angle": `${index * (360 / 14)}deg`,
                  }}
                />
              ))}
            </div>
          )}
        </section>
        {error && (
          <div className={b.error} role="alert">
            {error}
          </div>
        )}
        <section
          className={`${s.receiptCard} ${s.enter}`}
          aria-labelledby="receipt-heading"
        >
          <div className={s.receiptHead}>
            <span className={b.iconWell}>
              <CreditCard size={21} />
            </span>
            <div>
              <span className={b.eyebrow}>
                {success ? "YOUR PAYMENT RECEIPT" : "YOUR PURCHASE REFERENCE"}
              </span>
              <h2 id="receipt-heading">
                {receipt?.planName || "A clear record, every time."}
              </h2>
            </div>
            <span
              className={`${s.receiptBadge} ${success ? s.receiptPaid : ""}`}
            >
              {success ? (
                <>
                  <Check size={13} /> Paid & recorded
                </>
              ) : state === "pending" || state === "checking" ? (
                "Awaiting confirmation"
              ) : (
                "Not confirmed"
              )}
            </span>
          </div>
          {success && receipt ? (
            <>
              <div className={s.paidAmount}>
                <span>AMOUNT PAID</span>
                <strong>{money(receipt.amountPaid, receipt.currency)}</strong>
                <span>
                  {cadence(receipt)} &middot; {date(receipt.paidAt)}
                </span>
              </div>
              <dl className={s.facts}>
                <div>
                  <dt>Plan</dt>
                  <dd>{receipt.planName}</dd>
                </div>
                <div>
                  <dt>Billing</dt>
                  <dd>{cadence(receipt)}</dd>
                </div>
                <div>
                  <dt>Payment method</dt>
                  <dd>{receipt.paymentMethod || "Not recorded"}</dd>
                </div>
                <div>
                  <dt>Recorded allocation</dt>
                  <dd>
                    {Number.isFinite(receipt.credits)
                      ? `${receipt.credits.toLocaleString("en")} credits`
                      : "Not recorded"}
                  </dd>
                </div>
                {receipt.periodStart && (
                  <div>
                    <dt>Period started</dt>
                    <dd>{date(receipt.periodStart)}</dd>
                  </div>
                )}
                {receipt.periodEnd && (
                  <div>
                    <dt>Period ends</dt>
                    <dd>{date(receipt.periodEnd)}</dd>
                  </div>
                )}
              </dl>
              {/* # Only server-verified invoice snapshots enter this read-only breakdown. */}
              <ReceiptBreakdown
                invoice={receipt.invoice}
                currency={receipt.currency}
              />
            </>
          ) : (
            <div className={s.waiting}>
              <Layers3 size={30} />
              <h3>
                {state === "checking"
                  ? "Checking the details?"
                  : "A receipt appears after payment is verified."}
              </h3>
              <p>
                A callback or return link isn't proof of payment. We check the
                owned purchase and a positive recorded transaction first.
              </p>
            </div>
          )}
          <div className={s.references}>
            <Reference
              label="Purchase reference"
              value={receipt?.reference || reference}
            />
            <Reference
              label="Razorpay payment ID"
              value={success ? receipt?.razorpayPaymentId : null}
            />
            <Reference
              label="Provider reference"
              value={receipt?.providerReference}
            />
            {receipt?.transactionReference !== receipt?.razorpayPaymentId && (
              <Reference
                label="Transaction reference"
                value={success ? receipt?.transactionReference : null}
              />
            )}
          </div>
          {success && (
            <div className={s.fulfillment}>
              <ShieldCheck size={19} />
              <div>
                <strong>
                  Payment confirmed. Credit delivery is a separate step.
                </strong>
                <p>
                  We haven't verified fulfillment for this individual payment.
                  Your workspace wallet shows the current authoritative balance.
                </p>
              </div>
            </div>
          )}
          <div className={s.receiptActions}>
            {/* # Only verified success (or the labeled server preview) exports a
                receipt. The endpoint rechecks payment and ignores client facts. */}
            {success && (
              <button
                type="button"
                className={b.secondaryButton}
                onClick={downloadReceipt}
                disabled={downloading}
                aria-busy={downloading}
              >
                {downloading ? (
                  <Loader2 size={16} className={b.spin} />
                ) : (
                  <Download size={16} />
                )}
                {downloading ? "Preparing PDF..." : "Download receipt"}
              </button>
            )}
            {state === "signedout" ? (
              <Link href="/?login=true" className={b.primaryButton}>
                Sign in to view your receipt
              </Link>
            ) : (
              <Link href="/dashboard/settings" className={b.primaryButton}>
                Back to billing
              </Link>
            )}
            {valid && !previewReceipt && (
              <button
                className={b.secondaryButton}
                type="button"
                onClick={() => setAttempt((value) => value + 1)}
                disabled={state === "checking"}
              >
                <RefreshCw size={16} /> Recheck payment
              </button>
            )}
          </div>
          {downloadError && (
            <div className={b.error} role="alert">
              {downloadError}
            </div>
          )}
          <div className={s.privateNote}>
            <LockKeyhole size={13} />
            Private to your account ? no charge is created by verification
          </div>
        </section>
        <section
          className={`${s.nextSteps} ${s.enter}`}
          aria-labelledby="next-heading"
        >
          <span className={b.eyebrow}>
            <Sparkles size={14} /> A LITTLE LESS FRICTION
          </span>
          <h2 id="next-heading">
            Less admin.
            <br />
            <span>More momentum.</span>
          </h2>
          <p>
            {success
              ? "The paperwork is handled. Get back to seeing the bigger picture."
              : "Your workspace is still here. Check your plan, revisit your reports, or return when your receipt is ready."}
          </p>
          <div className={s.nextGrid}>
            <Link href="/dashboard">
              <span className={b.iconWell}>
                <Layers3 size={20} />
              </span>
              <strong>Find your next insight</strong>
              <span>
                Open your audit workspace and pick up where you left off.
              </span>
            </Link>
            <Link href="/dashboard/downloads">
              <span className={b.iconWell}>
                <Download size={20} />
              </span>
              <strong>Your digital resources</strong>
              <span>Open your purchased files and download them securely.</span>
            </Link>
          </div>
        </section>
        {/* # Show the optional ecosystem promotion after verified success only. */}
        {success && <StoreCard />}
        <footer className={b.footer}>
          <ShieldCheck size={15} /> Flawdits, by Renoweb. On to what's next.
        </footer>
      </main>
    </div>
  );
}
