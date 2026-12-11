DROP POLICY IF EXISTS "admins assigned advisors and advisors sales inventory read" ON public.apartments;

CREATE POLICY "admins and advisors excluding landowner inventory read"
ON public.apartments
FOR SELECT
TO authenticated
USING (
  public.is_admin()
  OR (
    status <> 'Toprak Sahibi'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'advisor'
    )
    AND (
      status = 'Satışta'
      OR EXISTS (
        SELECT 1 FROM public.apartment_assignments aa
        WHERE aa.apartment_id = apartments.id AND aa.advisor_id = auth.uid()
      )
    )
  )
);

COMMENT ON POLICY "admins and advisors excluding landowner inventory read" ON public.apartments
IS 'Admins read all apartments. Advisors read shared Satışta stock and assigned non-landowner apartments; Toprak Sahibi rows are never returned to advisors.';
