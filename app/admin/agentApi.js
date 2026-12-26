/**
 * Cookie-authenticated Paperclip control-room transport, used by AgentControlRoom.
 * Uses the existing backend base URL and admin cookie, never a machine API key.
 * Diagnostics are read-only; mutations follow explicit admin button actions.
 */
import { browserFetch } from "@/app/features/auth/api";

// ============================================================================
// ADMIN TRANSPORT AND PRIVATE DOWNLOADS
// Keep raw issued keys out of logs, URL parameters and browser persistence.
// The caller owns AbortController lifecycle for polling/navigation cleanup.
// ============================================================================
export const agentApiBase = `${(process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000").replace(/\/$/, "")}/api/v1`;
const consoleBase = `${agentApiBase.replace(/\/api\/v1$/, "")}/admin/agents/paperclip`;

/** Read or explicitly mutate the protected control room; retain safe server feedback. */
export async function agentRequest(path = "", options = {}) {
  const response = await browserFetch(`${consoleBase}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(
      typeof data.detail === "string"
        ? data.detail
        : data.error?.message ||
            "The agent console could not complete this request.",
    );
  }
  return data;
}

/** Download an owned report with admin cookies, then release its temporary browser URL. */
export async function downloadAgentReport(report) {
  const response = await browserFetch(
    `${consoleBase}/reports/${report.report_id}?format=${report.format}`,
  );
  if (!response.ok) throw new Error("This report could not be downloaded.");
  const url = URL.createObjectURL(await response.blob());
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `flawdits-${report.module}.${report.format}`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
