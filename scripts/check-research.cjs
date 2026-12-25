// Run with node --env-file=.env.local scripts/check-research.cjs.
// Uses live provider quota with sample inputs. No database writes.
const fs=require('fs'),ts=require('typescript'),assert=require('node:assert/strict')
function load(file,dependencies={}){
 const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText
 const exports={}
 new Function('require','exports',js)(k=>dependencies[k]||require(k),exports)
 return exports
}
if (!process.env.GEMINI_API_KEY || !process.env.GROQ_API_KEY || !process.env.MISTRAL_API_KEY) {
 console.error('Live fallback checks require all three keys. Run node --env-file=.env.local scripts/check-research.cjs')
 process.exit(1)
}
const real=fetch
let calls=[]
global.fetch=async(url,init)=>{
 const host=new URL(url).hostname
 if(host==='generativelanguage.googleapis.com'){calls.push('Gemini 429');return new Response('',{status:429})}
 const r=await real(url,init);calls.push(host+' '+r.status);return r
}
const {POST}=load('app/api/trends/route.ts',{
 '@/lib/textFallback':load('lib/textFallback.ts'),
 '@/lib/research':load('lib/research.ts'),
 '@/lib/supabase/server':{getVerifiedUser:async()=>({id:'test'})},
 '@/lib/business/service':{getBusinessRow:async()=>({city:'Banga',category:'Cafe',products:[{name:'Coffee'}],onboarding_completed:true})}
})
async function test(watch){
 calls=[]
 const res=await POST(new Request('http://localhost/api/trends',{method:'POST',body:watch?JSON.stringify({mode:'competitors',city:'Banga',item:'coffee'}):undefined}))
 const j=await res.json()
 console.log({watch,status:res.status,calls,provider:j.provider,source:j.sources?.map(s=>new URL(s.url).hostname),summary:j.summary?.slice(0,260),idea:j.idea?.product,error:j.error})
 assert(calls.includes("Gemini 429"));assert.equal(res.status,200)
 assert(j.sources.length&&j.sources.every(x=>x.url.startsWith('https://')))
 if(!watch)assert.equal(j.idea?.product,'Coffee')
}
;(async()=>{for(const watch of [false,true])await test(watch).catch(e=>{console.log(e.message);process.exitCode=1})})()
