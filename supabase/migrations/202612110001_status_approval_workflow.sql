-- Danışman durum talebi + yönetici onay akışı
-- Supabase SQL Editor'da bir kez çalıştırın.

create table if not exists public.status_change_requests (
  id uuid primary key default gen_random_uuid(),
  apartment_id uuid not null references public.apartments(id) on delete cascade,
  apartment_code text not null,
  requested_by uuid not null references public.profiles(id),
  requested_by_name text,
  old_status text not null,
  new_status text not null check (new_status in ('Satışta','Görüşmede','Rezerve','Kapora Alındı','Satıldı')),
  customer_name text,
  customer_phone text,
  note text,
  request_status text not null default 'pending' check (request_status in ('pending','approved','rejected')),
  admin_note text,
  reviewed_by uuid references public.profiles(id),
  reviewed_by_name text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create unique index if not exists one_pending_status_request_per_apartment
  on public.status_change_requests(apartment_id) where request_status='pending';

create index if not exists status_change_requests_created_at_idx
  on public.status_change_requests(created_at desc);

alter table public.status_change_requests enable row level security;

drop policy if exists "admin and requester read status requests" on public.status_change_requests;
create policy "admin and requester read status requests"
on public.status_change_requests for select to authenticated
using (public.is_admin() or requested_by=auth.uid());

revoke all on public.status_change_requests from anon, authenticated;
grant select on public.status_change_requests to authenticated;

-- Danışmanlar yalnızca bu RPC üzerinden talep açabilir.
create or replace function public.advisor_submit_status_request(
  p_apartment_id uuid,
  p_new_status text,
  p_note text default null,
  p_customer_name text default null,
  p_customer_phone text default null
)
returns uuid
language plpgsql
security definer
set search_path=public
as $$
declare
  v_old_status text;
  v_code text;
  v_name text;
  v_role text;
  v_request_id uuid;
begin
  select role, coalesce(full_name,email) into v_role,v_name
  from public.profiles where id=auth.uid();

  if auth.uid() is null or v_role <> 'advisor' then
    raise exception 'Bu işlem yalnızca danışman hesabıyla yapılabilir.';
  end if;

  if p_new_status not in ('Satışta','Görüşmede','Rezerve','Kapora Alındı','Satıldı') then
    raise exception 'Geçersiz satış durumu.';
  end if;

  select a.status,a.code into v_old_status,v_code
  from public.apartments a
  join public.apartment_assignments aa on aa.apartment_id=a.id
  where a.id=p_apartment_id and aa.advisor_id=auth.uid()
  for update of a;

  if not found then
    raise exception 'Bu daire size atanmamış veya daire bulunamadı.';
  end if;

  if v_old_status='Toprak Sahibi' then
    raise exception 'Toprak sahibi daireleri için satış talebi açılamaz.';
  end if;

  if p_new_status in ('Kapora Alındı','Satıldı') and nullif(trim(coalesce(p_note,'')),'') is null then
    raise exception 'Kapora Alındı veya Satıldı talebinde açıklama zorunludur.';
  end if;

  insert into public.status_change_requests(
    apartment_id,apartment_code,requested_by,requested_by_name,
    old_status,new_status,customer_name,customer_phone,note
  ) values (
    p_apartment_id,v_code,auth.uid(),v_name,
    v_old_status,p_new_status,nullif(trim(p_customer_name),''),nullif(trim(p_customer_phone),''),nullif(trim(p_note),'')
  ) returning id into v_request_id;

  return v_request_id;
exception
  when unique_violation then
    raise exception 'Bu daire için zaten bekleyen bir durum talebi var.';
end;
$$;

-- Yalnızca yönetici talebi sonuçlandırabilir. Onayda mevcut durumun
-- talep açılırken kaydedilen eski durumla aynı olması şarttır.
create or replace function public.admin_review_status_request(
  p_request_id uuid,
  p_decision text,
  p_admin_note text default null
)
returns void
language plpgsql
security definer
set search_path=public
as $$
declare
  v_req public.status_change_requests%rowtype;
  v_admin_name text;
begin
  if not public.is_admin() then
    raise exception 'Bu işlem için yönetici yetkisi gerekli.';
  end if;

  if p_decision not in ('approved','rejected') then
    raise exception 'Karar approved veya rejected olmalıdır.';
  end if;

  select * into v_req
  from public.status_change_requests
  where id=p_request_id
  for update;

  if not found then raise exception 'Talep bulunamadı.'; end if;
  if v_req.request_status <> 'pending' then raise exception 'Bu talep daha önce sonuçlandırılmış.'; end if;

  select coalesce(full_name,email) into v_admin_name
  from public.profiles where id=auth.uid();

  if p_decision='approved' then
    update public.apartments
    set status=v_req.new_status,updated_at=now(),updated_by=auth.uid()
    where id=v_req.apartment_id and status=v_req.old_status;

    if not found then
      raise exception 'Dairenin durumu talep açıldıktan sonra değişmiş. Talebi reddedip yeniden talep oluşturun.';
    end if;

    insert into public.status_history(
      apartment_id,apartment_code,old_status,new_status,changed_by,changed_by_name
    ) values (
      v_req.apartment_id,v_req.apartment_code,v_req.old_status,v_req.new_status,auth.uid(),v_admin_name
    );
  end if;

  update public.status_change_requests
  set request_status=p_decision,
      admin_note=nullif(trim(p_admin_note),''),
      reviewed_by=auth.uid(),
      reviewed_by_name=v_admin_name,
      reviewed_at=now()
  where id=p_request_id;
end;
$$;

-- Bloke et danışmanın eski doğrudan durum değiştirme yolunu; yönetici kullanabilir.
create or replace function public.change_apartment_status(p_apartment_id uuid, p_new_status text)
returns void
language plpgsql
security definer
set search_path=public
as $$
declare
  v_old_status text;
  v_code text;
  v_actor_name text;
begin
  if not public.is_admin() then
    raise exception 'Danışmanlar doğrudan durum değiştiremez; onay talebi oluşturmalıdır.';
  end if;
  if p_new_status not in ('Satışta','Görüşmede','Rezerve','Kapora Alındı','Satıldı') then
    raise exception 'Geçersiz satış durumu.';
  end if;

  select status,code into v_old_status,v_code
  from public.apartments where id=p_apartment_id for update;
  if not found then raise exception 'Daire bulunamadı.'; end if;

  update public.apartments
  set status=p_new_status,updated_at=now(),updated_by=auth.uid()
  where id=p_apartment_id;

  select coalesce(full_name,email) into v_actor_name
  from public.profiles where id=auth.uid();

  insert into public.status_history(apartment_id,apartment_code,old_status,new_status,changed_by,changed_by_name)
  values(p_apartment_id,v_code,v_old_status,p_new_status,auth.uid(),v_actor_name);
end;
$$;

revoke all on function public.advisor_submit_status_request(uuid,text,text,text,text) from public, anon;
revoke all on function public.admin_review_status_request(uuid,text,text) from public, anon;
revoke all on function public.change_apartment_status(uuid,text) from public, anon;
grant execute on function public.advisor_submit_status_request(uuid,text,text,text,text) to authenticated;
grant execute on function public.admin_review_status_request(uuid,text,text) to authenticated;
grant execute on function public.change_apartment_status(uuid,text) to authenticated;
revoke all on function public.admin_assign_apartment(uuid,uuid) from public,anon;
grant execute on function public.admin_assign_apartment(uuid,uuid) to authenticated;
revoke all on function public.is_admin() from public,anon;
grant execute on function public.is_admin() to authenticated;
