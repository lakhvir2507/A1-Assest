begin;
create table public.calendar_members (
 owner_id uuid not null,
 client_id uuid not null,
 member_id uuid not null references auth.users(id) on delete cascade,
 permission text not null check(permission in ('viewer','editor')),
 primary key(owner_id,client_id,member_id),
 foreign key(owner_id,client_id) references public.client_workspaces(owner_id,id) on delete cascade,
 check (owner_id <> member_id)
);
alter table public.calendar_members enable row level security;
revoke all on public.calendar_members from public,anon,authenticated;
grant select,insert,update(permission),delete on public.calendar_members to authenticated;
create policy owner_members on public.calendar_members for all to authenticated
 using(owner_id=auth.uid()) with check(owner_id=auth.uid());

-- Deliberately expose only public-facing calendar fields. No customer records,
-- credentials, scheduled deliveries or ownership changes through these RPCs.
create function public.shared_calendars()
returns table(agency uuid, client uuid, permission text, revision int, business text, days jsonb)
language sql stable security definer set search_path='' as $$
 select w.owner_id,w.id,m.permission,w.revision,w.data->>'name',
 coalesce((select jsonb_agg(jsonb_build_object('date',v->>'date','channel',v->>'channel',
 'headline',v->>'headline','caption',v->>'caption','done',v->'done'='true'::jsonb) order by n)
 from jsonb_array_elements(coalesce(w.data->'days','[]'::jsonb)) with ordinality as d(v,n)),'[]'::jsonb)
 from public.client_workspaces w join public.calendar_members m
 on (w.owner_id,w.id)=(m.owner_id,m.client_id)
 where m.member_id=auth.uid()
$$;
create function public.edit_shared_post(agency uuid,client uuid,expected int,slot int,headline text,caption text)
returns int language plpgsql security definer set search_path='' as $$
declare new_revision int;
begin
 if slot is null or slot not between 0 and 6 or headline is null or caption is null
 or length(trim(headline))=0 or length(headline)>200 or length(caption)>2200 then
 raise exception 'Invalid post'; end if;
 perform 1 from public.calendar_members m where m.owner_id=agency and m.client_id=client
 and m.member_id=auth.uid() and m.permission='editor' for share;
 if not found then raise exception 'No edit access'; end if;
 update public.client_workspaces w set data=jsonb_set(jsonb_set(w.data,
 array['days',slot::text,'headline'],to_jsonb(headline)),array['days',slot::text,'caption'],to_jsonb(caption)),
 revision=w.revision+1 where w.owner_id=agency and w.id=client and w.revision=expected
 and jsonb_typeof(w.data->'days'->slot)='object' returning w.revision into new_revision;
 if not found then raise exception 'Calendar changed'; end if;
 return new_revision;
end
$$;
revoke all on function public.shared_calendars(), public.edit_shared_post(uuid,uuid,int,int,text,text) from public,anon;
grant execute on function public.shared_calendars(), public.edit_shared_post(uuid,uuid,int,int,text,text) to authenticated;
commit;
