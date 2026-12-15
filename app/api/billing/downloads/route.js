/** # Authenticated checkout facade. FastAPI owns live account and payment rules. */
import { billingCheckoutProxy } from "@/app/lib/server/billingCheckout";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Forward the fixed operation without exposing private service credentials. */
export async function GET(request) {
  return billingCheckoutProxy(request, "downloads");
}
