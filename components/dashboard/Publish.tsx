"use client"
import {Instagram} from "./Social"
import {useRef,useState} from "react"
export default function Publish({caption,change}:{caption:string;change:(v:string)=>void}){
 const [busy,b]=useState(false),[note,n]=useState(""),[lang,l]=useState("en-IN")
 const speech=useRef<{stop:()=>void}|null>(null)
 function dictate(){
  if(speech.current){speech.current.stop();return}
  const C=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition
  if(!C){n("Speech recognition unavailable. Try Chrome or keyboard dictation.");return}
  const r=new C();r.lang=lang;r.onresult=(e:any)=>{change((caption+" "+e.results[0][0].transcript).trim());n("Caption updated.")}
  r.onerror=()=>n("Could not hear speech. Check microphone permission and browser support.")
  r.onend=()=>{speech.current=null}
  try{r.start();speech.current=r;n("Listening… tap again to stop.")}catch{n("Microphone unavailable.")}
 }
 return <div className="share-tools">
 <div><select aria-label="Dictation language" value={lang} onChange={e=>l(e.target.value)}><option value="en-IN">English</option><option value="hi-IN">Hindi</option><option value="pa-IN">Punjabi</option></select>
 <button type="button" onClick={dictate}>Dictate caption</button>
 <a target="_blank" rel="noopener noreferrer" href={"https://wa.me/?text="+encodeURIComponent(caption)}>WhatsApp</a>
 <button type="button" onClick={async()=>{try{if(navigator.share)await navigator.share({text:caption});else{await navigator.clipboard.writeText(caption);n("Caption copied.")}}catch{n("Sharing cancelled or unavailable.")}}}>Share</button></div>
 <Instagram caption={caption}/>
 <details><summary>Publish to a Facebook Page</summary>
 <p>Text only. Use a Page token with publishing permissions. The token is used for this request only. Times use this device’s time zone.</p>
 <form onSubmit={async e=>{
  e.preventDefault();if(busy)return
  const form=e.currentTarget,data=new FormData(form),when=String(data.get("when")||""),page=data.get("page")
  if(!confirm((when?"Schedule for "+when:"Publish now")+" on Facebook Page "+page+"?\n\n"+caption))return
  b(true);n("Contacting Facebook…")
  try{const res=await fetch("/api/publish",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({page,token:data.get("token"),message:caption,when:when?new Date(when).toISOString():"",confirm:true})})
  const d=await res.json();n(d.id?(when?"Scheduled":"Published")+" · "+d.id:d.error);if(d.id)form.reset()
  }catch{n("Check Facebook before trying again.")}finally{(form.elements.namedItem("token") as HTMLInputElement).value="";b(false)}
 }}>
 <label>Page ID<input required name="page" pattern="[0-9]{4,30}"/></label><label>Page access token<input required type="password" name="token" autoComplete="off"/></label>
 <label>Schedule time · optional<input type="datetime-local" name="when"/></label>
 <button disabled={busy||!caption.trim()}>Review post</button></form></details>
 <small role="status">{note}</small></div>
}
