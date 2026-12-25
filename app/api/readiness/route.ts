import { getVerifiedUser } from "@/lib/supabase/server"
export async function POST(request:Request){
 const user=await getVerifiedUser()
 if(!user)return Response.json({message:"Sign in again."},{status:401})
 const body=await request.json().catch(()=>null)
 const report=(message:string)=>Response.json({message},{headers:{"Cache-Control":"no-store"}})
 const env=process.env
 if(body?.feature==="whatsapp"){
  if(env.WA_OWNER_ID&&env.WA_OWNER_ID!==user.id)return report("WhatsApp is restricted to the configured owner.")
  const missing=["WA_OWNER_ID","WA_CLIENT_ID","WA_PHONE_ID","WA_TOKEN","WA_TEMPLATE","WA_LANGUAGE","SUPABASE_SECRET_KEY"].filter(k=>!env[k]?.trim())
  if(missing.length)return report("Manual mode. Missing server settings · "+missing.join(", "))
  if(body.client!==env.WA_CLIENT_ID)return report("Select the workspace configured for WhatsApp.")
  if(!/^\d+$/.test(env.WA_PHONE_ID!))return report("Use the numeric sender ID from Meta.")
  return report(env.WA_ENABLED==="yes"?"Server settings present. Credentials, template approval and worker delivery still need verification.":"Automatic sending is off. Manual messages are available.")
 }
 if(body?.feature==="video"){
  if(!env.LOCAL_VIDEO_OWNER_ID)return report("Local video is off. Configure LOCAL_VIDEO_OWNER_ID with your Team account ID and start ComfyUI on port 8188.")
  if(env.LOCAL_VIDEO_OWNER_ID!==user.id)return report("Local video is restricted to the configured account.")
  try{
   const r=await fetch("http://127.0.0.1:8188/object_info",{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(7000)})
   if(!r.ok)throw Error()
   const info=await r.json()
   const nodes=["UNETLoader","CLIPLoader","VAELoader","CLIPTextEncode","EmptyHunyuanLatentVideo","ModelSamplingSD3","KSampler","VAEDecode","CreateVideo","SaveVideo"]
   const missing=nodes.filter(n=>!info[n])
   for(const [node,key,file] of [["UNETLoader","unet_name","wan2.1_t2v_1.3B_fp16.safetensors"],["CLIPLoader","clip_name","umt5_xxl_fp8_e4m3fn_scaled.safetensors"],["VAELoader","vae_name","wan_2.1_vae.safetensors"]]){
    const options=info[node]?.input?.required?.[key]?.[0]
    if(!Array.isArray(options)||!options.includes(file))missing.push(file)
   }
   return Response.json({ready:missing.length===0,message:missing.length?"Local video is unavailable.":"Local video is ready."})
  }catch{return report("ComfyUI is unavailable on this server. Start it on port 8188.")}
 }
 if(body?.feature==="instagram"){
  if(env.IG_OWNER_ID&&env.IG_OWNER_ID!==user.id)return report("Scheduling is restricted to the configured owner.")
  const missing=["IG_OWNER_ID","IG_CLIENT_ID","IG_ACCOUNT_ID","IG_USERNAME","IG_TOKEN","SUPABASE_SECRET_KEY"].filter(k=>!env[k]?.trim())
  if(missing.length)return report("Missing server settings · "+missing.join(", ")+". See README.md. Keep tokens private.")
  if(body.client!==env.IG_CLIENT_ID)return report("Select the client configured for Instagram.")
  try{
   const res=await fetch("https://graph.instagram.com/v25.0/me?fields=user_id,username",{headers:{Authorization:"Bearer "+env.IG_TOKEN},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(7000)})
   if(!res.ok)throw Error()
   const profile=await res.json()
   if(String(profile.user_id)!==env.IG_ACCOUNT_ID||profile.username!==env.IG_USERNAME)return report("The token and configured account do not match.")
   return report(env.IG_ENABLED!=="yes"?"Instagram identity verified. Scheduling is switched off.":"Account verified. Check the scheduled worker separately before relying on delivery.")
  }catch{return report("Could not confirm Instagram access. Check the token and network.")}
 }
 return report("Unknown integration.")
}
