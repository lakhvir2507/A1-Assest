import {getVerifiedUser} from "@/lib/supabase/server"

export const runtime="nodejs"
const base="http://127.0.0.1:8188"
const fail=(error:string,status=400)=>Response.json({error},{status})
const node=(class_type:string,inputs:object)=>({class_type,inputs})
function workflow(prompt:string,owner:string){
 return {
  "1":node("UNETLoader",{unet_name:"wan2.1_t2v_1.3B_fp16.safetensors",weight_dtype:"default"}),
  "2":node("CLIPLoader",{clip_name:"umt5_xxl_fp8_e4m3fn_scaled.safetensors",type:"wan",device:"default"}),
  "3":node("VAELoader",{vae_name:"wan_2.1_vae.safetensors"}),
  "4":node("CLIPTextEncode",{clip:["2",0],text:prompt}),
  "5":node("CLIPTextEncode",{clip:["2",0],text:"watermark, captions, logo, text, jitter, frozen frame, distorted objects, abrupt cuts, blurry, low quality"}),
  "6":node("EmptyHunyuanLatentVideo",{width:432,height:768,length:81,batch_size:1}),
  "7":node("ModelSamplingSD3",{model:["1",0],shift:8}),
  "8":node("KSampler",{seed:Math.floor(Math.random()*2147483647),steps:24,cfg:6,sampler_name:"uni_pc",scheduler:"simple",denoise:1,model:["7",0],positive:["4",0],negative:["5",0],latent_image:["6",0]}),
  "9":node("VAEDecode",{samples:["8",0],vae:["3",0]}),
  "10":node("CreateVideo",{images:["9",0],fps:16}),
  "11":node("SaveVideo",{video:["10",0],filename_prefix:"lift_"+owner+"_"+crypto.randomUUID(),format:"mp4",codec:"h264"})
 }
}
export async function POST(req:Request){
 const user=await getVerifiedUser()
 if(!user)return fail("Sign in again.",401)
 if(user.id!==process.env.LOCAL_VIDEO_OWNER_ID)return fail("Local video is unavailable. Make a reel using your poster or upload a clip.",503)
 if(!req.headers.get("content-type")?.startsWith("application/json"))return fail("Expected JSON")
 const b=await req.json().catch(()=>null)
 const get=(path:string,init:RequestInit={})=>fetch(base+path,{...init,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)})
 try{
  if(b?.action==="start"){
   if(typeof b.prompt!=="string"||!b.prompt.trim()||b.prompt.length>1000)return fail("Enter up to 1000 characters.")
   const q=await (await get("/queue")).json()
   if(q.queue_running?.length||q.queue_pending?.length)return fail("The local renderer is busy. Try again when its queue clears.",409)
   const r=await get("/prompt",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt:workflow(b.prompt.trim(),user.id)})})
   if(!r.ok)return fail("ComfyUI rejected the workflow. Check the Wan model files and video nodes.",502)
   const {prompt_id}=await r.json()
   if(!prompt_id)throw Error()
   return Response.json({job:prompt_id})
  }
  if(b?.action!=="poll"||typeof b.job!=="string"||!/^[a-f0-9-]{36}$/i.test(b.job))return fail("Invalid job.")
  const h=await get("/history/"+b.job)
  if(!h.ok)throw Error()
  const entry=(await h.json())[b.job]
  if(!entry)return Response.json({pending:true})
  if(entry.status?.status_str==="error")return fail("Rendering failed. Check ComfyUI memory and model support.",502)
  const output=entry.outputs?.["11"]
  const file=(output?.images??output?.videos??output?.gifs)?.[0]
  if(!file||file.type!=="output"||file.subfolder||!file.filename?.startsWith("lift_"+user.id+"_")||!/^lift_[\w-]+\.mp4$/i.test(file.filename))return fail("No compatible MP4 output found.",422)
  const media=await get("/view?type=output&filename="+encodeURIComponent(file.filename))
  if(!media.ok||!media.body)throw Error()
  return new Response(media.body,{headers:{"Content-Type":"video/mp4","Cache-Control":"private, no-store"}})
 }catch{return fail("The local video tool is offline. Please try again later.",503)}
}
