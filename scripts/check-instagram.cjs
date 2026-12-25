const run=require("./send-instagram.cjs"),assert=require("node:assert/strict")
const env={NEXT_PUBLIC_SUPABASE_URL:"mock",SUPABASE_SECRET_KEY:"test",IG_OWNER_ID:"owner",IG_CLIENT_ID:"client",IG_ACCOUNT_ID:"12345",IG_USERNAME:"demo",IG_TOKEN:"mock",IG_ENABLED:"yes"}
const job={id:"one",when:new Date(Date.now()-1000).toISOString(),state:"queued",approved:true,account:"12345",username:"demo",caption:"hello",kind:"reel",url:"https://example.com/video.mp4"}
let row={revision:1,data:{instagram:[{...job}]}}
const create=()=>({from:()=>({select(){return this},eq(k,v){if(k==="revision")this.rev=v;return this},single(){return {data:structuredClone(row)}},update(v){this.next=v;return this},maybeSingle(){if(row.revision!==this.rev)return {data:null};row=structuredClone(this.next);return {data:row}}})})
let published=0,prepared=0,lost=false
const send=async(url,opt)=>{
 if(url.includes("/me?"))return Response.json({user_id:"12345",username:"demo"})
 if(url.endsWith("/media")){prepared++;assert.equal(opt.body.get("media_type"),"REELS");return Response.json({id:"23456"})}
 if(url.endsWith("/media_publish")){published++;if(lost)throw Error();return Response.json({id:"34567"})}
 return Response.json({status_code:"FINISHED"})
}
const once=()=>run(env,send,create)
async function test(){
 await Promise.all([once(),once()]);assert.equal(prepared,1)
 await Promise.all([once(),once()]);assert.equal(published,1)
 assert.equal(row.data.instagram[0].postId,"34567")
 for(const delta of [{state:"reminder"},{state:"cancelled"},{when:new Date(Date.now()+100000).toISOString()},{approved:false},{account:"1234"},{username:"other"}]){
 row.data.instagram=[{...job,...delta}];assert.equal(await once(),"idle")}
 row.data.instagram=[{...job,state:"processing",container:"23456"}];lost=true
 assert.equal(await once(),"unconfirmed");assert.equal(await once(),"idle");assert.equal(published,2)
 console.log("Instagram preparation, concurrent workers, approval, future, cancellation, account isolation, ambiguous delivery passed")
}
test().catch(e=>{console.error(e);process.exitCode=1})
