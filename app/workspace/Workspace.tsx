"use client";
import {aiFetch,inDemo} from "@/lib/demo/client";
import {sampleClient} from "@/lib/demo/client"
import {useState,useEffect} from "react"
import {createClient} from "@/lib/supabase/client"
import {BrandEditor,BrandContext,type Kit} from "@/components/dashboard/BrandKit"
import {GoogleCheck,type Audit} from "@/components/dashboard/Social"
import CheckSetup from "@/components/dashboard/CheckSetup"
import {usePage,workTabs} from "@/components/dashboard/Desk"
import Team from "./Team"
import Schedule,{type Scheduled,type Target} from "./Schedule"
import Poster from "@/components/dashboard/Poster"
import Publish from "@/components/dashboard/Publish"

type Post={date:string;channel:string;headline:string;caption:string;done:boolean}
type Lead={id?:string;state?:string;when?:string;template?:string;sender?:string;language?:string;consent?:boolean;name:string;phone:string;date:string;note:string}
type Rival={name:string;offer:string;source:string;date:string}
type Client={instagram?:Scheduled[];auditReport?:Audit;brand?:Kit;name:string;city:string;item:string;days:Post[];leads:Lead[];rivals:Rival[];checks:string[];budget:number;profit:number;goal:string}
type RecordRow={id:string;data:Client;revision:number}
const tabs=["Calendar","Competitors","Google profile","Ad budget","Customers","Brand kit","Team","Instagram"]
const audit=[
 ["Correct business name and primary category","Use the real storefront name and most specific category."],
 ["Accurate address or service area","Verify the map pin and remove outdated locations."],
 ["Working phone and website","Test both on a mobile phone."],
 ["Current opening hours","Include holidays and special hours."],
 ["Recent original photos","Add a storefront, team and product photo."],
 ["Services and prices up to date","List your main services with accurate prices."],
 ["Recent reviews answered","Reply honestly to both positive and negative feedback."],
 ["Current offer or update","Publish a timely post with one clear next step."]]
function fresh(name:string,city:string,item:string):Client{return {name,city,item,days:[],leads:[],rivals:[],checks:[],budget:0,profit:0,goal:"Visits",}}
const localDay=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10)
function week(d:Client,start:string){
 const p=d.item||d.name
 const copy=[
 ["Instagram reel","Meet "+p,"Take a closer look at "+p+" at "+d.name+". What would you like to see next?"],
 ["Story","Your pick","What matters most when choosing "+p+"? Send us your questions."],
 ["WhatsApp","A local introduction","Hi from "+d.name+" in "+d.city+"! Interested in "+p+"? Reply for details."],
 ["Google Business","Find us in "+d.city,"Looking for "+p+" in "+d.city+"? Contact "+d.name+" for directions and current availability."],
 ["Facebook","Start a conversation","Tell us about your favourite local discovery in "+d.city+". Tag a friend who would appreciate "+p+"."],
 ["Instagram reel","Behind the scenes","Step behind the scenes at "+d.name+". Here’s a little of what goes into "+p+"."],
 ["WhatsApp","How did we do?","Recently tried "+p+" at "+d.name+"? We’d appreciate your honest feedback."]]
 return copy.map(([channel,headline,caption],i)=>({channel,headline,caption,date:new Date(Date.parse(start)+86400000*i).toISOString().slice(0,10),done:false}))
}
function calendar(date:string,title:string){
 const day=date.replaceAll("-","")
 const text=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//LocalLift//EN","BEGIN:VEVENT","UID:"+crypto.randomUUID()+"@locallift","DTSTAMP:"+new Date().toISOString().replace(/[-:]/g,"").split(".")[0]+"Z","DTSTART;VALUE=DATE:"+day,"SUMMARY:"+title.replace(/[\r\n,;\\]/g," "),"BEGIN:VALARM","TRIGGER:-PT0M","ACTION:DISPLAY","DESCRIPTION:LocalLift reminder","END:VALARM","END:VEVENT","END:VCALENDAR",""].join("\r\n")
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type:"text/calendar"}));a.download="reminder.ics";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function hasLocal(key:string){try{return !!localStorage.getItem(key)}catch{return false}}
function Watch({city,item}:{city:string;item:string}){
 const [working,setWorking]=useState(false)
 const [result,setResult]=useState<{provider?:string;summary:string;sources:{url:string;title:string}[]}>({summary:"",sources:[]})
 async function search(){
  setWorking(true)
  try{
   const response=await aiFetch("/api/trends",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:"competitors",city,item})})
   const data=await response.json()
   setResult(response.ok?data:{summary:data.error||"Search unavailable. Try Maps.",sources:[]})
  }catch{setResult({summary:"Search unavailable. Try Maps.",sources:[]})}finally{setWorking(false)}
 }
 return <section><button type="button" onClick={search} disabled={working||!city.trim()||!item.trim()}>{working?"Searching…":"Research local offers"}</button>
 <small>{city.trim()&&item.trim()?"Searches public sources using your location and featured item. Check dates and terms before logging.":"Set a location and featured item in Client details to search."}</small>
 <p role="status">{result.provider&&<small>{result.provider} · Check the source before using this lead.</small>}{result.summary}</p>{result.sources.map((x,i)=><a key={i} target="_blank" rel="noreferrer" href={x.url}>{x.title} ↗ </a>)}</section>
}
export default function Workspace({owner,name,city,item,automation,instagram}:{instagram?:Target;automation?:{id:string;sender:string;template:string;language:string};owner:string;name:string;city:string;item:string}){
 const [rows,setRows]=useState<RecordRow[]>([]),[id,select]=useState(owner),[tab,T]=useState(0),[index,I]=useState(0)
 const [cloud,C]=useState(false),[busy,B]=useState(true),[dirty,D]=useState(false),[msg,M]=useState("Connecting…"),[start,S]=useState("")
 const view=usePage()
 useEffect(()=>{if(workTabs.includes(view))T(workTabs.indexOf(view))},[view])
 const key="lift-clients-v1:"+owner
 useEffect(()=>{
  let active=true;S(localDay());if(location.hash==="#brand")T(5);if(location.hash==="#team")T(6);if(location.hash==="#instagram")T(7)
  async function init(){
   let list:RecordRow[]=[],online=false,notice=""
   try{const {data,error}=await (owner==="demo"?sampleClient():createClient()).from("client_workspaces").select("id,revision,data").eq("owner_id",owner)
    if(error)throw error
    online=true;list=data||[];notice=owner==="demo"?"Sample workspace. Use fictional data only.":list.length?"Client data loaded.":"Ready to save online."
    if(owner!=="demo"&&hasLocal(key))notice+=" Local records also exist. Use Import device records to add missing clients."
   }catch{try{if(owner!=="demo")list=JSON.parse(localStorage.getItem(key)||"[]")}catch{}
    notice="Cloud workspaces unavailable. Save on this device only. Use a private device for contact data."}
   if(!active)return
   if(!list.some(x=>x.id===owner))list.unshift({id:owner,revision:0,data:fresh(name,city,item)})
   setRows(list);C(online);M(notice);B(false)
  }
  void init();return()=>{active=false}
 },[owner,key,name,city,item])
 const row=rows.find(x=>x.id===id)
 if(!row)return <div className="ws">Loading workspaces…</div>
 const d=row.data,post=d.days[index],today=localDay()
 function patch(p:Partial<Client>){setRows(rs=>rs.map(x=>x.id===id?{...x,data:{...x.data,...p}}:x));D(true);M("Unsaved changes")}
 function edit(p:Partial<Post>){patch({days:d.days.map((x,i)=>i===index?{...x,...p}:x)})}
 async function save(){
  if(!row||busy)return
  B(true)
  try{
   if(!cloud&&owner==="demo")throw Error()
   if(!cloud){localStorage.setItem(key,JSON.stringify(rows));M("Saved on this device.")}
   else{
    const table=(owner==="demo"?sampleClient():createClient()).from("client_workspaces")
    const revision=row.revision+1
    const result=await (row.revision?table.update({data:d,revision}).eq("owner_id",owner).eq("id",id).eq("revision",row.revision):table.insert({owner_id:owner,id,data:d,revision})).select("id").single()
    if(result.error||!result.data)throw Error()
    setRows(rs=>rs.map(x=>x.id===id?{...x,revision}:x));M(owner==="demo"?"Saved in this demo.":"Saved to cloud.")
   }
   D(false)
   if(id===owner)window.dispatchEvent(new Event("lift-brand-saved"))
  }catch{M("Save failed. Check your connection or storage. If edited elsewhere, copy your changes before reloading.")}finally{B(false)}
 }
 function switchTo(v:string){if(dirty){M("Save this client before switching.");return}select(v);I(0);M("")}
 const due=d.leads.filter(l=>!l.state?l.date<=today:l.state==="queued"&&Date.parse(l.when||"")<=Date.now()).length
 const share=d.goal==="Visits"?[60,25,15]:d.goal==="Enquiries"?[25,60,15]:[35,35,30]
 const amount=(pct:number)=>Math.floor(d.budget*pct/100)
 return <div className="ws"><div className="clientArea">
 <header><a href="/dashboard">↖ LocalLift AI</a><div className="row"><span className="tag">{owner==="demo"?"This tab":cloud?"Cloud connected":"Device only"}</span>
 <select aria-label="Client workspace" disabled={busy} value={id} onChange={e=>switchTo(e.target.value)}>{rows.map(x=><option key={x.id} value={x.id}>{x.data.name}</option>)}</select>
 <button disabled={busy||dirty} onClick={()=>{const a=prompt("Client business name")?.trim();if(!a)return;const uuid=crypto.randomUUID();setRows([...rows,{id:uuid,revision:0,data:fresh(a,"","")}]);switchTo(uuid);D(true)}}>+ New client</button>
 <button className="accent" disabled={busy||!d.name.trim()} onClick={save}>{busy?"Saving…":"Save client"}</button></div></header>
 <fieldset disabled={busy} style={{border:0,padding:0,margin:0}}>
 <div className="hero"><span className="tag">Agency workspace · {rows.length} {rows.length===1?"business":"businesses"}</span><h1>{d.name}</h1>
 <small>{d.days.filter(x=>x.done).length} of {d.days.length} posts complete · {due} follow-ups due · {d.rivals.length} offers tracked</small>
 <div className="notice" role="status">{msg}</div>
 {owner!=="demo"&&cloud&&hasLocal(key)&&<button onClick={()=>{try{const local:RecordRow[]=JSON.parse(localStorage.getItem(key)||"[]");const extra=local.filter(x=>!rows.some(r=>r.id===x.id&&r.revision>0));setRows([...rows.filter(r=>!extra.some(x=>x.id===r.id)),...extra.map(x=>({...x,revision:0}))]);I(0);M("Loaded "+extra.length+" unsynced clients. Save each client separately.")}catch{M("No usable local records.")}}} disabled={dirty}>Import device records</button>}
 <details open={!d.city}><summary>Client details</summary><div className="grid">{(["name","city","item"] as const).map((k,i)=><label key={k}>{["Name","Location","Featured product or service"][i]}<input value={d[k]} maxLength={90} onChange={e=>patch({[k]:e.target.value})}/></label>)}</div><small>Separate from the owner profile. Save before leaving this page.</small></details></div>
 {tab===8&&<div className="grid">{rows.map(x=><section className="panel" key={x.id}><h2>{x.data.name}</h2><p>{x.data.city} · {x.data.days.length} posts · {x.data.leads.length} contacts</p><button onClick={()=>{if(!dirty||x.id===id){select(x.id);I(0);location.hash="calendar"}else M("Save before switching clients.")}}>Open calendar</button></section>)}</div>}
 <nav>{tabs.map((x,i)=><button key={x} aria-pressed={tab===i} onClick={()=>T(i)}>{x}</button>)}</nav>
 {owner!=="demo"&&tab===6&&<Team key={id} id={id} owner={owner} saved={cloud&&row.revision>0&&!dirty}/>}
 {owner!=="demo"&&tab===7&&<Schedule key={id} client={id} target={cloud&&instagram?.id===id?instagram:undefined} jobs={d.instagram||[]} posts={d.days} change={jobs=>patch({instagram:jobs})}/>}
 {tab===5&&<BrandEditor key={id} name={d.name} item={d.item} kit={d.brand} onChange={brand=>patch({brand})}/>}
 {tab===0&&<div className="grid"><div className="panel"><h2>Seven days of content</h2><small>Editable starting points for your team. Publishing is a separate action.</small><label>Start date<input type="date" value={start} onChange={e=>S(e.target.value)}/></label>
 <button className="accent" disabled={!start||!d.city.trim()||!d.name.trim()} onClick={()=>{if(!d.days.length||confirm("Replace this client’s current seven drafts?")){patch({days:week(d,start)});I(0)}}}>{d.days.length?"Replace week":"Create week"}</button>
 {d.days.map((x,i)=><div key={i} className="entry"><button aria-pressed={index===i} onClick={()=>I(i)}>{x.done?"✓ ":""}{x.date} · {x.channel}</button><small>{x.headline}</small></div>)}</div>
 <div className="panel" key={id+index}>{post?<><span className="tag">{post.channel} · {post.date}</span>
 <label>Headline<input value={post.headline} onChange={e=>edit({headline:e.target.value})}/></label><label>Caption<textarea value={post.caption} onChange={e=>edit({caption:e.target.value})}/></label>
 <label><input type="checkbox" checked={post.done} onChange={e=>edit({done:e.target.checked})}/>Mark as complete</label>
 <button onClick={()=>calendar(post.date,post.headline)}>Calendar reminder</button>
 {owner!=="demo"&&<Publish caption={post.caption} change={caption=>edit({caption})}/>}
 <BrandContext.Provider value={d.brand}><Poster name={d.name} city={d.city} headline={post.headline} cta="Contact us" product={d.item} aiEnabled={false}/></BrandContext.Provider></>:<><h2>Build your week</h2><p>Set a location in Client details, then create a week to edit individual posts and export posters or reels.</p></>}</div></div>}

 {tab===1&&<div className="grid"><form className="panel" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);patch({rivals:[{name:String(f.get("name")),offer:String(f.get("offer")),source:String(f.get("source")),date:today},...d.rivals]});e.currentTarget.reset()}}>
 <h2>Competitor watch</h2><Watch key={JSON.stringify([id,d.city,d.item])} city={d.city} item={d.item}/><p>Find nearby businesses, then log public offers you verified.</p><a target="_blank" rel="noreferrer" href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(d.item+" near "+d.city)}>Search Maps ↗</a>
 <label>Business<input name="name" required maxLength={100}/></label><label>Public offer<textarea required name="offer" maxLength={500}/></label><label>Source link<input type="url" name="source" required pattern="https://.*"/></label><button className="accent">Track offer</button></form>
 <div className="panel"><h2>Market notes</h2>{!d.rivals.length&&<p>Verified offers and response ideas will appear here.</p>}{d.rivals.map((r,i)=><div key={i} className="entry"><b>{r.name}</b> · {r.date}<p>{r.offer}</p><p>Try this · {/off|sale|discount|%/i.test(r.offer)?"Show what goes into "+d.item+" before matching a price cut.":/launch|new/i.test(r.offer)?"Film a customer FAQ about "+d.item+" and invite questions.":"Highlight a distinctive detail of "+d.item+" and track enquiries."}</p>
 <a href={r.source} target="_blank" rel="noreferrer">Source ↗</a> <button onClick={()=>patch({rivals:d.rivals.filter((_,j)=>j!==i)})}>Remove</button></div>)}</div></div>}
 {owner!=="demo"&&tab===2&&<GoogleCheck key={id} name={d.name} result={d.auditReport} apply={auditReport=>patch({auditReport})}/>}
 {tab===2&&<div className="grid"><div className="panel"><h2>Google Business Profile</h2><p>Manual self-audit. Check each item against your public listing. This score measures completeness only.</p><a href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(d.name+" "+d.city)} target="_blank" rel="noreferrer">Find listing ↗</a>
 {audit.map(([a])=><label key={a}><input type="checkbox" checked={d.checks.includes(a)} onChange={e=>patch({checks:e.target.checked?[...d.checks,a]:d.checks.filter(x=>x!==a)})}/>{a}</label>)}</div>
 <div className="panel"><b className="stat">{Math.round(100*d.checks.length/audit.length)}%</b><progress max={audit.length} value={d.checks.length}/><h2>Next actions</h2>{audit.filter(([a])=>!d.checks.includes(a)).map(([a,b])=><p key={a}>{b}</p>)}{d.checks.length===audit.length&&"Everything checked. Review monthly."}</div></div>}
 {tab===3&&<div className="grid"><div className="panel"><h2>Plan a seven-day test</h2>
 <label>Goal<select value={d.goal} onChange={e=>patch({goal:e.target.value})}>{["Visits","Enquiries","Awareness"].map(g=><option key={g}>{g}</option>)}</select></label>
 {(["budget","profit"] as const).map((k,i)=><label key={k}>{i?"Contribution per order after variable costs (₹)":"Total budget (₹)"}<input type="number" min="0" value={d[k]||""} onChange={e=>patch({[k]:Math.max(0,Math.floor(Number(e.target.value)))})}/></label>)}
 <small>Illustrative allocation. No ad spend is placed.</small></div>
 <div className="panel"><h2>Suggested split</h2>{["Local search","Social ads","Reserve"].map((v,i)=><div className="entry" key={v}>{v} · ₹{i===2?d.budget-amount(share[0])-amount(share[1]):amount(share[i])}<progress value={share[i]} max={100}/></div>)}
 <p>{d.profit&&d.budget?Math.ceil(d.budget/d.profit)+" additional orders to cover the full budget.":"Enter positive values for a break-even estimate."}</p></div></div>}
 {tab===4&&<div className="grid"><form key={id} className="panel" onSubmit={e=>{
  e.preventDefault()
  const form=e.currentTarget,f=new FormData(form)
  const lead:Lead={id:crypto.randomUUID(),name:String(f.get("name")).trim(),phone:String(f.get("phone")),date:String(f.get("date")),note:String(f.get("note")||""),consent:true}
  if(!lead.name)return M("Enter a name.")
  if(f.has("automatic")&&automation&&cloud&&automation.id===id){
   const date=new Date(lead.date+"T"+String(f.get("time")))
   if(!Number.isFinite(date.getTime())||date.getTime()<Date.now()+60000)return M("Select a time at least one minute ahead.")
   if(d.leads.some(x=>x.phone===lead.phone&&x.state==="queued"))return M("This number already has a queued follow-up.")
   if(!confirm("Schedule "+automation.template+" for "+lead.phone+" on "+date.toLocaleString()+"? Save client to activate. Meta charges may apply."))return
   Object.assign(lead,{state:"queued",when:date.toISOString(),template:automation.template,language:automation.language,sender:automation.sender,note:""})
  }
  patch({leads:[...d.leads,lead].sort((a,b)=>a.date.localeCompare(b.date))});form.reset()
 }}>
 <h2>Customer follow-ups</h2>{owner!=="demo"&&<CheckSetup feature="whatsapp" client={id}/>}
 <small>Save client after adding or cancelling reminders. Times use this device’s time zone.</small>
 <label>Name<input name="name" maxLength={70} required/></label><label>WhatsApp number including country code<input name="phone" type="tel" pattern="[0-9]{8,15}" required placeholder="919876543210"/></label>
 <label>Reminder date<input name="date" type="date" required defaultValue={today}/></label>
 <label>Manual message<textarea name="note" maxLength={800} defaultValue={"Hello from "+d.name+"! Can we help with anything this week?"}/></label>
 {automation&&automation.id===id&&cloud?<><label><input type="checkbox" name="automatic"/>Schedule approved WhatsApp template · {automation.template} ({automation.language})</label>
 <small>The scheduled worker sends only this template. Manual messages stay here. Meta charges may apply.</small><label>Send time<input type="time" name="time" defaultValue="10:00"/></label></>:<details><summary>Automatic sending is off</summary><p>Requires a WhatsApp Business sender, approved template and scheduled worker. See the setup guide in README.md.</p><small>Workspace ID · {id}</small></details>}
 <label><input type="checkbox" required/>This person agreed to WhatsApp follow-ups and contact storage.</label><button className="accent">Add reminder</button></form>
 <section className="panel"><h2>{due} due today or overdue</h2><small>Refresh after saving to check automatic submissions. Accepted means Meta received the request. Check delivery in WhatsApp.</small>
 {d.leads.map((x,i)=>{
 const change=(next:Partial<Lead>)=>patch({leads:d.leads.map((v,j)=>i===j?{...v,...next}:v)})
 return <div className="entry" key={x.id||i}><b>{x.name}</b> · {x.when?new Date(x.when).toLocaleString():x.date}
 <p>{x.template||x.note}</p><small>{x.state||"Manual reminder"}{x.state==="queued"&&dirty?" · Save changes to sync":""}</small><div className="row">
 {owner!=="demo"&&!x.state&&<><a target="_blank" rel="noreferrer" href={"https://wa.me/"+x.phone+"?text="+encodeURIComponent(x.note)}>WhatsApp</a>
 <button onClick={()=>calendar(x.date,"Customer follow-up · "+x.name)}>Calendar</button>
 <button onClick={()=>change({date:new Date(Date.parse(x.date>today?x.date:today)+86400000).toISOString().slice(0,10)})}>Snooze one day</button>
 <button onClick={()=>change({state:"done"})}>Mark done</button></>}
 {x.state==="queued"&&<button onClick={()=>{change({state:"cancelled",consent:false});M("Save client now to cancel the pending send.")}}>Cancel follow-up</button>}
 {x.state!=="processing"&&x.state!=="queued"&&<button onClick={()=>{if(confirm("Remove this contact and reminder?"))patch({leads:d.leads.filter((_,j)=>j!==i)})}}>Remove</button>}</div></div>})}</section></div>}
 </fieldset></div></div>
}
