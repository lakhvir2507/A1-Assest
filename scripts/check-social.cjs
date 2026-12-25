// Offline integration tests. All network and database calls are simulated.
const assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript")
const run=require("./send-followup.cjs")
let logged=true,status="IN_PROGRESS",posted=0
const api={}
const js=ts.transpileModule(fs.readFileSync("app/api/social/route.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
new Function("require","exports","fetch",js)(()=>({getVerifiedUser:async()=>logged?{id:"owner"}:null}),api,async(url,opts)=>{
 if(url.includes("googleapis.com"))return Response.json({title:"Cafe",phoneNumbers:{primaryPhone:"123"}})
 if(url.includes("/me?"))return Response.json({user_id:"12345",username:"sample"})
 if(url.endsWith("/media")){assert.equal(opts.body.get("media_type"),"REELS");return Response.json({id:"23456"})}
 if(url.endsWith("/media_publish")){posted++;return Response.json({id:"34567"})}
 return Response.json({status_code:status})
})
const body={action:"prepare",kind:"reel",url:"https://example.com/media.mp4",caption:"Test",account:"12345",token:"mock"}
async function call(update){return api.POST(new Request("http://localhost/api/social",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,...update})}))}
async function test(){
 logged=false;assert.equal((await call({})).status,401);logged=true
 const audit=await (await call({action:"audit",name:"Cafe",location:"12345"})).json()
 assert.equal(audit.score,29);assert.equal(audit.checks.length,7)
 assert.equal((await call({account:"99999"})).status,403)
 assert.equal((await call({url:"file:///test"})).status,400)
 assert.equal((await (await call({})).json()).id,"23456")
 const ready={action:"publish",container:"23456",username:"sample",confirm:true}
 assert.equal((await call(ready)).status,409);status="FINISHED"
 assert.equal((await call({...ready,confirm:false})).status,409)
 assert.equal(posted,0);assert.equal((await call(ready)).status,200);assert.equal(posted,1)
 console.log("Google and Instagram safeguards passed")
 const env={NEXT_PUBLIC_SUPABASE_URL:"test",SUPABASE_SECRET_KEY:"test",WA_OWNER_ID:"owner",WA_CLIENT_ID:"client",WA_TEMPLATE:"sample",WA_LANGUAGE:"en_US",WA_PHONE_ID:"12345",WA_TOKEN:"fake",WA_ENABLED:"yes"}
 const lead={id:"test",state:"queued",consent:true,phone:"919999999999",template:"sample",language:"en_US",sender:"12345",when:new Date(Date.now()-5000).toISOString()}
 let row={revision:1,data:{leads:[{...lead}]}}
 const create=()=>({from:()=>({select(){return this},eq(k,v){if(k==="revision")this.rev=v;return this},single(){return {data:structuredClone(row)}},update(v){this.next=v;return this},maybeSingle(){if(row.revision!==this.rev)return {data:null};row=structuredClone(this.next);return {data:row}}})})
 let sent=0
 const send=async()=>{sent++;return Response.json({messages:[{id:"fake"}]})}
 const once=()=>run(env,send,create)
 await Promise.all([once(),once()])
 assert.equal(row.data.leads[0].state,"accepted");await once();assert.equal(sent,1)
 for(const patch of [{consent:false},{state:"cancelled"},{when:new Date(Date.now()+60000).toISOString()},{template:"different"},{sender:"999"}]){
  row.data.leads=[{...lead,...patch}];assert.equal(await once(),"idle")
 }
 row.data.leads=[{...lead,when:new Date(Date.now()-7200000).toISOString()}]
 assert.equal(await once(),"expired")
 row.data.leads=[{...lead}]
 assert.equal(await run(env,async()=>{throw Error()},create),"unconfirmed")
 assert.equal(await once(),"idle");assert.equal(sent,1)
 console.log("WhatsApp consent, timing, sender, duplicate and uncertain status checks passed")
}
test().catch(e=>{console.error(e);process.exitCode=1})
