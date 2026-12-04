/**
 * # Browser -> Next.js -> FastAPI checkout/status proxy used by /api/billing.
 * Accept only plan/contact intent and validate origin, capability and body size.
 * FastAPI revalidates the live session, plan, region and owned purchase; private
 * payment credentials never exist in Next.js. POST has one attempt only, because
 * a timeout can hide a created purchase. JSON uploads have an 8 KiB/8 second cap.
 */
import "server-only";
import { visitorIp, billingServerConfig } from "./billingRegion";
import { billingIdentity } from "./billingIdentity";

// # This route speaks only to FastAPI. It never reads the payment internal key or
// # accepts identity, country, amount, gateway IDs or return URLs from the browser.
/** Forward one validated purchase intent or read-only status request. */
export async function billingCheckoutProxy(request) {
  const reject = (status, detail) =>
    Response.json(
      { detail },
      { status, headers: { "Cache-Control": "private, no-store" } },
    );
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ") || authorization.length > 8192)
    return reject(401, "Please sign in again.");
  try {
    // # Verify the product-specific capability before contacting FastAPI. The
    // backend checks its live session too, including revocation and wallet mapping.
    billingIdentity(request);
    const { base, secret } = billingServerConfig();
    const query = new URL(request.url).searchParams;
    const status = request.method === "GET" && query.get("action") === "status";
    const url = new URL(
      `${base}/billing/${request.method === "POST" ? "checkout" : "status"}`,
    );
    if (!status && request.method !== "POST")
      return reject(422, "Select a payment reference.");
    let body;
    if (request.method === "POST") {
      const origin = process.env.APP_ORIGIN;
      if (
        !origin ||
        request.headers.get("origin") !== origin ||
        request.headers.get("sec-fetch-site") === "cross-site"
      )
        return reject(403, "Request origin is not allowed.");
      if (
        !/^application\/json(?:\s*;|$)/i.test(
          request.headers.get("content-type") || "",
        )
      )
        return reject(415, "Send JSON checkout settings.");
      const reader = request.body?.getReader();
      if (!reader)
        return reject(400, "Select a plan and enter your phone number.");
      let timer;
      const deadline = new Promise((_, fail) => {
        timer = setTimeout(() => fail(new Error("upload")), 8000);
      });
      const chunks = [];
      let length = 0;
      try {
        while (true) {
          const { done, value } = await Promise.race([reader.read(), deadline]);
          if (done) break;
          length += value.byteLength;
          if (length > 8192) {
            await reader.cancel();
            return reject(413, "Checkout request is too large.");
          }
          chunks.push(Buffer.from(value));
        }
      } catch {
        await reader.cancel().catch(() => {});
        return reject(408, "Checkout upload timed out.");
      } finally {
        clearTimeout(timer);
        reader.releaseLock();
      }
      let input;
      try {
        input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      } catch {
        return reject(400, "Invalid checkout JSON.");
      }
      if (
        !input ||
        Array.isArray(input) ||
        Object.keys(input).some((key) => !["planId", "phone"].includes(key)) ||
        !/^[A-Za-z0-9_-]{1,100}$/.test(input.planId || "") ||
        !/^[6-9][0-9]{9}$/.test(input.phone || "")
      )
        return reject(
          422,
          "Choose a plan and enter a valid 10-digit Indian mobile number.",
        );
      body = JSON.stringify({
        planId: input.planId,
        phone: input.phone,
        visitor_ip: visitorIp(request),
      });
    } else if (status) {
      const kind = query.get("kind"),
        id = query.get("id");
      if (
        !["orders", "subscriptions"].includes(kind) ||
        !/^[A-Za-z0-9_-]{1,200}$/.test(id || "")
      )
        return reject(422, "Invalid payment reference.");
      url.searchParams.set("kind", kind);
      url.searchParams.set("id", id);
    } else {
      url.searchParams.set("visitor_ip", visitorIp(request));
    }
    const response = await fetch(url, {
      method: request.method,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(55000),
      headers: {
        Authorization: authorization,
        "X-Flawdits-Request": "1",
        Origin: process.env.APP_ORIGIN || "",
        "x-billing-geo-secret": secret,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body } : {}),
    });
    const data = await response.json();
    if (!response.ok) {
      const detail =
        typeof data.detail === "string"
          ? data.detail
          : "Checkout could not be completed. Check your plan and account details.";
      return reject(response.status, detail);
    }
    return Response.json(data, {
      status: response.status,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return reject(
      error.status || 503,
      error.status
        ? error.message
        : "Checkout is temporarily unavailable. Refresh billing before retrying a change.",
    );
  }
}
