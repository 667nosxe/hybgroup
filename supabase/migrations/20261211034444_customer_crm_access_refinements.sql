revoke all on public.customers, public.customer_interactions, public.customer_apartment_interests from anon;
grant select, insert, update, delete on public.customers, public.customer_interactions, public.customer_apartment_interests to authenticated;

drop policy if exists "admin manage interactions" on public.customer_interactions;
drop policy if exists "admin and assigned advisor read interactions" on public.customer_interactions;
drop policy if exists "admin or assigned advisor add interactions" on public.customer_interactions;

create policy "admin or owner read interactions"
on public.customer_interactions for select to authenticated
using (
  public.is_admin()
  or exists(select 1 from public.customers c where c.id=customer_id and c.assigned_to=(select auth.uid()))
);

create policy "admin or owner add interactions"
on public.customer_interactions for insert to authenticated
with check (
  created_by=(select auth.uid())
  and (
    public.is_admin()
    or exists(select 1 from public.customers c where c.id=customer_id and c.assigned_to=(select auth.uid()))
  )
);

create policy "admin update interactions"
on public.customer_interactions for update to authenticated
using (public.is_admin()) with check (public.is_admin());

create policy "admin delete interactions"
on public.customer_interactions for delete to authenticated
using (public.is_admin());

drop policy if exists "admin manage customer interests" on public.customer_apartment_interests;
drop policy if exists "admin and assigned advisor read customer interests" on public.customer_apartment_interests;
drop policy if exists "admin or assigned advisor add customer interests" on public.customer_apartment_interests;

create policy "admin or owner read customer interests"
on public.customer_apartment_interests for select to authenticated
using (
  public.is_admin()
  or exists(select 1 from public.customers c where c.id=customer_id and c.assigned_to=(select auth.uid()))
);

create policy "admin or owner add customer interests"
on public.customer_apartment_interests for insert to authenticated
with check (
  created_by=(select auth.uid())
  and exists(select 1 from public.customers c where c.id=customer_id and (public.is_admin() or c.assigned_to=(select auth.uid())))
  and exists(select 1 from public.apartments a where a.id=apartment_id)
);

create policy "admin update customer interests"
on public.customer_apartment_interests for update to authenticated
using (public.is_admin()) with check (public.is_admin());

create policy "admin delete customer interests"
on public.customer_apartment_interests for delete to authenticated
using (public.is_admin());

create index if not exists customer_interests_apartment_idx on public.customer_apartment_interests(apartment_id);
create index if not exists customer_interests_created_by_idx on public.customer_apartment_interests(created_by);
create index if not exists customer_interactions_apartment_idx on public.customer_interactions(apartment_id);
create index if not exists customer_interactions_created_by_idx on public.customer_interactions(created_by);
create index if not exists customers_created_by_idx on public.customers(created_by);

revoke all on function public.guard_customer_update() from public, anon, authenticated;
revoke all on function public.track_customer_interaction() from public, anon, authenticated;
