import {useState} from "react";
import {useRouter} from "next/navigation";
import {parseSales,salesHeader} from "@/lib/salesCsv";
import {importSales} from "@/app/dashboard/actions";
import {importDemoRows} from "@/lib/demo/client";
import type {Metric} from "./Analytics";

export default function SalesImport({demo,today,rows}:{demo:boolean;today:string;rows:Metric[]}) {
  const [preview,setPreview]=useState<{csv:string;days:Metric[]}|null>(null);
  const [note,setNote]=useState("");
  const [busy,setBusy]=useState(false);
  const router=useRouter();
  async function review(file:File) {
    setBusy(true); setPreview(null); setNote("");
    try {
      if(file.size>65536) throw Error("Choose a CSV under 64 KB.");
      const csv=await file.text();
      const days=parseSales(csv,today);
      const conflict=days.find(d=>rows.some(r=>r.day===d.day));
      if(conflict) throw Error(conflict.day+" is already logged. Remove existing dates before importing.");
      setPreview({csv,days});
    } catch(e){setNote(e instanceof Error ? e.message : "Cannot read that file.")}
    finally {setBusy(false);}
  }
  async function save(){
    if(!preview||busy)return;
    setBusy(true);
    try {
      const error=demo ? importDemoRows(preview.days) : await importSales(preview.csv);
      if(error){setNote(error);return;}
      setNote(preview.days.length===1 ? "Imported 1 daily entry." : "Imported "+preview.days.length+" daily entries.");
      setPreview(null);
      if(!demo)router.refresh();
    } catch {setNote("Could not confirm the import. Check your log before retrying.");}
    finally {setBusy(false);}
  }
  return <details className="growthCard">
    <summary>Import sales CSV</summary>
    <p>One row per day from the last 90 days. Use YYYY-MM-DD and plain rupee amounts. First-time customers and spend are optional. Existing dates are protected.</p>
    <p><a download="LocalLift-sales.csv" href={"data:text/csv;charset=utf-8,"+encodeURIComponent(salesHeader+"\r\n")}>Download template</a></p>
    <label className="ll-btn ll-btn-ghost">Choose CSV
      <input type="file" disabled={busy} accept=".csv,text/csv" onChange={e=>{
        const file=e.target.files?.[0];e.target.value="";if(file)void review(file);
      }}/>
    </label>
    {preview && <>
      <div style={{maxHeight:220,overflow:"auto"}}>
        <table className="ll-history"><caption>Preview only · {preview.days.length} days</caption>
          <thead><tr>{["Date","Revenue","Orders","First-time","Spend"].map(h=><th key={h}>{h}</th>)}</tr></thead>
          <tbody>{preview.days.map(d=><tr key={d.day}><td>{d.day}</td><td>₹{(d.revenue_paise/100).toFixed(2)}</td>
            <td>{d.orders}</td><td>{d.new_customers??"—"}</td><td>{d.spend_paise===null?"—":"₹"+(d.spend_paise/100).toFixed(2)}</td></tr>)}</tbody>
        </table>
      </div>
      <button className="ll-btn ll-btn-primary" disabled={busy} onClick={save}>Confirm import</button>{" "}
      <button className="ll-btn ll-btn-ghost" disabled={busy} onClick={()=>{setPreview(null);setNote("")}}>Cancel</button>
    </>}
    <p role="status">{busy?"Working…":note}</p>
  </details>;
}
