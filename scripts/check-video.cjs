const assert=require("node:assert/strict"),fs=require("fs"),ts=require("typescript")
const api={},user="11111111-1111-4111-8111-111111111111",job="22222222-2222-4222-8222-222222222222"
const js=ts.transpileModule(fs.readFileSync("app/api/video/route.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
let owner=null,prefix="",complete=false
new Function("require","exports","fetch",js)(()=>({getVerifiedUser:async()=>owner}),api,async(url,options)=>{
 if(url.endsWith("/queue"))return Response.json({queue_running:[],queue_pending:[]})
 if(url.endsWith("/prompt")){
 const {prompt}=JSON.parse(options.body);prefix=prompt["11"].inputs.filename_prefix
 assert.equal(prompt["4"].inputs.text,"Coffee");assert.equal(prompt["6"].inputs.length,81)
 return Response.json({prompt_id:job})}
 if(url.includes("/history/"))return Response.json(complete?{[job]:{outputs:{"11":{images:[{filename:prefix+"_00001_.mp4",type:"output",subfolder:""}]}}}}:{})
 return new Response("video")
})
const call=(action="start")=>api.POST(new Request("http://localhost/api/video",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action,job,prompt:"Coffee"})}))
async function test(){
 process.env.LOCAL_VIDEO_OWNER_ID=user
 assert.equal((await call()).status,401)
 owner={id:"other"};assert.equal((await call()).status,503)
 owner={id:user};assert.equal((await (await call()).json()).job,job)
 assert.equal((await (await call("poll")).json()).pending,true)
 complete=true
 assert.equal((await call("poll")).headers.get("content-type"),"video/mp4")
 prefix="lift_other";assert.equal((await call("poll")).status,422)
 console.log("Video owner restrictions, workflow submission, polling and file isolation passed")
}
test().catch(e=>{console.error(e);process.exitCode=1})
