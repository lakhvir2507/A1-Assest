// Run once per minute from a trusted server, separately from Next.js.
const {createClient}=require("@supabase/supabase-js")
async function run(env,send=fetch,create=createClient){
 const {NEXT_PUBLIC_SUPABASE_URL:url,SUPABASE_SECRET_KEY:key,WA_OWNER_ID:owner,WA_CLIENT_ID:id,WA_TEMPLATE:name,WA_LANGUAGE:code,WA_PHONE_ID:phone,WA_TOKEN:token}=env
 if(!url||!key||!owner||!id||!name||!code||!token||!/^\d+$/.test(phone)||env.WA_ENABLED!=="yes")throw Error("WhatsApp automation is disabled or incomplete")
 const client=create(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
 const table=()=>client.from("client_workspaces")
 const scope=q=>q.eq("owner_id",owner).eq("id",id)
 async function read(){
  const {data,error}=await scope(table().select("revision,data")).single()
  if(error||!Array.isArray(data?.data?.leads))throw Error("Cannot read configured workspace")
  return data
 }
 async function write(row){
  const {data,error}=await scope(table().update({revision:row.revision+1,data:row.data})).eq("revision",row.revision).select("revision").maybeSingle()
  if(error)throw Error("Could not persist delivery state")
  return !!data
 }
 const row=await read(),now=Date.now()
 const lead=row.data.leads.find(x=>x?.state==="queued"&&x.consent===true&&x.id&&x.template===name&&x.language===code&&x.sender===phone&&/^\d{8,15}$/.test(x.phone)&&Date.parse(x.when)<=now)
 if(!lead)return "idle"
 if(now-Date.parse(lead.when)>3600000){lead.state="expired";return await write(row)?"expired":"conflict"}
 lead.state="processing"
 if(!await write(row))return "conflict"
 let state="unconfirmed",messageId
 try{
  const r=await send("https://graph.facebook.com/v25.0/"+phone+"/messages",{
   method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},signal:AbortSignal.timeout(15000),
   body:JSON.stringify({messaging_product:"whatsapp",to:lead.phone,type:"template",template:{name,language:{code}}})
  })
  const d=await r.json()
  if(r.ok&&d.messages?.[0]?.id){state="accepted";messageId=d.messages[0].id}
  else if(r.status>=400&&r.status<500)state="rejected"
 }catch{/* Never replay an ambiguous submission. */}
 for(let attempt=0;attempt<3;attempt++){
  const current=await read(),entry=current.data.leads.find(x=>x.id===lead.id&&x.state==="processing")
  if(!entry)break
  Object.assign(entry,{state,messageId})
  if(await write(current))return state
 }
 throw Error("Check Meta before taking further action. Status was not saved.")
}
module.exports=run
if(require.main===module)run(process.env).then(console.log).catch(()=>{console.error("Check configuration and verify message status before retrying.");process.exitCode=1})
