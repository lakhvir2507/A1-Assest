import {createHash,randomUUID} from "node:crypto"
import {NextResponse} from "next/server"
import {cookies} from "next/headers"
import {demoBusiness} from "./sample"
const name="ll-demo-v1"
const valid=(id?:string)=>!!id&&/^[a-f0-9-]{36}$/.test(id)
type Feature="image"|"campaign"|"research"|"voice"|"status"
async function quota(id:string,feature:Feature){
 const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
 const r=await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL+"/rest/v1/rpc/lift_demo_quota",{
  method:"POST",cache:"no-store",headers:{apikey:key,"Content-Type":"application/json"},
  body:JSON.stringify({visitor_hash:createHash("sha256").update(id).digest("hex"),feature}),signal:AbortSignal.timeout(6000)})
 if(!r.ok)throw Error()
 return r.json()
}
export async function demoStatus(){
 const existing=(await cookies()).get(name)?.value
 const id=existing&&valid(existing)?existing:randomUUID()
 const status=await quota(id,"status").catch(()=>({offline:true}))
 const res=NextResponse.json(status,{headers:{"Cache-Control":"private, no-store"}})
 if(existing!==id)res.cookies.set(name,id,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"strict",maxAge:86400,path:"/api"})
 return res
}
export async function visitor(req:Request,kind:Feature){
 const id=(await cookies()).get(name)?.value
 if(!id||!valid(id)||req.headers.get("x-lift-demo")!=="1")return Response.json({error:"Open Try demo first."},{status:401})
 if(kind==="campaign"){
  const body=await req.clone().json().catch(()=>null)
  if(body?.kind==="image")kind="image"
 }
 const counts=await quota(id,kind).catch(()=>null)
 if(!counts?.allowed)return Response.json({error:"Demo allowance unavailable.",counts},{status:counts?429:503})
 return {id:"demo-"+id,business:demoBusiness}
}
