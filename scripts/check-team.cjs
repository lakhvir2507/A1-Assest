const {PGlite}=require(process.env.PGLITE||"@electric-sql/pglite"),assert=require("node:assert/strict"),fs=require('fs')
;(async()=>{
const db=new PGlite()
const ids=[1,2,3,4].map(n=>"00000000-0000-4000-8000-00000000000"+n)
const [o,v,e,x]=ids
await db.exec(`create schema auth; create role anon;create role authenticated;grant usage on schema auth to authenticated;
create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;
create table auth.users(id uuid primary key);
insert into auth.users values ${ids.map(i=>"('"+i+"')").join(",")};`)
for(const f of ["20261225000001_workspaces","20261226000001_calendar_team"])await db.exec(fs.readFileSync("supabase/migrations/"+f+".sql","utf8"))
const as=async who=>db.exec("set role authenticated; set test.uid='"+who+"'")
const rows=async q=>(await db.query(q)).rows
await as(o)
await db.exec(`insert into client_workspaces(owner_id,id,data) values ('${o}','${o}','{"name":"Cafe","days":[{"headline":"old","caption":"text","internal":"private"}],"leads":["private"]}'),('${o}','${x}','{"name":"Other"}');
insert into calendar_members values ('${o}','${o}','${v}','viewer'),('${o}','${o}','${e}','editor');`)
const share="select * from shared_calendars()",edit="select edit_shared_post('"+o+"','"+o+"',1,0,'new','draft')"
await as(x);assert.equal((await rows(share)).length,0)
await as(v);assert.equal((await rows(share)).length,1);assert(!JSON.stringify(await rows(share)).includes("private"))
await assert.rejects(rows(edit))
await as(e);assert.equal((await rows("select * from client_workspaces")).length,0)
assert.equal((await rows(edit))[0].edit_shared_post,2)
await assert.rejects(rows(edit))
await as(o);assert.equal((await rows(share)).length,0)
await db.exec("update calendar_members set permission='viewer' where member_id='"+e+"'")
await as(e);await assert.rejects(rows(edit.replace(",1,0",",2,0")))
await as(o);await db.exec("delete from calendar_members")
await as(e);assert.equal((await rows(share)).length,0)
console.log("Owner, isolation, viewer, editor, stale edits, downgrade and revocation passed")
await db.close()
})().catch(e=>{console.error(e.message);process.exitCode=1})
