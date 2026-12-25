"use client"
import CheckSetup from "@/components/dashboard/CheckSetup"
import {useState} from "react"
export type Target={id:string;account:string;username:string}
export type Scheduled={id:string;when:string;kind:string;caption:string;url:string;account:string;username:string;state:string;approved:boolean;postId?:string}
function downloadReminder(j:Scheduled){
 const stamp=(time:number)=>new Date(time).toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,"")
 const escape=(s:string)=>s.replace(/\\/g,"\\\\").replace(/\r\n?|\n/g,"\\n").replace(/[,;]/g,c=>"\\"+c)
 const fold=(s:string)=>{
  let out="",bytes=0
  for(const ch of s){const n=new TextEncoder().encode(ch).length
   if(bytes+n>74){out+="\r\n ";bytes=1}
   out+=ch;bytes+=n
  }
  return out
 }
 const at=Date.parse(j.when)
 const text=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//LocalLift//Instagram//EN","BEGIN:VEVENT","UID:"+j.id+"@locallift","DTSTAMP:"+stamp(Date.now()),"DTSTART:"+stamp(at),"DTEND:"+stamp(at+900000),"SUMMARY:Publish Instagram "+j.kind,"DESCRIPTION:"+escape(j.caption+(j.url?"\n"+j.url:"")),"BEGIN:VALARM","TRIGGER:-PT10M","ACTION:DISPLAY","DESCRIPTION:Prepare Instagram post","END:VALARM","END:VEVENT","END:VCALENDAR",""].map(fold).join("\r\n")
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type:"text/calendar;charset=utf-8"}));a.download="instagram-"+j.when.slice(0,10)+".ics";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
export default function Schedule({client,target,jobs,change,posts}:{client:string;target?:Target;jobs:Scheduled[];change:(jobs:Scheduled[])=>void;posts:{headline:string;caption:string}[]}){
 const [automatic,mode]=useState(!!target)
 const [caption,C]=useState(posts[0]?.caption||""),[note,N]=useState("")
 return <div className="grid"><form className="panel" onSubmit={e=>{
  e.preventDefault()
  const form=e.currentTarget,f=new FormData(form),url=String(f.get("url")),kind=String(f.get("kind")),date=new Date(String(f.get("when")))
  if(url){const media=new URL(url)
  if(media.protocol!=="https:"||media.username||media.password||media.hostname==="localhost")return N("Enter a public HTTPS link.")}
  if(!Number.isFinite(date.getTime())||date.getTime()<Date.now()+300000)return N("Allow at least five minutes before publishing.")
  const when=date.toISOString()
  if(!automatic){
   if(jobs.some(j=>j.state==="reminder"&&j.when===when&&j.caption===caption))return N("Already planned for this time.")
   change([...jobs,{id:crypto.randomUUID(),when,kind,caption,url,account:"",username:"",state:"reminder",approved:false}])
   form.reset();C("");N("Save client, then download and open the calendar reminder.");return
  }
  if(!target||!url)return N("Select reminder mode or connect Instagram.")
  if(jobs.some(j=>j.when===when&&j.account===target.account&&j.state!=="cancelled"))return N("Choose a different time.")
  if(!confirm("Schedule for @"+target.username+" on "+date.toLocaleString()+"? Save client to activate.\n"+url+"\n"+caption))return
  change([...jobs,{id:crypto.randomUUID(),when,kind,caption,url,account:target.account,username:target.username,state:"queued",approved:true}])
  form.reset();C("");N("Save client to activate scheduling.")
 }}>
 <h2>Schedule Instagram</h2><CheckSetup feature="instagram" client={client}/>
 <label>Delivery<select value={automatic?"auto":"manual"} onChange={e=>mode(e.target.value==="auto")}><option value="manual">Calendar reminder · post manually</option><option value="auto" disabled={!target}>Automatic publishing</option></select></label>
 <p>{target?"Publishing to @"+target.username+" · times on this device":"Connect a professional Instagram account and configure the worker in README.md to enable scheduling."}</p>
 {automatic?<small>The worker starts processing at the scheduled time. Keep the media link public until published. The saved caption is independent of later calendar edits.</small>:<small>Download the calendar event for an alert ten minutes before posting. Your caption and optional link are included. No automatic post.</small>}
 <label>Use calendar copy<select defaultValue="" onChange={e=>C(posts[Number(e.target.value)]?.caption||"")}><option value="" disabled>Choose a post</option>{posts.map((p,i)=><option key={i} value={i}>{p.headline}</option>)}</select></label>
 <label>Caption<textarea required maxLength={2200} rows={4} value={caption} onChange={e=>C(e.target.value)}/></label>
 <label>Format<select name="kind"><option value="image">JPEG image</option><option value="reel">MP4 reel</option></select></label>
 <label>Public media link{!automatic&&" · optional"}<input name="url" type="url" maxLength={3000} required={automatic} placeholder="https://"/></label>
 <label>Start time<input name="when" type="datetime-local" required/></label>
 <button className="accent" disabled={!caption.trim()}>{automatic?"Review schedule":"Add reminder"}</button><p role="status">{note}</p></form>
 <section className="panel"><h2>Publication queue</h2><small>Refresh after saving to see worker updates. Check Instagram before retrying a claimed or unconfirmed post.</small>
 {!jobs.length&&<p>No scheduled posts.</p>}
 {jobs.map(j=><div className="entry" key={j.id}><b>{j.username?"@"+j.username+" · ":""}{j.state}</b><p>{new Date(j.when).toLocaleString()} · {j.kind}</p><p>{j.caption}</p><small>{j.postId}</small>
 {j.state==="reminder"&&<><button onClick={()=>downloadReminder(j)}>Download calendar</button>
 <button onClick={async()=>{try{await navigator.clipboard.writeText(j.caption);N("Caption copied.")}catch{N("Select the caption and copy it manually.")}}}>Copy caption</button>
 <button onClick={()=>{change(jobs.map(x=>x.id===j.id?{...x,state:"posted manually"}:x));N("Save client to keep this change.")}}>Mark posted</button></>}
 {["reminder","queued","processing"].includes(j.state)&&<button onClick={()=>{change(jobs.map(x=>x.id===j.id?{...x,state:"cancelled",approved:false}:x));N(j.state==="reminder"?"Save client and remove any imported event from your calendar.":"Save client immediately to confirm cancellation.")}}>Cancel schedule</button>}</div>)}</section></div>
}


