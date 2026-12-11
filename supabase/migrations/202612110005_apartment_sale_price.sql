-- Persist the final apartment sale price for authorized advisor/admin verification.
ALTER TABLE public.apartments
  ADD COLUMN IF NOT EXISTS sale_price numeric(14,2);

COMMENT ON COLUMN public.apartments.sale_price IS
  'Şerefiyeli Toplam Fiyat (TL), synced from Daireler!W. Visible through existing apartment row-level access to assigned advisors and administrators.';
