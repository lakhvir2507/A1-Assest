const {PGlite}=require(process.env.PGLITE||"@electric-sql/pglite"),assert=require("node:assert/strict"),fs=require("fs")
;(async()=>{
 const db=new PGlite()
 await db.exec("create role anon; create role authenticated;grant usage on schema public to anon;")
 await db.exec(fs.readFileSync('supabase/migrations/20261227000000_demo_limits.sql','utf8'))
 await db.exec('set role anon')
 const call=async (kind,id='a')=>(await db.query('select public.lift_demo_quota($1,$2) as x',[id.repeat(64),kind])).rows[0].x
 for(const [feature,n] of Object.entries({campaign:5,research:2,voice:2,image:3})){
 const all=await Promise.all(Array.from({length:n+3},()=>call(feature)))
 assert.equal(all.filter(a=>a.allowed).length,n)
 assert.equal((await call("status"))[feature],0)
 assert.equal((await call("status","b"))[feature],n)
 }
 await assert.rejects(db.query("select * from locallift_demo.usage"))
 await db.exec("reset role;update locallift_demo.usage set expires=now()-interval '1 day';set role anon")
 assert.equal((await call("status")).image,3)
 console.log("Quota checks passed for 4 features, two visitors, access and expiry")
 await db.close()
})().catch(e=>{console.error(e.message);process.exitCode=1})
