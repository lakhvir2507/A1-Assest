// One processing step per invocation. Run once a minute on the trusted server.
const {createClient}=require("@supabase/supabase-js")
async function run(env,send=fetch,create=createClient){
 const {NEXT_PUBLIC_SUPABASE_URL:url,SUPABASE_SECRET_KEY:key,IG_OWNER_ID:owner,IG_CLIENT_ID:id,IG_ACCOUNT_ID:account,IG_USERNAME:username,IG_TOKEN:token}=env
 if(!url||!key||!owner||!id||!username||!token||!/^\d+$/.test(account)||env.IG_ENABLED!=="yes")throw Error("Instagram scheduling disabled")
 const db=create(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
 const table=()=>db.from("client_workspaces")
 const scope=q=>q.eq("owner_id",owner).eq("id",id)
 async function read(){
  const {data,error}=await scope(table().select("revision,data")).single()
  if(error||!data)throw Error("Workspace unavailable")
  return data
 }
 async function write(row){
  const {data,error}=await scope(table().update({revision:row.revision+1,data:row.data})).eq("revision",row.revision).select("revision").maybeSingle()
  if(error)throw Error("Could not save state")
  return !!data
 }
 const row=await read(),now=Date.now()
 const job=row.data.instagram?.find(x=>x.account===account&&x.username===username&&x.approved===true&&["queued","processing"].includes(x.state)&&Date.parse(x.when)<=now)
 if(!job)return "idle"
 if(now-Date.parse(job.when)>3600000){job.state="expired";return await write(row)?"expired":"conflict"}
 const creating=job.state==="queued"
 if(!job.id||!["reel","image"].includes(job.kind)||typeof job.caption!=="string"||job.caption.length>2200||(!creating&&!/^\d+$/.test(job.container)))throw Error("Invalid job")
 const media=new URL(job.url)
 if(media.protocol!=="https:"||media.username||media.password)throw Error("Invalid media")
 job.state="claimed"
 if(!await write(row))return "conflict"
 async function graph(path,params){
  const res=await send("https://graph.instagram.com/v25.0/"+path,{method:params?"POST":"GET",headers:{Authorization:"Bearer "+token},body:params?new URLSearchParams(params):undefined,signal:AbortSignal.timeout(20000),redirect:"error"})
  if(!res.ok)throw Error()
  return res.json()
 }
 let state="failed",container=job.container,postId
 try{
  const me=await graph("me?fields=user_id,username")
  if(String(me.user_id)!==account||me.username!==username)throw Error()
  if(creating){
   const data=await graph(account+"/media",{caption:job.caption,...job.kind==="reel"?{media_type:"REELS",video_url:media.href}:{image_url:media.href}})
   if(!/^\d+$/.test(data.id))throw Error()
   container=data.id;state="processing"
  }else{
   const {status_code}=await graph(container+"?fields=status_code")
   if(status_code==="IN_PROGRESS")state="processing"
   if(status_code==="FINISHED"){
    state="unconfirmed"
    const result=await graph(account+"/media_publish",{creation_id:container})
    if(result.id){state="published";postId=result.id}
   }
  }
 }catch{/* Never retry an ambiguous publish automatically. */}
 for(let i=0;i<3;i++){
  const fresh=await read(),entry=fresh.data.instagram.find(x=>x.id===job.id&&x.state==="claimed")
  if(!entry)break
  Object.assign(entry,{state,container,postId})
  if(await write(fresh))return state
 }
 throw Error("Status uncertain. Check Instagram.")
}
module.exports=run
if(require.main===module)run(process.env).then(console.log).catch(()=>{console.error("Check Instagram and scheduler configuration.");process.exitCode=1})
