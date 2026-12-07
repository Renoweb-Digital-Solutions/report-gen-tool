"use client";
/**
 * # Account home at /dashboard/profile.
 * Shares billing's header and theme tokens, while preserving the existing cookie
 * APIs for identity, support, report history and server-side device revocation.
 * This view cannot edit identity or grant credits. Password changes continue
 * through AuthModal's existing email verification flow, never a new local form.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  CreditCard,
  FileText,
  KeyRound,
  LifeBuoy,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import { logoutSession, revokeAllDevices } from "@/app/features/auth/api";
import { getUserProfile, getUserTickets, getUserReports } from "@/app/lib/api";
import { creditUsageLabel } from "@/app/features/credits/usage";
import AuthModal from "@/app/components/AuthModal";
import { BillingHeader } from "@/app/features/billing/BillingElements";
import b from "@/app/features/billing/BillingSettings.module.css";
import s from "./Profile.module.css";

// ============================================================================
// # SAVED FACTS: naive legacy timestamps represent UTC; preserve explicit offsets.
// Missing dates and unfamiliar statuses must not imply a completed operation.
// ============================================================================
/** Format recorded API dates locally; never substitute the current date. */
function timestamp(value) {
  if (typeof value !== "string" || !value) return "Date not recorded";
  const normalized = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)
    ? value
    : `${value}Z`;
  const parsed = new Date(normalized);
  return Number.isFinite(parsed.getTime())
    ? parsed.toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })
    : "Date not recorded";
}
/** Display exact server status; only known successful states receive green. */
function Status({ value }) {
  const done = ["Closed", "Successful"].includes(value);
  const pending = ["Open", "In Progress"].includes(value);
  return (
    <span
      className={`${s.badge} ${done ? s.good : pending ? s.pending : s.neutral}`}
    >
      {done ? <CheckCircle2 size={13} /> : <Clock3 size={13} />}
      {value || "Not recorded"}
    </span>
  );
}
/** Coordinate independent reads and retain all existing account action scopes. */
export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [reports, setReports] = useState([]);
  const [reportPage, setReportPage] = useState(1);
  const [totalReports, setTotalReports] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingReports, setLoadingReports] = useState(false);
  const [errors, setErrors] = useState({});
  const [reload, setReload] = useState(0);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [securityBusy, setSecurityBusy] = useState(false);
  const [securityError, setSecurityError] = useState("");
  // # Existing adapters have no AbortSignal parameter. Epoch/request guards reject
  // stale results after navigation, refresh, account changes or newer page reads.
  const epoch = useRef(0);
  const reportRequest = useRef(0);
  const securityRequest = useRef(false);
  useEffect(() => {
    const generation = ++epoch.current;
    let live = true;
    setLoading(true);
    setLoadingReports(false);
    setErrors({});
    /** Discard private state on revocation; backend cookies remain authoritative. */
    function leaveAccount() {
      live = false;
      epoch.current += 1;
      setProfile(null);
      setTickets([]);
      setReports([]);
      setTotalReports(0);
      setReportPage(1);
      setShowAuthModal(false);
      router.replace("/?login=true");
    }
    /** Storage hints can invalidate a view but cannot grant access to it. */
    function accountChanged(event) {
      if (event.key === "flawdits_user_session_hint" || event.key === null)
        leaveAccount();
    }
    window.addEventListener("auth-expired", leaveAccount);
    window.addEventListener("storage", accountChanged);
    /** Keep support/report outages independent from account identity failures. */
    async function load() {
      const [identity, support, history] = await Promise.allSettled([
        getUserProfile(),
        getUserTickets(),
        getUserReports(1, 5),
      ]);
      if (!live || generation !== epoch.current) return;
      setProfile(identity.status === "fulfilled" ? identity.value : null);
      setTickets(
        support.status === "fulfilled" ? support.value.tickets || [] : [],
      );
      setReports(
        history.status === "fulfilled" ? history.value.reports || [] : [],
      );
      setTotalReports(
        history.status === "fulfilled" ? history.value.total || 0 : 0,
      );
      setReportPage(1);
      setErrors({
        profile:
          identity.status === "rejected"
            ? "Your profile could not be loaded. Please retry, or sign in again."
            : "",
        tickets:
          support.status === "rejected"
            ? "Support tickets are temporarily unavailable."
            : "",
        reports:
          history.status === "rejected"
            ? "Report history is temporarily unavailable."
            : "",
      });
      setLoading(false);
    }
    load();
    return () => {
      live = false;
      epoch.current += 1;
      window.removeEventListener("auth-expired", leaveAccount);
      window.removeEventListener("storage", accountChanged);
    };
  }, [reload, router]);

  /** Keep previous rows on failure; only the latest current-account read may win. */
  async function changeReportPage(next) {
    if (loadingReports || next < 1 || next > Math.ceil(totalReports / 5))
      return;
    const generation = epoch.current;
    const request = ++reportRequest.current;
    setLoadingReports(true);
    setErrors((current) => ({ ...current, reports: "" }));
    try {
      const data = await getUserReports(next, 5);
      if (generation !== epoch.current || request !== reportRequest.current)
        return;
      setReports(data.reports || []);
      setTotalReports(data.total || 0);
      setReportPage(next);
    } catch {
      if (generation === epoch.current && request === reportRequest.current)
        setErrors((current) => ({
          ...current,
          reports:
            "This page could not be loaded. Your previous results are still shown.",
        }));
    } finally {
      if (generation === epoch.current && request === reportRequest.current)
        setLoadingReports(false);
    }
  }
  /** Await server revocation; session, current-device and all-device scopes differ. */
  async function signOut(mode = "session") {
    if (securityRequest.current) return;
    securityRequest.current = true;
    setSecurityBusy(true);
    setSecurityError("");
    try {
      if (mode === "all") await revokeAllDevices();
      else await logoutSession("user", mode === "device");
      router.replace("/?logout=true");
    } catch (error) {
      setSecurityError(
        error.message || "Could not sign out. Please try again.",
      );
    } finally {
      securityRequest.current = false;
      setSecurityBusy(false);
    }
  }
  const name = profile?.username || "Your account";
  const reportCount = Number.isFinite(profile?.report_count)
    ? profile.report_count
    : null;
  const activeTickets = tickets.filter((ticket) =>
    ["Open", "In Progress"].includes(ticket.status),
  ).length;
  return (
    <div className={b.page}>
      <BillingHeader />
      {showAuthModal && (
        <AuthModal
          initialView="forgot_email"
          profileEmail={profile?.email}
          onClose={() => setShowAuthModal(false)}
        />
      )}
      <main className={b.container}>
        <section className={s.intro}>
          <div>
            <span className={b.eyebrow}>
              <UserRound size={14} /> YOUR CORNER OF FLAWDITS
            </span>
            <h1>
              A space that's
              <br />
              <span>uniquely yours.</span>
            </h1>
            <p>Your account, your insights, and a little peace of mind.</p>
          </div>
          <button
            type="button"
            className={b.secondaryButton}
            disabled={loading || loadingReports || securityBusy}
            onClick={() => setReload((value) => value + 1)}
          >
            <RefreshCw size={16} /> Refresh account
          </button>
        </section>
        {loading ? (
          <div className={s.loading} role="status">
            <Loader2 className={b.spin} size={24} /> Bringing your account into
            view...
          </div>
        ) : (
          <>
            {errors.profile && (
              <div className={b.error} role="alert">
                {errors.profile} <Link href="/?login=true">Sign in</Link>
              </div>
            )}
            <div className={s.accountGrid}>
              {/* # Static orbital decoration is not a membership or verification badge. */}
              <section
                className={s.identity}
                aria-labelledby="identity-heading"
              >
                <div className={s.identityArt} aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </div>
                <div className={s.identityTop}>
                  <span className={s.onBlue}>PERSONAL SPACE</span>
                  <Sparkles size={20} />
                </div>
                <div className={s.avatar}>{name.charAt(0).toUpperCase()}</div>
                <h2 id="identity-heading">{name}</h2>
                <p className={s.email}>
                  <Mail size={15} />
                  {profile?.email || "Email unavailable"}
                </p>
                <div className={s.identityFoot}>
                  <span>
                    <strong>{reportCount ?? "--"}</strong> reports created
                  </span>
                  <Link href="/dashboard">
                    Open workspace <ArrowUpRight size={16} />
                  </Link>
                </div>
              </section>
              <section className={s.panel} aria-labelledby="security-heading">
                <div className={s.sectionHead}>
                  <span className={b.iconWell}>
                    <ShieldCheck size={21} />
                  </span>
                  <div>
                    <span className={b.eyebrow}>A LITTLE PEACE OF MIND</span>
                    <h2 id="security-heading">Account & security</h2>
                  </div>
                </div>
                <p className={s.sectionCopy}>
                  Keep your sign-in and workspace close at hand.
                </p>
                <button
                  className={s.actionRow}
                  type="button"
                  disabled={!profile || securityBusy}
                  onClick={() => setShowAuthModal(true)}
                >
                  <KeyRound size={19} />
                  <span>
                    <strong>Change password</strong>
                    <small>Use the existing email verification flow.</small>
                  </span>
                  <ArrowUpRight size={17} />
                </button>
                <Link href="/dashboard/settings" className={s.actionRow}>
                  <CreditCard size={19} />
                  <span>
                    <strong>Settings & billing</strong>
                    <small>Plans, audit credits and payment receipts.</small>
                  </span>
                  <ArrowUpRight size={17} />
                </Link>
                <div className={s.securityFooter}>
                  <span>Done for now?</span>
                  <button
                    type="button"
                    disabled={securityBusy}
                    onClick={() => signOut()}
                  >
                    <LogOut size={15} />
                    {securityBusy ? "Signing out..." : "Log out"}
                  </button>
                </div>
                {/* # Existing device revocation remains accessible in a disclosure;
                the explanation makes its wider scope clear before selection. */}
                <details className={s.devices}>
                  <summary>Device sign-out options</summary>
                  <p>These options also remove remembered-browser access.</p>
                  <button
                    type="button"
                    disabled={securityBusy}
                    onClick={() => signOut("device")}
                  >
                    Forget this device & sign out
                  </button>
                  <button
                    type="button"
                    disabled={securityBusy}
                    onClick={() => signOut("all")}
                  >
                    Sign out & forget all devices
                  </button>
                </details>
                {securityError && (
                  <p className={b.error} role="alert">
                    {securityError}
                  </p>
                )}
              </section>
            </div>
            {/* # Preserve confirmed-usage labels; legacy unknown is never a zero charge. */}
            <section
              className={`${s.panel} ${s.history}`}
              aria-labelledby="reports-heading"
              aria-busy={loadingReports}
            >
              <div className={s.sectionHead}>
                <span className={b.iconWell}>
                  <FileText size={21} />
                </span>
                <div>
                  <span className={b.eyebrow}>YOUR WORK, IN PERSPECTIVE</span>
                  <h2 id="reports-heading">An archive of insights.</h2>
                  <p>Every audit is another step toward a clearer picture.</p>
                </div>
                <span className={s.counter}>
                  {errors.reports && !totalReports
                    ? "Unavailable"
                    : `${totalReports} reports`}
                </span>
              </div>
              {errors.reports && (
                <p className={b.error} role="alert">
                  {errors.reports}
                </p>
              )}
              <div className={s.tableScroll}>
                <table className={s.table}>
                  <thead>
                    <tr>
                      <th scope="col">Report type</th>
                      <th scope="col">Status</th>
                      <th scope="col">Credits consumed</th>
                      <th scope="col">Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reports.length ? (
                      reports.map((report) => (
                        <tr key={report._id}>
                          <td>
                            <span className={s.reportType}>
                              <FileText size={17} />
                              {report.type}
                            </span>
                          </td>
                          <td>
                            <Status value={report.status} />
                          </td>
                          <td className={s.creditValue}>
                            {creditUsageLabel(report)}
                          </td>
                          <td>{timestamp(report.created_at)}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4}>
                          <div className={s.empty}>
                            <FileText size={29} />
                            <strong>
                              {errors.reports
                                ? "Your history will be back."
                                : "Your next insight starts here."}
                            </strong>
                            <p>
                              {errors.reports
                                ? "Retry using Refresh account above."
                                : "Generated reports will appear here, with their recorded credit usage."}
                            </p>
                            {!errors.reports && (
                              <Link href="/dashboard">
                                Start an audit <ArrowUpRight size={15} />
                              </Link>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              {totalReports > 5 && (
                <div className={s.pagination}>
                  <span role="status">
                    {loadingReports
                      ? "Loading reports..."
                      : `Showing ${(reportPage - 1) * 5 + 1}-${Math.min(reportPage * 5, totalReports)} of ${totalReports}`}
                  </span>
                  <div>
                    <button
                      type="button"
                      aria-label="Previous reports page"
                      disabled={loadingReports || reportPage === 1}
                      onClick={() => changeReportPage(reportPage - 1)}
                    >
                      <ChevronLeft size={17} />
                    </button>
                    <span>Page {reportPage}</span>
                    <button
                      type="button"
                      aria-label="Next reports page"
                      disabled={
                        loadingReports || reportPage * 5 >= totalReports
                      }
                      onClick={() => changeReportPage(reportPage + 1)}
                    >
                      <ChevronRight size={17} />
                    </button>
                  </div>
                </div>
              )}
            </section>
            {/* # Preserve the support deep link and saved closure resolutions; never
            expose admin archive flags, delivery state or internal audit fields. */}
            <section
              id="support"
              className={`${s.panel} ${s.support}`}
              aria-labelledby="support-heading"
            >
              <div className={s.sectionHead}>
                <span className={b.iconWell}>
                  <LifeBuoy size={21} />
                </span>
                <div>
                  <span className={b.eyebrow}>WE'RE IN YOUR CORNER</span>
                  <h2 id="support-heading">A little help along the way.</h2>
                  <p>Follow your feedback, questions and resolutions.</p>
                </div>
                {!errors.tickets && (
                  <span className={s.counter}>{activeTickets} active</span>
                )}
              </div>
              {errors.tickets ? (
                <p className={b.error} role="alert">
                  {errors.tickets} Use Refresh account to retry.
                </p>
              ) : tickets.length ? (
                <div className={s.tickets}>
                  {tickets.map((ticket) => (
                    <article key={ticket._id} className={s.ticket}>
                      <div className={s.ticketTop}>
                        <span className={s.ticketType}>
                          {ticket.type || "Support"}
                        </span>
                        <Status value={ticket.status} />
                      </div>
                      <h3>{ticket.title}</h3>
                      <p className={s.description}>{ticket.description}</p>
                      {ticket.status === "Closed" &&
                        ticket.resolution_comment && (
                          <div className={s.resolution}>
                            <strong>
                              <CheckCircle2 size={15} /> Resolution from our
                              team
                            </strong>
                            <p>{ticket.resolution_comment}</p>
                          </div>
                        )}
                      <small className={s.ticketDate}>
                        Submitted {timestamp(ticket.created_at)}
                      </small>
                    </article>
                  ))}
                </div>
              ) : (
                <div className={s.empty}>
                  <LifeBuoy size={29} />
                  <strong>No tickets to keep track of.</strong>
                  <p>
                    When you send feedback or report an issue, its progress will
                    appear here.
                  </p>
                </div>
              )}
            </section>
          </>
        )}
        <footer className={b.footer}>
          <ShieldCheck size={15} /> Flawdits, by Renoweb. A clearer view starts
          with you.
        </footer>
      </main>
    </div>
  );
}
