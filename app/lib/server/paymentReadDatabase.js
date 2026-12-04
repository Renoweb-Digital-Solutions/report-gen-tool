/**
 * # Server-only payment MongoDB pool for billing actions and receipt projections.
 * The user explicitly authorized the existing configured database credential.
 * This adapter performs billing reads only; it does not require a read-only Atlas
 * role or change any database user's permissions. Actual credential privileges
 * remain a deployment concern, distinct from this application's read-only usage.
 * URI/name must be explicit; no credentials, raw errors or topology reach clients.
 */
import "server-only";
import { MongoClient } from "mongodb";
import { BillingError } from "./payments";

// ============================================================================
// # BOUNDED, REUSED SERVER CONNECTION
// Billing actions/receipt readers use find/aggregate only. Checkout and financial
// mutations still go through the authenticated FastAPI/payment-service facade.
// Pool reuse avoids reconnecting on every view; a failed connection can recover
// on the next explicit read. No account or browser input selects this URI/name.
// ============================================================================
let connection;
let connectionUri;

/** Open the explicitly configured payment database for server-side billing reads. */
export async function paymentReadDatabase() {
  const uri = process.env.PAYMENT_READ_MONGO_URL?.trim();
  const name = process.env.PAYMENT_READ_DB_NAME?.trim();
  if (!uri || !name)
    throw new BillingError("Billing details are temporarily unavailable.");
  if (!connection || connectionUri !== uri) {
    const client = new MongoClient(uri, {
      appName: "flawdits-billing-read",
      maxPoolSize: 5,
      connectTimeoutMS: 5000,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 10000,
    });
    connectionUri = uri;
    connection = client.connect().catch(async () => {
      connection = undefined;
      await client.close().catch(() => {});
      throw new BillingError("Billing details are temporarily unavailable.");
    });
  }
  return (await connection).db(name);
}
