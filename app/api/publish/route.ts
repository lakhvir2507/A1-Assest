import {getVerifiedUser} from "@/lib/supabase/server"
export async function POST(req:Request){
 const fail=(error:string,status=400)=>Response.json({error},{status})
 if(!req.headers.get("content-type")?.startsWith("application/json"))return fail("Expected JSON")
 if(!await getVerifiedUser())return fail("Sign in again",401)
 const b=await req.json().catch(()=>null)
 if(!b||!/^\d{4,30}$/.test(b.page)||typeof b.token!=="string"||!b.token.trim()||b.token.length>4096||typeof b.message!=="string"||!b.message.trim()||b.message.length>5000||b.confirm!==true)return fail("Confirm the page ID, access token and post text.")
 const body=new URLSearchParams({message:b.message.trim()})
 if(b.when){
  const time=Date.parse(b.when),delay=time-Date.now()
  if(!Number.isFinite(delay)||delay<10*60000||delay>29*86400000)return fail("Choose a time between 10 minutes and 29 days from now.")
  body.set("scheduled_publish_time",String(Math.floor(time/1000)));body.set("published","false")
 }
 try{
  const headers={Authorization:"Bearer "+b.token.trim()}
  const graph="https://graph.facebook.com/v25.0/"
  const who=await fetch(graph+"me?fields=id",{headers,cache:"no-store",signal:AbortSignal.timeout(8000)})
  if(!who.ok||(await who.json()).id!==b.page)return fail("Use a Page access token for this exact Facebook Page.",403)
  const res=await fetch(graph+b.page+"/feed",{method:"POST",headers,body,cache:"no-store",signal:AbortSignal.timeout(15000)})
  const result=await res.json()
  if(!res.ok||!result.id)return fail("Facebook did not confirm the post. Check Page permissions and scheduled posts before retrying.",502)
  return Response.json({id:result.id})
 }catch{return fail("Could not confirm delivery. Check Facebook before retrying.",502)}
}
