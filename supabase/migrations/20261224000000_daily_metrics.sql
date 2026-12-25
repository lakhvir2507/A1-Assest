-- LocalLift AI — phase 06A: daily analytics metrics
-- Creates ONLY the new table public.daily_metrics.
-- Fails intentionally if the table already exists (plain CREATE TABLE).
-- No deletes and no changes to any existing table.

begin;

create table public.daily_metrics (
  owner_id uuid not null references public.businesses (owner_id) on delete cascade,
  day date not null,
  revenue_paise bigint not null default 0 check (revenue_paise between 0 and 99999999999),
  orders integer not null default 0 check (orders between 0 and 1000000),
  new_customers integer check (new_customers between 0 and orders),
  spend_paise bigint check (spend_paise between 0 and 99999999999),
  revision integer not null default 1 check (revision > 0),
  primary key (owner_id, day),
  -- No future dates, evaluated in India time.
  constraint daily_metrics_no_future_day
    check (day <= (now() at time zone 'Asia/Kolkata')::date)
);

alter table public.daily_metrics enable row level security;

-- Owner-only SELECT
create policy daily_metrics_select_owner
  on public.daily_metrics
  for select
  to authenticated
  using (auth.uid() = owner_id);

-- Owner-only INSERT (with check)
create policy daily_metrics_insert_owner
  on public.daily_metrics
  for insert
  to authenticated
  with check (auth.uid() = owner_id);

-- Owner-only UPDATE (using + with check)
create policy daily_metrics_update_owner
  on public.daily_metrics
  for update
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

revoke all on public.daily_metrics from public;
revoke all on public.daily_metrics from anon;
revoke all on public.daily_metrics from authenticated;

grant select, insert, update on public.daily_metrics to authenticated;

commit;
