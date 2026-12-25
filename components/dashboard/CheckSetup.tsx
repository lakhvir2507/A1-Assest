"use client"
import {useState} from "react"
export default function CheckSetup({feature,client}:{feature:"instagram"|"video"|"whatsapp";client?:string}){
 const [busy,B]=useState(false),[message,M]=useState("")
 async function check(){
  B(true)
  try{
   const r=await fetch("/api/readiness",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({feature,client})})
   M((await r.json()).message)
  }catch{M("Could not reach LocalLift. Check the connection.")}
  finally{B(false)}
 }
 return <div>
 {feature!=="video"&&<details style={{marginBlock:12,padding:"12px 15px",border:"1px solid #ffffff22",borderRadius:12}}>
 <summary style={{cursor:"pointer",color:"#98f5cd"}}>How to connect {feature==="instagram"?"Instagram":"WhatsApp"}</summary>
 {feature==="instagram"?<><p>For manual posting, choose Calendar reminder, save the client, then import the calendar file. At the reminder, open Instagram and post the exported media yourself.</p>
 <p>For automatic publishing, use a professional Instagram account. An administrator must configure Instagram Login publishing access, your account ID and username, and the scheduled worker on the server. Use Check setup to verify the selected account.</p></>:<>
 <p>For manual messages, sign into WhatsApp on this device. Open a message from LocalLift, review the recipient and text in WhatsApp, then press Send.</p>
 <p>For automatic follow-ups, register a WhatsApp Business Platform number and approve a static message template in Meta. Ask the administrator to configure the sender, template language and scheduled worker. Only message opted-in customers. Meta fees may apply.</p></>}
 <small style={{overflowWrap:"anywhere"}}>Workspace ID · {client}</small>
 <p>One workspace per integration is supported on this installation. Never paste access tokens into chat or customer notes.</p>
 </details>}
 <button type="button" className="po-btn" disabled={busy} onClick={check}>{busy?"Checking…":"Check setup"}</button>
 <small role="status" style={{display:"block",overflowWrap:"anywhere"}}>{message}</small></div>
}
