"use client"
import {useEffect,useState} from "react"
import Analytics,{type Metric} from "@/components/dashboard/Analytics"
import Growth from "@/components/dashboard/Growth"
import {OwnerBrand} from "@/components/dashboard/BrandKit"
import Toolkit from "@/components/dashboard/Toolkit"
import Tour from "./Tour"
import {Desk} from "@/components/dashboard/Desk"
import Workspace from "../workspace/Workspace"
import {demoBusiness as b,demoToday} from "@/lib/demo/sample"
import {demoRows,resetDemo} from "@/lib/demo/client"
import "@fontsource-variable/inter/index.css"
import "../dashboard/dashboard.css"
import "../dashboard/polish.css"
import "../workspace/work.css"
import "../dashboard/desk.css"
import "./demo.css"

function exit(reset=false){
 resetDemo()
 location.replace(reset?"/demo":"/")
}
export default function Demo(){
 const [rows,setRows]=useState<Metric[]>()
 const [left,counts]=useState<Record<string,number>>()
 const [note,show]=useState("")
 const [blocked,block]=useState(false)
 useEffect(()=>{
  const load=()=>{try{
   const prev=JSON.parse(sessionStorage.getItem("lift-demo-session-v1")||"{}")
   if(prev.expires&&prev.expires<=Date.now())resetDemo()
   setRows(demoRows())}catch{block(true)}}
  const notice=(e:Event)=>show((e as CustomEvent).detail)
  let n=0
  const check=async()=>{
   const id=++n
   const data=await fetch("/api/demo",{cache:"no-store"}).then(r=>r.json()).catch(()=>({offline:true}))
   if(id===n)counts(data)
  }
  load();void check()
  const timer=setInterval(()=>{try{if(Date.now()>=Number(JSON.parse(sessionStorage.getItem("lift-demo-session-v1")||"{}").expires||0))exit(true)}catch{block(true)}},30000)
  window.addEventListener("demo-day",load)
  window.addEventListener("demo-message",notice)
  window.addEventListener("demo-quota",check)
  return()=>{clearInterval(timer);window.removeEventListener("demo-day",load);window.removeEventListener("demo-message",notice);window.removeEventListener("demo-quota",check)}
 },[])
 if(blocked)return <p>Allow session storage to try this demo. <a href="/">Back home</a></p>
 if(!rows||!left)return <p role="status">Preparing your sample café…</p>
 const today=demoToday(),name=b.business_name!,city=b.city!
 const banner=<div className="demoBar">
 <div><b>Interactive demo</b><span>Sample data · This tab only · 24 hours</span></div>
 <div className="demoLinks"><Tour/><button onClick={()=>{if(confirm("Clear demo edits and restore the sample café? AI limits stay unchanged."))exit(true)}}>Reset</button><button onClick={()=>exit()}>Exit demo</button></div>
 <details><summary>{left.offline?"Sample AI mode":"AI requests left · "+left.image+" images · "+left.campaign+" text · "+left.research+" research · "+left.voice+" voice"}</summary>
 <p>Try logging today’s sales, then create a Tuesday campaign. Edits stay in this tab. Don’t enter private data. Live AI requests send inputs to providers and count even if unsuccessful. Campaign suggestions, packs and weekly plans share the text allowance. Local exports are unlimited. No messages or posts are sent.</p></details>
 {note&&<div role="status">{note} <button onClick={()=>show("")}>Dismiss</button></div>}</div>
 return <OwnerBrand owner="demo"><Desk demo={banner} owner="Guest" name={name} city={city}
 analytics={<Analytics business={b} rows={rows} today={today} unavailable={false}/>}
 growth={<Growth business={b} rows={rows} today={today} unavailable={false} aiEnabled/>}
 tools={<Toolkit rows={rows} owner="demo" name={name} city={city} products={b.products} today={today}/>}
 workspace={<Workspace owner="demo" name={name} city={city} item="Coffee"/>}/></OwnerBrand>
}
