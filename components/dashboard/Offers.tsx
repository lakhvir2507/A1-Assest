"use client"
import {useState} from "react"
import {QRCodeCanvas} from "qrcode.react"

type Side="A"|"B"
type Receipt={ref:string;side:Side;at:string}
export type Trial={item:string;price:number;cost:number;floor:number;A:number;B:number;receipts:Receipt[];viewsA:number;viewsB:number;spendA:number;spendB:number}
const money=(p:number)=>(p/100).toLocaleString("en-IN",{style:"currency",currency:"INR"})
const sides:Side[]=["A","B"]
const paisa=(v:string)=>/^\d{1,7}(\.\d{1,2})?$/.test(v)?Math.round(Number(v)*100):-1
const count=(v:string)=>/^\d{1,7}$/.test(v)?Number(v):-1
const initial={item:"",price:"",cost:"",floor:"",A:"5",B:"10"}
function compute(t:Trial,s:Side){
 const price=Math.round(t.price*(100-t[s])/100)
 const unit=price-t.cost
 const orders=t.receipts.filter(r=>r.side===s).length
 const spend=t[("spend"+s) as "spendA"|"spendB"]
 const views=t[("views"+s) as "viewsA"|"viewsB"]
 return {price,unit,orders,profit:orders*unit-spend,views,spend,rate:views>=orders&&views?(100*orders/views).toFixed(2)+"%":"—"}
}
export default function Offers({id,saved,busy,save,apply}:{id:string;saved?:Trial;busy:boolean;save:(t:Trial)=>Promise<boolean>;apply:(v:{orders:number;revenue:number;costs:number;spend:number})=>void}){
 const [draft,set]=useState(initial)
 const [ref,R]=useState(""),[notice,N]=useState("")
 const [metrics,M]=useState({viewsA:String(saved?.viewsA??0),viewsB:String(saved?.viewsB??0),spendA:String((saved?.spendA??0)/100),spendB:String((saved?.spendB??0)/100)})
 const t:Trial=saved??{item:draft.item.trim(),price:paisa(draft.price),cost:paisa(draft.cost),floor:paisa(draft.floor),A:count(draft.A),B:count(draft.B),receipts:[],viewsA:0,viewsB:0,spendA:0,spendB:0}
 const ready=t.price>0&&t.cost>=0&&t.floor>=0
 const max=ready?Math.floor(100*(t.price-t.cost-t.floor)/t.price):-1
 const valid=ready&&t.item&&t.A!==t.B&&[t.A,t.B].every(n=>n>=0&&n<=max)
 const a=compute(t,"A"),b=compute(t,"B")
 const code=(s:Side)=>"LL-"+id.slice(0,8).toUpperCase()+"-"+s
 const compare=a.views>0&&b.views>0&&a.views>=a.orders&&b.views>=b.orders&&t.receipts.length>0
 const diff=compare?a.profit/a.views-b.profit/b.views:0
 async function persist(next:Trial,msg:string){
   N("Saving…")
   const ok=await save(next)
   N(ok?msg:"Couldn’t save. Refresh to check for changes on another device before retrying.")
   return ok
 }
 async function redeem(side:Side){
   const key=ref.trim().toUpperCase()
   if(!key)return N("Enter the receipt ID first.")
   if(t.receipts.some(r=>r.ref===key))return N("This receipt has already been counted.")
   if(await persist({...t,receipts:[{ref:key,side,at:new Date().toISOString()},...t.receipts]},"Sale recorded for "+side+"."))R("")
 }
 function update(){
   const next={...t,viewsA:count(metrics.viewsA),viewsB:count(metrics.viewsB),spendA:paisa(metrics.spendA),spendB:paisa(metrics.spendB)}
   if(Math.min(next.viewsA,next.viewsB,next.spendA,next.spendB)<0)return N("Use whole audience counts and nonnegative spend with up to two decimals.")
   if(next.viewsA<a.orders||next.viewsB<b.orders)return N("Each audience must cover its recorded sales.")
   void persist(next,"Comparison updated.")
 }
 return <section className="offerlab">
 <style>{'.offerlab{padding:clamp(12px,2vw,24px);border:1px solid #30443d;border-radius:18px;background:linear-gradient(130deg,#13241f,#101216 55%);color:#edf6f3;font-size:14px;min-width:0;overflow-wrap:anywhere}.offerlab *{box-sizing:border-box}.offerlab h3{font-size:21px;letter-spacing:-.5px;margin:4px 0}.offerlab p,.offerlab small{display:block;color:#afbdbb;font-size:13px;line-height:1.55;margin:7px 0}.offerlab b{color:#99efcc}.offerlab .pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,212px),1fr));gap:12px;margin:14px 0}.offerlab article{background:#161b20;border-radius:14px;border:1px solid #32393d;padding:16px;min-width:0}.offerlab article+article b{color:#c9bcff}.offerlab label{display:grid;gap:5px;color:#ced9d8;font-size:12px;margin:8px 0;min-width:0}.offerlab input{border-radius:9px;background:#0c1013;color:white;padding:10px;border:1px solid #384143;width:100%;font:inherit;font-size:15px}.offerlab button{margin:4px 6px 4px 0;padding:9px 14px;border-radius:20px;background:#25332f;color:#d9f9ed;cursor:pointer;border:1px solid #406156;font-size:13px}.offerlab button.primary{background:#98f5cd;color:#091511;font-weight:650}.offerlab button:disabled{opacity:.45;cursor:default}.offerlab .warn{color:#ffcf95}.offerlab canvas{display:block;max-width:100%;border-radius:8px;margin:12px 0}.offerlab fieldset{padding:0;margin:0;border:none;min-width:0}.offerlab strong{display:block;font-size:23px;margin:6px 0}.offerlab summary{cursor:pointer;margin:12px 0}'}</style>
 <b>OFFER TEST · A/B</b>
 <h3>{saved?t.item:"How much can you discount?"}</h3>
 <fieldset disabled={busy}>
 {!saved?<><p>Set a minimum profit per unit before advertising costs. Both offers must meet it.</p>
 <div className="pair">{(Object.keys(initial) as (keyof typeof initial)[]).map((k,i)=><label key={k}>{["Product or service","Regular price ₹","Unit cost ₹","Minimum profit ₹","A · Discount %","B · Discount %"][i]}<input value={draft[k]} maxLength={i?10:64} inputMode={i===0?"text":i>3?"numeric":"decimal"} onChange={e=>set({...draft,[k]:e.target.value})}/></label>)}</div>
 {ready&&(max<0?<p className="warn">Regular price is below cost plus minimum profit.</p>:<b>Maximum whole discount {max}% · Minimum price {money(t.cost+t.floor)}</b>)}</>:<p>Regular {money(t.price)} · Cost {money(t.cost)} · Minimum profit {money(t.floor)} per unit</p>}
 <div className="pair">{sides.map(s=>{
 const x=compute(t,s),ok=ready&&t[s]>=0&&t[s]<=100
 const qr="coupon-"+id+s
 return <article key={s}><b>Offer {s} · {t[s]>=0?t[s]+"% off":"Enter a whole %"}</b>
 <strong>{ok?money(x.price):"—"}</strong>
 {ok&&<small className={x.unit<t.floor?"warn":""}>{money(x.unit)} per sale {x.unit<t.floor?"· Below minimum":""}</small>}
 {saved&&<>
 <code>{code(s)}</code>
 <QRCodeCanvas id={qr} size={480} marginSize={4} level="M" style={{width:152,height:"auto"}} value={[code(s),t.item,t[s]+"% off","INR "+(x.price/100).toFixed(2),"Show at checkout"].join("\n")}/>
 <button type="button" onClick={()=>{const el=document.getElementById(qr) as HTMLCanvasElement;const link=document.createElement("a");link.href=el.toDataURL();link.download=code(s)+".png";link.click()}}>Download QR {s}</button>
 <p>{x.orders} {x.orders===1?"sale":"sales"} · {money(x.orders*x.price)} revenue<br/>{x.rate} conversion · {money(x.profit)} net profit</p>
 {(["views","spend"] as const).map(k=>{const field=(k+s) as keyof typeof metrics;return <label key={k}>{k==="views"?"People reached":"Ad spend ₹"} · {s}<input inputMode={k==="views"?"numeric":"decimal"} value={metrics[field]} onChange={e=>M({...metrics,[field]:e.target.value})}/></label>})}
 </>}</article>})}</div>
 {!saved?<><p>Starting locks both prices for this campaign. Use two different whole percentages. Split comparable audiences evenly and show each person one offer.</p>
 <button type="button" className="primary" disabled={!valid} onClick={()=>persist(t,"Offers saved. Download each QR for its audience.")}>Start A/B test</button></>:<>
 <button type="button" onClick={update}>Save reach &amp; spend</button>
 <p>{compare?(diff===0?"Equal net profit per person reached.":"Offer "+(diff>0?"A":"B")+" leads by "+money(Math.abs(diff))+" per person reached.")+" Based on saved figures only. Small samples can mislead.":"Record sales and update both audience counts to compare profit per person reached."}</p>
 <h3>Redeem at checkout</h3>
 <p>Scan with a phone to read the offer. Match its code, then record one paid unit per receipt. Scans alone never count as sales.</p>
 <label>Receipt ID · no customer details<input value={ref} maxLength={48} onChange={e=>R(e.target.value)}/></label>
 {sides.map(s=><button type="button" key={s} className="primary" disabled={!ref.trim()} onClick={()=>redeem(s)}>Redeem {s}</button>)}
 <details><summary>Receipt history ({t.receipts.length})</summary>{t.receipts.map(r=><div key={r.ref}>{r.side} · {r.ref} · {new Date(r.at).toLocaleString()} <button type="button" onClick={()=>{if(confirm("Remove this sale from the test?"))void persist({...t,receipts:t.receipts.filter(v=>v.ref!==r.ref)},"Sale removed.")}}>Undo</button></div>)}</details>
 <small>Use saved test totals only if the whole campaign ran through these two codes. Views and enquiries stay unchanged.</small>
 <button type="button" disabled={!t.receipts.length} onClick={()=>{
   if(!confirm("Replace orders, revenue, costs and spend in the form below with saved A/B totals? Review before saving."))return
   apply({orders:t.receipts.length,revenue:(a.orders*a.price+b.orders*b.price)/100,costs:t.receipts.length*t.cost/100,spend:(a.spend+b.spend)/100})
   N("Copied to campaign totals. Review and select Save results below.")
 }}>Use A/B totals below</button></>}
 </fieldset><p role="status" className="warn">{notice}</p></section>
}
