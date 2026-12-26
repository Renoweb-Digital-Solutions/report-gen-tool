'use client';

/**
 * Small display pieces shared by AccountsPanel, AccountDrawer and UsagePanel.
 * Contains no API calls: callers pass a loader to useRemote. Every date is shown
 * in IST because the backend groups days in that timezone.
 * Styles live in usage.module.css, which works in both admin themes.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { animate, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, CircleAlert } from 'lucide-react';
import { MODULE_LABELS } from '@/app/lib/analyticsCatalog';
import styles from './usage.module.css';

// ============================================================================
// FORMATTING
// API timestamps include an offset. Calendar days ("2026-01-31") do not, so they
// are pinned to UTC; local parsing could otherwise shift them by one day.
// ============================================================================
export const number = new Intl.NumberFormat('en-IN');
const dateTime = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
const dateOnly = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const calendarDay = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** Show a full IST timestamp, or a clear fallback for missing data. */
export const formatTime = value => value ? dateTime.format(new Date(value)) : 'Not available';
/** Show only the IST date, used for sign-up dates. */
export const formatDate = value => value ? dateOnly.format(new Date(value)) : 'Not available';
/** Shorten an API calendar day for chart axes and tooltips. */
export const formatDay = value => calendarDay.format(new Date(`${value}T00:00:00Z`));
/** Return singular/plural copy with a formatted count. */
export const plural = (count, word) => `${number.format(count)} ${word}${count === 1 ? '' : 's'}`;
/** Resolve a module ID; "other" covers report types no longer in the catalogue. */
export const moduleLabel = id => MODULE_LABELS[id] || 'Other reports';

/** Describe recency in words; the exact time stays available as a title. */
export function timeAgo(value) {
  if (!value) return 'No activity yet';
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} hr ago`;
  const days = Math.floor(minutes / 1440);
  return days < 30 ? `${plural(days, 'day')} ago` : formatDate(value);
}

// ============================================================================
// REMOTE READS
// Previous data stays visible (dimmed by callers) while a filter reloads, which
// avoids layout jumps. A failure clears it so old numbers never look current.
// ============================================================================
/**
 * Run a loader whenever its identity changes. Callers wrap it in useCallback.
 * Returns { data, loading, error, reload }. Late replies from an older filter or
 * an unmounted panel are ignored.
 */
export function useRemote(load) {
  const [state, setState] = useState({ data: null, loading: true, error: '' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setState(previous => ({ ...previous, loading: true, error: '' }));
    load().then(
      data => { if (active) setState({ data, loading: false, error: '' }); },
      error => { if (active) setState({ data: null, loading: false, error: error.name === 'TimeoutError' ? 'This took too long to load.' : error.message || 'Could not load this data.' }); },
    );
    return () => { active = false; };
  }, [load, attempt]);
  const reload = useCallback(() => setAttempt(value => value + 1), []);
  return { ...state, reload };
}

/** Delay a fast-changing value so typing in a search box sends one request. */
export function useDebounced(value, delayMs = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return settled;
}

// ============================================================================
// VISUAL PIECES
// ============================================================================
/** Animate a number from its last value; reduced motion shows the result at once. */
export function CountUp({ value }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  const from = useRef(0);
  useEffect(() => {
    if (reduce) { from.current = value; setShown(value); return undefined; }
    const controls = animate(from.current, value, {
      duration: 0.7, ease: [0.22, 1, 0.36, 1],
      // Track progress so a second change continues from the number on screen.
      onUpdate: latest => { from.current = latest; setShown(Math.round(latest)); },
    });
    return () => controls.stop();
  }, [value, reduce]);
  // Screen readers get the real value, not every animation frame.
  return <><span aria-hidden="true">{number.format(shown)}</span><span className={styles.srOnly}>{number.format(value)}</span></>;
}

/** Initials tile. Decorative, because the username is always printed beside it. */
export function Avatar({ name, large = false }) {
  const parts = (name || '?').split(/[\s._-]+/).filter(Boolean);
  const initials = (parts.length > 1 ? parts[0][0] + parts[1][0] : (parts[0] || '?').slice(0, 2)).toUpperCase();
  return <span className={`${styles.avatar} ${large ? styles.avatarLarge : ''}`} aria-hidden="true">{initials}</span>;
}

/** Account state as words plus a dot, so colour is never the only signal. */
export function AccountStatus({ account }) {
  const [tone, label] = account.is_suspended ? ['bad', 'Suspended']
    : account.active_today ? ['live', 'Active today']
      : account.active_30d ? ['calm', 'Active']
        : ['quiet', 'Inactive'];
  return <span className={styles.status} data-tone={tone}><i aria-hidden="true" />{label}</span>;
}

/** Recorded run outcome. Failed runs are not stored by the backend. */
export function RunStatus({ status }) {
  const tone = status === 'Successful' ? 'live' : status === 'Partial' ? 'warn' : 'quiet';
  return <span className={styles.status} data-tone={tone}><i aria-hidden="true" />{status}</span>;
}

/** Fourteen thin daily bars for account rows; today is emphasised. */
export function Sparkline({ values }) {
  const max = Math.max(1, ...values);
  const total = values.reduce((sum, value) => sum + value, 0);
  return <span className={styles.spark} role="img" aria-label={`${plural(total, 'run')} in the last ${values.length} days`} title={`${plural(total, 'run')} in the last ${values.length} days`}>
    {values.map((value, index) => <i key={index} data-empty={!value} style={{ height: value ? `${Math.max(18, value / max * 100)}%` : 2 }} />)}
  </span>;
}

/** Recharts tooltip with the value first; React escapes every label. */
export function ChartTip({ active, payload, label, unit }) {
  if (!active || !payload?.length) return null;
  return <div className={styles.tip}><strong>{plural(payload[0].value, unit)}</strong><span>{formatDay(label)}</span></div>;
}

/** Failed-read message with a retry; never replaced by zeros. */
export function LoadError({ message, onRetry }) {
  return <div className={styles.error} role="alert"><CircleAlert size={18} /><p>{message}</p><button type="button" className={styles.button} onClick={onRetry}>Try again</button></div>;
}

/** Page buttons with gaps for long lists, plus the visible row range. */
export function Pager({ page, limit, total, noun, onChange, busy }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  // Always show the first, last, current and adjacent pages.
  const shown = [...new Set([1, page - 1, page, page + 1, pages])].filter(value => value >= 1 && value <= pages).sort((a, b) => a - b);
  return <nav className={styles.pager} aria-label={`${noun} pages`}>
    <span>{total ? `${number.format((page - 1) * limit + 1)}–${number.format(Math.min(page * limit, total))} of ${plural(total, noun)}` : `0 ${noun}s`}</span>
    {pages > 1 && <div>
      <button type="button" aria-label="Previous page" disabled={busy || page === 1} onClick={() => onChange(page - 1)}><ChevronLeft size={16} /></button>
      {shown.map((value, index) => <span key={value} className={styles.pageSlot}>
        {index > 0 && value - shown[index - 1] > 1 && <em aria-hidden="true">…</em>}
        <button type="button" aria-label={`Page ${value}`} aria-current={value === page ? 'page' : undefined} disabled={busy && value !== page} onClick={() => value !== page && onChange(value)}>{value}</button>
      </span>)}
      <button type="button" aria-label="Next page" disabled={busy || page === pages} onClick={() => onChange(page + 1)}><ChevronRight size={16} /></button>
    </div>}
  </nav>;
}
