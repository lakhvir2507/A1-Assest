"use client";
import {aiFetch,inDemo} from "@/lib/demo/client"
import VideoGenerator from "./VideoGenerator"
import { useEffect, useRef, useState } from "react"

type Props={logo?:string;base?:string;ink?:string;brand:string;city:string;headline:string;product:string;cta:string;photo:string|null;accent:string}
export default function Reel({logo,base,ink,brand,city,headline,product,cta,photo,accent}:Props){
 const [generated,G]=useState(""),[uploaded,F]=useState(""),[duration,D]=useState(0),[offset,O]=useState(0)
 const clip=uploaded||generated
 const preview=useRef<HTMLVideoElement>(null)
 useEffect(()=>()=>{if(uploaded)URL.revokeObjectURL(uploaded)},[uploaded])
 const [note,setNote]=useState(""),[busy,setBusy]=useState(false),[url,setUrl]=useState("")
 const [script,S]=useState<string|null>(null),[voice,V]=useState("luna"),[sound,A]=useState(""),[pending,P]=useState(false),[ext,X]=useState("mp4")
 const suggested=[headline,product,brand,city,cta].filter(Boolean).join(". ").slice(0,240)
 useEffect(()=>()=>{if(sound)URL.revokeObjectURL(sound)},[sound])
 function clear(){A("");setUrl("");setNote("")}
 async function speak(){
  P(true);clear();setNote("Creating narration…")
  try{
   const r=await aiFetch("/api/narrate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:(script??suggested).trim(),speaker:voice})})
   if(!r.ok){setNote(r.status===429?"Voice limit reached. Try later or upload a recording.":"Voice unavailable. Try uploading a recording.");return}
   A(URL.createObjectURL(await r.blob()));setNote(r.headers.get("x-demo-sample")?"Sample voiceover · Maple Cafe, not your entered text.":"Preview your narration before exporting.")
  }catch{setNote("Voice request failed. Check your connection.")}finally{P(false)}
 }
 const stop=useRef<()=>void>(()=>{})
 useEffect(()=>()=>stop.current(),[])
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url])
 async function render(){
  setBusy(true);setUrl("");setNote("Preparing artwork…")
  let cancel=false,frame=0,stream:MediaStream|undefined,rec:MediaRecorder|undefined
  let audio:AudioContext|undefined,source:AudioBufferSourceNode|undefined
  let movie:HTMLVideoElement|undefined
  const clean=()=>{movie?.pause();if(audio&&audio.state!=="closed")void audio.close();cancelAnimationFrame(frame);stream?.getTracks().forEach(t=>t.stop())}
  stop.current=()=>{cancel=true;if(rec?.state==="recording")rec.stop();clean();setBusy(false);setNote("Export cancelled.")}
  try{
   if(sound){
    audio=new AudioContext()
    await audio.resume()
    if(cancel)return
    const track=await audio.decodeAudioData(await (await fetch(sound)).arrayBuffer())
    if(cancel)return
    if(track.duration>14.8){clean();setBusy(false);setNote("Narration lasts "+track.duration.toFixed(1)+"s. Shorten it to 14.8s or less.");return}
    source=audio.createBufferSource();source.buffer=track
   }
   const img=new Image()
   if(clip){
    movie=document.createElement("video");movie.muted=true;movie.loop=true;movie.playsInline=true
    movie.src=clip
    if(uploaded&&offset>0){
     await new Promise<void>((resolve,reject)=>{
      movie!.onseeked=()=>resolve();movie!.onerror=()=>reject(Error());movie!.currentTime=offset
     })
    }
    if(cancel)return
    await movie.play()
    if(cancel){movie.pause();return}
   }else{img.src=photo||"/images/hero-neighborhood.png";await img.decode()}
   const mark=logo?new Image():null
   if(mark&&logo){mark.src=logo;await mark.decode()}
   if(cancel)return
   const canvas=document.createElement("canvas");canvas.width=720;canvas.height=1280
   const c=canvas.getContext("2d")!
   const mime=(sound?["video/mp4;codecs=avc1.42001f,mp4a.40.2","video/webm;codecs=vp8,opus"]:["video/mp4;codecs=avc1.42001f","video/webm;codecs=vp8","video/webm"]).find(t=>MediaRecorder.isTypeSupported(t))
   if(!mime)throw Error()
   const chunks:Blob[]=[]
   stream=canvas.captureStream(30)
   X(mime.startsWith("video/mp4")?"mp4":"webm")
   if(audio&&source){const dest=audio.createMediaStreamDestination();source.connect(dest);stream.addTrack(dest.stream.getAudioTracks()[0])}
   rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4200000})
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
   rec.onerror=()=>{stop.current();setNote("Video export failed. Try Chrome or Brave.")}
   rec.onstop=()=>{clean();if(cancel)return;setBusy(false);if(chunks.length)setUrl(URL.createObjectURL(new Blob(chunks,{type:mime})));setNote(chunks.length?(sound?"Narrated":"Silent")+" reel ready · 720 × 1280":"No frames recorded. Try again.")}
   const start=performance.now()
   const draw=()=>{
    const t=Math.min(15,(performance.now()-start)/1000),i=Math.min(2,Math.floor(t/5)),f=t-i*5
    const iw=movie?.videoWidth||img.width,ih=movie?.videoHeight||img.height
    const scale=Math.max(720/iw,1280/ih)*(1.02+.09*(1-Math.cos(t*.42)))
    const w=iw*scale,h=ih*scale
    c.drawImage(movie||img,(720-w)*(.5+.1*Math.sin(t*.42)),(1280-h)/2,w,h)
    const g=c.createLinearGradient(0,0,0,1280);g.addColorStop(0,base?base+"fa":"#000d");g.addColorStop(.35,"#0002");g.addColorStop(1,base?base+"fa":"#08090af7");c.fillStyle=g;c.fillRect(0,0,720,1280)
    if(base){c.fillStyle=base+"df";c.fillRect(0,0,720,225);c.fillRect(0,720,720,560)}
    if(mark)c.drawImage(mark,312,10,96,96)
    c.textAlign="center";c.fillStyle=base?ink!:"#fff";c.font="bold 34px Arial";c.fillText(brand,360,148,610)
    c.fillStyle=base?ink!:accent;c.font="24px Arial";c.fillText(city,360,194,600)
    c.save();c.globalAlpha=Math.min(1,f*3,i===2?1:(5-f)*3)
    const words=[headline||brand,product||brand,cta||"Visit us"][i].split(/\s+/),lines:string[]=[]
    let size=76
    do {lines.length=0;c.font="bold "+size+"px Georgia";let line=""
     for(const word of words){if(line&&c.measureText(line+" "+word).width>610){lines.push(line);line=""}line=(line+" "+word).trim()}lines.push(line);if(lines.length*size<460)break;size-=4
    }while(size>24)
    c.fillStyle=base?ink!:(i===2?accent:"#fff");lines.forEach((l,j)=>c.fillText(l,360,1010-(lines.length-1-j)*size*1.14+36*Math.exp(-4*f),610))
    c.restore();c.fillStyle=accent;c.fillRect(60,1120,600*t/15,5)
    setNote("Recording "+Math.floor(t)+" / 15 s · keep this tab visible")
    if(t<15)frame=requestAnimationFrame(draw);else rec?.stop()
   }
   rec.start();draw();if(source&&audio)source.start(audio.currentTime+.1)
  }catch{clean();setBusy(false);setNote(sound?"Check your audio format or try Chrome or Brave.":"Cannot record this artwork here. Use a local photo in Chrome or Brave.")}
 }
 return <div className="lift-reel" style={{width:"100%",paddingBlock:10}}>
 <div className="reelQuick"><strong>Make a 15-second reel</strong>
 <p>{clip?"Your video will play with your campaign text.":"Use your poster and campaign text. No video upload or extra setup needed."}</p>
  <button type="button" disabled={pending} className="po-btn" onClick={()=>busy?stop.current():render()}>{busy?"Cancel export":"Create 15s reel"}</button> <small role="status">{note}</small></div>
 <details style={{padding:12,border:"1px solid #ffffff30",borderRadius:12,marginBottom:8}}>
 <summary>Use your own clip{uploaded?" · Selected":""}</summary>
 <p>Choose an MP4 or WebM up to 100 MB. Short clips loop. The original sound is muted so you can add narration. The file stays in your browser.</p>
 <input type="file" aria-label="Upload reel clip" style={{maxWidth:"100%"}} disabled={busy} accept="video/mp4,video/webm" onChange={e=>{
 const file=e.target.files?.[0];e.target.value="";if(!file)return
 if(!["video/mp4","video/webm"].includes(file.type)||file.size>100000000){setNote("Choose an MP4 or WebM up to 100 MB.");return}
 F(URL.createObjectURL(file));D(0);O(0);setUrl("");setNote("")
 }}/>
 {uploaded&&<><video ref={preview} src={uploaded} playsInline muted controls preload="metadata" style={{width:"100%",maxHeight:260}} onError={()=>{F("");setNote("Cannot play this clip. Try an H.264 MP4.")}} onLoadedMetadata={e=>D(e.currentTarget.duration)}/>
 {Number.isFinite(duration)&&duration>15&&<label>Start at {offset.toFixed(1)} s<input type="range" aria-label="Clip start" disabled={busy} min={0} step={0.1} max={duration-15} value={offset} onChange={e=>{const n=Number(e.target.value);O(n);if(preview.current)preview.current.currentTime=n;setUrl("")}}/></label>}
 <button type="button" className="po-btn" disabled={busy} onClick={()=>{F("");O(0);setUrl("");setNote("")}}>Remove uploaded clip</button></>}
 </details>

 <details style={{border:"1px solid #ffffff26",borderRadius:14,padding:14,marginBottom:12,background:"#10151a",color:"#ecf3ef"}}>
 <summary style={{cursor:"pointer",color:"#98f5cd",fontWeight:600}}>Voiceover · {sound?"Ready":"Optional"}</summary>
 <fieldset style={{padding:0,border:0,minWidth:0}} disabled={busy||pending}>
 <p style={{fontSize:13,color:"#b7c1c5"}}>Aim for 25–30 words. Only the script goes to Cloudflare for English speech. Upload your own narration in any language.</p>
 <textarea aria-label="Voiceover script" rows={3} maxLength={240} style={{width:"100%",background:"#090d10",color:"white",border:"1px solid #ffffff33",borderRadius:10,padding:10,boxSizing:"border-box"}} value={script??suggested} onChange={e=>{S(e.target.value);clear()}}/>
 <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBlock:10}}>
 <select aria-label="English voice" className="po-btn" style={{background:"#192022",color:"white"}} value={voice} onChange={e=>{V(e.target.value);clear()}}><option value="luna">Luna · English</option><option value="orion">Orion · English</option></select>
 <button type="button" className="po-btn po-btn-primary" disabled={!(script??suggested).trim()} onClick={speak}>{pending?"Generating…":"Generate voice"}</button>
 <label className="po-btn" style={{cursor:"pointer"}}>Upload voice<input type="file" hidden accept="audio/*" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(!f)return;clear();if(f.size>8000000||!f.type.startsWith("audio/"))return setNote("Choose an audio file under 8 MB.");A(URL.createObjectURL(f))}}/></label>
 </div>
 {sound&&<><audio controls src={sound} style={{width:"100%"}}/><button className="po-btn" type="button" onClick={clear}>Remove narration</button></>}
 </fieldset></details>
 <VideoGenerator locked={busy||!!uploaded} subject={product||headline||brand} onClip={v=>{G(v);setUrl("");setNote("")}}/>
 {url&&<><video playsInline controls src={url} style={{display:"block",width:"100%",maxHeight:400,marginBlock:12}}/><a download={"promotion."+ext} href={url} className="po-btn">Download reel</a></>}</div>
}


