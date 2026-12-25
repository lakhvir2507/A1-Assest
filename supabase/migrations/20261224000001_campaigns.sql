-- LocalLift AI — phase 10B: campaign library
-- Creates ONLY the new table public.campaigns. No changes to existing tables.

begin;

create table public.campaigns (
  id uuid not null default gen_random_uuid() primary key,
  owner_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  draft jsonb not null check (jsonb_typeof(draft) = 'object'),
  status text not null default 'Draft'
    check (status in ('Draft', 'Planned', 'Active', 'Completed')),
  created_at timestamptz not null default now()
);

alter table public.campaigns enable row level security;

create policy campaigns_select_owner
  on public.campaigns for select
  to authenticated
  using (auth.uid() = owner_id);

create policy campaigns_insert_owner
  on public.campaigns for insert
  to authenticated
  with check (auth.uid() = owner_id);

create policy campaigns_update_owner
  on public.campaigns for update
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy campaigns_delete_owner
  on public.campaigns for delete
  to authenticated
  using (auth.uid() = owner_id);

revoke all on public.campaigns from public;
revoke all on public.campaigns from anon;
grant select, insert, update, delete on public.campaigns to authenticated;

commit;
