/** # Server-only shared error type for the billing read/proxy modules.
 * Deliberate messages are safe for customers; raw Mongo/provider exceptions must
 * be replaced by callers. This module contains no service client or credentials.
 */
import "server-only";

/** Preserve an HTTP status on explicitly sanitized billing failures. */
export class BillingError extends Error {
  constructor(message, status = 503) {
    super(message);
    this.name = "BillingError";
    this.status = status;
  }
}
