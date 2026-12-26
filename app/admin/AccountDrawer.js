'use client';

/**
 * Side panel with one account's usage, opened by AccountsPanel.
 * Replaces the old in-table list of counts: shows activity, a 30-day trend, the
 * report mix and newest runs, then links to the filtered /admin/usage log.
 * Rendered in a portal so the admin card's overflow cannot clip it. AdminWorkspace
 * dialogs use a higher z-index and therefore open above this panel.
 */
import { useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, Ban, Mail, RotateCcw, X } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getAdminAccountDetail } from '@/app/lib/api';
import { AccountStatus, Avatar, ChartTip, formatDate, formatDay, formatTime, LoadError, moduleLabel, number, plural, RunStatus, timeAgo, useRemote } from './usageShared';
import styles from './usage.module.css';

/** Render an accessible modal panel; version refetches after an account action. */
export default function AccountDrawer({ username, version, onClose, onEmail, onSuspend }) {
  const load = useCallback(() => getAdminAccountDetail(username), [username, version]);
  const { data, loading, error, reload } = useRemote(load);
  const panel = useRef(null);
  // Keep the latest callback without re-running the focus/scroll effect below.
  const close = useRef(onClose);
  close.current = onClose;

  // ==========================================================================
  // MODAL BEHAVIOUR
  // Focus moves in on open and returns to the row on close. Tab stays inside.
  // Escape is ignored while focus is in a dialog opened above this panel.
  // ==========================================================================
  useEffect(() => {
    const opener = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.focus();
    /** Handle Escape and wrap Tab between the first and last control. */
    function onKey(event) {
      const inside = panel.current?.contains(document.activeElement) || document.activeElement === document.body;
      if (!inside) return;
      if (event.key === 'Escape') close.current();
      if (event.key !== 'Tab') return;
      const items = [...panel.current.querySelectorAll('a[href], button:not(:disabled)')];
      const first = items[0];
      const last = items.at(-1);
      if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; opener?.focus?.(); };
  }, []);

  const account = data?.account;
  const most = Math.max(1, ...(account?.modules || []).map(item => item.runs));
  // Reports counted before detailed history existed have no type or date.
  const undated = account ? account.reports - account.recorded_runs : 0;

  return createPortal(<div className={styles.drawerLayer}>
    <motion.div className={styles.scrim} onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
    <motion.aside ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`${username} usage`} aria-busy={loading} className={styles.drawer}
      initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', stiffness: 340, damping: 38 }}>
      <header className={styles.drawerHead}>
        <Avatar name={username} large />
        <div><h2>{username}</h2>{account && <p>{account.email || 'No email recorded'}</p>}</div>
        <button type="button" className={styles.iconButton} onClick={onClose} aria-label="Close account details"><X size={18} /></button>
      </header>

      {error ? <LoadError message={error} onRetry={reload} /> : !data ? <div className={styles.skeleton} role="status"><span className={styles.srOnly}>Loading account</span>{Array.from({ length: 5 }, (_, index) => <i key={index} />)}</div> : <div className={styles.drawerBody} data-loading={loading}>
        <div className={styles.drawerMeta}><AccountStatus account={account} /><span>Joined {formatDate(account.joined_at)}</span><span title={formatTime(account.last_active)}>Last active: {timeAgo(account.last_active)}</span></div>
        {account.is_suspended && <p className={styles.reason}><strong>Suspension reason:</strong> {account.suspension_reason || 'Not recorded'}</p>}

        <div className={styles.facts}>
          <div><strong>{number.format(account.reports)}</strong><span>Total reports</span></div>
          <div><strong>{number.format(account.runs_30d)}</strong><span>Runs in 30 days</span></div>
          <div><strong>{number.format(data.active_days_30d)}</strong><span>Active days in 30</span></div>
        </div>

        <section><h3>Runs per day</h3>
          {account.runs_30d ? <div className={styles.drawerChart} role="img" aria-label={`${plural(account.runs_30d, 'run')} over the last 30 days`}><ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.daily} margin={{ top: 8, right: 0, left: -28, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--color-border)" />
              <XAxis dataKey="date" tickFormatter={formatDay} minTickGap={36} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: 'var(--u-muted)' }} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: 'var(--u-muted)' }} />
              <Tooltip content={<ChartTip unit="run" />} cursor={{ fill: 'var(--u-tint)' }} />
              <Bar dataKey="runs" fill="var(--brand-blue)" radius={[4, 4, 0, 0]} maxBarSize={14} />
            </BarChart></ResponsiveContainer></div> : <p className={styles.quiet}>No runs in the last 30 days.</p>}
        </section>

        <section><h3>Reports by type</h3>
          {account.modules.length ? <ul className={styles.bars}>{account.modules.map((item, index) => <li key={item.module}>
            <div><span>{moduleLabel(item.module)}</span><strong>{number.format(item.runs)}</strong></div>
            <div className={styles.track}><motion.i initial={{ width: 0 }} animate={{ width: `${item.runs / most * 100}%` }} transition={{ delay: 0.1 + index * 0.04, duration: 0.6, ease: [0.22, 1, 0.36, 1] }} /></div></li>)}</ul> : <p className={styles.quiet}>No detailed reports recorded yet.</p>}
          {undated > 0 && <p className={styles.note}>{plural(undated, 'earlier report')} counted before report types were recorded.</p>}
        </section>

        <section><h3>Latest runs</h3>
          {data.recent_runs.length ? <ul className={styles.runList}>{data.recent_runs.map(run => <li key={run.id}><div><strong>{run.type}</strong><small>{formatTime(run.created_at)}</small></div><RunStatus status={run.status} /></li>)}</ul> : <p className={styles.quiet}>Nothing here yet.</p>}
          {data.recent_runs.length > 0 && <Link className={styles.textLink} href={`/admin/usage?account=${encodeURIComponent(username)}`}>See all usage <ArrowRight size={15} /></Link>}
        </section>
      </div>}

      {account && <footer className={styles.drawerFoot}>
        <button type="button" className={styles.primary} onClick={() => onEmail(account)}><Mail size={16} />Send email</button>
        {account.role !== 'admin' && <button type="button" className={styles.button} data-tone={account.is_suspended ? undefined : 'bad'} onClick={() => onSuspend(account)}>{account.is_suspended ? <><RotateCcw size={16} />Restore account</> : <><Ban size={16} />Suspend</>}</button>}
      </footer>}
    </motion.aside>
  </div>, document.body);
}
