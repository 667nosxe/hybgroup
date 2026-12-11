create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(trim(full_name)) > 0),
  phone text not null check (length(trim(phone)) > 0),
  email text,
  budget_min numeric(14,2) check (budget_min is null or budget_min >= 0),
  budget_max numeric(14,2) check (budget_max is null or budget_max >= 0),
  source text not null default 'Diğer'
    check (source in ('WhatsApp','Telefon','Web','Tavsiye','Ofis','Diğer')),
  stage text not null default 'Yeni'
    check (stage in ('Yeni','İlk Temas','Görüşme','Daire Gösterimi','Teklif','Pazarlık','Kapora','Satış','Olumsuz','Takipte')),
  assigned_to uuid not null references public.profiles(id),
  created_by uuid not null references public.profiles(id),
  first_contact_at timestamptz not null default now(),
  last_contact_at timestamptz,
  next_follow_up_at timestamptz,
  notes text,
  loss_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.customer_interactions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  interaction_type text not null default 'note'
    check (interaction_type in ('call','whatsapp','meeting','visit','email','offer','note')),
  summary text not null check (length(trim(summary)) > 0),
  details text,
  occurred_at timestamptz not null default now(),
  apartment_id uuid references public.apartments(id) on delete set null,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.customer_apartment_interests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  apartment_id uuid not null references public.apartments(id) on delete cascade,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique(customer_id, apartment_id)
);

create index if not exists customers_assigned_to_idx on public.customers(assigned_to);
create index if not exists customers_stage_idx on public.customers(stage);
create index if not exists customers_next_follow_up_idx on public.customers(next_follow_up_at);
create index if not exists customers_updated_at_idx on public.customers(updated_at desc);
create index if not exists customer_interactions_customer_time_idx on public.customer_interactions(customer_id, occurred_at desc);
create index if not exists customer_interests_customer_idx on public.customer_apartment_interests(customer_id);

alter table public.customers enable row level security;
alter table public.customer_interactions enable row level security;
alter table public.customer_apartment_interests enable row level security;

grant select, insert, update, delete on public.customers to authenticated;
grant select, insert, update, delete on public.customer_interactions to authenticated;
grant select, insert, update, delete on public.customer_apartment_interests to authenticated;

drop policy if exists "admin and assigned advisor read customers" on public.customers;
create policy "admin and assigned advisor read customers"
on public.customers for select to authenticated
using (public.is_admin() or assigned_to = (select auth.uid()));

drop policy if exists "admin or advisor create own customers" on public.customers;
create policy "admin or advisor create own customers"
on public.customers for insert to authenticated
with check (
  public.is_admin()
  or (
    assigned_to = (select auth.uid())
    and created_by = (select auth.uid())
    and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='advisor')
  )
);

drop policy if exists "admin or assigned advisor update customers" on public.customers;
create policy "admin or assigned advisor update customers"
on public.customers for update to authenticated
using (public.is_admin() or assigned_to = (select auth.uid()))
with check (public.is_admin() or assigned_to = (select auth.uid()));

drop policy if exists "admin delete customers" on public.customers;
create policy "admin delete customers"
on public.customers for delete to authenticated
using (public.is_admin());

drop policy if exists "admin and assigned advisor read interactions" on public.customer_interactions;
create policy "admin and assigned advisor read interactions"
on public.customer_interactions for select to authenticated
using (
  public.is_admin()
  or exists(select 1 from public.customers c where c.id=customer_id and c.assigned_to=(select auth.uid()))
);

drop policy if exists "admin or assigned advisor add interactions" on public.customer_interactions;
create policy "admin or assigned advisor add interactions"
on public.customer_interactions for insert to authenticated
with check (
  created_by = (select auth.uid())
  and (
    public.is_admin()
    or exists(select 1 from public.customers c where c.id=customer_id and c.assigned_to=(select auth.uid()))
  )
);

drop policy if exists "admin manage interactions" on public.customer_interactions;
create policy "admin manage interactions"
on public.customer_interactions for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin and assigned advisor read customer interests" on public.customer_apartment_interests;
create policy "admin and assigned advisor read customer interests"
on public.customer_apartment_interests for select to authenticated
using (
  public.is_admin()
  or exists(select 1 from public.customers c where c.id=customer_id and c.assigned_to=(select auth.uid()))
);

drop policy if exists "admin or assigned advisor add customer interests" on public.customer_apartment_interests;
create policy "admin or assigned advisor add customer interests"
on public.customer_apartment_interests for insert to authenticated
with check (
  created_by=(select auth.uid())
  and exists(select 1 from public.customers c where c.id=customer_id and (public.is_admin() or c.assigned_to=(select auth.uid())))
  and exists(select 1 from public.apartments a where a.id=apartment_id)
);

drop policy if exists "admin manage customer interests" on public.customer_apartment_interests;
create policy "admin manage customer interests"
on public.customer_apartment_interests for all to authenticated
using (public.is_admin()) with check (public.is_admin());

create or replace function public.guard_customer_update()
returns trigger language plpgsql set search_path=public
as $$
begin
  if not public.is_admin() and (
    new.assigned_to is distinct from old.assigned_to
    or new.created_by is distinct from old.created_by
  ) then
    raise exception 'Danışman müşteri sahipliğini veya kaydeden kullanıcıyı değiştiremez.';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists customers_guard_update on public.customers;
create trigger customers_guard_update
before update on public.customers
for each row execute function public.guard_customer_update();

create or replace function public.track_customer_interaction()
returns trigger language plpgsql set search_path=public
as $$
begin
  update public.customers
  set last_contact_at = greatest(coalesce(last_contact_at, new.occurred_at), new.occurred_at),
      updated_at = now()
  where id = new.customer_id;
  return new;
end;
$$;

drop trigger if exists customer_interaction_update_customer on public.customer_interactions;
create trigger customer_interaction_update_customer
after insert on public.customer_interactions
for each row execute function public.track_customer_interaction();
