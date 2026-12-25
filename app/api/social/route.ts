import {getVerifiedUser} from "@/lib/supabase/server"

const fail=(error:string,status=400)=>Response.json({error},{status})
const numeric=(v:unknown)=>typeof v==="string"&&/^\d{3,32}$/.test(v)
const graph="https://graph.instagram.com/v25.0/"
export async function POST(req:Request){
 if(!req.headers.get("content-type")?.startsWith("application/json"))return fail("Expected JSON")
 if(!await getVerifiedUser())return fail("Please sign in again.",401)
 const b=await req.json().catch(()=>null)
 if(!b||typeof b.token!=="string"||!b.token.trim()||b.token.length>4096)return fail("Enter a valid access token.")
 const call=async(url:string,params?:Record<string,string>)=>{
  const r=await fetch(url,{method:params?"POST":"GET",headers:{Authorization:"Bearer "+b.token.trim()},body:params?new URLSearchParams(params):undefined,signal:AbortSignal.timeout(15000),cache:"no-store",redirect:"error"})
  if(!r.ok)throw Error()
  return r.json()
 }
 if(b.action==="audit"){
  if(!numeric(b.location))return fail("Enter the numeric Google location ID.")
  const fields="title,categories,storefrontAddress,serviceArea,phoneNumbers,websiteUri,regularHours,profile,openInfo"
  try{
   const x=await call("https://mybusinessbusinessinformation.googleapis.com/v1/locations/"+b.location+"?readMask="+fields)
   if(!x.title)return fail("Google returned no business name.",422)
   const clean=(s:string)=>s.toLowerCase().replace(/[^\p{L}\p{N}]/gu,"")
   const checks=[
    ["Business name",typeof b.name==="string"&&clean(x.title)===clean(b.name),"Check that the workspace name matches your Google listing."],
    ["Primary category",!!x.categories?.primaryCategory?.displayName,"Add a primary business category."],
    ["Location or service area",!!(x.storefrontAddress?.addressLines?.length||x.serviceArea?.places?.placeInfos?.length),"Check your address or list the areas you serve."],
    ["Phone",!!x.phoneNumbers?.primaryPhone,"Add your main phone number."],
    ["Website",!!x.websiteUri,"Link your website or booking page."],
    ["Opening hours",!!x.regularHours?.periods?.length,"Add regular opening hours if applicable."],
    ["Description",!!x.profile?.description?.trim(),"Describe what customers can find here."]
   ]
   return Response.json({name:x.title,status:x.openInfo?.status,checks,score:Math.round(checks.filter(c=>c[1]).length*100/checks.length),date:new Date().toISOString()})
  }catch{return fail("Could not read this Google location. Check location ID, Business Information API access and OAuth token.",502)}
 }
 if(!["prepare","status","publish"].includes(b.action)||!numeric(b.account))return fail("Enter the Instagram professional account ID.")
 try{
  const who=await call(graph+"me?fields=user_id,username")
  if(String(who.user_id)!==b.account||!who.username)return fail("This token does not match that Instagram account.",403)
  if(b.action==="prepare"){
   if(typeof b.url!=="string"||b.url.length>3000||typeof b.caption!=="string"||b.caption.length>2200||!["image","reel"].includes(b.kind))return fail("Check your caption and media.")
   let url:URL
   try{url=new URL(b.url)}catch{return fail("Enter a public HTTPS media link.")}
   if(url.protocol!=="https:"||url.username||url.password||url.hostname==="localhost")return fail("Use a public HTTPS media link.")
   const media:Record<string,string>=b.kind==="reel"?{media_type:"REELS",video_url:url.href,caption:b.caption}:{image_url:url.href,caption:b.caption}
   const container=await call(graph+b.account+"/media",media)
   if(!numeric(container.id))return fail("No media ID returned.",502)
   return Response.json({id:container.id,username:who.username})
  }
  if(!numeric(b.container))return fail("Prepare your media first.")
  const state=await call(graph+b.container+"?fields=status_code")
  if(b.action==="status")return Response.json({state:state.status_code})
  if(b.confirm!==true||state.status_code!=="FINISHED"||who.username!==b.username)return fail("Verify the account and wait for processing.",409)
  const post=await call(graph+b.account+"/media_publish",{creation_id:b.container})
  if(!post.id)throw Error()
  return Response.json({id:post.id})
 }catch{return fail(b.action==="publish"?"Publication unconfirmed. Check Instagram before retrying.":"Check Instagram permissions, token and media availability.",502)}
}
