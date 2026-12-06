-- Fraoly Finance (fraoly.com/finance) — Supabase schema
-- One private row per user (the whole app state as jsonb) + automatic cloud backups.
-- Safe to re-run.

-- ── App state ────────────────────────────────────────────────────────────────
create table if not exists public.kyn_finance_state (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  version    bigint not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint kyn_finance_state_size check (octet_length(data::text) < 8000000)
);

alter table public.kyn_finance_state enable row level security;
revoke all on public.kyn_finance_state from anon, public;
grant select, insert, update, delete on public.kyn_finance_state to authenticated;

drop policy if exists "kyn_state_select_own" on public.kyn_finance_state;
drop policy if exists "kyn_state_insert_own" on public.kyn_finance_state;
drop policy if exists "kyn_state_update_own" on public.kyn_finance_state;
drop policy if exists "kyn_state_delete_own" on public.kyn_finance_state;
create policy "kyn_state_select_own" on public.kyn_finance_state for select to authenticated using ((select auth.uid()) = user_id);
create policy "kyn_state_insert_own" on public.kyn_finance_state for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "kyn_state_update_own" on public.kyn_finance_state for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "kyn_state_delete_own" on public.kyn_finance_state for delete to authenticated using ((select auth.uid()) = user_id);

-- ── Cloud backups (written only by the database, never directly by the app) ─
create table if not exists public.kyn_finance_snapshots (
  id       bigint generated always as identity primary key,
  user_id  uuid not null references auth.users(id) on delete cascade,
  version  bigint not null,
  data     jsonb not null,
  reason   text not null default 'auto',
  saved_at timestamptz not null default now()
);
create index if not exists kyn_finance_snapshots_user_time_idx on public.kyn_finance_snapshots (user_id, saved_at desc);

alter table public.kyn_finance_snapshots enable row level security;
revoke all on public.kyn_finance_snapshots from anon, public, authenticated;
grant select on public.kyn_finance_snapshots to authenticated;

drop policy if exists "kyn_snap_select_own" on public.kyn_finance_snapshots;
create policy "kyn_snap_select_own" on public.kyn_finance_snapshots for select to authenticated using ((select auth.uid()) = user_id);

-- Keep the newest 60 backups per user
create or replace function public.kyn_prune_snapshots(p_user uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.kyn_finance_snapshots s
  where s.user_id = p_user
    and s.id not in (select id from public.kyn_finance_snapshots where user_id = p_user order by saved_at desc limit 60);
$$;
revoke all on function public.kyn_prune_snapshots(uuid) from public, anon, authenticated;

-- Before every save: stamp updated_at, and back up the previous version (at most every 30 min)
create or replace function public.kyn_finance_state_before_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  if not exists (
    select 1 from public.kyn_finance_snapshots s
    where s.user_id = old.user_id and s.saved_at > now() - interval '30 minutes'
  ) then
    insert into public.kyn_finance_snapshots (user_id, version, data, reason)
    values (old.user_id, old.version, old.data, 'auto');
    perform public.kyn_prune_snapshots(old.user_id);
  end if;
  return new;
end;
$$;
revoke all on function public.kyn_finance_state_before_update() from public, anon, authenticated;

drop trigger if exists kyn_finance_state_before_update on public.kyn_finance_state;
create trigger kyn_finance_state_before_update
  before update on public.kyn_finance_state
  for each row execute function public.kyn_finance_state_before_update();

-- Explicit backup before risky actions (import, restore, conflict resolution)
create or replace function public.kyn_snapshot_now(p_reason text default 'manual')
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.kyn_finance_snapshots (user_id, version, data, reason)
  select st.user_id, st.version, st.data, left(coalesce(p_reason, 'manual'), 60)
  from public.kyn_finance_state st
  where st.user_id = (select auth.uid());
  perform public.kyn_prune_snapshots((select auth.uid()));
end;
$$;
revoke all on function public.kyn_snapshot_now(text) from public, anon;
grant execute on function public.kyn_snapshot_now(text) to authenticated;
