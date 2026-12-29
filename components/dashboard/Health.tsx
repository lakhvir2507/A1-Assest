import {useState} from "react";
import {aiFetch} from "@/lib/demo/client";
import type {Metric} from "./Analytics";

function evaluate(rows:Metric[],today:string,closed:string[]){
  const map = new Map(rows.map(row=>[row.day,row]));
  const days = closed.map(day=>day.toLowerCase());
  const pairs = Array.from({length:14},(_,i)=>{
    const date = (offset:number)=>new Date(Date.parse(today)-(i+1+offset)*86400000);
    const a=map.get(date(14).toISOString().slice(0,10));
    const b=map.get(date(0).toISOString().slice(0,10));
    const weekday=date(0).toLocaleDateString("en-US",{weekday:"long",timeZone:"UTC"}).toLowerCase();
    return a && b && !days.includes(weekday) ? {a,b} : null;
  }).filter(pair=>pair!==null);
  const total = (key:"a"|"b")=>pairs.reduce((sum,p)=>sum+p[key].revenue_paise,0);
  const before=total("a"), after=total("b");
  if (pairs.length<7 || !before) return null;
  const known=pairs.filter(p=>p.a.new_customers!==null && p.b.new_customers!==null);
  const customers=(key:"a"|"b")=>known.reduce((sum,p)=>sum+(p[key].new_customers??0),0);
  const regular=pairs.filter(p=>p.a.revenue_paise>0);
  const change=(after/before-1)*100;
  const stable=regular.filter(p=>p.b.revenue_paise>=p.a.revenue_paise*0.9).length/regular.length*100;
  const acquisition=known.length>=7 && customers("a") ? (customers("b")/customers("a")-1)*100 : null;
  // The growth components score 50 at flat sales, 0 at -25% and 100 at +25%.
  const points=(pct:number)=>Math.min(100,Math.max(0,50+2*pct));
  const score=Math.round((points(change)*50+stable*30+(acquisition===null?0:points(acquisition)*20))/(acquisition===null?80:100));
  return {score,change,stable,acquisition,count:pairs.length};
}

export default function Health({rows,today,closed}:{rows:Metric[];today:string;closed:string[]}){
  const summary=evaluate(rows,today,closed);
  const [busy,setBusy]=useState(false);
  const [answer,setAnswer]=useState({key:"",text:""});
  const key=JSON.stringify(summary);
  async function explain(){
    setBusy(true);
    try{
      const r=await aiFetch("/api/campaign",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({kind:"health",summary})});
      if(!r.ok)throw Error();
      const data=await r.json();
      if(!data.recommendation)throw Error();
      setAnswer({key,text:data.recommendation});
    }catch{
      setAnswer({key,text:"AI is unavailable. Your calculated score and next step are still available."});
    }finally{setBusy(false);}
  }
  return <details className="growthCard health">
    <summary>Business health · {summary ? summary.score+"/100" : "More data needed"}</summary>
    <p>Last 14 completed days compared with the 14 before them. Only matching logged weekdays count. Scheduled closures are excluded.</p>
    {summary ? <>
      <div className="growthGrid">
        <div>Revenue change<strong>{summary.change.toFixed(1)}%</strong></div>
        <div>Consistent days<strong>{summary.stable.toFixed(0)}%</strong></div>
        <div>New customer change<strong>{summary.acquisition===null?"Insufficient data":summary.acquisition.toFixed(1)+"%"}</strong></div>
      </div>
      <p>Based on {summary.count} pairs. {summary.change<0?"Test a quiet-day offer and track redemptions.":summary.acquisition!==null && summary.acquisition<0?"Try a referral offer for first-time customers.":"Review your best day and repeat one tactic next week."}</p>
      <details><summary>How we calculate this score</summary>
        <p>Revenue change counts for 50%, consistency 30%, and new customer change 20%. Flat growth scores 50 points. Each percentage point gained or lost adds or removes two points, capped at 0 and 100. Consistency is the share of days retaining at least 90% of earlier nonzero sales. Without seven matched customer entries and a positive baseline, we omit that component and rescale the rest. This indicator does not measure profit.</p>
      </details>
      <button className="ll-btn ll-btn-ghost" onClick={explain} disabled={busy}>{busy?"Reviewing…":"Explain score with AI"}</button>
      <p role="status">{answer.key===key ? answer.text : "Only score components and the number of matched days are sent for AI review."}</p>
    </> : <p>Log at least seven pairs of open days two weeks apart with some sales in the earlier period. <a href="#history">Open daily log</a></p>}
  </details>;
}
