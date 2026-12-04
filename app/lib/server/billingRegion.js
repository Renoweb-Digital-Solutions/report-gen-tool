/**
 * # Trusted ingress and authoritative regional policy for Next.js billing reads.
 * The deployment must explicitly name its protected ingress; no hosting provider
 * is assumed. The browser cannot select IP/country/currency. FastAPI reuses the
 * existing Flawdits GeoIP policy and loopback-only development override.
 */
import "server-only";
import { isIP } from "node:net";
import { BillingError } from "./payments";

/** Resolve an explicit internal FastAPI origin without leaking credentials. */
export function billingServerConfig() {
  const secret = process.env.BILLING_GEO_INTERNAL_SECRET || "";
  let base;
  try {
    base = new URL(process.env.FASTAPI_INTERNAL_URL || "");
  } catch {
    throw new BillingError("Billing server is not configured.");
  }
  if (
    !["https:", "http:"].includes(base.protocol) ||
    base.username ||
    base.password ||
    base.pathname !== "/" ||
    base.search ||
    base.hash ||
    secret.length < 32
  )
    throw new BillingError("Billing server is not configured.");
  return { base: base.origin, secret };
}

// ============================================================================
// # HOST-SPECIFIC TRUST BOUNDARY
// Production must strip/spoof-protect this header and prevent ingress bypass.
// A comma-separated chain is rejected rather than choosing a convenient address.
// Local requests use loopback only; FastAPI still requires exact APP_ENV=development
// and BILLING_DEV_COUNTRY before that address can unlock a catalog currency.
// ============================================================================
/** Return one deployment-verified visitor address or refuse regional purchasing. */
export function visitorIp(request) {
  if (process.env.NODE_ENV === "development") return "127.0.0.1";
  const header = {
    vercel: "x-vercel-forwarded-for",
    cloudflare: "cf-connecting-ip",
    proxy: "x-billing-visitor-ip",
  }[process.env.BILLING_TRUSTED_INGRESS];
  if (
    !header ||
    (process.env.BILLING_TRUSTED_INGRESS === "vercel" &&
      process.env.VERCEL !== "1")
  )
    throw new BillingError("Trusted billing ingress is not configured.");
  const value = request.headers.get(header)?.trim();
  if (!value || !isIP(value))
    throw new BillingError("Your billing region could not be determined.");
  return value;
}

/** Ask FastAPI for the existing approved country/currency policy; never guess USD. */
export async function billingRegion(request, planCurrency) {
  const { base, secret } = billingServerConfig();
  const response = await fetch(`${base}/internal/billing/region`, {
    method: "POST",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
    headers: {
      "Content-Type": "application/json",
      "X-Flawdits-Request": "1",
      Origin: process.env.APP_ORIGIN || "",
      "x-billing-geo-secret": secret,
    },
    body: JSON.stringify({
      visitor_ip: visitorIp(request),
      ...(planCurrency ? { plan_currency: planCurrency } : {}),
    }),
  });
  const data = await response.json().catch(() => null);
  if (
    !response.ok ||
    !data ||
    !/^[A-Z]{2}$/.test(data.country || "") ||
    !["INR", "USD", "EUR"].includes(data.currency)
  )
    throw new BillingError(
      response.status === 403
        ? "Purchases are unavailable in your detected billing region."
        : "Regional pricing is temporarily unavailable.",
      response.status === 403 ? 403 : 503,
    );
  return data;
}
