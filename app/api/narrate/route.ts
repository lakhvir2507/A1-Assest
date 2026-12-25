import {getVerifiedUser} from "@/lib/supabase/server"

const hits=new Map<string,number[]>()
export async function POST(req:Request){
 const demo = req.headers.get("x-lift-demo")==="1" ? await (await import("@/lib/demo/quota")).visitor(req,"voice") : null
  if(demo instanceof Response)return demo
  const user = demo ?? await getVerifiedUser()
 if(!user)return new Response(null,{status:401})
 const id=process.env.CLOUDFLARE_ACCOUNT_ID,token=process.env.CLOUDFLARE_API_TOKEN
 if(!id||!token)return new Response(null,{status:503})
 const body=await req.json().catch(()=>null)
 if(typeof body?.text!=="string"||!body.text.trim()||body.text.length>240||!["luna","orion"].includes(body.speaker))return new Response(null,{status:400})
 const now=Date.now(),recent=(hits.get(user.id)||[]).filter(t=>now-t<60000)
 if(recent.length>=5)return new Response(null,{status:429})
 hits.set(user.id,[...recent,now])
 try{
  const res=await fetch("https://api.cloudflare.com/client/v4/accounts/"+id+"/ai/run/@cf/deepgram/aura-2-en",{
   method:"POST",cache:"no-store",signal:AbortSignal.timeout(20000),
   headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
   body:JSON.stringify({text:body.text.trim(),speaker:body.speaker,encoding:"mp3"})
  })
  if(!res.ok||!res.headers.get("content-type")?.startsWith("audio/"))return new Response(null,{status:res.status===429?429:502})
  return new Response(res.body,{headers:{"Content-Type":"audio/mpeg","Cache-Control":"private, no-store"}})
 }catch{return new Response(null,{status:504})}
}
