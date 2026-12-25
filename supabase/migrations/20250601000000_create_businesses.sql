-- LocalLift AI — business profile migration (20250601000000)  [CHECK-safe r3]
-- One business per authenticated owner. Run manually in Supabase SQL Editor.
-- Safe to re-run; never drops the table or deletes rows; refuses incompatible
-- existing tables or unknown policies. No subqueries inside CHECK constraints.

begin;

-- ---------------------------------------------------------------------------
-- Immutable product validator (jsonb loop inside function — CHECK-safe)
-- ---------------------------------------------------------------------------
create or replace function public.ll_products_valid(items jsonb, featured text)
returns boolean
language plpgsql
immutable
set search_path = pg_catalog
as $fn$
declare
  el jsonb;
  n int := 0;
  seen text;
  ids text[] := '{}';
begin
  if jsonb_typeof(items) is distinct from 'array' then
    return false;
  end if;

  for el in select * from jsonb_array_elements(items)
  loop
    n := n + 1;
    if n > 10 then
      return false;
    end if;

    -- id: nonblank string, unique
    if jsonb_typeof(el->'id') is distinct from 'string'
       or btrim(el->>'id') = '' then
      return false;
    end if;
    seen := el->>'id';
    if seen = any(ids) then
      return false;
    end if;
    ids := ids || seen;

    -- name: nonblank string
    if jsonb_typeof(el->'name') is distinct from 'string'
       or btrim(el->>'name') = '' then
      return false;
    end if;

    -- pricePaise: positive integer (JSON number, integral)
    if jsonb_typeof(el->'pricePaise') is distinct from 'number'
       or el->>'pricePaise' ~ '[.eE]'
       or (el->>'pricePaise')::numeric <= 0 then
      return false;
    end if;

    -- unitCostPaise: key must be present; JSON null OR nonnegative integer.
    -- NOTE: JSON null is NOT SQL null — a key set to null still passes `el ?`.
    if not (el ? 'unitCostPaise') then
      return false;
    end if;
    if jsonb_typeof(el->'unitCostPaise') <> 'null' then
      if jsonb_typeof(el->'unitCostPaise') is distinct from 'number'
         or el->>'unitCostPaise' ~ '[.eE]'
         or (el->>'unitCostPaise')::numeric < 0 then
        return false;
      end if;
    end if;
    -- Explicit JSON null and zero both reach here and pass.
  end loop;

  -- Featured id, when set, must match one product id.
  if featured is not null and not (featured = any(ids)) then
    return false;
  end if;

  return true;
end
$fn$;

-- ---------------------------------------------------------------------------
-- Table (only if absent; refuse incompatible existing shape)
-- ---------------------------------------------------------------------------
do $$
declare
  col text;
begin
  if to_regclass('public.businesses') is not null then
    -- "name udt_name" pairs; udt_name: int8=bigint, int4=integer, bool=boolean
    foreach col in array array[
      'id uuid','owner_id uuid','business_name text','category text',
      'custom_category text','city text','neighborhood text','phone text',
      'public_address text','featured_product_id text','goal text',
      'audience text','custom_audience text','language text','tone text',
      'country_code text','currency text','timezone text',
      'products jsonb','channels jsonb','closed_weekdays jsonb',
      'monthly_budget_paise int8','budget_known bool',
      'completed_step int4','onboarding_completed bool','revision int8',
      'updated_at timestamptz'
    ]
    loop
      if not exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'businesses'
          and column_name = split_part(col, ' ', 1)
          and udt_name = split_part(col, ' ', 2)
      ) then
        raise exception 'Existing public.businesses is incompatible (missing/mismatched column: %).', col;
      end if;
    end loop;
  else
    create table public.businesses (
      id uuid primary key default gen_random_uuid(),
      owner_id uuid not null unique references auth.users(id) on delete cascade,
      business_name text,
      category text,
      custom_category text,
      city text,
      neighborhood text,
      phone text,
      public_address text,
      featured_product_id text,
      goal text,
      audience text,
      custom_audience text,
      language text,
      tone text,
      country_code text not null default 'IN',
      currency text not null default 'INR',
      timezone text not null default 'Asia/Kolkata',
      products jsonb not null default '[]'::jsonb,
      channels jsonb not null default '[]'::jsonb,
      closed_weekdays jsonb not null default '[]'::jsonb,
      monthly_budget_paise bigint,
      budget_known boolean not null default false,
      completed_step integer not null default 0,
      onboarding_completed boolean not null default false,
      revision bigint not null default 1,
      updated_at timestamptz not null default now(),

      constraint completed_step_range check (completed_step between 0 and 3),
      constraint revision_positive check (revision >= 1),

      -- Budget consistency: unknown budget must have NULL amount; known must be >= 0
      constraint budget_consistent check (
        (budget_known = false and monthly_budget_paise is null)
        or (budget_known = true and monthly_budget_paise is not null
            and monthly_budget_paise >= 0)
      ),

      -- Structural array checks (no subqueries)
      constraint products_is_array check (jsonb_typeof(products) = 'array'),
      constraint channels_is_array check (jsonb_typeof(channels) = 'array'),
      constraint closed_is_array check (jsonb_typeof(closed_weekdays) = 'array'),

      -- Product rows + featured match via immutable helper (CHECK-safe)
      constraint products_valid check (public.ll_products_valid(products, featured_product_id)),

      -- Completed profiles must carry the essentials (COALESCE null-safe)
      constraint completed_requirements check (
        onboarding_completed = false or (
          completed_step = 3
          and length(btrim(coalesce(business_name, ''))) >= 2
          and length(btrim(coalesce(category, ''))) >= 2
          and length(btrim(coalesce(city, ''))) >= 2
          and length(btrim(coalesce(neighborhood, ''))) >= 2
          and length(btrim(coalesce(goal, ''))) >= 2
          and length(btrim(coalesce(audience, ''))) >= 2
          and length(btrim(coalesce(language, ''))) >= 2
          and length(btrim(coalesce(tone, ''))) >= 2
          and jsonb_array_length(products) >= 1
          and featured_product_id is not null
          and jsonb_array_length(channels) >= 1
        )
      )
    );

    -- No extra index: UNIQUE(owner_id) already provides it.
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- RLS: enable + owner-only policies; refuse unknown existing policies
-- ---------------------------------------------------------------------------
alter table public.businesses enable row level security;

do $$
declare
  p record;
begin
  for p in
    select policyname, cmd
    from pg_policies
    where schemaname = 'public' and tablename = 'businesses'
      and policyname not in (
        'owners select own business',
        'owners insert own business',
        'owners update own business'
      )
  loop
    raise exception 'Unexpected policy on public.businesses: % (%)', p.policyname, p.cmd;
  end loop;
end
$$;

drop policy if exists "owners select own business" on public.businesses;
drop policy if exists "owners insert own business" on public.businesses;
drop policy if exists "owners update own business" on public.businesses;

create policy "owners select own business"
  on public.businesses for select to authenticated
  using (auth.uid() = owner_id);

create policy "owners insert own business"
  on public.businesses for insert to authenticated
  with check (auth.uid() = owner_id);

create policy "owners update own business"
  on public.businesses for update to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

-- No DELETE policy: owners can never delete rows via any client.

-- ---------------------------------------------------------------------------
-- Privileges: revoke broadly, then grant minimum to authenticated only
-- ---------------------------------------------------------------------------
revoke all on public.businesses from public;
revoke all on public.businesses from anon;
revoke all on public.businesses from authenticated;

revoke all on function public.ll_products_valid(jsonb, text) from public;
revoke all on function public.ll_products_valid(jsonb, text) from anon;
revoke all on function public.ll_products_valid(jsonb, text) from authenticated;

grant select, insert, update on public.businesses to authenticated;
grant execute on function public.ll_products_valid(jsonb, text) to authenticated;

commit;
