import type { Metric } from "./Analytics";

const money = (n: number) => (n / 100).toLocaleString("en-IN", {style:"currency", currency:"INR"});
const dayLabel = (d: string) => new Date(d).toLocaleDateString("en-IN", {
  weekday:"short", day:"numeric", month:"short", timeZone:"UTC"
});

export default function Comparison({date, rows}: {date:unknown; rows:Metric[]}) {
  const valid = typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)
    && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10) === date;
  const previous = valid ? new Date(Date.parse(date)-7*86400000).toISOString().slice(0,10) : "";
  const before = rows.find(row => row.day === previous);
  const after = rows.find(row => row.day === date);
  const delta = before && after ? after.revenue_paise - before.revenue_paise : 0;
  return <section className="growthCard comparison" aria-label="Campaign comparison" aria-live="polite">
    <h3>Campaign day vs. a week earlier</h3>
    {!valid ? <p>Set a campaign date to compare sales.</p> : <>
      <div className="growthGrid">
        {[previous, date].map((day,i) => {
          const row = i ? after : before;
          return <div key={day}><span>{i ? "Campaign" : "Previous"} · {dayLabel(day)}</span>
            <strong>{row ? money(row.revenue_paise) : "No entry"}</strong>
            {row && <span>{row.orders} orders</span>}
          </div>;
        })}
        {before && after && <div><span>Revenue change</span>
          <strong>{delta > 0 ? "+" : ""}{money(delta)}</strong>
          {before.revenue_paise ? <span>{(delta / before.revenue_paise * 100).toFixed(1)}%</span>
            : <span>No percentage from a zero baseline</span>}
        </div>}
      </div>
      <p>{before && after ? "These are whole-day sales. Other factors may explain the change. Track redemptions separately."
        : <>Both dates need sales entries in the last 90 days. <a href="#history">Review daily log</a></>}</p>
    </>}
  </section>;
}
