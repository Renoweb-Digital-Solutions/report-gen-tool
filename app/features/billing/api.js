/**
 * # Browser billing transport for BillingSettings and PaymentResult.
 * Cookie authentication mints a session-bound two-minute capability in memory.
 * Display reads invoke authenticated Next Server Actions. Checkout/status/receipt
 * use same-origin Next routes and live FastAPI ownership checks. Razorpay callbacks
 * only navigate to verification; no browser action grants credits or marks paid.
 */
import { browserFetch } from "@/app/features/auth/api";
import { getBillingDashboard, getBillingTransactions } from "./actions";

const AUTH_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
let access = null;
let accessRequest = null;
let sdkRequest = null;
let pendingCheckout = null;
let activeCheckoutCancel = null;
let accessGeneration = 0;
// # A checkout view can disappear while the SDK is loading. Its own generation
// invalidates preparation without forcing a logout or discarding valid billing reads.
let checkoutGeneration = 0;

/** Invalidate this checkout view and close its modal, without replaying a purchase. */
export function releaseCheckout() {
  checkoutGeneration += 1;
  activeCheckoutCancel?.();
  activeCheckoutCancel = null;
}

/** Invalidate both cached access and an issuance response still in flight. */
function clearBillingAccess() {
  access = null;
  accessGeneration += 1;
  pendingCheckout = null;
  releaseCheckout();
}

// Authentication events outlive the settings component but not this JS module.
// Clear cached billing access on logout and cross-tab session-hint changes so a
// different account signing in cannot inherit the previous account's capability.
if (typeof window !== "undefined") {
  window.addEventListener("auth-expired", clearBillingAccess);
  window.addEventListener("storage", (event) => {
    if (event.key === "flawdits_user_session_hint") clearBillingAccess();
  });
}

// ============================================================================
// EPHEMERAL BILLING ACCESS AND ERROR HANDLING
// Refresh before expiry; concurrent reads share issuance but never share writes.
// An authorization failure drops the credential. Never automatically retry a
// checkout: an unknown network outcome may already have initialized a mandate.
// ============================================================================
/** Obtain a fresh scoped identity from the current, revocable user session. */
export async function billingAccess() {
  if (access && access.expiresAt * 1000 > Date.now() + 10000) return access;
  if (!accessRequest) {
    // A logout during issuance must not let the old response repopulate access
    // after a different account signs in on this tab or another browser tab.
    const generation = accessGeneration;
    accessRequest = (async () => {
      const response = await browserFetch(`${AUTH_BASE}/auth/billing-session`, {
        method: "POST",
        signal: AbortSignal.timeout(15000),
      });
      const data = await response.json();
      if (!response.ok) {
        const error = new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Sign in again to open billing.",
        );
        error.status = response.status;
        throw error;
      }
      if (generation !== accessGeneration) {
        throw new Error("Your account changed. Refresh billing to continue.");
      }
      access = data;
      return data;
    })().finally(() => {
      accessRequest = null;
    });
  }
  return accessRequest;
}

// ============================================================================
// # READ MODELS AND SINGLE-ATTEMPT CHECKOUT MUTATIONS
// Capability renewal is read-only; checkout POSTs are never retried. Discard stale
// responses after logout/account switches instead of showing another user's data.
// ============================================================================
/** Load independent catalog/membership/history projections through Server Actions. */
export async function getBillingSummary() {
  const credential = await billingAccess();
  const generation = accessGeneration;
  const result = await getBillingDashboard(credential.token);
  if (generation !== accessGeneration)
    throw new Error("Your account changed. Refresh billing.");
  if (!result.ok) throw new Error(result.error);
  return result;
}

/** Fetch a new history page/filter with a freshly verified signed identity. */
export async function getBillingHistory(options) {
  const credential = await billingAccess();
  const generation = accessGeneration;
  const result = await getBillingTransactions(credential.token, options);
  if (generation !== accessGeneration)
    throw new Error("Your account changed. Refresh billing.");
  if (!result.ok) throw new Error(result.error);
  return result.data;
}

/** Call same-origin billing endpoints with an in-memory product capability. */
async function request(path, options = {}) {
  const credential = await billingAccess();
  const generation = accessGeneration;
  const response = await fetch(path, {
    ...options,
    cache: "no-store",
    credentials: "same-origin",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      Authorization: `Bearer ${credential.token}`,
    },
    signal: options.signal || AbortSignal.timeout(60000),
  });
  const data = await response.json().catch(() => null);
  if (generation !== accessGeneration)
    throw new Error("Your account changed. Refresh billing.");
  if (!response.ok || !data) {
    if (response.status === 401) access = null;
    const error = new Error(
      typeof data?.detail === "string"
        ? data.detail
        : "Billing could not be confirmed. Check your activity before retrying.",
    );
    error.status = response.status;
    error.code = data?.code;
    error.retryAfter = Number(data?.retryAfter) || 0;
    throw error;
  }
  return data;
}

/** Read a verified receipt; paymentId is a selector and never proof of payment. */
export function readPaymentReceipt(kind, id, paymentId, signal) {
  const query = new URLSearchParams({ kind, id });
  if (paymentId) query.set("paymentId", paymentId);
  return request(`/api/billing/receipt?${query}`, { signal });
}

// ============================================================================
// # VERIFIED RECEIPT PDF DOWNLOAD
// Download is a read-only export, never a payment retry. The server reconstructs
// the receipt from owned records instead of accepting browser receipt fields.
// The fixed development preview remains downloadable without a real payment.
// ============================================================================
/** Fetch a PDF attachment while rejecting stale account responses and unsafe MIME types. */
export async function downloadPaymentReceipt(
  kind,
  id,
  paymentId,
  { preview = false, signal } = {},
) {
  const fictional = preview && process.env.NODE_ENV === "development";
  const query = new URLSearchParams(
    fictional ? { preview: "1" } : { kind, id },
  );
  if (!fictional && paymentId) query.set("paymentId", paymentId);
  const credential = fictional ? null : await billingAccess();
  const generation = accessGeneration;
  const timeout = AbortSignal.timeout(60000);
  const response = await fetch(`/api/billing/receipt/pdf?${query}`, {
    cache: "no-store",
    credentials: "same-origin",
    headers: credential ? { Authorization: `Bearer ${credential.token}` } : {},
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    if (response.status === 401) access = null;
    throw new Error(
      typeof data?.detail === "string"
        ? data.detail
        : "Your receipt could not be downloaded. Please try again.",
    );
  }
  if (!response.headers.get("content-type")?.startsWith("application/pdf"))
    throw new Error("The receipt download was not a PDF. Please try again.");
  const blob = await response.blob();
  // # Logout/account switching may occur during generation or transfer. Never
  // deliver a completed old account's response into the new account's screen.
  if (!fictional && generation !== accessGeneration)
    throw new Error(
      "Your account changed. Reopen the receipt before downloading.",
    );
  return blob;
}

// ============================================================================
// # RAZORPAY STANDARD CHECKOUT
// Download the fixed official SDK before creating a purchase. A dismissed checkout
// is reused for the same account/plan/contact in this tab; this is not durable or
// cross-tab idempotency. Private gateway keys/session cookies are never read here.
// ============================================================================
/** Load the public SDK once, cleaning handlers/timeouts after either outcome. */
function razorpaySdk() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (!sdkRequest) {
    sdkRequest = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      const timer = setTimeout(
        () => finish(new Error("Secure checkout took too long to load.")),
        15000,
      );
      /** Release a failed download so a later explicit click can reload the SDK. */
      function finish(error) {
        clearTimeout(timer);
        script.onload = null;
        script.onerror = null;
        if (error || !window.Razorpay) {
          script.remove();
          sdkRequest = null;
          reject(error || new Error("Secure checkout could not load."));
        } else resolve(window.Razorpay);
      }
      script.onload = () => finish();
      script.onerror = () =>
        finish(new Error("Check your connection and try checkout again."));
      document.head.appendChild(script);
    });
  }
  return sdkRequest;
}

/**
 * Open one approved purchase; return dismissal/failure separately from payment.
 * /checkout supplies a fully reviewed basket. The optional onReady hook runs
 * after SDK/capability/purchase preparation, immediately before the provider opens.
 * It cannot confirm payment or alter the purchase payload; the checkout view's
 * generation is checked again after the hook in case it navigates away.
 */
export async function startCheckout(
  planId,
  phone,
  { onReady, basket = {} } = {},
) {
  const operation = checkoutGeneration;
  const generation = accessGeneration;
  /** Navigation/logout invalidates all remaining preparation before any new POST. */
  function assertActive() {
    if (operation !== checkoutGeneration || generation !== accessGeneration)
      throw new Error(
        "Checkout was closed or your account changed. Reopen checkout to continue.",
      );
  }
  const Razorpay = await razorpaySdk();
  assertActive();
  const credential = await billingAccess();
  assertActive();
  // # Coupon, bundle and invoice details define the purchase identity. Reopening
  // a dismissed mandate is safe only for the exact same account and reviewed basket.
  const purchase = { ...basket, planId, phone };
  const cacheKey = JSON.stringify([credential.userId, purchase]);
  let checkout =
    pendingCheckout?.cacheKey === cacheKey ? pendingCheckout.receipt : null;
  if (checkout) {
    // # Reusing a mandate never creates another subscription. Only a service-
    // confirmed terminal failure permits a new purchase on this explicit click.
    const status = await request(
      `/api/billing?${new URLSearchParams({ action: "status", kind: checkout.kind, id: checkout.id })}`,
    );
    assertActive();
    if (status.paymentConfirmed) {
      window.location.assign(
        `/payment/success?${new URLSearchParams({ kind: checkout.kind, id: checkout.id })}`,
      );
      return { status: "verifying" };
    }
    if (["FAILED", "EXPIRED", "CANCELLED", "COMPLETED"].includes(status.status))
      checkout = null;
  }
  if (!checkout) {
    // # No operation invalidated during SDK/auth/status preparation may reach a
    // purchase POST. An already-dispatched purchase cannot be undone by navigation.
    assertActive();
    checkout = await request("/api/billing", {
      method: "POST",
      body: JSON.stringify(purchase),
    });
    assertActive();
    pendingCheckout = { cacheKey, receipt: checkout };
  }
  assertActive();
  if (generation !== accessGeneration)
    throw new Error("Your account changed. Refresh billing.");
  if (
    checkout.gateway !== "RAZORPAY" ||
    !["subscriptions", "orders"].includes(checkout.kind) ||
    !/^rzp_(test|live)_[A-Za-z0-9]+$/.test(checkout.key || "") ||
    !/^[A-Za-z0-9_-]{1,200}$/.test(checkout.id || "") ||
    !(
      checkout.kind === "subscriptions"
        ? /^sub_[A-Za-z0-9]+$/
        : /^order_[A-Za-z0-9]+$/
    ).test(checkout.providerId || "") ||
    !Number.isSafeInteger(checkout.amount) ||
    checkout.amount <= 0 ||
    !["INR", "USD", "EUR"].includes(checkout.currency)
  )
    throw new Error(
      "Checkout returned an invalid reference. Review your payment activity.",
    );
  return new Promise((resolve, reject) => {
    let settled = false;
    let gateway;
    /** Settle once despite callback, close and failure events racing each other. */
    function finish(result, error) {
      if (settled) return;
      settled = true;
      activeCheckoutCancel = null;
      if (error || result?.status === "cancelled") gateway?.close();
      if (error) reject(error);
      else resolve(result);
    }
    gateway = new Razorpay({
      key: checkout.key,
      name: "Flawdits",
      description: checkout.description,
      ...(checkout.kind === "subscriptions"
        ? { subscription_id: checkout.providerId }
        : {
            order_id: checkout.providerId,
            amount: checkout.amount,
            currency: checkout.currency,
          }),
      prefill: checkout.prefill,
      // # CHECKOUT BACKDROP: keep the actual billing page visible behind the
      // provider modal in both app themes. The explicit RGBA color carries 60%
      // opacity, so this dims rather than replaces the workspace. Use the same
      // RGBA syntax as the provider SDK's default backdrop. globals.css separately
      // isolates its iframe from our inherited dark browser color scheme; a color
      // option alone cannot prevent a browser-painted opaque iframe canvas.
      theme: { color: "#2563eb", backdrop_color: "rgba(11, 18, 32, 0.6)" },
      // # A callback never confirms funds. Pass only owned purchase selectors to
      // the result page; the shared service must have webhook/ledger evidence.
      handler(result) {
        if (
          generation !== accessGeneration ||
          operation !== checkoutGeneration
        ) {
          finish({ status: "cancelled" });
          return;
        }
        const query = new URLSearchParams({
          kind: checkout.kind,
          id: checkout.id,
        });
        if (/^pay_[A-Za-z0-9]+$/.test(result.razorpay_payment_id || ""))
          query.set("paymentId", result.razorpay_payment_id);
        finish({ status: "verifying" });
        window.location.assign(`/payment/success?${query}`);
      },
      modal: {
        ondismiss() {
          finish({ status: "dismissed" });
        },
      },
    });
    gateway.on("payment.failed", () =>
      finish(
        null,
        new Error(
          "Payment was not completed. Review your activity before trying again.",
        ),
      ),
    );
    activeCheckoutCancel = () => finish({ status: "cancelled" });
    try {
      // # Check the view before and after any UI hook. A hook that navigates
      // away must not open a provider iframe over the next page.
      assertActive();
      onReady?.();
      assertActive();
      gateway.open();
    } catch {
      finish(
        null,
        new Error(
          "Checkout could not open. Your pending checkout is retained.",
        ),
      );
    }
  });
}

// ============================================================================
// # DEDICATED CHECKOUT AND PURCHASED DIGITAL FILES
// All prices are server previews; these helpers only forward intent and safe
// selectors. Download POSTs are explicit actions and never retried automatically.
// ============================================================================
/** Load the plan, eligible bundles and initial authoritative price in one request. */
export function getCheckoutContext(planId, signal) {
  return request(
    `/api/billing/checkout-context?${new URLSearchParams({ planId })}`,
    { signal },
  );
}
/** Recalculate plan/coupon/bundle/GST selections without creating a purchase. */
export function previewCheckout(basket, signal) {
  return request("/api/billing/checkout-preview", {
    method: "POST",
    body: JSON.stringify(basket),
    signal,
  });
}
/** List only digital files owned by the current authenticated account. */
export function getPurchasedDownloads(signal) {
  return request("/api/billing/downloads", { signal });
}
/** Obtain one short-lived URL after an explicit click; ownership stays server-side. */
export function getPurchasedDownloadLink(entitlementId, signal) {
  return request(
    `/api/billing/downloads/${encodeURIComponent(entitlementId)}/link`,
    {
      method: "POST",
      body: "{}",
      signal,
    },
  );
}
