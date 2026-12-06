-- Akwè (Ché + Biz) — end-to-end encryption support. Run once in the Supabase SQL editor. Safe to re-run.
--
-- When a user turns on end-to-end encryption, the apps seal both cloud copies, then call these
-- functions so that no readable backup of that user is left behind. Each function only deletes
-- the calling user's own backups (auth.uid()); nobody can delete someone else's.
--
-- Nothing else changes in the database: encrypted copies are stored in the same jsonb columns,
-- as { "akwe_e2ee": 1, "iv": "…", "ct": "…" }. The wrapped keys live in the account's user
-- metadata (akwe_e2ee); the secret phrase and the recovery key never reach Supabase.

create or replace function public.kyn_purge_my_snapshots()
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from public.kyn_finance_snapshots where user_id = (select auth.uid());
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.kyn_purge_my_snapshots() from public, anon;
grant execute on function public.kyn_purge_my_snapshots() to authenticated;

create or replace function public.kyn_biz_purge_my_snapshots()
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from public.kyn_biz_snapshots where user_id = (select auth.uid());
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.kyn_biz_purge_my_snapshots() from public, anon;
grant execute on function public.kyn_biz_purge_my_snapshots() to authenticated;
