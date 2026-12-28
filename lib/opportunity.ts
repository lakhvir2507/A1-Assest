const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export type WindowDays = 7 | 30 | 90;
type Sale = { day: string; revenue_paise: number };

export function opportunity(rows: Sale[], today: string, range: WindowDays, closed: string[] = []) {
  const end = Date.parse(today);
  const skip = new Set(closed.map(day => day.toLowerCase()));
  const buckets = weekdays.map(name => ({name, total: 0, count: 0}));
  for (const row of rows) {
    const date = Date.parse(row.day);
    if (!Number.isFinite(date) || date > end || date <= end - range * 86400000) continue;
    const bucket = buckets[new Date(date).getUTCDay()];
    if (skip.has(bucket.name.toLowerCase())) continue;
    bucket.total += row.revenue_paise;
    bucket.count++;
  }
  const ranked = buckets.filter(b => b.count >= 2)
    .map(b => ({...b, avg: b.total / b.count}))
    .sort((a,b) => a.avg - b.avg);
  if (ranked.length < 2 || ranked[0].avg === ranked[1].avg) return null;
  const [quiet, ...rest] = ranked;
  const otherAvg = rest.reduce((s,b) => s+b.total,0) / rest.reduce((s,b) => s+b.count,0);
  const delta = (weekdays.indexOf(quiet.name) - new Date(end).getUTCDay() + 7) % 7;
  return {
    quietWeekday: quiet.name, quietAvg: quiet.avg, count: quiet.count, otherAvg,
    gap: 100 * (1 - quiet.avg / otherAvg),
    target: new Date(end + delta * 86400000).toISOString().slice(0,10)
  };
}

// Amounts in paise. Every discounted regular sale also costs the lost margin.
export function checkOffer(price: number, cost: number, discount: number, spend: number, regular: number) {
  if (![price,cost,discount,spend,regular].every(n => Number.isSafeInteger(n) && n >= 0)
    || price === 0 || discount > 100 || regular > 100000 || Math.max(price,cost,spend)>1e9) return null;
  const sale = Math.round(price * (100 - discount) / 100);
  const margin = sale - cost;
  const recovery = spend + regular * (price - sale);
  return { sale, margin, recovery, extra: margin > 0 ? Math.ceil(recovery / margin) : null };
}
