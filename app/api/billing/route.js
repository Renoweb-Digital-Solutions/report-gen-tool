/** # Payment intent/status route; financial ownership is checked in FastAPI.
 * Billing display reads use Server Actions and read-only MongoDB instead.
 * No shared service private key, direct financial write, or webhook lives here.
 */
import { billingCheckoutProxy } from "@/app/lib/server/billingCheckout";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Read one live-authorized purchase status without triggering another charge. */
export async function GET(request) {
  return billingCheckoutProxy(request);
}
/** Submit one plan/contact request through the trusted FastAPI facade. */
export async function POST(request) {
  return billingCheckoutProxy(request);
}
