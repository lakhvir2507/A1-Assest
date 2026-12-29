import {sample,demoToday} from "./sample"
import type {Metric} from "@/components/dashboard/Analytics"
import type {createClient} from "@/lib/supabase/client"
const key="lift-demo-session-v1"
type State=Omit<ReturnType<typeof sample>,"rows">&{rows:Metric[];expires:number}
type Row=Record<string,any>
function read():State{
 const raw=sessionStorage.getItem(key)
 if(raw){
  const data=JSON.parse(raw)
  if(data.expires>Date.now())return data
 }
 const d={...sample(demoToday()),expires:Date.now()+86400000}
 write(d)
 return d
}
function write(data:State){sessionStorage.setItem(key,JSON.stringify(data))}
export function resetDemo(){
 sessionStorage.removeItem("ll-campaigns-demo")
 for(const k of Object.keys(sessionStorage))if(k===key||k.startsWith("lift-demo-"))sessionStorage.removeItem(k)
}
export function importDemoRows(rows:Metric[]){
 const state=read()
 if(rows.some(r=>state.rows.some(saved=>saved.day===r.day)))throw Error("Date already saved")
 write({...state,rows:[...state.rows,...rows].sort((a,b)=>b.day.localeCompare(a.day))})
 window.dispatchEvent(new Event("demo-day"))
}
export function demoRows(){return read().rows}
export async function saveSampleDay(input:{day:string;orders:string;revenue:string;newCustomers:string;spend:string;revision:number}){
 const state=read()
 const {day,orders,revenue,newCustomers,spend}=input
 const count=(v:string)=>/^\d{1,7}$/.test(v)&&Number(v)<=1000000
 const money=(v:string)=>/^\d{1,9}(\.\d{1,2})?$/.test(v)
 if(!count(orders)||!money(revenue)||spend&&!money(spend)||newCustomers&&(!count(newCustomers)||Number(newCustomers)>Number(orders))||day>demoToday())return {ok:false,error:"Check amounts, date and customer counts."}
 const old=state.rows.find(r=>r.day===day)
 if((old?.revision??0)!==input.revision)return {ok:false,error:"Refresh to see the latest entry."}
 state.rows=[{day,orders:+orders,revenue_paise:Math.round(+revenue*100),new_customers:newCustomers?+newCustomers:null,spend_paise:spend?Math.round(+spend*100):null,revision:input.revision+1},...state.rows.filter(r=>r.day!==day)].sort((a,b)=>b.day.localeCompare(a.day))
 write(state)
 window.dispatchEvent(new Event("demo-day"))
 return {ok:true,error:undefined}
}
// Only the two browser-side collections used in Try Demo are supported.
export function sampleClient():ReturnType<typeof createClient>{
 function from(table:"campaigns"|"client_workspaces"){
  if(!["campaigns","client_workspaces"].includes(table))throw Error("Unsupported demo collection")
  const filters:((r:Row)=>boolean)[]=[]
  let op="read",value:Row={},one=false,optional=false,brand=false
  const q={
   select(columns:string){brand=columns==="data->brand";return q},
   order(){return q},
   eq(k:string,v:unknown){filters.push(r=>k==="draft->>revision"?(r.draft?.revision??null)===v:r[k]===v);return q},
   is(k:string,v:unknown){return q.eq(k,v)},
   single(){one=true;return q},
   maybeSingle(){one=optional=true;return q},
   insert(row:Row){op="insert";value=row;return q},
   update(row:Row){op="update";value=row;return q},
   delete(){op="delete";return q},
   then(resolve:(v:unknown)=>void){
    try{
     const state=read(),rows:Row[]=state[table]
     let result=rows.filter(r=>filters.every(f=>f(r)))
     if(op==="insert"){
      const row={id:crypto.randomUUID(),...value,owner_id:"demo"}
      if(rows.some(r=>r.id===row.id))throw Error()
      rows.unshift(row);result=[row]
     }
     if(one&&(!optional&&!result.length||result.length>1))throw Error()
     if(op==="update")result.forEach(r=>Object.assign(r,value))
     if(op==="delete")result.forEach(r=>rows.splice(rows.indexOf(r),1))
     if(op!=="read")write(state)
     if(brand)result=result.map(r=>({brand:r.data?.brand}))
     resolve({data:one?result[0]??null:result,error:null})
    }catch{resolve({data:null,error:{message:"Could not save demo changes."}})}
   }
  }
  return q
 }
 return {from} as unknown as ReturnType<typeof createClient>
}
export const inDemo=()=>typeof window!=="undefined"&&/^\/demo\/?$/.test(location.pathname)
export async function aiFetch(url:string,init:RequestInit){
 if(!inDemo())return fetch(url,init)
 const headers=new Headers(init.headers)
 headers.set("x-lift-demo","1")
 const result=await fetch(url,{...init,headers}).catch(()=>new Response(null,{status:503}))
 window.dispatchEvent(new Event("demo-quota"))
 if(result.ok||result.status===422)return result
 const body=JSON.parse(String(init.body||"{}"))
 if(body.kind==="health" || (url==="/api/campaign" && body.language))return result
 const reason=result.status===429?"Demo limit reached.":"Live AI unavailable."
 const notice=reason+" Sample mode is available."
 window.dispatchEvent(new CustomEvent("demo-message",{detail:notice}))
 const product=body.product||"Coffee"
 const idea={product,headline:"Sample · Take a coffee break",caption:"Meet a friend for coffee at Maple Cafe this Tuesday.",cta:"Visit us on Tuesday",channel:"Instagram",date:demoToday(),audience:"Local students",reason:notice}
 if(url==="/api/narrate"){
  const audio=await fetch("/demo-narration.mp3")
  if(audio.ok)return new Response(audio.body,{headers:{"content-type":"audio/mpeg","x-demo-sample":"1"}})
 }
 if(url==="/api/campaign"&&body.kind!=="image")return Response.json({...idea,recommendation:notice+" Try a Tuesday afternoon coffee offer."})
 if(url==="/api/menu-plan")return Response.json({ideas:[idea]})
 if(url==="/api/trends")return Response.json({provider:"Sample only",summary:reason+" Example idea: test a coffee and brownie bundle. This is not a verified trend or local offer.",sources:[],suggestions:"",checkedAt:new Date().toISOString(),idea})
 return Response.json({error:reason,sample:true},{status:503})
}
