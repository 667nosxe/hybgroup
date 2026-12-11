-- OneDrive -> Supabase Excel synchronization
-- Only safe inventory columns are synchronized. Sales status and commercial data stay in Supabase.

create schema if not exists private;

create table if not exists private.integration_secrets (
  name text primary key,
  secret_hash text not null,
  updated_at timestamptz not null default now()
);

revoke all on schema private from public, anon, authenticated;
revoke all on table private.integration_secrets from public, anon, authenticated;

-- This is a SHA-256 hash; the plaintext sync token is not stored in Git.
insert into private.integration_secrets(name, secret_hash, updated_at)
values ('excel_sync', 'e595e6dd83b5af1df4c1ce62ec79e67c23d3b69170da308797e87be99d285c39', now())
on conflict (name) do update
set secret_hash = excluded.secret_hash, updated_at = now();

create or replace function public.verify_excel_sync_secret(p_secret text)
returns boolean
language sql
security definer
set search_path = pg_catalog, private, extensions
as $$
  select exists (
    select 1
    from private.integration_secrets
    where name = 'excel_sync'
      and secret_hash = encode(extensions.digest(coalesce(p_secret, ''), 'sha256'), 'hex')
  );
$$;

revoke all on function public.verify_excel_sync_secret(text) from public, anon, authenticated;
grant execute on function public.verify_excel_sync_secret(text) to service_role;

create table if not exists public.excel_sync_runs (
  id uuid primary key default gen_random_uuid(),
  rows_received integer not null default 0,
  rows_upserted integer not null default 0,
  status text not null check (status in ('success', 'failed')),
  message text,
  created_at timestamptz not null default now()
);

alter table public.excel_sync_runs enable row level security;

drop policy if exists "Admins can view Excel sync history" on public.excel_sync_runs;
create policy "Admins can view Excel sync history"
on public.excel_sync_runs
for select to authenticated
using (public.is_admin());

revoke all on public.excel_sync_runs from anon, authenticated;
grant select on public.excel_sync_runs to authenticated;
grant insert on public.excel_sync_runs to service_role;
