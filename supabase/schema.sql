-- Pendik 4091 satış paneli: Supabase SQL Editor'da çalıştırın.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  role text not null default 'advisor' check (role in ('admin','advisor')),
  created_at timestamptz not null default now()
);

create table if not exists public.apartments (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  block text not null,
  floor text,
  unit_no text,
  unit_type text,
  gross_area numeric,
  net_area numeric,
  location_note text,
  owner_name text,
  status text not null default 'Satışta'
    check (status in ('Toprak Sahibi','Satışta','Görüşmede','Rezerve','Kapora Alındı','Satıldı')),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id)
);

create table if not exists public.apartment_assignments (
  apartment_id uuid primary key references public.apartments(id) on delete cascade,
  advisor_id uuid not null references public.profiles(id) on delete cascade,
  assigned_by uuid references public.profiles(id),
  assigned_at timestamptz not null default now()
);

create table if not exists public.status_history (
  id bigint generated always as identity primary key,
  apartment_id uuid references public.apartments(id) on delete set null,
  apartment_code text not null,
  old_status text,
  new_status text not null,
  changed_by uuid references public.profiles(id),
  changed_by_name text,
  changed_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.profiles where id=auth.uid() and role='admin'); $$;

alter table public.profiles enable row level security;
alter table public.apartments enable row level security;
alter table public.apartment_assignments enable row level security;
alter table public.status_history enable row level security;

drop policy if exists "profile self or admin read" on public.profiles;
create policy "profile self or admin read" on public.profiles for select to authenticated
using (id=auth.uid() or public.is_admin());

drop policy if exists "admin manage profiles" on public.profiles;
create policy "admin manage profiles" on public.profiles for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin all apartments advisor assigned read" on public.apartments;
create policy "admin all apartments advisor assigned read" on public.apartments for select to authenticated
using (public.is_admin() or exists(select 1 from public.apartment_assignments aa where aa.apartment_id=apartments.id and aa.advisor_id=auth.uid()));

drop policy if exists "admin manage assignments" on public.apartment_assignments;
create policy "admin manage assignments" on public.apartment_assignments for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- Danışman, yalnızca kendi atama kaydını okuyabilir. Bu politika,
-- apartments tablosundaki atama kontrolünün RLS altında çalışmasını sağlar.
drop policy if exists "advisor read own assignments" on public.apartment_assignments;
create policy "advisor read own assignments" on public.apartment_assignments for select to authenticated
using (advisor_id = auth.uid());

drop policy if exists "admin read all history" on public.status_history;
create policy "admin read all history" on public.status_history for select to authenticated
using (public.is_admin());

create or replace function public.admin_assign_apartment(p_apartment_id uuid, p_user_id uuid)
returns void language plpgsql security definer set search_path=public
as $$
begin
 if not public.is_admin() then raise exception 'Bu işlem için yönetici yetkisi gerekli.'; end if;
 if p_user_id is null then
   delete from public.apartment_assignments where apartment_id=p_apartment_id;
 else
   if not exists(select 1 from public.profiles where id=p_user_id and role='advisor') then
     raise exception 'Atama yapılacak kullanıcı danışman değil.';
   end if;
   insert into public.apartment_assignments(apartment_id,advisor_id,assigned_by)
   values(p_apartment_id,p_user_id,auth.uid())
   on conflict(apartment_id) do update set advisor_id=excluded.advisor_id,assigned_by=auth.uid(),assigned_at=now();
 end if;
end; $$;

create or replace function public.change_apartment_status(p_apartment_id uuid, p_new_status text)
returns void language plpgsql security definer set search_path=public
as $$
declare old_value text; apt_code text; actor_name text;
begin
 if p_new_status not in ('Satışta','Görüşmede','Rezerve','Kapora Alındı','Satıldı') then
   raise exception 'Geçersiz satış durumu.';
 end if;
 if not public.is_admin() and not exists(
   select 1 from public.apartment_assignments where apartment_id=p_apartment_id and advisor_id=auth.uid()
 ) then raise exception 'Bu daire size atanmamış.'; end if;
 select status,code into old_value,apt_code from public.apartments where id=p_apartment_id for update;
 if not found then raise exception 'Daire bulunamadı.'; end if;
 update public.apartments set status=p_new_status,updated_at=now(),updated_by=auth.uid() where id=p_apartment_id;
 select coalesce(full_name,email) into actor_name from public.profiles where id=auth.uid();
 insert into public.status_history(apartment_id,apartment_code,old_status,new_status,changed_by,changed_by_name)
 values(p_apartment_id,apt_code,old_value,p_new_status,auth.uid(),actor_name);
end; $$;

grant execute on function public.admin_assign_apartment(uuid,uuid) to authenticated;
grant execute on function public.change_apartment_status(uuid,text) to authenticated;
grant execute on function public.is_admin() to authenticated;

-- Realtime: Supabase Dashboard > Database > Replication bölümünden apartments ve status_history tablolarını açın.
