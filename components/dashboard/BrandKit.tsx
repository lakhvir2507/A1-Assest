"use client";
import {sampleClient} from "@/lib/demo/client"
import {createContext,useContext,useEffect,useState,type ReactNode} from "react"
import {createClient} from "@/lib/supabase/client"
export type Kit={base:string;accent:string;logo:string}
const defaults:Kit={base:"#12382e",accent:"#9df4ca",logo:""}
export const BrandContext=createContext<Kit|undefined>(undefined)
export const useBrand=()=>useContext(BrandContext)
export function paletteFor(k:Kit){
 const rgb=(s:string)=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16))
 function contrast(s:string){
  const [r,g,b]=rgb(s).map(n=>n/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
  return r*.2126+g*.7152+b*.0722>.179?"#000000":"#ffffff"
 }
 return {bg:k.base,sub:contrast(k.base),ink:contrast(k.base),accent:k.accent,accentInk:contrast(k.accent),scrim:rgb(k.base).join(",")}
}
function validated(v:unknown):Kit|undefined{
 const k=v as Kit
 if(k&&[k.base,k.accent].every(c=>typeof c==="string"&&/^#[0-9a-f]{6}$/i.test(c))&&typeof k.logo==="string"&&(!k.logo||/^data:image\/(png|webp);base64,/.test(k.logo)))return k
}
export function OwnerBrand({owner,children}:{owner:string;children:ReactNode}){
 const [kit,set]=useState<Kit>()
 useEffect(()=>{
  let active=true
  async function read(){
   const {data,error}=await (owner==="demo"?sampleClient():createClient()).from("client_workspaces").select("data->brand").eq("owner_id",owner).eq("id",owner).maybeSingle()
   if(!active)return
   if(!error)set(validated(data?.brand))
   else try{set(validated(JSON.parse(localStorage.getItem("lift-clients-v1:"+owner)||"[]").find((r:{id:string})=>r.id===owner)?.data?.brand))}catch{}
  }
  void read()
  window.addEventListener("focus",read)
  window.addEventListener("lift-brand-saved",read)
  return()=>{active=false;window.removeEventListener("focus",read);window.removeEventListener("lift-brand-saved",read)}
 },[owner])
 return <BrandContext.Provider value={kit}>{children}</BrandContext.Provider>
}
export function BrandEditor({name,item,kit,onChange}:{name:string;item:string;kit?:Kit;onChange:(k?:Kit)=>void}){
 const [msg,M]=useState(""),[working,W]=useState(false)
 const k=kit??defaults,p=paletteFor(k)
 async function upload(file:File){
  if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>5*1024*1024)return M("Choose a PNG, JPEG or WebP up to 5 MB.")
  W(true)
  try{
   const bitmap=await createImageBitmap(file)
   const canvas=document.createElement("canvas");canvas.width=canvas.height=320
   const size=300/Math.max(bitmap.width,bitmap.height),w=size*bitmap.width,h=size*bitmap.height
   canvas.getContext("2d")!.drawImage(bitmap,(320-w)/2,(320-h)/2,w,h)
   bitmap.close()
   const logo=canvas.toDataURL("image/webp",.92)
   if(logo.length>470000)throw Error()
   onChange({...k,logo});M("Logo ready. Save client to keep it.")
  }catch{M("Could not read this logo. Try a smaller PNG or JPEG.")}finally{W(false)}
 }
 return <div className="grid"><div className="panel">
 <h2>Brand kit</h2><small>Choose colours and a logo for {name}. Save client to apply them to posters and reels.</small>
 <fieldset style={{padding:0,border:0,minWidth:0}} disabled={working}>
 <label>Logo · PNG, JPEG or WebP up to 5 MB<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void upload(f)}}/></label>
 {k.logo&&<button onClick={()=>onChange({...k,logo:""})}>Remove logo</button>}
 {(["base","accent"] as const).map(key=><label key={key}>{key==="base"?"Background":"Accent"} · {k[key].toUpperCase()}<input type="color" style={{height:46,padding:4,cursor:"pointer"}} value={k[key]} onChange={e=>onChange({...k,[key]:e.target.value})}/></label>)}
 <div className="row">{[["#12382e","#9df4ca","Mint"],["#25163c","#ffc979","Plum"],["#fff0d8","#ac3526","Clay"]].map(([base,accent,label])=><button key={label} style={{background:base,color:accent}} onClick={()=>onChange({...k,base,accent})}>{label}</button>)}</div>
 {kit&&<button onClick={()=>{onChange(undefined);M("")}}>Restore standard templates</button>}
 </fieldset><small role="status">{working?"Preparing logo…":msg}</small>
 </div><div className="panel"><h2>Live preview</h2>
 <div style={{background:p.bg,color:p.ink,borderRadius:20,padding:"8%",overflowWrap:"anywhere",marginTop:16}}>
 <div style={{display:"flex",alignItems:"center",gap:16}}>{k.logo?<img alt="Brand logo" width={66} height={66} src={k.logo}/>:<span style={{background:p.accent,color:p.accentInk,borderRadius:"50%",padding:"12px 18px"}}>{name.slice(0,1)}</span>}<b>{name}</b></div>
 <div style={{fontSize:"clamp(28px,4vw,52px)",fontWeight:750,lineHeight:1.06,letterSpacing:"-.04em",margin:"14% 0"}}>{item||"Discover something new"}</div>
 <span style={{background:p.accent,color:p.accentInk,padding:"10px 18px",borderRadius:24,display:"inline-block",fontWeight:700}}>Visit today ↗</span></div>
 <small>Text contrast adjusts automatically. Transparent logos work best.</small></div></div>
}
