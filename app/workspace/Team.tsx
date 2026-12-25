"use client"
import {useState,useEffect} from "react"
import {createClient} from "@/lib/supabase/client"
type Member={member_id:string;permission:"viewer"|"editor"}
type Shared={agency:string;client:string;permission:string;revision:number;business:string;days:{headline:string;caption:string;date:string;channel:string}[]}
export default function Team({owner,id,saved}:{owner:string;id:string;saved:boolean}){
 const [members,M]=useState<Member[]>([]),[shared,S]=useState<Shared[]>([]),[note,N]=useState(""),[busy,B]=useState(true),[ready,R]=useState(false)
 async function load(){
  B(true)
  try{
   const db=createClient()
   const [m,s]=await Promise.all([db.from("calendar_members").select("member_id,permission").eq("owner_id",owner).eq("client_id",id),db.rpc("shared_calendars")])
   if(m.error||s.error)throw Error()
   M(m.data||[]);S(s.data||[]);R(true);N("")
  }catch{N("Team access unavailable. Check the team migration and connection.");R(false);S([]);M([])}
  finally{B(false)}
 }
 useEffect(()=>{void load()},[owner,id])
 async function change(member:string,permission:string){
  if(!saved||busy||!ready)return
  if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(member)||member===owner)return N("Enter a different LocalLift account ID.")
  if(!confirm((permission?"Grant "+permission+" access to":"Remove access for")+" "+member+" on this client calendar?"))return
  B(true)
  try{
   const t=createClient().from("calendar_members")
   const existing=members.some(m=>m.member_id===member)
   const query=existing?(permission?t.update({permission}):t.delete()).eq("owner_id",owner).eq("client_id",id).eq("member_id",member):t.insert({owner_id:owner,client_id:id,member_id:member,permission})
   const {error}=await query.select("member_id").single()
   if(error)throw Error()
   await load()
  }catch{N("Could not update access. Check the account ID and refresh.");B(false)}
 }
 return <section className="grid"><div className="panel">
 <h2>Calendar access</h2><p>Each teammate signs up with their own account. Ask for the account ID shown here in their Team tab.</p>
 <small>Your account ID</small><code style={{overflowWrap:"anywhere"}}>{owner}</code>
 <p>Viewers can read calendar drafts. Editors can also change headlines and captions. Only the owner controls publishing, contacts and access.</p>
 {!saved&&<p>Save this client to the cloud before changing access.</p>}
 <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void change(String(f.get("member")).trim().toLowerCase(),String(f.get("permission")))}}>
 <label>Teammate account ID<input required name="member" maxLength={36}/></label>
 <label>Role<select name="permission"><option value="viewer">Viewer</option><option value="editor">Editor</option></select></label>
 <button className="accent" disabled={!saved||!ready||busy}>Review access</button></form>
 {members.map(m=><div className="entry" key={m.member_id}><small>{m.member_id} · {m.permission}</small>
 <button disabled={busy||!saved} onClick={()=>change(m.member_id,m.permission==="editor"?"viewer":"editor")}>Switch role</button>
 <button disabled={busy||!saved} onClick={()=>change(m.member_id,"")}>Revoke</button></div>)}
 <p role="status">{note}</p></div>
 <div className="panel"><h2>Shared with me</h2><button disabled={busy} onClick={load}>Refresh calendars</button>
 {ready&&!shared.length&&<p>No shared calendars yet.</p>}
 {shared.map(s=><details key={s.agency+s.client+s.revision}><summary>{s.business} · {s.permission}</summary>
 {!s.days.length&&<p>The owner hasn’t saved a week yet.</p>}
 {s.days.map((day,i)=><form className="entry" key={i} onSubmit={async e=>{
 e.preventDefault();if(s.permission!=="editor"||busy)return
 const f=new FormData(e.currentTarget);B(true)
 try{const {error}=await createClient().rpc("edit_shared_post",{agency:s.agency,client:s.client,expected:s.revision,slot:i,headline:f.get("title"),caption:f.get("text")})
 if(error)throw Error()
 await load()
 }catch{B(false);N("Could not save. Copy your edits, refresh and check your role.")}
 }}><small>{day.date} · {day.channel}</small>
 <label>Headline<input required maxLength={200} name="title" readOnly={s.permission!=="editor"} defaultValue={day.headline}/></label>
 <label>Caption<textarea maxLength={2200} name="text" readOnly={s.permission!=="editor"} defaultValue={day.caption}/></label>
 {s.permission==="editor"&&<button disabled={busy}>Save post</button>}</form>)}</details>)}</div></section>
}
