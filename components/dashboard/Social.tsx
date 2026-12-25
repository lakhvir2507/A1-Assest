"use client"
import {useState} from "react"

async function request(data:object){
 const res=await fetch("/api/social",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)})
 const result=await res.json()
 if(!res.ok)throw Error(result.error||"Could not complete request.")
 return result
}
export type Audit={name:string;date:string;score:number;status?:string;checks:[string,boolean,string][]}
export function GoogleCheck({name,result,apply}:{name:string;result?:Audit;apply:(a:Audit)=>void}){
 const [note,N]=useState(""),[busy,B]=useState(false)
 return <section className="panel" style={{marginBottom:16}}>
 <h2>Google listing check</h2><p>Check seven fields from a location you manage. This measures completeness, not search rank. Save client to keep the latest report.</p>
 <form onSubmit={async e=>{
  e.preventDefault();if(busy)return
  const form=e.currentTarget,data=new FormData(form)
  B(true);N("Reading your profile…")
  try{const a=await request({action:"audit",name,location:data.get("location"),token:data.get("token")})
   apply(a);N("Check complete. Review the listing name before saving.")
  }catch(err){N((err as Error).message)}finally{(form.elements.namedItem("token") as HTMLInputElement).value="";B(false)}
 }}>
 <div className="grid"><label>Google location ID<input required name="location" pattern="[0-9]{3,32}"/></label>
 <label>Business Profile OAuth access token<input type="password" autoComplete="off" name="token" required/></label></div>
 <button disabled={busy} className="accent">Check listing</button><small role="status">{note}</small></form>
 {result&&<><h3>{result.name} · {result.score}% complete</h3><small>{new Date(result.date).toLocaleString()} · {result.status||"Status unknown"}</small>
 <progress max={100} value={result.score}/>{result.checks.map(([label,pass,tip])=><div className="entry" key={label}>{pass?"✓ ":"○ "}{label}{!pass&&<small>{tip}</small>}</div>)}</>}
 </section>
}
export function Instagram({caption}:{caption:string}){
 const [note,N]=useState(""),[busy,B]=useState(false)
 const [draft,D]=useState<{id:string;username:string;caption:string;url:string;kind:string;account:string}>()
 const [ready,R]=useState(false)
 function reset(){D(undefined);R(false);N("")}
 const active=draft&&draft.caption===caption?draft:undefined
 return <details><summary>Publish to Instagram</summary>
 <p>Use a professional account with Instagram Login. Preparing sends your caption and public JPEG or MP4 link to Meta. Publication requires a separate confirmation.</p>
 <form onSubmit={async e=>{
  e.preventDefault();if(busy)return
  const form=e.currentTarget,fields=new FormData(form),account=String(fields.get("account")),url=String(fields.get("url")),kind=String(fields.get("kind"))
  const action=!active?"prepare":ready?"publish":"status"
  if(active&&(url!==active.url||account!==active.account||kind!==active.kind)){reset();return}
  if(action==="publish"&&!confirm("Publish now to @"+active?.username+"?\\n"+url+"\\n"+caption))return
  B(true);N("Contacting Instagram…")
  try{
   const result=await request({account,action,url,kind,caption,token:fields.get("token"),container:active?.id,username:active?.username,confirm:action==="publish"})
   if(action==="prepare"){D({id:result.id,username:result.username,caption,url,kind,account});R(false);N("Prepared for @"+result.username+". Check processing before publishing.")}
   if(action==="status"){R(result.state==="FINISHED");N(result.state==="FINISHED"?"Ready for @"+active?.username:"Media status · "+result.state)}
   if(action==="publish"){reset();form.reset();N("Published · "+result.id)}
  }catch(err){R(false);N((err as Error).message)}finally{B(false)}
 }}>
 <label>Instagram account ID<input name="account" readOnly={busy} required pattern="[0-9]{3,32}" onChange={reset}/></label>
 <label>Instagram access token<input name="token" readOnly={busy} required type="password" autoComplete="off" onChange={reset}/></label>
 <label>Format<select name="kind" onChange={reset}><option value="image">JPEG post</option><option value="reel">MP4 reel</option></select></label>
 <label>Public media link<input name="url" readOnly={busy} required type="url" placeholder="https://" onChange={reset}/></label>
 <p>{caption}</p><button disabled={busy||caption.length>2200}>{!active?"Prepare media":ready?"Review and publish":"Check processing"}</button>
 <button type="reset" disabled={busy} onClick={reset}>Clear</button>
 <small role="status">{caption.length>2200?"Shorten caption to 2,200 characters.":note}</small></form></details>
}
