"use client"
import {useEffect,useRef} from "react"
import {createPortal} from "react-dom"
import type {Trial} from "./Offers"
import {useBrand} from "./BrandKit"

type Stats={views:number;enquiries:number;orders:number;revenue:number;costs:number;spend:number}
type Props={name:string;headline:string;code:string;stats:Stats;trial?:Trial;lines:string[];close:()=>void;advice:string}
const money=(n:number)=>n.toLocaleString("en-IN",{style:"currency",currency:"INR"})
export default function Report({name,headline,code,stats:s,trial:t,lines,close,advice}:Props){
 const ref=useRef<HTMLDialogElement>(null),brand=useBrand()
 useEffect(()=>{const d=ref.current!;d.showModal();return()=>d.close()},[])
 const net=s.revenue-s.costs-s.spend
 const rows=t?(["A","B"] as const).map(side=>{
   const orders=t.receipts.filter(r=>r.side===side).length
   const price=Math.round(t.price*(100-t[side])/100)
   const reach=side==="A"?t.viewsA:t.viewsB,spend=side==="A"?t.spendA:t.spendB
   const profit=((price-t.cost)*orders-spend)/100
   return {side,orders,reach,price,profit,spend,per:reach>=orders&&reach?profit/reach:null}
 }):[]
 const diff=rows.length&&rows[0].per!==null&&rows[1].per!==null&&t?.receipts.length?rows[0].per-rows[1].per:null
 return createPortal(<dialog ref={ref} onCancel={close} className="campaignSheet">
 <style>{`
 .campaignSheet{color-scheme:light;background:white;color:#18232c;width:min(780px,95vw);max-width:96vw;max-height:90dvh;border:none;border-radius:18px;padding:0;margin:auto;font:14px/1.5 Arial,sans-serif;overflow:auto;overflow-wrap:anywhere}
 .campaignSheet::backdrop{background:#000b}.campaignSheet .actions{position:sticky;top:0;display:flex;gap:10px;background:#10161a;padding:12px;justify-content:flex-end}
 .campaignSheet button{border:none;border-radius:22px;padding:9px 16px;background:#a2f5d0;color:#13241b;cursor:pointer}
 .campaignSheet article{padding:clamp(16px,4vw,42px)}.campaignSheet h1{font:bold 30px/1.1 Arial;margin:12px 0;color:#122025}
 .campaignSheet h2{font:bold 17px/1.35 Arial;margin:22px 0 8px;break-after:avoid}.campaignSheet p{margin:8px 0;white-space:pre-line}
 .campaignSheet .stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin-top:20px}
 .campaignSheet .stats div{border:1px solid #cad6d4;padding:10px;border-radius:10px;font-size:12px;break-inside:avoid}
 .campaignSheet b{display:block;font-size:16px;color:#115a46}.campaignSheet .variant{border-top:1px solid #cedbd8;padding:10px 0;break-inside:avoid}
 .campaignSheet .heading{display:flex;gap:10px;align-items:center;padding-top:16px;border-top:6px solid #167457;font-weight:bold}
 @media screen and (max-width:510px){.campaignSheet .stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
 @media print{body:has(.campaignSheet)>:not(.campaignSheet){display:none!important}html:has(.campaignSheet),body:has(.campaignSheet){overflow:visible!important;height:auto!important;margin:0!important;background:white!important}
 .campaignSheet[open]{display:block!important;position:static!important;max-height:none!important;max-width:none!important;width:100%!important;height:auto!important;overflow:visible!important;margin:0!important;font-size:12px}
 .campaignSheet article{padding:0}.campaignSheet .actions,.campaignSheet::backdrop{display:none!important}@page{size:A4;margin:15mm}}
 `}</style>
 <div className="actions"><button onClick={close}>Close</button><button onClick={()=>window.print()}>Print / Save PDF</button></div>
 <article>
 <div className="heading" style={{borderColor:brand?.base}}>{brand?.logo&&<img width={54} height={54} alt="" src={brand.logo}/>}{name} · Campaign report</div>
 <h1>{headline}</h1>
 <p>{new Date().toLocaleDateString("en-IN",{dateStyle:"long"})} · Tracking code {code}</p>
 <div className="stats">{[["Revenue",money(s.revenue)],["Net profit",money(net)],["Marketing ROI",s.spend?(net*100/s.spend).toFixed(1)+"%":"No spend"],["Views",s.views],["Enquiries",s.enquiries],["Orders",s.orders],["Product costs",money(s.costs)],["Ad spend",money(s.spend)],["Average order",s.orders?money(s.revenue/s.orders):"—"]].map(([key,v])=><div key={key}>{key}<b>{v}</b></div>)}</div>
 <p>Campaign totals reflect the current results form. Net profit deducts product costs and marketing spend.</p>
 <h2>Recommended next step</h2><p>{advice}</p>
 {t&&<><h2>Offer comparison · {t.item}</h2><p>Regular price {money(t.price/100)} · Unit cost {money(t.cost/100)} · Minimum profit {money(t.floor/100)}</p>
 {rows.map(r=><div key={r.side} className="variant"><b>{r.side} · {t[r.side]}% off · {money(r.price/100)}</b>{r.reach} reached · {r.orders} redeemed · {money(r.spend/100)} spend · {money(r.profit)} net profit<br/>{r.per===null?"Check audience count":money(r.per)+" profit per person reached"}</div>)}
 <p>{diff===null?"More data needed.":diff===0?"Equal profit per person reached.":"Offer "+(diff>0?"A":"B")+" leads by "+money(Math.abs(diff))+" per person reached."} Saved test figures are shown separately. They are never added automatically.</p></>}
 {lines.length>0&&<><h2>Campaign materials</h2>{lines.map((line,i)=><p key={i}>{line}</p>)}</>}
 <p style={{borderTop:"1px solid #ccc",paddingTop:10,marginTop:20}}>LocalLift AI · Prepared for {name}</p>
 </article></dialog>,document.body)
}
