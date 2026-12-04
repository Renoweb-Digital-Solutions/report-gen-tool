/**
 * # Verify Flawdits' existing two-part HMAC billing capability for Next.js reads.
 * Consumed by billing Server Actions and paymentReceipt. This is not a JWT and
 * never accepts Simpleads claims. FastAPI minted canonical wallet/account/session
 * bindings after cookie authentication. Checkout/status additionally revalidate
 * that exact live session in FastAPI; direct reads expire after 120 seconds.
 */
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { BillingError } from "./payments";

// ============================================================================
// # CAPABILITY, EXPIRY AND FIXED PRODUCT/ORIGIN VALIDATION
// Client inputs can select filters/references, never identities, applications,
// databases or endpoints. Only the shared signer creates a trusted wallet ID.
// ============================================================================
/** Verify a capability in Authorization and return only safe billing identity. */
export function billingIdentity(request) {
  const secret = process.env.PAYMENTS_SIGNING_SECRET || "";
  const origin = process.env.APP_ORIGIN;
  if (secret.length < 32 || !origin)
    throw new BillingError("Billing authentication is not configured.");
  try {
    const authorization = request.headers.get("authorization") || "";
    if (!authorization.startsWith("Bearer ") || authorization.length > 8192)
      throw new Error();
    const parts = authorization.slice(7).split(".");
    if (
      parts.length !== 2 ||
      parts.some((part) => !/^[A-Za-z0-9_-]+$/.test(part))
    )
      throw new Error();
    const [payload, signature] = parts;
    const expected = createHmac("sha256", secret)
      .update(payload)
      .digest("base64url");
    const supplied = Buffer.from(signature);
    const wanted = Buffer.from(expected);
    if (supplied.length !== wanted.length || !timingSafeEqual(supplied, wanted))
      throw new Error();
    const claims = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    );
    const now = Math.floor(Date.now() / 1000);
    if (
      !claims ||
      claims.application !== "FLAWDITS" ||
      claims.aud !== "flawdits-payments" ||
      claims.iss !== "flawdits" ||
      claims.origin !== origin ||
      (request.headers.get("origin") &&
        request.headers.get("origin") !== origin) ||
      !Number.isInteger(claims.exp) ||
      !Number.isInteger(claims.iat) ||
      claims.exp <= now ||
      claims.iat > now + 5 ||
      claims.exp <= claims.iat ||
      claims.exp - claims.iat > 120 ||
      !/^[A-Za-z0-9_-]{1,200}$/.test(claims.sub || "") ||
      !/^[0-9a-f]{24}$/.test(claims.accountId || "") ||
      !/^[0-9a-f]{64}$/.test(claims.sessionId || "") ||
      typeof claims.email !== "string" ||
      typeof claims.name !== "string"
    )
      throw new Error();
    return {
      id: claims.sub,
      accountId: claims.accountId,
      username: claims.name,
      email: claims.email,
    };
  } catch {
    throw new BillingError("Refresh billing access or sign in again.", 401);
  }
}
