export const salesHeader = "date,revenue,orders,new_customers,spend";
export function parseSales(csv:string, today:string) {
  if (typeof csv !== "string" || csv.length > 65536) throw Error("Choose a CSV under 64 KB.");
  const [first,...lines] = csv.trim().split(/\r?\n/);
  const columns = (line:string) => line.split(",").map(c => c.trim().replace(/^"([^"]*)"$/, "$1").trim());
  const headers = columns(first).map(h=>h.toLowerCase());
  const allowed = salesHeader.split(",");
  if (headers.some(h=>!allowed.includes(h)) || new Set(headers).size!==headers.length ||
      !allowed.slice(0,3).every(h=>headers.includes(h))) throw Error("Use the template headers. Date, revenue and orders are required.");
  const seen = new Set<string>();
  const oldest = new Date(Date.parse(today)-89*86400000).toISOString().slice(0,10);
  const rows = lines.flatMap((line,i)=>{
    if (!line.trim()) return [];
    const fields = columns(line);
    function fail(message:string):never { throw Error(`Row ${i+2}: ${message}`); }
    if (fields.length !== headers.length) fail("Check the number of columns. Use plain numbers without commas.");
    const [day,sales,count,nc,spend] = allowed.map(h=>fields[headers.indexOf(h)] ?? "");
    if (!/^\d{4}-\d\d-\d\d$/.test(day) || !Number.isFinite(Date.parse(day)) ||
      new Date(day).toISOString().slice(0,10)!==day || day<oldest || day>today)
      fail("Use a valid YYYY-MM-DD within the last 90 days.");
    if (seen.has(day)) fail("Duplicate date "+day);
    seen.add(day);
    function money(s:string) {
      if (!/^\d{1,9}(\.\d{1,2})?$/.test(s)) fail("Use nonnegative rupee amounts with up to two decimals.");
      return Math.round(Number(s)*100);
    }
    const revenue_paise = money(sales);
    if (!/^\d{1,7}$/.test(count) || +count>1000000 || (revenue_paise>0 && !+count)) fail("Check order count. Sales need at least one order.");
    if (nc && (!/^\d{1,7}$/.test(nc) || +nc>+count)) fail("First-time customers cannot exceed orders.");
    return [{day, revenue_paise, orders:+count, new_customers:nc ? +nc : null, spend_paise:spend ? money(spend) : null, revision:1}];
  });
  if (!rows.length || rows.length>90) throw Error("Include 1 to 90 daily entries.");
  return rows;
}
