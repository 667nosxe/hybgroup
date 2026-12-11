revoke all on public.customers, public.customer_interactions, public.customer_apartment_interests from public, anon, authenticated;
grant select, insert, update, delete on public.customers to authenticated;
grant select, insert, update, delete on public.customer_interactions to authenticated;
grant select, insert, update, delete on public.customer_apartment_interests to authenticated;
