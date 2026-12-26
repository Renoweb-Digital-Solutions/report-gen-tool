'use client';

/**
 * Pipeline usage dashboard rendered by AdminWorkspace at /admin/usage.
 *
 * ACTIVE USERS: DAU/WAU/MAU for the whole platform, scoped only by the period.
 * PIPELINE RUNS: totals, trend, rankings, busy hours and a paged log, scoped by
 * the period plus pipeline, account and result. Both halves use server records,
 * unlike AnalyticsDashboard, which reports consented browser interactions.
 *
 * Failed runs are not stored by the backend, so no success rate is displayed.
 */
import { useCallback, useEffect, useId, useState } from 'react';
import { motion, MotionConfig } from 'framer-motion';
import { Activity, RefreshCw, Search, X } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getAdminAccounts, getUsageOverview, getUsageRuns } from '@/app/lib/api';
import { MODULE_LABELS } from '@/app/lib/analyticsCatalog';
import { Avatar, ChartTip, CountUp, formatDay, formatTime, LoadError, moduleLabel, number, Pager, plural, RunStatus, timeAgo, useDebounced, useRemote } from './usageShared';
import styles from './usage.module.css';

// ============================================================================
// DISPLAY CONFIGURATION
// Metric keys and outcome values match the /admin/usage API contract.
// ============================================================================
const PERIODS = [{ id: 1, label: 'Today' }, { id: 7, label: '7 days' }, { id: 30, label: '30 days' }, { id: 90, label: '90 days' }];
const OUTCOMES = [{ id: '', label: 'All results' }, { id: 'Successful', label: 'Successful' }, { id: 'Partial', label: 'Partial' }];
const METRICS = [
  { id: 'dau', short: 'DAU', label: 'Daily active', window: 'Today', before: 'yesterday' },
  { id: 'wau', short: 'WAU', label: 'Weekly active', window: 'Last 7 days', before: 'the 7 days before' },
  { id: 'mau', short: 'MAU', label: 'Monthly active', window: 'Last 30 days', before: 'the 30 days before' },
];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const AXIS = { fontSize: 12, fill: 'var(--u-muted)' };

/** Turn 0–23 into a readable hour label. */
const hourLabel = hour => `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`;

/** Compare with an earlier window in words; no percentage from a zero base. */
function comparison(value, previous, before) {
  if (value === previous) return `Same as ${before}`;
  return `${number.format(Math.abs(value - previous))} ${value > previous ? 'more' : 'fewer'} than ${before}`;
}

/** Search accounts on the server and select one exact username as a filter. */
function AccountPicker({ value, onChange }) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [matches, setMatches] = useState([]);
  const [failed, setFailed] = useState(false);
  const term = useDebounced(text.trim());
  const listId = useId();
  useEffect(() => {
    if (!open || value) return undefined;
    let active = true;
    getAdminAccounts({ search: term, limit: 6, sort: 'reports' }).then(
      result => { if (active) { setMatches(result.accounts); setFailed(false); } },
      () => { if (active) { setMatches([]); setFailed(true); } },
    );
    return () => { active = false; };
  }, [term, open, value]);

  if (value) return <button type="button" className={styles.chip} onClick={() => onChange('')} aria-label={`Clear account filter ${value}`}><Avatar name={value} />{value}<X size={14} /></button>;
  // Close only when focus leaves the whole control, so options stay clickable.
  return <div className={styles.picker} onFocus={() => setOpen(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }} onKeyDown={event => { if (event.key === 'Escape') setOpen(false); }}>
    <label className={styles.search}><Search size={16} aria-hidden="true" /><span className={styles.srOnly}>Filter by account</span>
      <input type="search" value={text} maxLength={100} placeholder="All accounts" aria-expanded={open} aria-controls={listId} onChange={event => { setText(event.target.value); setOpen(true); }} /></label>
    {open && <motion.ul id={listId} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}>
      {matches.map(account => <li key={account.username}><button type="button" onClick={() => { onChange(account.username); setText(''); setOpen(false); }}><Avatar name={account.username} /><span>{account.username}<small>{plural(account.reports, 'report')}</small></span></button></li>)}
      {!matches.length && <li className={styles.quiet}>{failed ? 'Could not load accounts.' : 'No matching accounts'}</li>}
    </motion.ul>}
  </div>;
}

/** Ranked single-colour bars; each row is a button that applies its filter. */
function RankedBars({ rows, onChoose, empty }) {
  const max = Math.max(1, ...rows.map(row => row.runs));
  if (!rows.length) return <p className={styles.quiet}>{empty}</p>;
  return <ul className={styles.bars}>{rows.map((row, index) => <li key={row.id}>
    <button type="button" disabled={!onChoose || row.fixed} onClick={() => onChoose(row.id)} title={row.fixed ? undefined : `Show only ${row.label}`}>
      <span className={styles.barLabel}>{row.avatar && <Avatar name={row.label} />}<span>{row.label}<small>{row.detail}</small></span></span><strong>{number.format(row.runs)}</strong>
      <span className={styles.track}><motion.i initial={{ width: 0 }} animate={{ width: `${row.runs / max * 100}%` }} transition={{ delay: index * 0.04, duration: 0.6, ease: [0.22, 1, 0.36, 1] }} /></span>
    </button></li>)}</ul>;
}

/** Weekday-by-hour grid in one blue scale; the caption reads out the hovered cell. */
function Heatmap({ grid }) {
  const [hover, setHover] = useState(null);
  const cells = grid.flatMap((row, day) => row.map((runs, hour) => ({ day, hour, runs })));
  const peak = cells.reduce((best, cell) => cell.runs > best.runs ? cell : best, cells[0]);
  const shown = hover || peak;
  const describe = cell => `${WEEKDAYS[cell.day]} ${hourLabel(cell.hour)}: ${plural(cell.runs, 'run')}`;
  return <div onMouseLeave={() => setHover(null)}>
    <p className={styles.readout}>{peak.runs ? <>{!hover && 'Busiest: '}<strong>{describe(shown)}</strong></> : 'No runs in this period.'}</p>
    <div className={styles.heat} role="img" aria-label={peak.runs ? `Runs by weekday and hour. Busiest is ${describe(peak)}.` : 'No runs by weekday and hour.'}>
      {grid.map((row, day) => <div key={WEEKDAYS[day]}><span>{WEEKDAYS[day]}</span>
        {/* Non-empty cells start at 22% so a single run is still visible. */}
        {row.map((runs, hour) => <i key={hour} data-on={runs > 0} style={runs ? { '--level': `${22 + runs / peak.runs * 78}%` } : undefined} onMouseEnter={() => setHover({ day, hour, runs })} />)}</div>)}
      <div className={styles.heatAxis}><span />{[0, 6, 12, 18].map(hour => <small key={hour}>{hourLabel(hour)}</small>)}</div>
    </div>
  </div>;
}

/** Own all usage filters and compose the two report sections plus the run log. */
export default function UsagePanel({ initialAccount = '' }) {
  const [days, setDays] = useState(30);
  const [dates, setDates] = useState(null);
  const [draft, setDraft] = useState({ start: '', end: '' });
  const [custom, setCustom] = useState(false);
  const [rangeError, setRangeError] = useState('');
  const [metric, setMetric] = useState('dau');
  const [module, setModule] = useState('');
  const [account, setAccount] = useState(initialAccount);
  const [outcome, setOutcome] = useState('');
  const [page, setPage] = useState(1);

  // ==========================================================================
  // READS
  // One query describes both requests, so chart totals match the log rows.
  // ==========================================================================
  const range = dates || { days };
  const query = JSON.stringify({ ...range, module, account, outcome });
  const loadOverview = useCallback(() => getUsageOverview(JSON.parse(query)), [query]);
  const loadRuns = useCallback(() => getUsageRuns({ ...JSON.parse(query), page, limit: 10 }), [query, page]);
  const overview = useRemote(loadOverview);
  const log = useRemote(loadRuns);
  const data = overview.data;

  /** Every filter change returns the log to its first page. */
  function change(setter, value) { setter(value); setPage(1); }
  /** Choose a preset and leave custom mode. */
  function choosePeriod(value) { setCustom(false); setRangeError(''); setDates(null); change(setDays, value); }
  /** Apply both custom dates together; the API enforces the same 90-day limit. */
  function applyDates(event) {
    event.preventDefault();
    const span = (Date.parse(draft.end) - Date.parse(draft.start)) / 86400000;
    if (!Number.isFinite(span) || span < 0 || span >= 90) { setRangeError('Choose a range of 1 to 90 days.'); return; }
    setRangeError(''); change(setDates, { ...draft });
  }
  /** Refresh both reads without changing filters. */
  function refresh() { overview.reload(); log.reload(); }

  const chosen = METRICS.find(item => item.id === metric);
  const runs = data?.runs;
  const busy = overview.loading || log.loading;
  const filtered = module || account || outcome;

  return <MotionConfig reducedMotion="user"><div className={styles.stack}>
    {/* PERIOD: the only control that affects every number on the page. */}
    <div className={styles.pageBar}>
      <div className={styles.segment} role="group" aria-label="Period">
        {PERIODS.map(item => { const on = !custom && days === item.id; return <button type="button" key={item.id} aria-pressed={on} onClick={() => choosePeriod(item.id)}>{on && <motion.i layoutId="usage-period" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}<span>{item.label}</span></button>; })}
        <button type="button" aria-pressed={custom} onClick={() => setCustom(true)}>{custom && <motion.i layoutId="usage-period" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}<span>Custom</span></button>
      </div>
      {custom && <form className={styles.dates} onSubmit={applyDates}>
        <label><span className={styles.srOnly}>From</span><input type="date" required value={draft.start} onChange={event => setDraft(value => ({ ...value, start: event.target.value }))} /></label><span>to</span>
        <label><span className={styles.srOnly}>To</span><input type="date" required value={draft.end} onChange={event => setDraft(value => ({ ...value, end: event.target.value }))} /></label>
        <button type="submit" className={styles.button}>Apply</button>{rangeError && <p role="alert">{rangeError}</p>}</form>}
      <div className={styles.toolbarEnd}>{data && <span className={styles.muted}>{formatDay(data.start)} – {formatDay(data.end)}, India time</span>}
        <button type="button" className={styles.iconButton} onClick={refresh} disabled={busy} aria-label="Refresh usage" title="Refresh"><RefreshCw size={16} className={busy ? styles.spin : ''} /></button></div>
    </div>

    {overview.error ? <div className={styles.card}><LoadError message={overview.error} onRetry={overview.reload} /></div>
      : !data ? <div className={`${styles.card} ${styles.skeleton}`} role="status"><span className={styles.srOnly}>Loading usage</span>{Array.from({ length: 7 }, (_, index) => <i key={index} />)}</div> : <>
        {/* ACTIVE USERS: each tile is also the switch for the chart beside it. */}
        <motion.section className={`${styles.card} ${styles.active}`} data-loading={overview.loading} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <div className={styles.metricList} role="group" aria-label="Active user measure">
            {METRICS.map(item => <button type="button" key={item.id} aria-pressed={metric === item.id} onClick={() => setMetric(item.id)}>
              {metric === item.id && <motion.i layoutId="usage-metric" transition={{ type: 'spring', stiffness: 380, damping: 36 }} />}
              <span><b>{item.label}</b><abbr title={`${item.label} users`}>{item.short}</abbr></span><strong><CountUp value={data.active[item.id]} /></strong>
              <small>{item.id === 'dau' ? `So far today. Yesterday: ${number.format(data.active.previous_dau)}` : comparison(data.active[item.id], data.active[`previous_${item.id}`], item.before)}</small></button>)}
          </div>
          <div className={styles.activeChart}>
            <header><div><h2>{chosen.label} users</h2><p>{metric === 'dau' ? 'Accounts active on each day' : `Different accounts active in the ${metric === 'wau' ? '7' : '30'} days up to each date`}</p></div>
              <div className={styles.sticky}><strong>{data.active.stickiness == null ? '–' : `${data.active.stickiness}%`}</strong><span>of monthly users are active on an average day</span></div></header>
            <div className={styles.chartLarge} role="img" aria-label={`${chosen.label} users from ${data.start} to ${data.end}. Values are in the chart data table below.`}><ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.active.daily} margin={{ top: 12, right: 12, left: -24, bottom: 0 }}>
                <defs><linearGradient id="usageArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--brand-blue)" stopOpacity={0.28} /><stop offset="100%" stopColor="var(--brand-blue)" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid vertical={false} stroke="var(--color-border)" />
                <XAxis dataKey="date" tickFormatter={formatDay} minTickGap={40} tickLine={false} axisLine={false} tick={AXIS} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={AXIS} />
                <Tooltip content={<ChartTip unit="account" />} cursor={{ stroke: 'var(--u-muted)', strokeWidth: 1 }} />
                {/* A one-day period has no line to draw, so its point is shown. */}
                <Area type="monotone" dataKey={metric} stroke="var(--brand-blue)" strokeWidth={2} fill="url(#usageArea)" dot={data.active.daily.length === 1 ? { r: 5 } : false} activeDot={{ r: 5, stroke: 'var(--color-white)', strokeWidth: 2 }} animationDuration={600} />
              </AreaChart></ResponsiveContainer></div>
            <p className={styles.note}>{data.visits_since ? `Sign-in visits are counted from ${formatDay(data.visits_since)}. Before that, only days with a completed run count as active.` : 'Visit tracking starts with the next signed-in visit. Until then, only days with a completed run count as active.'}</p>
          </div>
        </motion.section>
      </>}

    {/* PIPELINE RUNS: this filter row scopes everything below it. */}
    <div className={styles.sectionHead}><div><h2>Pipeline runs</h2><p>Completed audits saved to account history</p></div>
      <div className={styles.filterRow}>
        <AccountPicker value={account} onChange={value => change(setAccount, value)} />
        <label className={styles.select}><span className={styles.srOnly}>Pipeline</span><select value={module} onChange={event => change(setModule, event.target.value)}><option value="">All pipelines</option>{Object.entries(MODULE_LABELS).filter(([id]) => id !== 'site').map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        <label className={styles.select}><span className={styles.srOnly}>Result</span><select value={outcome} onChange={event => change(setOutcome, event.target.value)}>{OUTCOMES.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        {filtered && <button type="button" className={styles.button} onClick={() => { setModule(''); setAccount(''); change(setOutcome, ''); }}>Clear</button>}
      </div></div>

    {data && !overview.error && <div className={styles.grid} data-loading={overview.loading}>
      <section className={`${styles.card} ${styles.span}`}><header className={styles.cardHead}><div><h3>Runs per day</h3><p>{comparison(runs.total, runs.previous, 'the previous period')}</p></div>
        <div className={styles.totals}><div><strong><CountUp value={runs.total} /></strong><span>Runs</span></div><div><strong><CountUp value={runs.accounts} /></strong><span>Accounts</span></div><div><strong><CountUp value={runs.outcomes.Partial || 0} /></strong><span>Partial</span></div></div></header>
        <div className={styles.chart} role="img" aria-label={`${plural(runs.total, 'run')} from ${data.start} to ${data.end}`}><ResponsiveContainer width="100%" height="100%">
          <BarChart data={runs.daily} margin={{ top: 12, right: 12, left: -24, bottom: 0 }}><CartesianGrid vertical={false} stroke="var(--color-border)" />
            <XAxis dataKey="date" tickFormatter={formatDay} minTickGap={40} tickLine={false} axisLine={false} tick={AXIS} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={AXIS} />
            <Tooltip content={<ChartTip unit="run" />} cursor={{ fill: 'var(--u-tint)' }} /><Bar dataKey="runs" fill="var(--brand-blue)" radius={[4, 4, 0, 0]} maxBarSize={24} animationDuration={600} /></BarChart></ResponsiveContainer></div></section>
      <section className={styles.card}><header className={styles.cardHead}><div><h3>Most used pipelines</h3><p>Select one to filter</p></div></header>
        <RankedBars rows={data.modules.map(item => ({ id: item.module, label: moduleLabel(item.module), runs: item.runs, detail: plural(item.accounts, 'account'), fixed: item.module === 'other' }))} onChoose={id => change(setModule, id)} empty="No runs match these filters." /></section>
      <section className={styles.card}><header className={styles.cardHead}><div><h3>Top accounts</h3><p>Select one to filter</p></div></header>
        <RankedBars rows={data.top_accounts.map(item => ({ id: item.username, label: item.username, runs: item.runs, detail: `Last run ${timeAgo(item.last_run)}`, avatar: true }))} onChoose={name => change(setAccount, name)} empty="No accounts match these filters." /></section>
      <section className={`${styles.card} ${styles.span}`}><header className={styles.cardHead}><div><h3>Busiest hours</h3><p>When runs finish, by weekday and hour</p></div></header><Heatmap grid={data.heatmap} /></section>
    </div>}

    {/* RUN LOG: every recorded run for the current filters, newest first. */}
    <section className={styles.card} aria-label="Run log" aria-busy={log.loading}><header className={styles.cardHead}><div><h3>All runs</h3><p>Newest first</p></div></header>
      {log.error ? <LoadError message={log.error} onRetry={log.reload} /> : !log.data ? <div className={styles.skeleton} role="status"><span className={styles.srOnly}>Loading runs</span>{Array.from({ length: 5 }, (_, index) => <i key={index} />)}</div>
        : !log.data.runs.length ? <div className={styles.empty}><Activity size={28} aria-hidden="true" /><strong>No runs found</strong><p>Try a longer period or fewer filters.</p></div>
          : <><div className={styles.tableWrap} data-loading={log.loading}><table className={styles.table}><thead><tr><th>Account</th><th>Pipeline</th><th>Result</th><th>Finished</th></tr></thead>
            <tbody key={`${query}-${log.data.page}`}>{log.data.runs.map((run, index) => <motion.tr key={run.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.02, duration: 0.22 }}>
              <td><div className={styles.person}><Avatar name={run.username} /><div><button type="button" className={styles.nameButton} onClick={() => change(setAccount, run.username)} title="Show only this account">{run.username || 'Unknown account'}</button></div></div></td>
              <td>{run.type}</td><td><RunStatus status={run.status} /></td><td><span title={formatTime(run.created_at)}>{timeAgo(run.created_at)}</span><small>{formatTime(run.created_at)}</small></td></motion.tr>)}</tbody></table></div>
            <Pager page={log.data.page} limit={log.data.limit} total={log.data.total} noun="run" onChange={setPage} busy={log.loading} /></>}
    </section>

    {/* TABLE VIEW: gives keyboard and screen-reader users every charted value. */}
    {data && !overview.error && <details className={`${styles.card} ${styles.dataTable}`}><summary>View chart data as tables</summary>
      <div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>Date</th><th>DAU</th><th>WAU</th><th>MAU</th><th>Runs</th></tr></thead><tbody>{data.active.daily.map((row, index) => <tr key={row.date}><td>{formatDay(row.date)}</td><td>{row.dau}</td><td>{row.wau}</td><td>{row.mau}</td><td>{runs.daily[index].runs}</td></tr>)}</tbody></table></div>
      <div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>Runs by hour</th>{Array.from({ length: 24 }, (_, hour) => <th key={hour}>{hour}</th>)}</tr></thead><tbody>{data.heatmap.map((row, day) => <tr key={WEEKDAYS[day]}><td>{WEEKDAYS[day]}</td>{row.map((value, hour) => <td key={hour}>{value}</td>)}</tr>)}</tbody></table></div></details>}
  </div></MotionConfig>;
}
