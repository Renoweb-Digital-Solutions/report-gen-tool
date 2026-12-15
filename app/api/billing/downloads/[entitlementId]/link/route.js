/** # Explicit customer download action; the backend checks entitlement ownership. */
import { billingCheckoutProxy } from "@/app/lib/server/billingCheckout";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Resolve asynchronous Next route params before forwarding one signed-link request. */
export async function POST(request, { params }) {
  const { entitlementId } = await params;
  return billingCheckoutProxy(request, "download-link", entitlementId);
}
