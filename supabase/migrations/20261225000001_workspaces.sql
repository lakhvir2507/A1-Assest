begin;
create table public.client_workspaces (
 owner_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
 id uuid not null,
 revision integer not null default 1 check(revision>0),
 data jsonb not null check(jsonb_typeof(data)='object' and octet_length(data::text)<1000000),
 primary key(owner_id,id)
);
alter table public.client_workspaces enable row level security;
revoke all on public.client_workspaces from anon, public;
grant select,insert,update,delete on public.client_workspaces to authenticated;
create policy "Only workspace owner" on public.client_workspaces for all to authenticated using(owner_id = (select auth.uid())) with check(owner_id = (select auth.uid()));
commit;
