-- Allow the authenticated sync Edge Function (service_role client)
-- to upsert the whitelisted inventory columns in public.apartments.
-- This does not grant access to anon/authenticated users or change RLS policies.
GRANT SELECT, INSERT, UPDATE ON TABLE public.apartments TO service_role;
