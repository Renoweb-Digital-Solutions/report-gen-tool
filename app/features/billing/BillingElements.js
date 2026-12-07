"use client";
/**
 * # Shared billing presentation used by BillingSettings, PaymentResult and profile.
 * Currency/cadence helpers display stored facts only. WaterTile is decorative
 * plan identity, never a wallet gauge or entitlement authority. BillingHeader
 * preserves account/theme access without the dashboard's fixed beta banner.
 * StoreCard carries no customer/payment selectors to its placeholder destination.
 */
import Image from "next/image";
import Link from "next/link";
import { Layers3, BookOpen, Sparkles, ShieldCheck, Waves } from "lucide-react";
import ThemeToggle from "@/app/components/ThemeToggle";
import AccountMenu from "@/app/components/AccountMenu";
import s from "./BillingSettings.module.css";

// ============================================================================
// # FACTUAL DISPLAY ADAPTERS
// Amounts here are base currency units from stored records, not checkout subunits.
// Missing prices/dates remain explicit; yearly pricing is never relabeled monthly.
// ============================================================================
/** Format a finite stored base-unit amount without assuming a default currency. */
export function money(value, currency) {
  if (!Number.isFinite(value) || !currency) return "Not recorded";
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${value}`;
  }
}

/** Format an optional timestamp without substituting today's date. */
export function date(value) {
  const parsed = value ? new Date(value) : null;
  return parsed && Number.isFinite(parsed.getTime())
    ? parsed.toLocaleDateString("en", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Not recorded";
}

/** Describe the actual catalog billing interval, including multi-interval plans. */
export function cadence(plan) {
  if (plan?.isFree || plan?.amount === 0) return "Free membership";
  if (plan?.billingType === "ONE_TIME") return "One-time payment";
  const unit = { MONTH: "month", YEAR: "year", WEEK: "week", DAY: "day" }[
    plan?.intervalType
  ];
  if (!unit) return "Recurring plan";
  return plan.intervals > 1
    ? `Every ${plan.intervals} ${unit}s`
    : `Per ${unit}`;
}

/** Select decorative water/color by recorded plan type; no pricing is invented. */
export function planLevel(plan) {
  // # Unknown membership is not a free/starter entitlement. Keep its decorative
  // tile neutral until the server returns an actual membership record.
  if (!plan) return { name: "rise", fill: "20%", label: "Your plan" };
  if (plan?.intervalType === "YEAR")
    return { name: "deep", fill: "80%", label: "Annual" };
  if (plan?.billingType === "ONE_TIME" && plan?.amount > 0)
    return { name: "flow", fill: "52%", label: "Manual pass" };
  return {
    name: "rise",
    fill: plan?.amount > 0 ? "28%" : "20%",
    label: plan?.amount > 0 ? "Monthly" : "Starter",
  };
}

/** Keep logo, theme and account navigation consistent across billing, receipt and profile. */
export function BillingHeader() {
  return (
    <header className={s.header}>
      <Link
        href="/dashboard"
        className={s.brand}
        aria-label="Flawdits dashboard"
      >
        <Image src="/flawdits_logo.png" alt="" width={34} height={34} />
        <span>
          flawdits<span className={s.brandDot}>.</span>
        </span>
      </Link>
      <div className={s.headerRight}>
        <Link href="/dashboard" className={s.backLink}>
          Back to workspace
        </Link>
        <span className={s.headerDivider} />
        <ThemeToggle />
        <AccountMenu />
      </div>
    </header>
  );
}

// ============================================================================
// # DECORATIVE LIQUID PLAN IDENTITY
// CSS waves are clipped inside a rounded square and respect reduced motion.
// The accessible plan facts sit outside the decorative water; fill percentages
// represent visual plan levels only, never paid status or remaining credits.
// ============================================================================
/** Render a low/mid/80-percent plan-colored water tile without implying usage. */
export function WaterTile({ plan, compact = false }) {
  const level = planLevel(plan);
  return (
    <div
      className={`${s.waterTile} ${s[level.name]} ${compact ? s.compactTile : ""}`}
      style={{ "--fill": level.fill }}
      aria-hidden="true"
    >
      <div className={s.tileGrid} />
      <div className={s.tileShine} />
      <div className={s.water}>
        <span className={s.wave} />
        <span className={s.waveBack} />
        <span className={s.bubble} />
        <span className={s.bubbleTwo} />
      </div>
      <div className={s.tileTop}>
        <span>
          <Waves size={16} /> FLAWDITS
        </span>
        <span className={s.tilePip} />
      </div>
      <div className={s.tileIcon}>
        <Layers3 strokeWidth={1.2} />
      </div>
      {!compact && (
        <div className={s.tileBottom}>
          <span>YOUR PLAN, IN FLOW</span>
          <strong>{level.label}</strong>
          <span>Built for your next breakthrough.</span>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// # FULL-CARD LIQUID BACKGROUND
// Current membership uses this absolute, non-interactive SVG/CSS layer instead
// of a nested tile. The containing card owns the plan color/fill variables. Each
// wave repeats the same 1440-unit shape twice so translation wraps seamlessly;
// transforms are compositor-friendly and reduced-motion CSS freezes every layer.
// ============================================================================
/** Cover the current-plan card with silky waves without moving its text or facts. */
export function LiquidBackdrop() {
  const wave =
    "M0 80 C240 20 480 20 720 80 S1200 140 1440 80 C1680 20 1920 20 2160 80 S2640 140 2880 80 V160 H0 Z";
  return (
    <div className={s.liquidBackdrop} aria-hidden="true">
      <div className={s.liquidGlow} />
      <div className={s.liquidSheen} />
      <div className={s.liquidBody}>
        {/* # Independent slow phases create depth across the whole card. No SVG
          IDs, customer values, timers or pointer listeners are needed here. */}
        <svg
          className={`${s.liquidWave} ${s.liquidWaveBack}`}
          viewBox="0 0 2880 160"
          preserveAspectRatio="none"
        >
          <path d={wave} />
        </svg>
        <svg
          className={`${s.liquidWave} ${s.liquidWaveMiddle}`}
          viewBox="0 0 2880 160"
          preserveAspectRatio="none"
        >
          <path d={wave} />
        </svg>
        <svg
          className={`${s.liquidWave} ${s.liquidWaveFront}`}
          viewBox="0 0 2880 160"
          preserveAspectRatio="none"
        >
          <path d={wave} />
        </svg>
      </div>
      <Layers3 className={s.liquidMark} strokeWidth={0.7} />
    </div>
  );
}

/** Render a hover-depth resource card with a deliberately fictional store link. */
export function StoreCard() {
  return (
    <section className={s.storeCard} aria-labelledby="store-heading">
      <div className={s.storeCopy}>
        <span className={s.eyebrow}>
          <Sparkles size={15} /> THE RENOWEB ECOSYSTEM
        </span>
        <h2 id="store-heading">
          Your next edge?
          <br />A little more knowledge.
        </h2>
        <p>
          Go beyond the audit. Explore more from Renoweb and keep building what
          comes next.
        </p>
        <a
          className={s.storeLink}
          href="https://example.com/renoweb-store"
          target="_blank"
          rel="noopener noreferrer"
          referrerPolicy="no-referrer"
        >
          <BookOpen size={17} /> Explore Renoweb Store
        </a>
        <small>Preview link ? store destination coming soon</small>
      </div>
      {/* # CSS perspective/hover creates depth without pointer tracking or timers.
        These abstract book covers are decorative, not claims about sold products. */}
      <div className={s.bookScene} aria-hidden="true">
        <div className={`${s.book} ${s.bookBack}`}>
          <span>
            RENO
            <br />
            WEB
          </span>
        </div>
        <div className={`${s.book} ${s.bookMiddle}`}>
          <Sparkles />
          <span>
            MAKE
            <br />
            YOUR
            <br />
            NEXT.
          </span>
        </div>
        <div className={`${s.book} ${s.bookFront}`}>
          <span className={s.bookTag}>A FRESH PERSPECTIVE</span>
          <BookOpen />
          <strong>
            Beyond
            <br />
            the audit.
          </strong>
          <span>RENOWEB STORE</span>
        </div>
        <div className={s.bookShadow} />
      </div>
      <span className={s.storeSeal}>
        <ShieldCheck size={15} /> A world of possibilities
      </span>
    </section>
  );
}
