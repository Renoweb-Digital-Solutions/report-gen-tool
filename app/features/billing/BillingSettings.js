"use client";
/**
 * # Account billing workspace mounted at /dashboard/settings and /dashboard/billing.
 * Server Actions return independently scoped catalog/membership/history sections;
 * wallet balances retain the existing authoritative credits API. No UI estimate,
 * water level, SDK callback or pending checkout changes membership or credits.
 * Native confirmation closes before Razorpay's iframe opens. Account changes,
 * stale reads and unmounts clear private state; offline errors remain explicit.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Layers3,
  Loader2,
  LockKeyhole,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import { getUserProfile } from "@/app/lib/api";
import { getCreditBalance, refreshCredits } from "@/app/features/credits/api";
import { getBillingSummary, getBillingHistory, startCheckout } from "./api";
import {
  BillingHeader,
  LiquidBackdrop,
  planLevel,
  WaterTile,
  money,
  date,
  cadence,
} from "./BillingElements";
import s from "./BillingSettings.module.css";

// ============================================================================
// # SMALL, FACTUAL DISPLAY COMPONENTS
// Every displayed entitlement/amount comes from a stored server projection. UI
// labels distinguish unpaid checkouts, zero authorizations and actual payments.
// ============================================================================
/** Keep individual read failures visible without blocking unrelated billing sections. */
function ErrorNote({ children }) {
  return (
    <div className={s.error} role="alert">
      {children}
    </div>
  );
}
/** Render known numeric counts, preserving unavailable as an explicit dash. */
function count(value) {
  return Number.isFinite(value) ? value.toLocaleString("en") : "?";
}
/** Reduce stored payment state to a readable badge without changing its meaning. */
function Status({ row }) {
  const success = ["SUCCESS", "PAID", "COMPLETED"].includes(row.status);
  const failed = ["FAILED", "CANCELLED", "EXPIRED", "DECLINED"].includes(
    row.status,
  );
  const label = row.isCheckout
    ? "Awaiting payment"
    : success && row.amount === 0
      ? "Authorization"
      : success
        ? "Paid"
        : row.status?.replaceAll("_", " ").toLowerCase() || "Unknown";
  return (
    <span
      className={`${s.status} ${success ? s.statusSuccess : failed ? s.statusFailed : s.statusPending}`}
    >
      {success && <Check size={12} />}
      {label}
    </span>
  );
}

/** Coordinate authenticated reads, native plan confirmation and hosted checkout. */
export default function BillingSettings() {
  const router = useRouter();
  const [profile, setProfile] = useState(null);
  const [summary, setSummary] = useState(null);
  const [wallet, setWallet] = useState(null);
  const [error, setError] = useState("");
  const [walletError, setWalletError] = useState("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [checkoutError, setCheckoutError] = useState("");
  const [history, setHistory] = useState(null);
  const [historyError, setHistoryError] = useState("");
  const [historyBusy, setHistoryBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const live = useRef(false);
  const generation = useRef(0);
  const historyGeneration = useRef(0);
  const submitting = useRef(false);
  const dialog = useRef(null);

  // ========================================================================
  // # ACCOUNT-BOUND READ LIFECYCLE
  // Sequence numbers prevent a slow earlier request from replacing fresh data.
  // Balance failure is independent of membership/catalog/history failure. Logout
  // immediately discards all private UI state and the transport clears its token.
  // ========================================================================
  /** Refresh authoritative sections and the wallet without replaying any purchase. */
  const load = useCallback(async () => {
    const sequence = ++generation.current;
    historyGeneration.current += 1;
    setLoading(true);
    const [billing, balance] = await Promise.allSettled([
      getBillingSummary(),
      getCreditBalance(),
    ]);
    if (!live.current || sequence !== generation.current) return;
    setSummary(billing.status === "fulfilled" ? billing.value : null);
    setError(billing.status === "rejected" ? billing.reason.message : "");
    setHistory(
      billing.status === "fulfilled" ? billing.value.history.data : null,
    );
    setHistoryError(
      billing.status === "fulfilled"
        ? billing.value.history.error || ""
        : "Payment activity is temporarily unavailable.",
    );
    setWallet(balance.status === "fulfilled" ? balance.value : null);
    setWalletError(
      balance.status === "rejected"
        ? "Your credit balance is temporarily unavailable."
        : "",
    );
    setQuery("");
    setFilter("all");
    setHistoryBusy(false);
    setLoading(false);
  }, []);

  useEffect(() => {
    live.current = true;
    let active = true;
    /** Remove account-specific state before leaving on server session revocation. */
    const signedOut = () => {
      active = false;
      live.current = false;
      generation.current += 1;
      historyGeneration.current += 1;
      setSummary(null);
      setHistory(null);
      setWallet(null);
      setSelected(null);
      setProfile(null);
      router.replace("/?login=true");
    };
    getUserProfile()
      .then((account) => {
        if (!active || !live.current) return;
        setProfile(account);
        load();
      })
      .catch((failure) => {
        if (!active || !live.current) return;
        if (failure.status === 401) signedOut();
        else {
          setError("Your account could not be loaded. Refresh to try again.");
          setLoading(false);
        }
      });
    window.addEventListener("auth-expired", signedOut);
    return () => {
      active = false;
      live.current = false;
      generation.current += 1;
      historyGeneration.current += 1;
      window.removeEventListener("auth-expired", signedOut);
    };
  }, [load, router]);

  useEffect(() => {
    if (selected && !dialog.current?.open) dialog.current?.showModal();
    if (!selected && dialog.current?.open) dialog.current.close();
  }, [selected]);

  /** Read one filtered activity page; this never starts or retries a payment. */
  async function loadHistory(page = 1, status = filter) {
    const sequence = ++historyGeneration.current;
    setHistoryBusy(true);
    setHistoryError("");
    setFilter(status);
    try {
      const result = await getBillingHistory({ page, status, query });
      if (live.current && sequence === historyGeneration.current)
        setHistory(result);
    } catch (failure) {
      if (live.current && sequence === historyGeneration.current) {
        setHistory(null);
        setHistoryError(failure.message);
      }
    } finally {
      if (live.current && sequence === historyGeneration.current)
        setHistoryBusy(false);
    }
  }

  // ========================================================================
  // # CHECKOUT CONFIRMATION
  // A synchronous ref prevents duplicate clicks before React renders busy state.
  // Keep the native modal visible during preparation so slow SDK/network work
  // has immediate feedback. The onReady hook releases the top layer just before
  // the provider opens; otherwise a native dialog would cover its iframe.
  // Dismissal keeps the in-memory pending checkout, never marks the plan active.
  // ========================================================================
  /** Submit one explicitly confirmed plan/contact intent and report its outcome. */
  async function checkout(event) {
    event.preventDefault();
    if (!selected || submitting.current) return;
    const plan = selected;
    submitting.current = true;
    setBusy(true);
    setCheckoutError("");
    setNotice("");
    try {
      const result = await startCheckout(plan.id, phone, {
        /** Release the native top layer only when provider preparation finishes. */
        onReady() {
          dialog.current?.close();
          if (live.current) setSelected(null);
        },
      });
      if (live.current && result.status === "dismissed")
        setNotice(
          "Checkout closed. Choose the same plan to resume your pending checkout.",
        );
    } catch (failure) {
      if (live.current) setCheckoutError(failure.message);
    } finally {
      submitting.current = false;
      if (live.current) {
        // # Errors or an already-completed pending purchase can finish without
        // opening the SDK. Close preparation UI so notices remain visible.
        dialog.current?.close();
        setSelected(null);
        setBusy(false);
        refreshCredits();
        load();
      }
    }
  }

  const current = summary?.subscription.data?.current;
  // # Visual fill follows the verified plan type; it never represents wallet usage.
  const currentLevel = planLevel(current);
  const pending = summary?.subscription.data?.pending;
  const plans = summary?.catalog.data?.plans || [];
  return (
    <div className={s.page}>
      <BillingHeader />
      <main className={s.container}>
        <div className={s.pageIntro}>
          <div>
            <span className={s.eyebrow}>
              <Layers3 size={14} /> YOUR WORKSPACE, YOUR PACE
            </span>
            <h1>
              A little clarity.
              <br />
              <span>A lot of possibility.</span>
            </h1>
            <p>Your plan, credits, and every payment. All in one place.</p>
          </div>
          <button
            type="button"
            className={s.secondaryButton}
            onClick={load}
            disabled={loading || busy || !profile}
          >
            <RefreshCw size={16} className={loading ? s.spin : ""} /> Refresh
            billing
          </button>
        </div>
        {error && <ErrorNote>{error}</ErrorNote>}
        {checkoutError && <ErrorNote>{checkoutError}</ErrorNote>}
        {notice && (
          <div className={s.notice} role="status">
            <ShieldCheck size={17} />
            {notice}
          </div>
        )}
        <section
          className={s.overview}
          aria-label="Your current membership and credits"
        >
          <div
            className={`${s.currentPanel} ${s[currentLevel.name]}`}
            style={{ "--fill": currentLevel.fill }}
          >
            {/* # Full-width waves remain behind fixed membership facts. The same
                verified plan selects color/fill without implying credit usage. */}
            <LiquidBackdrop />
            {loading && !summary ? (
              <div className={s.skeleton} aria-label="Loading membership" />
            ) : (
              <>
                <div className={s.currentDetails}>
                  <span className={s.eyebrow}>CURRENT MEMBERSHIP</span>
                  <h2>{current?.name || "Your next chapter starts here"}</h2>
                  {summary?.subscription.error ? (
                    <ErrorNote>{summary.subscription.error}</ErrorNote>
                  ) : current ? (
                    <>
                      <span className={s.activeBadge}>
                        <Check size={13} />
                        {current.isFree
                          ? "Starter membership"
                          : current.cancelAtPeriodEnd
                            ? "Active until period end"
                            : "Active membership"}
                      </span>
                      <div className={s.currentPrice}>
                        {money(current.amount, current.currency)}
                        <span>{cadence(current)}</span>
                      </div>
                      <p>
                        {current.isFree
                          ? "Explore your workspace, then find the plan that fits your next move."
                          : "Your current entitlement is shown here. A pending checkout never replaces it."}
                      </p>
                      <dl className={s.membershipFacts}>
                        <div>
                          <dt>Plan credits per cycle</dt>
                          <dd>{count(current.creditsPerCycle)}</dd>
                        </div>
                        <div>
                          <dt>
                            {current.cancelAtPeriodEnd
                              ? "Access through"
                              : "Recorded period end"}
                          </dt>
                          <dd>{date(current.periodEnd)}</dd>
                        </div>
                      </dl>
                    </>
                  ) : (
                    <p>
                      {error
                        ? "Membership details are temporarily unavailable."
                        : "No current subscription is recorded. Your purchases and any manual passes remain in payment activity below."}
                    </p>
                  )}
                  <a href="#plans" className={s.textLink}>
                    Explore available plans
                  </a>
                </div>
              </>
            )}
          </div>
          <aside className={s.walletPanel}>
            <div className={s.walletHeading}>
              <span className={s.iconWell}>
                <Wallet size={21} />
              </span>
              <span className={s.eyebrow}>YOUR AUDIT CREDITS</span>
            </div>
            <div className={s.balance}>
              {count(wallet?.availableCredits)}
              <span>available credits</span>
            </div>
            <div className={s.walletSplit}>
              <div>
                <span>Reserved</span>
                <strong>{count(wallet?.reservedCredits)}</strong>
              </div>
              <div>
                <span>Total balance</span>
                <strong>{count(wallet?.totalCredits)}</strong>
              </div>
            </div>
            <p>
              Reserved credits belong to audits already in progress. Payment
              confirmation and credit delivery are separate steps.
            </p>
            {walletError && <ErrorNote>{walletError}</ErrorNote>}
            <Link href="/dashboard" className={s.primaryButton}>
              Put your credits to work <Sparkles size={16} />
            </Link>
          </aside>
        </section>
        {pending && (
          <div className={s.pendingPanel}>
            <CreditCard size={20} />
            <div>
              <strong>A checkout is waiting, not a new membership.</strong>
              <p>
                {pending.name} ? {money(pending.amount, pending.currency)} ?{" "}
                {cadence(pending)}
              </p>
            </div>
            <Link
              href={`/payment/success?${new URLSearchParams({ kind: "subscriptions", id: pending.id })}`}
              className={s.textLink}
            >
              Check payment status
            </Link>
          </div>
        )}
        <section
          id="plans"
          className={s.plansSection}
          aria-labelledby="plans-heading"
        >
          <div className={s.sectionHeading}>
            <div>
              <span className={s.eyebrow}>ROOM TO GROW</span>
              <h2 id="plans-heading">Find your flow.</h2>
              <p>Real plans. Clear commitments. A little more momentum.</p>
            </div>
            {summary?.catalog.data?.region?.label && (
              <span className={s.regionBadge}>
                {summary.catalog.data.region.label} ?{" "}
                {summary.catalog.data.region.currency}
              </span>
            )}
          </div>
          {summary?.catalog.error && (
            <ErrorNote>{summary.catalog.error}</ErrorNote>
          )}
          <div className={s.planGrid}>
            {plans.map((plan) => (
              <article
                key={plan.id}
                className={`${s.planCard} ${current?.planId === plan.id ? s.selectedPlan : ""}`}
              >
                <div className={s.planCardTop}>
                  <WaterTile plan={plan} compact />
                  <span className={s.planType}>{cadence(plan)}</span>
                </div>
                <h3>{plan.name}</h3>
                <p className={s.planDescription}>
                  {plan.description ||
                    "A Flawdits plan for your audit workspace."}
                </p>
                <div className={s.planPrice}>
                  {money(plan.amount, plan.currency)}
                  <span>{cadence(plan)}</span>
                </div>
                <ul>
                  <li>
                    <Check size={15} />
                    {count(plan.credits)} allocated credits
                  </li>
                  {Number.isFinite(plan.creditsPerCycle) && (
                    <li>
                      <Check size={15} />
                      {count(plan.creditsPerCycle)} credits per cycle
                    </li>
                  )}
                  <li>
                    <Check size={15} />
                    {plan.billingType === "ONE_TIME"
                      ? "No recurring mandate"
                      : "Recurring membership"}
                  </li>
                  {Number.isFinite(plan.accessDurationDays) && (
                    <li>
                      <Check size={15} />
                      {plan.accessDurationDays} days of access
                    </li>
                  )}
                  {plan.rolloverAllowed && (
                    <li>
                      <Check size={15} />
                      Rollover per plan policy
                      {plan.maxRolloverCap
                        ? ` ? cap ${count(plan.maxRolloverCap)}`
                        : ""}
                    </li>
                  )}
                </ul>
                <button
                  type="button"
                  className={
                    current?.planId === plan.id
                      ? s.secondaryButton
                      : s.primaryButton
                  }
                  disabled={
                    busy ||
                    loading ||
                    profile?.is_suspended ||
                    current?.planId === plan.id
                  }
                  onClick={() => {
                    setSelected(plan);
                    setCheckoutError("");
                  }}
                >
                  {current?.planId === plan.id
                    ? "Your current plan"
                    : busy
                      ? "Checkout in progress"
                      : "Choose this plan"}
                </button>
              </article>
            ))}
          </div>
          {!loading && !error && !plans.length && !summary?.catalog.error && (
            <div className={s.empty}>
              <Layers3 size={25} />
              <h3>No purchase plans are available right now.</h3>
              <p>
                Your current membership and payment activity remain available
                independently.
              </p>
            </div>
          )}
          <div className={s.secureNote}>
            <LockKeyhole size={14} />
            <span>
              Secure checkout with Razorpay. Prices and credits come from the
              live catalog.
            </span>
          </div>
          <p className={s.attribution}>
            Regional lookup uses{" "}
            <a
              href="https://db-ip.com"
              target="_blank"
              rel="noopener noreferrer"
            >
              IP Geolocation by DB-IP
            </a>
            . Your network location determines eligible purchase currency.
          </p>
        </section>
        <section className={s.historySection} aria-labelledby="history-heading">
          <div className={s.sectionHeading}>
            <div>
              <span className={s.eyebrow}>THE PAPER TRAIL, SIMPLIFIED</span>
              <h2 id="history-heading">Payment activity.</h2>
              <p>
                Payments, authorizations, and unfinished checkouts?with nothing
                glossed over.
              </p>
            </div>
          </div>
          {!!history?.totals?.length && (
            <div className={s.totalStrip}>
              {history.totals.map((total) => (
                <span key={total.currency}>
                  Recorded successful total{" "}
                  <strong>{money(total.amount, total.currency)}</strong>
                </span>
              ))}
            </div>
          )}
          <form
            className={s.historyTools}
            onSubmit={(event) => {
              event.preventDefault();
              loadHistory(1);
            }}
          >
            <label className={s.search}>
              <Search size={17} />
              <input
                aria-label="Search payment references or plan IDs"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search a payment or plan"
                maxLength={80}
              />
              <button type="submit" disabled={historyBusy}>
                Search
              </button>
            </label>
            <label className={s.filter}>
              <span>Status</span>
              <select
                value={filter}
                onChange={(event) => loadHistory(1, event.target.value)}
                disabled={historyBusy}
              >
                <option value="all">All activity</option>
                <option value="successful">Successful</option>
                <option value="pending">Pending</option>
                <option value="failed">Failed or ended</option>
              </select>
            </label>
          </form>
          {historyError && <ErrorNote>{historyError}</ErrorNote>}
          <div className={s.tableWrap} aria-busy={historyBusy}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>Payment / plan</th>
                  <th>Date</th>
                  <th>Amount</th>
                  <th>Method</th>
                  <th>Status</th>
                  <th>
                    <span className={s.srOnly}>Receipt</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {history?.items?.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.planId || "Payment activity"}</strong>
                      <span className={s.mono}>
                        {row.paymentId ||
                          row.subscriptionId ||
                          row.orderId ||
                          "Reference not recorded"}
                      </span>
                    </td>
                    <td>{date(row.createdAt)}</td>
                    <td>
                      <strong>{money(row.amount, row.currency)}</strong>
                      {row.isCheckout && <small>Not paid</small>}
                    </td>
                    <td>{row.method}</td>
                    <td>
                      <Status row={row} />
                    </td>
                    <td>
                      {(row.subscriptionId || row.orderId) && (
                        <Link
                          className={s.textLink}
                          href={`/payment/success?${new URLSearchParams({ kind: row.subscriptionId ? "subscriptions" : "orders", id: row.subscriptionId || row.orderId, ...(/^pay_[A-Za-z0-9]+$/.test(row.paymentId || "") ? { paymentId: row.paymentId } : {}) })}`}
                        >
                          View details
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!history?.items?.length && (
              <div className={s.empty}>
                {historyBusy || loading ? (
                  <Loader2 className={s.spin} />
                ) : (
                  <CreditCard size={27} />
                )}
                <h3>
                  {historyBusy || loading
                    ? "Loading payment activity?"
                    : "A fresh page in your story."}
                </h3>
                <p>
                  {historyError
                    ? "Payment activity could not be loaded."
                    : "No matching payment activity is recorded."}
                </p>
              </div>
            )}
          </div>
          <div className={s.pagination}>
            <span>
              {history
                ? `${history.total} matching records ? page ${history.page} of ${history.pages}`
                : "No activity loaded"}
            </span>
            <div>
              <button
                type="button"
                aria-label="Previous page"
                disabled={historyBusy || !history || history.page <= 1}
                onClick={() => loadHistory(history.page - 1)}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                aria-label="Next page"
                disabled={
                  historyBusy || !history || history.page >= history.pages
                }
                onClick={() => loadHistory(history.page + 1)}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </section>
        <footer className={s.footer}>
          <ShieldCheck size={15} /> Built for clarity. Powered by Renoweb.
        </footer>
      </main>
      {/* # Dismissal during an in-flight purchase request could encourage a
          duplicate retry. Keep the loading state until the request resolves. */}
      <dialog
        ref={dialog}
        className={`${s.dialog} ${s.page}`}
        onCancel={(event) => {
          if (submitting.current) event.preventDefault();
          else setSelected(null);
        }}
        onClose={() => setSelected(null)}
        aria-labelledby="checkout-heading"
      >
        <form onSubmit={checkout}>
          <button
            type="button"
            className={s.closeButton}
            onClick={() => setSelected(null)}
            aria-label="Close plan confirmation"
            disabled={busy}
          >
            <X size={19} />
          </button>
          <span className={s.iconWell}>
            <LockKeyhole size={22} />
          </span>
          <span className={s.eyebrow}>ONE LAST LOOK</span>
          <h2 id="checkout-heading">
            A new plan.
            <br />A fresh perspective.
          </h2>
          <p>{selected?.name}</p>
          <div className={s.confirmPrice}>
            {money(selected?.amount, selected?.currency)}
            <span>{cadence(selected)}</span>
          </div>
          <label className={s.phoneLabel} htmlFor="billing-phone">
            Indian mobile number <span>+91</span>
          </label>
          <input
            id="billing-phone"
            disabled={busy}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            pattern="[6-9][0-9]{9}"
            maxLength={10}
            required
            value={phone}
            onChange={(event) =>
              setPhone(event.target.value.replace(/\D/g, ""))
            }
            placeholder="10-digit mobile number"
            aria-describedby="phone-note"
          />
          <p id="phone-note" className={s.confirmNote}>
            Checkout currently requires an Indian +91 mobile number.
            International phone entry is not enabled.
          </p>
          <div className={s.confirmNotice}>
            <ShieldCheck size={17} />
            <span>
              Plan changes follow the shared service's credit and rollover
              rules. Review unused credits before switching. Payment
              confirmation can arrive before credits are delivered.
            </span>
          </div>
          {/* # Announce preparation immediately while retaining the entered plan
              and number. A persistent text label also works with reduced motion. */}
          {busy && (
            <div className={s.checkoutLoading} role="status" aria-live="polite">
              <Loader2 className={s.spin} size={21} aria-hidden="true" />
              <div>
                <strong>Opening secure checkout...</strong>
                <p>Please wait. There is no need to submit again.</p>
              </div>
            </div>
          )}
          <button
            className={s.primaryButton}
            disabled={busy}
            type="submit"
            aria-busy={busy}
          >
            {busy ? (
              <Loader2 className={s.spin} size={17} />
            ) : (
              <LockKeyhole size={16} />
            )}{" "}
            {busy ? "Preparing checkout..." : "Continue to secure checkout"}
          </button>
          <small>
            Razorpay handles payment details. Flawdits never receives your full
            card details.
          </small>
        </form>
      </dialog>
    </div>
  );
}
