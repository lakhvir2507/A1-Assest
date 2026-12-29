"use client";

import { opportunity } from "@/lib/opportunity"
import { Plus } from "lucide-react";
import {usePage,Composer} from "./Desk"
import { useMemo, useState, useContext } from "react";
import type { BusinessRow } from "@/lib/business/profile";
import Health from "./Health";
import SalesImport from "./SalesImport";
import DayEditor from "@/components/dashboard/DayEditor";

export type Metric = {
  day: string;
  revenue_paise: number;
  orders: number;
  new_customers: number | null;
  spend_paise: number | null;
  revision: number;
};

type Range = 7 | 30 | 90;

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const inr2 = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const fmt = new Intl.NumberFormat("en-IN");

function addDays(iso: string, delta: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function shortDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

// Use the same keyboard model for both filters and the daily chart.
function moveSelection(e: React.KeyboardEvent<HTMLButtonElement>) {
  const buttons = Array.from(e.currentTarget.parentElement!.querySelectorAll("button"));
  const i = buttons.indexOf(e.currentTarget);
  const target = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: buttons.length - 1 }[e.key];
  if (target === undefined) return;
  e.preventDefault();
  const button = buttons[(target + buttons.length) % buttons.length];
  button.focus();
  button.click();
}

function Segments<T extends string | number>({ label, options, value, onChange, panel }: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
  panel: string;
}) {
  return (
    <div className="ll-segmented" role="tablist" aria-label={label}>
      {options.map(([id, text]) => (
        <button key={id} id={`${panel}-${id}`} type="button" role="tab"
          aria-selected={value === id} aria-controls={panel} tabIndex={value === id ? 0 : -1}
          className={`ll-seg ${value === id ? "is-active" : ""}`}
          onKeyDown={moveSelection} onClick={() => onChange(id)}>
          {text}
        </button>
      ))}
    </div>
  );
}

export default function Analytics({
  business,
  rows,
  today,
  unavailable,
}: {
  business: BusinessRow;
  rows: Metric[];
  today: string;
  unavailable: boolean;
}) {
  const view=usePage()
  const {range,setRange} = useContext(Composer);
  const [metric, setMetric] = useState<"revenue" | "orders">("revenue");
  const [editing, setEditing] = useState<Metric | null | undefined>(undefined); // undefined = closed
  const [hover, setHover] = useState<number | null>(null);
  const [focusedDay, setFocusedDay] = useState<number | null>(null);
  const activeDay = hover ?? focusedDay;

  const byDay = useMemo(() => {
    const m = new Map<string, Metric>();
    for (const r of rows) m.set(r.day, r);
    return m;
  }, [rows]);

  const days = useMemo(() => {
    const out: string[] = [];
    for (let i = range - 1; i >= 0; i--) out.push(addDays(today, -i));
    return out;
  }, [range, today]);

  const rangedRows = useMemo(
    () => days.map((d) => byDay.get(d)).filter((r): r is Metric => Boolean(r)),
    [days, byDay]
  );

  const kpis = useMemo(() => {
    const revenuePaise = rangedRows.reduce((s, r) => s + r.revenue_paise, 0);
    const orders = rangedRows.reduce((s, r) => s + r.orders, 0);
    const knownNC = rangedRows.filter((r) => r.new_customers !== null);
    const newCustomers = knownNC.reduce((s, r) => s + (r.new_customers ?? 0), 0);
    const spendRows = rangedRows.filter((r) => r.spend_paise !== null);
    const spend = spendRows.reduce((s, r) => s + (r.spend_paise ?? 0), 0);
    return {
      revenuePaise,
      orders,
      aovPaise: orders > 0 ? Math.round(revenuePaise / orders) : null,
      newCustomers,
      ncCoverage: knownNC.length,
      logged: rangedRows.length,
      spendPaise: spend,
      spendCoverage: spendRows.length,
    };
  }, [rangedRows]);

  const insights = useMemo(() => {
    let best: Metric | null = null;
    for (const r of rangedRows) {
      if (!best || r.revenue_paise > best.revenue_paise) best = r;
    }

    const slowest = unavailable ? null : opportunity(rangedRows, today, range, business.closed_weekdays ?? []);
    return { best, slowest };
  }, [rangedRows, business.closed_weekdays, today, range, unavailable]);
  const tip = insights.slowest;

  const chart = useMemo(() => {
    const values = days.map((d) => {
      const r = byDay.get(d);
      if (!r) return null;
      return metric === "revenue" ? r.revenue_paise : r.orders;
    });
    const max = Math.max(...values.map((v) => v ?? 0), 0);
    // Four intervals. Round up in whole orders or paise, including zero-only ranges.
    const raw = Math.max(1, max / 4);
    const unit = 10 ** Math.floor(Math.log10(raw));
    const step = Math.ceil(raw / unit) * unit;
    const ticks = [4, 3, 2, 1, 0].map(i => {
      const amount = step * i;
      return metric === "orders" ? fmt.format(amount)
        : (amount % 100 ? inr2 : inr).format(amount / 100);
    });
    return { values, max: step * 4, ticks };
  }, [days, byDay, metric]);

  const closedNote = (business.closed_weekdays ?? []).length
    ? `Closed on ${(business.closed_weekdays ?? []).join(", ")}.`
    : "Open all week.";

  const canWrite = !unavailable;
  const recent = useMemo(() => {
    const sorted = [...rows].sort((a,b) => b.day.localeCompare(a.day));
    return view === "overview" ? sorted.slice(0, 7) : sorted;
  }, [rows,view]);

  return (
    <section className="ll-analytics">
      {editing !== undefined && canWrite && (
        <DayEditor demo={business.owner_id==="demo"}
          day={editing?.day ?? today}
          existing={editing ?? null}
          today={today}
          minDay={addDays(today, -89)}
          rows={rows}
          onClose={() => setEditing(undefined)}
        />
      )}

      {unavailable && (
        <div className="ll-banner ll-banner-warn" role="alert">
          <p>
            Analytics data is temporarily unavailable, so past figures can&apos;t be shown or edited
            right now. Nothing below is estimated — totals will appear as soon as the connection is
            restored.
          </p>
        </div>
      )}

      <header className="ll-analytics-header">
        <div>
          <h1 className="ll-analytics-title">{view==="trends"?"Performance":view==="history"?"Daily log":"Overview"}</h1>
          <time className="today" dateTime={today}>{new Date(today+"T12:00:00").toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short",year:"numeric"})}</time>
        </div>
        <button
          type="button"
          className="ll-btn ll-btn-ghost"
          disabled={!canWrite}
          onClick={() => setEditing(null)}
        >
          <Plus size={16} aria-hidden="true" /> Log day
        </button>
      </header>

      <div className="ll-controls"><h2>Business performance</h2>
        <Segments<Range> label="Date range" panel="range-data" value={range}
          options={[[7,"7d"], [30,"30d"], [90,"90d"]]}
          onChange={next => { setHover(null); setRange(next); }} />
      </div>
      <div id="range-data" role="tabpanel" aria-labelledby={`range-data-${range}`}>
        <p className="ll-range-note">
          {kpis.logged} of {range} days logged · last 90 days kept · {closedNote}
        </p>

        <div className="ll-kpis">
          <div className="ll-kpi">
            <span className="ll-kpi-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M3 17l5-6 4 3 6-8" />
                <path d="M3 21h18" />
              </svg>
            </span>
            <span className="ll-kpi-label">Revenue</span>
            <span className="ll-kpi-value">
              {kpis.logged > 0 ? inr.format(kpis.revenuePaise / 100) : "—"}
            </span>
          </div>
          <div className="ll-kpi">
            <span className="ll-kpi-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="4" y="8" width="16" height="12" rx="2" />
                <path d="M8 8V6a4 4 0 018 0v2" />
              </svg>
            </span>
            <span className="ll-kpi-label">Orders</span>
            <span className="ll-kpi-value">{kpis.logged > 0 ? fmt.format(kpis.orders) : "—"}</span>
          </div>
          <div className="ll-kpi">
            <span className="ll-kpi-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="12" cy="12" r="8" />
                <path d="M12 8v8M9.5 10h5" />
              </svg>
            </span>
            <span className="ll-kpi-label">Avg order value</span>
            <span className="ll-kpi-value">
              {kpis.aovPaise !== null ? inr2.format(kpis.aovPaise / 100) : "—"}
            </span>
          </div>
          <div className="ll-kpi">
            <span className="ll-kpi-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="10" cy="9" r="3" />
                <path d="M4 20c0-3.3 2.7-5 6-5s6 1.7 6 5" />
                <path d="M17 7a3 3 0 010 5" />
              </svg>
            </span>
            <span className="ll-kpi-label">First-time customers</span>
            <span className="ll-kpi-value">{kpis.ncCoverage > 0 ? fmt.format(kpis.newCustomers) : "—"}</span>
            {kpis.ncCoverage > 0 && kpis.ncCoverage < kpis.logged && (
              <span className="ll-kpi-note">
                from {kpis.ncCoverage} of {kpis.logged} logged days
              </span>
            )}
          </div>
        </div>

        <div className="ll-hero-banner">
          <div className="ll-hero-copy">
            {tip ? <>
                <div className="hero-tiny"><i/>Sales opportunity · {range} days</div>
                <p className="ll-hero-kicker">{tip.quietWeekday} sales are {tip.gap < 1 ? "under 1" : tip.gap > 99 && tip.gap < 100 ? "over 99" : Math.round(tip.gap)}% lower</p>
                <p className="ll-hero-goal">You averaged {inr2.format(tip.quietAvg / 100)} across {tip.count} {tip.quietWeekday}s and {inr2.format(tip.otherAvg / 100)} on other open days. Only weekdays logged twice or more count.</p>
                <a href="#new" aria-haspopup="dialog" className="studioLaunch ll-btn ll-btn-primary">Plan a {tip.quietWeekday} offer <span aria-hidden="true">↗</span></a>
            </> : <>
              <div className="hero-tiny"><i/>Business overview</div>
              <p className="ll-hero-kicker">Welcome back, {business.business_name}</p>
              <p className="ll-hero-goal">{business.goal?"Your goal is to "+business.goal.replace(/[.]+$/,"")+".":"Track sales and plan your next local campaign."}</p>
              <a href="#create" className="studioLaunch">Open growth assistant <span aria-hidden="true">↗</span></a>
            </>}
          </div>
          <div className="ll-hero-art" aria-hidden="true" />
        </div>

        <div className="ll-two-col">
          <section className="ll-panel" id="performance-chart" aria-label="Trends">
            <div className="ll-panel-head">
              <h2 className="ll-panel-title">Performance trend</h2>
              <Segments<"revenue" | "orders"> label="Chart metric" panel="metric-data" value={metric}
                options={[["revenue","Revenue"], ["orders","Orders"]]}
                onChange={next => { setHover(null); setMetric(next); }} />
            </div>
            <div id="metric-data" role="tabpanel" aria-labelledby={`metric-data-${metric}`}>
              {rangedRows.length === 0 ? (
                <div className="ll-empty">
                  <p className="ll-empty-title">No days logged in this range yet</p>
                  <p className="ll-empty-body">
                    Log your first day to unlock revenue trends, weekday insights, and spend coverage.
                  </p>
                  <button
                    type="button"
                    className="ll-btn ll-btn-primary"
                    disabled={!canWrite}
                    onClick={() => setEditing(null)}
                  >
                    Log your first day
                  </button>
                </div>
              ) : (
                <>
                  <div
                    className="ll-chart"
                    role="group"
                    aria-label={`${metric === "revenue" ? "Revenue" : "Orders"} for the last ${range} days`}
                  >
                    <div className="ll-scale" aria-hidden="true">
                      {chart.ticks.map(tick => <span key={tick}>{tick}</span>)}
                    </div>
                    <div className="ll-chart-bars">
                      {days.map((d, i) => {
                        const v = chart.values[i];
                        const pct = v !== null && chart.max > 0 ? (v / chart.max) * 100 : 0;
                        const isActive = activeDay === i;
                        return (
                          <button
                            key={d}
                            type="button"
                            tabIndex={i === (focusedDay ?? 0) ? 0 : -1}
                            onClick={e => e.currentTarget.focus()}
                            onKeyDown={moveSelection}
                            className={`ll-bar-wrap ${isActive ? "is-active" : ""}`}
                            aria-label={`${shortDate(d)}: ${
                              v === null
                                ? "no data"
                                : metric === "revenue"
                                  ? inr2.format(v / 100)
                                  : `${fmt.format(v)} orders`
                            }`}
                            onMouseEnter={() => setHover(i)}
                            onFocus={() => { setFocusedDay(i); setHover(null); }}
                            onMouseLeave={() => setHover((h) => (h === i ? null : h))}
                            onBlur={() => setFocusedDay(null)}
                          >
                            <span className="ll-bar-track">
                              {v === null ? (
                                <span className="ll-bar-gap" />
                              ) : v === 0 ? (
                                <span className="ll-bar-zero" />
                              ) : (
                                <span className="ll-bar" style={{ height: `${pct}%` }} />
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="ll-chart-axis" aria-hidden="true">
                      {[0, Math.floor(range / 2), range - 1].map(i =>
                        <span key={days[i]} className="ll-axis-label">{shortDate(days[i])}</span>
                      )}
                    </div>
                  </div>
                  <p className="ll-chart-readout">
                    {activeDay !== null && days[activeDay]
                      ? `${shortDate(days[activeDay])} · ${chart.values[activeDay] === null ? "No data"
                        : metric === "revenue" ? inr2.format(chart.values[activeDay]! / 100)
                        : `${fmt.format(chart.values[activeDay]!)} orders`}`
                      : "Select a day or use the arrow keys for details."}
                  </p>
                  {chart.values.includes(null) && <p className="ll-gap-key">
                    <span className="ll-bar-gap" aria-hidden="true" /> No data
                    <span className="ll-bar-zero" aria-hidden="true" /> Logged zero
                  </p>}
                </>
              )}
            </div>
          </section>

          <aside className="ll-panel ll-insights" aria-label="Insights">
            <h2 className="ll-panel-title">Insights</h2>
            <ul className="ll-insight-list">
              <li className="ll-insight">
                <span className="ll-insight-label">Best day</span>
                <span className="ll-insight-value">
                  {insights.best
                    ? `${shortDate(insights.best.day)} · ${inr.format(insights.best.revenue_paise / 100)}`
                    : "—"}
                </span>
                {insights.best && (
                  <p className="ll-insight-note">
                    Your strongest day in this range. Note what drove it and repeat it.
                  </p>
                )}
              </li>
              <li className="ll-insight">
                <span className="ll-insight-label">Quietest weekday</span>
                <span className="ll-insight-value">
                  {insights.slowest ? insights.slowest.quietWeekday : "—"}
                </span>
                <p className="ll-insight-note">
                  {insights.slowest
                    ? `${insights.slowest.quietWeekday} averages the lowest revenue among your open weekdays. Consider a targeted offer that day.`
                    : range === 7 ? "Switch to 30 or 90 days to compare repeated weekdays." : "Need at least two open weekdays with two or more logged days each, and a single clear lowest day, to compare fairly."}
                </p>
              </li>
              <li className="ll-insight">
                <span className="ll-insight-label">Marketing spend</span>
                <span className="ll-insight-value">
                  {kpis.spendCoverage > 0 ? inr.format(kpis.spendPaise / 100) : "—"}
                </span>
                {kpis.spendCoverage > 0 && (
                  <p className="ll-insight-note">
                    Known for {kpis.spendCoverage} of {kpis.logged} logged days in this range.
                  </p>
                )}
              </li>
            </ul>
          </aside>
        </div>
      </div>

      {view==="overview" && !unavailable && <Health rows={rows} today={today} closed={business.closed_weekdays ?? []} />}
      <section className="ll-panel" id="log-list" aria-label="Log history">
        <div className="ll-panel-head">
          <h2 className="ll-panel-title">Log history</h2>
          {view==="overview" && canWrite && rows.length<=7 && <a className="ll-view-all" href="#history">Daily log & CSV import →</a>}
          {recent.length < rows.length
            ? <a className="ll-view-all" href="#history">View all {rows.length} days →</a>
            : <span className="ll-range-note">Last 90 days · {rows.length} {rows.length === 1 ? "day" : "days"} logged</span>}
        </div>
        {view==="history" && canWrite && <SalesImport demo={business.owner_id==="demo"} today={today} rows={rows} />}
        {rows.length === 0 ? (
          <p className="ll-empty-body">
            Nothing logged yet. Use the Log day button above to record revenue, orders, first-time
            customers, and marketing spend — you can edit any day for up to 90 days.
          </p>
        ) : (
          <table className="ll-history">
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Revenue</th>
                <th scope="col">Orders</th>
                <th scope="col">{view === "overview" ? "First-time Customers" : "First-time"}</th>
                <th scope="col">{view === "overview" ? "Marketing Spend" : "Spend"}</th>
                <th scope="col">
                  <span className={view === "overview" ? undefined : "ll-visually-hidden"}>Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {recent.map((r) => (
                <tr key={r.day}>
                  <td>{shortDate(r.day)}</td>
                  <td>{inr2.format(r.revenue_paise / 100)}</td>
                  <td>{fmt.format(r.orders)}</td>
                  <td>{r.new_customers !== null ? fmt.format(r.new_customers) : "—"}</td>
                  <td>{r.spend_paise !== null ? inr2.format(r.spend_paise / 100) : "—"}</td>
                  <td>
                    <button
                      type="button"
                      className="ll-btn ll-btn-ghost"
                      disabled={!canWrite}
                      aria-label={`Edit ${shortDate(r.day)}`}
                      onClick={() => setEditing(r)}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </section>
  );
}
