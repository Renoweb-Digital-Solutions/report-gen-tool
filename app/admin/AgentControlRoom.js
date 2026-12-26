"use client";

/**
 * Platform-managed Paperclip control room rendered inside /admin/agents.
 * Reads actual jobs/events/keys from independent admin-cookie APIs. Never creates
 * fake metrics or stores raw keys in localStorage. Polling aborts on navigation;
 * one-time key display expires after two minutes and can be cleared immediately.
 * The developer console inspects curated server diagnostics, not an executable shell.
 */
import { useEffect, useState } from "react";
import {
  Bot,
  ArrowUpRight,
  Activity,
  Terminal,
  KeyRound,
  Copy,
  RefreshCw,
  Pause,
  Play,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  X,
  Download,
  Check,
  AlertTriangle,
} from "lucide-react";
import { agentApiBase, agentRequest, downloadAgentReport } from "./agentApi";
import styles from "./agent.module.css";

// ============================================================================
// DISPLAY HELPERS
// UTC server dates are formatted for the viewer. Unknown values stay explicit
// instead of implying successful work or inventing an activity timeline.
// ============================================================================
/** Format server UTC timestamps, retaining a readable fallback for missing dates. */
function when(value) {
  return value ? new Date(value).toLocaleString() : "Not recorded";
}

/** Keep the same state vocabulary in rows, event detail and accessibility text. */
function Status({ value }) {
  return (
    <span className={styles.status} data-state={value}>
      {value?.replaceAll("_", " ") || "unknown"}
    </span>
  );
}

export default function AgentControlRoom() {
  const [data, setData] = useState(null);
  const [jobs, setJobs] = useState({ jobs: [], page: 1, pages: 1 });
  const [events, setEvents] = useState({ events: [], page: 1, pages: 1 });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [page, setPage] = useState(1);
  const [eventPage, setEventPage] = useState(1);
  const [status, setStatus] = useState("all");
  const [level, setLevel] = useState("all");
  const [selectedJob, setSelectedJob] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [secret, setSecret] = useState("");
  const [copied, setCopied] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);

  // ========================================================================
  // REFRESH LIFECYCLE
  // Responses from a previous filter/page cannot replace the active view.
  // Background tabs pause automatic refresh; errors preserve last-known data.
  // ========================================================================
  useEffect(() => {
    let active = true;
    let loading = false;
    const controller = new AbortController();
    /** Fetch one consistent bounded view without overlapping background requests. */
    async function refresh() {
      if (loading || document.hidden) return;
      loading = true;
      try {
        const options = { signal: controller.signal };
        const [summary, history, log] = await Promise.all([
          agentRequest("", options),
          agentRequest(`/jobs?page=${page}&status=${status}`, options),
          agentRequest(`/events?page=${eventPage}&level=${level}`, options),
        ]);
        if (!active) return;
        setData(summary);
        setJobs(history);
        setEvents(log);
        setError("");
        setUpdatedAt(new Date().toISOString());
      } catch (failure) {
        if (active && failure.name !== "AbortError") setError(failure.message);
      } finally {
        loading = false;
      }
    }
    refresh();
    const timer = window.setInterval(refresh, 15000);
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(timer);
    };
  }, [nonce, page, eventPage, status, level]);

  useEffect(() => {
    if (!secret) return;
    // A key is intentionally recoverable only during this transient display.
    const timer = window.setTimeout(() => setSecret(""), 120000);
    return () => window.clearTimeout(timer);
  }, [secret]);

  useEffect(() => {
    // Preserve the open inspection while refreshing its persisted outcomes.
    // A filter/page change may hide it; retain that last explicit selection.
    setSelectedJob((previous) =>
      previous
        ? jobs.jobs.find((job) => job.job_id === previous.job_id) || previous
        : null,
    );
  }, [jobs]);

  // ========================================================================
  // EXPLICIT ADMIN ACTIONS
  // No secret enters the event inspector. Clipboard failures remain visible,
  // and failed server actions never optimistically change persisted key/state.
  // ========================================================================
  /** Copy only after an admin click; identify the successful action accessibly. */
  async function copy(value, label) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
    } catch {
      setError(
        "Clipboard access is unavailable. Select and copy the displayed value.",
      );
    }
  }

  /** Persist a deliberate operation and refresh live server state after success. */
  async function action(path, method, body) {
    setBusy(true);
    setError("");
    try {
      const result = await agentRequest(path, {
        method,
        body: body ? JSON.stringify(body) : undefined,
      });
      if (result.api_key) {
        setCopied("");
        setSecret(result.api_key);
        setNotice("New key issued. Copy it now; it will not be shown again.");
      } else setNotice("Agent configuration updated.");
      setNonce((value) => value + 1);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  /** Use the admin download boundary; a report error never starts another audit. */
  async function download(report) {
    try {
      await downloadAgentReport(report);
    } catch (failure) {
      setError(failure.message);
    }
  }

  const counts = data?.counts || {};
  const account = data?.account;
  const failures = (counts.failed || 0) + (counts.partial || 0);

  return (
    <section className={styles.room} aria-label="Paperclip agent control room">
      {/* A distinct dark instrument panel identifies this platform agent area. */}
      <header className={styles.hero}>
        <div className={styles.identity} aria-hidden="true">
          <div />
          <Bot size={42} strokeWidth={1.3} />
          <span>PC / 01</span>
        </div>
        <div className={styles.heroCopy}>
          <span className={styles.eyebrow}>FLAWDITS / AGENT OPERATIONS</span>
          <h2>
            Paperclip<span>Control room.</span>
          </h2>
          <p>
            Every request. Every outcome. One place to understand what your
            agent is doing.
          </p>
          <div className={styles.heroTags}>
            <Status value={account?.state || "connecting"} />
            <span>Platform managed</span>
            <span>Flair access blocked</span>
          </div>
        </div>
        <div className={styles.heroActions}>
          <button
            onClick={() => setNonce((value) => value + 1)}
            aria-label="Refresh agent activity"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
          {account && (
            <button
              disabled={busy}
              onClick={() =>
                action("/state", "PATCH", {
                  state: account.state === "active" ? "disabled" : "active",
                })
              }
            >
              {account.state === "active" ? (
                <Pause size={16} />
              ) : (
                <Play size={16} />
              )}
              {account.state === "active" ? "Pause agent" : "Resume agent"}
            </button>
          )}
          <small>
            {updatedAt
              ? `Updated ${new Date(updatedAt).toLocaleTimeString()}`
              : "Connecting to operations…"}
          </small>
        </div>
      </header>

      {error && (
        <div className={styles.error} role="alert">
          <AlertTriangle size={17} />
          <span>{error}</span>
          <button onClick={() => setNonce((value) => value + 1)}>Retry</button>
        </div>
      )}
      {notice && (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      )}
      {!data && !error && (
        <p role="status" className={styles.loading}>
          Loading actual agent activity…
        </p>
      )}

      {/* Counts come from persisted jobs; no sample or estimated metrics appear. */}
      <div className={styles.metrics}>
        <div>
          <span>In motion</span>
          <strong>{(counts.running || 0) + (counts.queued || 0)}</strong>
          <small>Running + queued</small>
          <Activity size={20} />
        </div>
        <div>
          <span>Completed</span>
          <strong>{counts.completed || 0}</strong>
          <small>Successful audit jobs</small>
          <Check size={20} />
        </div>
        <div>
          <span>Needs attention</span>
          <strong>{failures}</strong>
          <small>Failed + partial outcomes</small>
          <AlertTriangle size={20} />
        </div>
        <div>
          <span>Access policy</span>
          <strong className={styles.policy}>
            {account?.billing_mode === "unmetered"
              ? "User directed"
              : "Configured"}
          </strong>
          <small>
            {account?.max_concurrent_jobs || "—"} simultaneous jobs · no human
            owner
          </small>
          <ShieldCheck size={20} />
        </div>
      </div>

      <div className={styles.columns}>
        <section className={styles.panel}>
          <div className={styles.panelHeading}>
            <div>
              <span className={styles.eyebrow}>EXECUTION HISTORY</span>
              <h3>Audit activity</h3>
            </div>
            <select
              aria-label="Filter audit status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
            >
              {[
                "all",
                "queued",
                "running",
                "completed",
                "partial",
                "failed",
              ].map((value) => (
                <option key={value} value={value}>
                  {value === "all" ? "All outcomes" : value}
                </option>
              ))}
            </select>
          </div>
          <div className={styles.jobList}>
            {jobs.jobs.length === 0 ? (
              <div className={styles.empty}>
                <Bot size={30} />
                <h4>No audits here yet</h4>
                <p>
                  Real agent requests will appear here, including the selected
                  inputs and module outcomes.
                </p>
              </div>
            ) : (
              jobs.jobs.map((job) => (
                <button
                  key={job.job_id}
                  className={styles.job}
                  onClick={() =>
                    setSelectedJob(
                      selectedJob?.job_id === job.job_id ? null : job,
                    )
                  }
                  aria-expanded={selectedJob?.job_id === job.job_id}
                >
                  <span className={styles.jobIcon}>
                    <ArrowUpRight size={19} />
                  </span>
                  <span>
                    <strong>{job.audit_type.replaceAll("_", " ")}</strong>
                    <small>{when(job.created_at)}</small>
                    <code>{job.job_id.slice(0, 12)}</code>
                  </span>
                  <Status value={job.status} />
                </button>
              ))
            )}
          </div>
          <div className={styles.pagination}>
            <span>
              Page {jobs.page} / {jobs.pages}
            </span>
            <button
              aria-label="Previous jobs"
              disabled={page <= 1}
              onClick={() => setPage((value) => value - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              aria-label="Next jobs"
              disabled={page >= jobs.pages}
              onClick={() => setPage((value) => value + 1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
          {selectedJob && (
            <div className={styles.jobDetail}>
              <div>
                <h4>Job inspection</h4>
                <button
                  aria-label="Close job inspection"
                  onClick={() => setSelectedJob(null)}
                >
                  <X size={16} />
                </button>
              </div>
              <code>{selectedJob.job_id}</code>
              <pre>
                {JSON.stringify(
                  {
                    inputs: selectedJob.inputs,
                    modules: selectedJob.modules,
                    error: selectedJob.error,
                  },
                  null,
                  2,
                )}
              </pre>
              <div className={styles.downloads}>
                {selectedJob.reports
                  ?.filter((report) => report.status === "ready")
                  .map((report) => (
                    <button
                      key={report.report_id}
                      onClick={() => download(report)}
                    >
                      <Download size={13} />
                      {report.module} · {report.format}
                    </button>
                  ))}
              </div>
            </div>
          )}
        </section>

        <section className={`${styles.panel} ${styles.console}`}>
          <div className={styles.panelHeading}>
            <div>
              <span className={styles.eyebrow}>DEVELOPER CONSOLE</span>
              <h3>
                <Terminal size={18} />
                Request traces
              </h3>
            </div>
            <select
              aria-label="Filter console level"
              value={level}
              onChange={(event) => {
                setLevel(event.target.value);
                setEventPage(1);
              }}
            >
              {["all", "error", "warning", "info"].map((value) => (
                <option key={value} value={value}>
                  {value === "all" ? "All levels" : value}
                </option>
              ))}
            </select>
          </div>
          <div className={styles.consoleBar}>
            <span />
            <span />
            <span />
            <small>Read-only diagnostics · secrets redacted</small>
          </div>
          <div className={styles.logs}>
            {events.events.length === 0 ? (
              <div className={styles.consoleEmpty}>
                <span>›</span> Waiting for recorded events.
                <br />
                <small>
                  Validation feedback, module failures and administrative
                  actions appear here.
                </small>
              </div>
            ) : (
              events.events.map((event) => (
                <button
                  key={event._id}
                  onClick={() =>
                    setSelectedEvent(
                      selectedEvent?._id === event._id ? null : event,
                    )
                  }
                  className={styles.log}
                  data-level={event.level}
                >
                  <time>{new Date(event.created_at).toLocaleTimeString()}</time>
                  <span>{event.level.toUpperCase()}</span>
                  <div>
                    <strong>{event.kind.replaceAll("_", " ")}</strong>
                    <p>{event.message}</p>
                  </div>
                </button>
              ))
            )}
          </div>
          {selectedEvent && (
            <div className={styles.trace}>
              <div>
                <span>Trace detail</span>
                <button
                  aria-label="Close trace"
                  onClick={() => setSelectedEvent(null)}
                >
                  <X size={15} />
                </button>
              </div>
              <pre>
                {JSON.stringify(
                  {
                    request_id: selectedEvent.request_id,
                    job_id: selectedEvent.job_id,
                    ...selectedEvent.details,
                  },
                  null,
                  2,
                )}
              </pre>
            </div>
          )}
          <div className={styles.pagination}>
            <span>
              Page {events.page} / {events.pages}
            </span>
            <button
              aria-label="Previous events"
              disabled={eventPage <= 1}
              onClick={() => setEventPage((value) => value - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              aria-label="Next events"
              disabled={eventPage >= events.pages}
              onClick={() => setEventPage((value) => value + 1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </section>
      </div>

      <section className={`${styles.panel} ${styles.connections}`}>
        <div className={styles.panelHeading}>
          <div>
            <span className={styles.eyebrow}>CONNECTIONS & CREDENTIALS</span>
            <h3>
              <KeyRound size={19} />
              Connect the agent
            </h3>
          </div>
          <button
            className={styles.issueButton}
            disabled={busy || account?.state !== "active"}
            onClick={() =>
              action("/keys", "POST", {
                label: "Paperclip connection",
                days: 90,
              })
            }
          >
            <KeyRound size={15} />
            Issue new API key
          </button>
        </div>
        <div className={styles.baseUrl}>
          <span>API BASE URL</span>
          <code>{agentApiBase}</code>
          <button onClick={() => copy(agentApiBase, "base")}>
            <Copy size={14} />
            {copied === "base" ? "Copied" : "Copy"}
          </button>
        </div>
        <p className={styles.connectionNote}>
          Use localhost when Paperclip runs on this computer. For a remote
          agent, use the deployed HTTPS backend URL. Audit counts come from the
          request; technical limits are published by the API.
        </p>
        {data && !data.configuration.enabled && (
          <p className={styles.warning}>
            External API is disabled on this backend. Key management and history
            remain available.
          </p>
        )}
        {data && !data.configuration.worker_isolated && (
          <p className={styles.warning}>
            UI/UX execution requires browser network isolation. Other audit
            modules remain available.
          </p>
        )}
        {secret && (
          <div className={styles.secret} role="status">
            <strong>Copy once. This key will disappear in two minutes.</strong>
            <code>{secret}</code>
            <div>
              <button onClick={() => copy(secret, "key")}>
                <Copy size={14} />
                {copied === "key" ? "Copied" : "Copy API key"}
              </button>
              <button onClick={() => setSecret("")}>Hide key</button>
            </div>
          </div>
        )}
        <div className={styles.keys}>
          {data?.keys.map((key) => (
            <div key={key._id}>
              <span>
                <strong>{key.label || "Paperclip key"}</strong>
                <code>{key._id.slice(0, 12)}…</code>
                <small>Expires {when(key.expires_at)}</small>
              </span>
              <Status
                value={
                  key.revoked_at
                    ? "revoked"
                    : new Date(key.expires_at) < new Date()
                      ? "expired"
                      : "active"
                }
              />
              {!key.revoked_at && (
                <button
                  disabled={busy}
                  onClick={() => action(`/keys/${key._id}/revoke`, "POST")}
                >
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </section>
  );
}
