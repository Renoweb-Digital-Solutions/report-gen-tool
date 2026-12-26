'use client';

/**
 * Account directory rendered by AdminWorkspace at /admin and /admin/users.
 * The server searches, sorts and pages (ten rows), so this never downloads every
 * account. Selecting a row opens AccountDrawer with the detailed usage history.
 * Email and suspension dialogs stay in AdminWorkspace: this panel only asks for
 * them, and reloads when the parent changes `version` after a saved action.
 */
import { useCallback, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { Ban, ChevronRight, Mail, RefreshCw, RotateCcw, Search, UserRoundSearch } from 'lucide-react';
import { getAdminAccounts } from '@/app/lib/api';
import AccountDrawer from './AccountDrawer';
import { AccountStatus, Avatar, CountUp, formatTime, LoadError, moduleLabel, number, Pager, plural, Sparkline, timeAgo, useDebounced, useRemote } from './usageShared';
import styles from './usage.module.css';

const PAGE_SIZE = 10;
// IDs match the status values validated by GET /admin/accounts.
const FILTERS = [{ id: 'all', label: 'All' }, { id: 'active', label: 'Active' }, { id: 'inactive', label: 'Inactive' }, { id: 'suspended', label: 'Suspended' }];

/** Render summary figures, controls, the paged directory and the detail drawer. */
export default function AccountsPanel({ version, onEmail, onSuspend }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState('recent');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const term = useDebounced(search.trim());

  // ==========================================================================
  // DIRECTORY READ
  // version is a dependency on purpose: it refetches after suspend/unsuspend.
  // ==========================================================================
  const load = useCallback(() => getAdminAccounts({ page, limit: PAGE_SIZE, search: term, status, sort }), [page, term, status, sort, version]);
  const { data, loading, error, reload } = useRemote(load);
  const summary = data?.summary;

  /** Any new filter starts at page one, since the old page may no longer exist. */
  function change(setter, value) { setter(value); setPage(1); }

  return <MotionConfig reducedMotion="user"><div className={styles.stack}>
    {summary && <motion.section className={styles.strip} aria-label="Account summary" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <div><span>Accounts</span><strong><CountUp value={summary.total} /></strong><small>{number.format(summary.new_30d)} joined in the last 30 days</small></div>
      <div><span>Active today</span><strong><CountUp value={summary.active_today} /></strong><small>Opened the app or ran an audit</small></div>
      <div><span>Active in 30 days</span><strong><CountUp value={summary.active_30d} /></strong>
        <div className={styles.meter} role="img" aria-label={`${summary.active_30d} of ${summary.total} accounts`}><motion.i initial={{ width: 0 }} animate={{ width: `${summary.total ? summary.active_30d / summary.total * 100 : 0}%` }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} /></div></div>
      <div><span>Reports generated</span><strong><CountUp value={summary.reports} /></strong><small>All accounts, all time</small></div>
    </motion.section>}

    <section className={styles.card} aria-label="Accounts" aria-busy={loading}>
      <div className={styles.toolbar}>
        <label className={styles.search}><Search size={16} aria-hidden="true" /><span className={styles.srOnly}>Search accounts</span>
          <input type="search" value={search} maxLength={100} placeholder="Search name or email" onChange={event => change(setSearch, event.target.value)} /></label>
        <div className={styles.segment} role="group" aria-label="Account status">
          {FILTERS.map(item => <button type="button" key={item.id} aria-pressed={status === item.id} onClick={() => change(setStatus, item.id)}>
            {/* The shared layoutId slides one highlight between options. */}
            {status === item.id && <motion.i layoutId="account-filter" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}<span>{item.label}</span></button>)}
        </div>
        <label className={styles.select}><span>Sort by</span><select value={sort} onChange={event => change(setSort, event.target.value)}>
          <option value="recent">Recently active</option><option value="reports">Most reports</option><option value="newest">Newest</option><option value="name">Name</option></select></label>
        <div className={styles.toolbarEnd}>
          <button type="button" className={styles.iconButton} onClick={reload} disabled={loading} aria-label="Refresh accounts" title="Refresh"><RefreshCw size={16} className={loading ? styles.spin : ''} /></button>
          <button type="button" className={styles.primary} onClick={() => onEmail(null)}><Mail size={16} />Send email</button>
        </div>
      </div>

      {error ? <LoadError message={error} onRetry={reload} /> : !data ? <div className={styles.skeleton} role="status"><span className={styles.srOnly}>Loading accounts</span>{Array.from({ length: 6 }, (_, index) => <i key={index} />)}</div>
        : !data.accounts.length ? <div className={styles.empty}><UserRoundSearch size={28} aria-hidden="true" /><strong>No matching accounts</strong><p>Try another name, email or status.</p>
          <button type="button" className={styles.button} onClick={() => { setSearch(''); change(setStatus, 'all'); }}>Clear filters</button></div>
          : <div className={styles.tableWrap} data-loading={loading}>
            <table className={styles.table}>
              <thead><tr><th>Account</th><th>Status</th><th className={styles.optional}>Last active</th><th>Reports</th><th className={styles.optional}>Last 14 days</th><th className={styles.wide}>Most used</th><th><span className={styles.srOnly}>Actions</span></th></tr></thead>
              {/* Changing the key replays the short entrance for each new page or filter. */}
              <tbody key={`${data.page}-${status}-${sort}-${term}`}>
                {data.accounts.map((account, index) => <motion.tr key={account.username} className={styles.clickable} onClick={() => setSelected(account.username)}
                  initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.025, duration: 0.25 }}>
                  <td><div className={styles.person}><Avatar name={account.username} /><div>
                    {/* The real button gives keyboard users the same action as a row click. */}
                    <button type="button" className={styles.nameButton} onClick={event => { event.stopPropagation(); setSelected(account.username); }}>{account.username}</button>
                    {account.role === 'admin' && <em>Admin</em>}<small>{account.email || 'No email recorded'}</small></div></div></td>
                  <td><AccountStatus account={account} /></td>
                  <td className={styles.optional}><span title={formatTime(account.last_active)}>{timeAgo(account.last_active)}</span></td>
                  <td><strong className={styles.figure}>{number.format(account.reports)}</strong><small>{number.format(account.runs_30d)} in 30 days</small></td>
                  <td className={styles.optional}><Sparkline values={account.trend} /></td>
                  <td className={styles.wide}>{account.top_module ? moduleLabel(account.top_module) : <span className={styles.muted}>None yet</span>}</td>
                  <td><div className={styles.rowActions} onClick={event => event.stopPropagation()}>
                    <button type="button" className={styles.iconButton} onClick={() => onEmail(account)} aria-label={`Email ${account.username}`} title="Send email"><Mail size={16} /></button>
                    {account.role !== 'admin' && <button type="button" className={styles.iconButton} data-tone={account.is_suspended ? undefined : 'bad'} onClick={() => onSuspend(account)} aria-label={`${account.is_suspended ? 'Restore' : 'Suspend'} ${account.username}`} title={account.is_suspended ? 'Restore account' : 'Suspend account'}>{account.is_suspended ? <RotateCcw size={16} /> : <Ban size={16} />}</button>}
                    <ChevronRight size={16} className={styles.muted} aria-hidden="true" />
                  </div></td>
                </motion.tr>)}
              </tbody>
            </table>
          </div>}
      {data && !error && <Pager page={data.page} limit={data.limit} total={data.total} noun="account" onChange={setPage} busy={loading} />}
      {summary?.truncated && <p className={styles.note}>Showing the first {plural(summary.total, 'account')} only.</p>}
    </section>

    <AnimatePresence>{selected && <AccountDrawer key={selected} username={selected} version={version} onClose={() => setSelected(null)} onEmail={onEmail} onSuspend={onSuspend} />}</AnimatePresence>
  </div></MotionConfig>;
}
