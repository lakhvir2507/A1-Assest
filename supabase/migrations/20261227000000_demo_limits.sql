begin;
create schema if not exists locallift_demo;
revoke all on schema locallift_demo from public,anon,authenticated;
create table locallift_demo.usage (
 visitor text primary key, expires timestamptz not null,
 image int not null default 0, campaign int not null default 0,
 research int not null default 0, voice int not null default 0
);
alter table locallift_demo.usage enable row level security;
create index demo_expiry on locallift_demo.usage(expires);
create function public.lift_demo_quota(visitor_hash text, feature text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u locallift_demo.usage; allowed boolean:=true;
begin
 if visitor_hash is null or visitor_hash !~ '^[0-9a-f]{64}$' or feature is null or feature not in ('status','image','campaign','research','voice') then raise exception 'invalid request'; end if;
 delete from locallift_demo.usage where expires<=now();
 if feature<>'status' then
  insert into locallift_demo.usage(visitor,expires) values(visitor_hash,now()+interval '24 hours') on conflict do nothing;
  update locallift_demo.usage set
   image=image+(feature='image')::int, campaign=campaign+(feature='campaign')::int,
   research=research+(feature='research')::int, voice=voice+(feature='voice')::int
  where visitor=visitor_hash and case feature when 'image' then image<3 when 'campaign' then campaign<5 when 'research' then research<2 else voice<2 end;
  allowed:=found;
 end if;
 select * into u from locallift_demo.usage where visitor=visitor_hash;
 return jsonb_build_object('allowed',allowed,'image',3-coalesce(u.image,0),'campaign',5-coalesce(u.campaign,0),'research',2-coalesce(u.research,0),'voice',2-coalesce(u.voice,0));
end $$;
revoke all on function public.lift_demo_quota(text,text) from public,authenticated;
grant execute on function public.lift_demo_quota(text,text) to anon;
commit;
