"use client";

import {usePage} from "./Desk"
import { useMemo, useState } from "react";
import type { BusinessRow } from "@/lib/business/profile";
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

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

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

function weekdayIndex(iso: string) {
  return new Date(`${iso}T00:00:00Z`).getUTCDay();
}

function shortDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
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
  const [range, setRange] = useState<Range>(30);
  const [metric, setMetric] = useState<"revenue" | "orders">("revenue");
  const [editing, setEditing] = useState<Metric | null | undefined>(undefined); // undefined = closed
  const [hover, setHover] = useState<number | null>(null);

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

    // Weekday revenue averages, excluding scheduled closed weekdays.
    const closed = new Set((business.closed_weekdays ?? []).map((d) => d.toLowerCase()));
    const buckets = new Map<number, { total: number; n: number }>();
    for (const r of rangedRows) {
      const wd = weekdayIndex(r.day);
      if (closed.has(WEEKDAYS[wd].toLowerCase())) continue;
      const b = buckets.get(wd) ?? { total: 0, n: 0 };
      b.total += r.revenue_paise;
      b.n += 1;
      buckets.set(wd, b);
    }
    const comparable = [...buckets.entries()].filter(([, b]) => b.n >= 2);
    // Quietest weekday: unique minimum only (no ties).
    let slowest: { wd: number; avg: number } | null = null;
    if (comparable.length >= 2) {
      const avgs = comparable.map(([wd, b]) => ({ wd, avg: b.total / b.n }));
      const min = Math.min(...avgs.map((a) => a.avg));
      const atMin = avgs.filter((a) => a.avg === min);
      if (atMin.length === 1) slowest = atMin[0];
    }

    return { best, slowest };
  }, [rangedRows, business.closed_weekdays]);

  const chart = useMemo(() => {
    const values = days.map((d) => {
      const r = byDay.get(d);
      if (!r) return null;
      return metric === "revenue" ? r.revenue_paise : r.orders;
    });
    const max = Math.max(...values.map((v) => v ?? 0), 0);
    return { values, max };
  }, [days, byDay, metric]);

  const closedNote = (business.closed_weekdays ?? []).length
    ? `Closed on ${(business.closed_weekdays ?? []).join(", ")}.`
    : "Open all week.";

  const canWrite = !unavailable;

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
        <h1 className="ll-analytics-title">{view==="trends"?"Performance":view==="history"?"Daily log":"Overview"}</h1>
        <span className="today">{new Date(today+"T12:00:00").toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short",year:"numeric"})}</span>
        <button
          type="button"
          className="ll-btn ll-btn-primary"
          disabled={!canWrite}
          onClick={() => setEditing(null)}
        >
          <span aria-hidden="true">＋</span> Log day
        </button>
      </header>

      <div className="ll-hero-banner">
        <div className="ll-hero-copy">
          <div className="hero-tiny"><i/>Business overview</div>
          <p className="ll-hero-kicker">Welcome back, {business.business_name}</p>
          <p className="ll-hero-goal">{business.goal?"Your goal is to "+business.goal.replace(/[.]+$/,"")+".":"Track sales and plan your next local campaign."}</p>
          <a href="#create" className="studioLaunch">Open growth assistant <span aria-hidden="true">↗</span></a>
        </div>
        <div className="ll-hero-art" aria-hidden="true" />
      </div>

      <div className="ll-controls"><h2>Business performance</h2>
        <div className="ll-segmented" role="tablist" aria-label="Date range">
          {([7, 30, 90] as Range[]).map((r) => (
            <button
              key={r}
              type="button"
              role="tab"
              aria-selected={range === r}
              className={`ll-seg ${range === r ? "is-active" : ""}`}
              onClick={() => setRange(r)}
            >
              {r}d
            </button>
          ))}
        </div>
        <p className="ll-range-note">
          {kpis.logged} of {range} days logged · last 90 days kept · {closedNote}
        </p>
      </div>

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

      <div className="ll-two-col">
        <section className="ll-panel" id="performance-chart" aria-label="Trends">
          <div className="ll-panel-head">
            <h2 className="ll-panel-title">{metric === "revenue" ? "Revenue" : "Orders"}</h2>
            <div className="ll-segmented ll-segmented-sm" role="tablist" aria-label="Chart metric">
              <button
                type="button"
                role="tab"
                aria-selected={metric === "revenue"}
                className={`ll-seg ${metric === "revenue" ? "is-active" : ""}`}
                onClick={() => setMetric("revenue")}
              >
                Revenue
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={metric === "orders"}
                className={`ll-seg ${metric === "orders" ? "is-active" : ""}`}
                onClick={() => setMetric("orders")}
              >
                Orders
              </button>
            </div>
          </div>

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
                role="img"
                aria-label={`${metric === "revenue" ? "Revenue" : "Orders"} for the last ${range} days`}
              >
                <div className="ll-chart-bars">
                  {days.map((d, i) => {
                    const v = chart.values[i];
                    const pct = v !== null && chart.max > 0 ? (v / chart.max) * 100 : 0;
                    const isActive = hover === i;
                    return (
                      <button
                        key={d}
                        type="button"
                        className={`ll-bar-wrap ${isActive ? "is-active" : ""}`}
                        aria-label={`${shortDate(d)}: ${
                          v === null
                            ? "no data"
                            : metric === "revenue"
                              ? inr.format(v / 100)
                              : `${fmt.format(v)} orders`
                        }`}
                        onMouseEnter={() => setHover(i)}
                        onFocus={() => setHover(i)}
                        onMouseLeave={() => setHover((h) => (h === i ? null : h))}
                        onBlur={() => setHover((h) => (h === i ? null : h))}
                      >
                        <span className="ll-bar-track">
                          {v === null ? (
                            <span className="ll-bar-gap" />
                          ) : v === 0 ? (
                            <span className="ll-bar-zero" />
                          ) : (
                            <span className="ll-bar" style={{ height: `${Math.max(pct, 4)}%` }} />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="ll-chart-axis" aria-hidden="true">
                  {days.map((d, i) =>
                    i % Math.ceil(range / 6) === 0 ? (
                      <span key={d} className="ll-axis-label">
                        {shortDate(d)}
                      </span>
                    ) : null
                  )}
                </div>
              </div>
              <p className="ll-chart-readout" aria-live="polite">
                {hover !== null && chart.values[hover] !== null
                  ? `${shortDate(days[hover])} · ${
                      metric === "revenue"
                        ? inr2.format(chart.values[hover]! / 100)
                        : `${fmt.format(chart.values[hover]!)} orders`
                    }`
                  : "Hover or focus a bar to see that day's value. Gaps are unlogged days."}
              </p>
            </>
          )}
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
                {insights.slowest ? WEEKDAYS[insights.slowest.wd] : "—"}
              </span>
              <p className="ll-insight-note">
                {insights.slowest
                  ? `${WEEKDAYS[insights.slowest.wd]} averages the lowest revenue among your open weekdays. Consider a targeted offer that day.`
                  : "Need at least two open weekdays with two or more logged days each, and a single clear lowest day, to compare fairly."}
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

      <section className="ll-panel" id="log-list" aria-label="Log history">
        <div className="ll-panel-head">
          <h2 className="ll-panel-title">Log history</h2>
          <span className="ll-range-note">Last 90 days · {rows.length} {rows.length === 1 ? "day" : "days"} logged</span>
        </div>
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
                <th scope="col">First-time</th>
                <th scope="col">Spend</th>
                <th scope="col">
                  <span className="ll-visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {[...rows].sort((a, b) => (a.day < b.day ? 1 : -1)).map((r) => (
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
