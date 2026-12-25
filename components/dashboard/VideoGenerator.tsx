"use client"

import {inDemo} from "@/lib/demo/client"
import {useEffect,useRef,useState} from "react"
export default function VideoGenerator({subject,onClip,locked}:{subject:string;onClip:(url:string)=>void;locked:boolean}){
 const [prompt,P]=useState("Vertical cinematic commercial for "+subject+". Slow camera push-in, gentle natural movement, soft side lighting, detailed textures, clean background. One continuous shot, no lettering.")
 const [available,enable]=useState(false)
 const [mode,setMode]=useState<"colab"|"local">("colab")
 const last=useRef(subject)
 useEffect(()=>{
  const oldSubject=last.current
  P(old=>old.replace("Vertical cinematic commercial for "+oldSubject+". ","Vertical cinematic commercial for "+subject+". "))
  last.current=subject
 },[subject])
 function downloadNotebook(){
  const link=document.createElement("a")
  link.href=URL.createObjectURL(new Blob([JSON.stringify(videoNotebook(prompt))],{type:"application/x-ipynb+json"}))
  link.download="LocalLift-Wan.ipynb"
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 }
 const [busy,B]=useState(false),[note,N]=useState(""),[url,U]=useState(""),[job,J]=useState("")
 const control=useRef<AbortController>()
 useEffect(()=>()=>control.current?.abort(),[])
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url])
 async function generate(resume=false){
  if(busy)return
  B(true);N("Checking renderer…")
  const controller=new AbortController();control.current=controller
  let id=resume?job:""
  try{
   for(let i=0;i<360;i++){
    const r=await fetch("/api/video",{method:"POST",headers:{"Content-Type":"application/json"},signal:controller.signal,body:JSON.stringify(id?{action:"poll",job:id}:{action:"start",prompt})})
    if(r.ok&&r.headers.get("content-type")?.includes("video/mp4")){
     const clip=URL.createObjectURL(await r.blob())
     U(clip);onClip(clip);J("");N("Clip ready. Create a 15s reel below to loop it with branding and optional narration.");return
    }
    const data=await r.json()
    if(!r.ok)throw Error(data.error)
    if(data.job){id=data.job;J(id)}
    N("Rendering on this computer…")
    await new Promise(resolve=>setTimeout(resolve,5000))
   }
   N("Still rendering. Check again later.")
  }catch(err){N(controller.signal.aborted?"Stopped checking. ComfyUI may still be rendering.":(err as Error).message)}
  finally{B(false)}
 }
 return <details className="advancedVideo" onToggle={e=>{
 if(!inDemo()&&e.currentTarget.open&&!available)fetch("/api/readiness",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({feature:"video"})}).then(r=>r.json()).then(data=>enable(data.ready===true)).catch(()=>{})
 }} style={{padding:12,border:"1px solid #ffffff30",borderRadius:12,marginBottom:8}}>
 <summary>AI video · Wan 2.1</summary>
 <p>Optional · Generate a new five-second clip with an external tool. Skip this step to make a reel from your poster.</p>
 {available&&<div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:10}}>
 {(["colab","local"] as const).map(m=><button key={m} type="button" className="po-btn" style={mode===m?{background:"#98f5cd",color:"#061710"}:{}} aria-pressed={mode===m} disabled={busy} onClick={()=>{setMode(m);N("")}}>{m==="colab"?"Google Colab":"Local ComfyUI"}</button>)}</div>
 }
 <textarea aria-label="Video prompt" rows={4} maxLength={1000} value={prompt} disabled={busy||locked} onChange={e=>P(e.target.value)} style={{width:"100%",background:"#10151a",color:"white",padding:10}}/>
 {mode==="colab"?<div>
 <p>Google Colab needs a Google account and an available GPU. The download includes your prompt.</p>
 <button type="button" className="po-btn po-btn-primary" disabled={!prompt.trim()||locked} onClick={downloadNotebook}>Download AI notebook</button>
 <ol style={{paddingLeft:20,lineHeight:1.65,fontSize:13}}>
 <li>Open <a href="https://colab.research.google.com/" target="_blank" rel="noreferrer" style={{color:"#98f5cd"}}>Google Colab ↗</a> and upload LocalLift-Wan.ipynb.</li>
 <li>Choose a GPU under Runtime → Change runtime type. Run all cells. Wait for the MP4 download.</li>
 <li>Choose the downloaded clip here and select Create 15s reel.</li>
 </ol>
 <button type="button" className="po-btn" disabled={locked} onClick={e=>{
 const input=e.currentTarget.closest(".lift-reel")?.querySelector<HTMLInputElement>('input[aria-label="Upload reel clip"]')
 if(input){const panel=input.closest("details");if(panel)panel.open=true;input.click()}
 }}>Import generated MP4</button>
 </div>:<>
 <button type="button" className="po-btn" disabled={busy||locked||!prompt.trim()} onClick={()=>generate()}>Generate clip</button>
 {busy?<button type="button" className="po-btn" onClick={()=>control.current?.abort()}>Stop checking</button>:job&&<button type="button" className="po-btn" disabled={locked} onClick={()=>generate(true)}>Resume check</button>}
 </>}
 {mode==="local"&&<small role="status">{note}</small>}
 {url&&<><video src={url} controls playsInline style={{width:"100%",maxHeight:360}}/><a download="ai-clip.mp4" href={url}>Download clip</a>
 <button type="button" className="po-btn" disabled={locked} onClick={()=>{U("");onClip("");N("")}}>Use still image</button></>}
 </details>
}


// Only the reviewed prompt crosses into the downloaded notebook. Encode it as
// data so arbitrary quotes, newlines and notebook magics cannot become code.
export function videoNotebook(prompt:string){
 const code=(source:string)=>({cell_type:"code",metadata:{},execution_count:null,outputs:[],source})
 return {nbformat:4,nbformat_minor:0,metadata:{accelerator:"GPU",kernelspec:{name:"python3",display_name:"Python 3",language:"python"}},cells:[
 {cell_type:"markdown",metadata:{},source:"## LocalLift AI · Vertical video\nChoose Runtime → Change runtime type → GPU. Use a free runtime and Run all. The first run downloads Wan 2.1 weights. Keep the tab open for the MP4 download. If a GPU is unavailable, retry later. Your prompt is stored in this notebook."},
 code(`import torch
if not torch.cuda.is_available():
    raise RuntimeError("Choose a GPU runtime before running this notebook.")
print(torch.cuda.get_device_name())
%pip install -q "diffusers>=0.35.1,<0.38" "transformers>=4.49,<5" accelerate ftfy imageio imageio-ffmpeg sentencepiece`),
 code(`from diffusers import WanPipeline, AutoencoderKLWan, UniPCMultistepScheduler
from diffusers.utils import export_to_video
from google.colab import files
from base64 import b64decode
prompt = b64decode("${btoa(Array.from(new TextEncoder().encode(prompt.trim()),b=>String.fromCharCode(b)).join(""))}").decode("utf-8")
print(prompt)
model = "Wan-AI/Wan2.1-T2V-1.3B-Diffusers"
dtype = torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
vae = AutoencoderKLWan.from_pretrained(model, subfolder="vae", torch_dtype=torch.float32)
pipe = WanPipeline.from_pretrained(model, vae=vae, torch_dtype=dtype)
pipe.scheduler = UniPCMultistepScheduler.from_config(pipe.scheduler.config, flow_shift=5.0)
pipe.enable_model_cpu_offload()
pipe.vae.enable_tiling()
with torch.inference_mode():
    frames = pipe(prompt=prompt, negative_prompt="lettering, watermark, flicker, blur, jump cuts, low quality, warped objects", width=432, height=768, num_frames=81, num_inference_steps=30, guidance_scale=5.0).frames[0]
export_to_video(frames, "LocalLift-clip.mp4", fps=16)
files.download("LocalLift-clip.mp4")`)]}
}
