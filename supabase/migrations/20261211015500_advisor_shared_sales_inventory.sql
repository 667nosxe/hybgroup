-- Shared visibility for available sales inventory; other units remain admin/assigned-only.
DROP POLICY IF EXISTS "admin all apartments advisor assigned read" ON public.apartments;
DROP POLICY IF EXISTS "admins assigned advisors and advisors sales inventory read" ON public.apartments;

CREATE POLICY "admins assigned advisors and advisors sales inventory read"
ON public.apartments FOR SELECT TO authenticated
USING (
  public.is_admin()
  OR EXISTS (
    SELECT 1 FROM public.apartment_assignments aa
    WHERE aa.apartment_id = apartments.id AND aa.advisor_id = auth.uid()
  )
  OR (
    apartments.status = 'Satışta'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'advisor')
  )
);

CREATE OR REPLACE FUNCTION public.advisor_submit_status_request(
  p_apartment_id uuid,
  p_new_status text,
  p_note text DEFAULT NULL::text,
  p_customer_name text DEFAULT NULL::text,
  p_customer_phone text DEFAULT NULL::text
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_old_status text;
  v_code text;
  v_name text;
  v_role text;
  v_request_id uuid;
BEGIN
  SELECT role, coalesce(full_name, email) INTO v_role, v_name
  FROM public.profiles WHERE id = auth.uid();
  IF auth.uid() IS NULL OR v_role <> 'advisor' THEN
    RAISE EXCEPTION 'Bu işlem yalnızca danışman hesabıyla yapılabilir.';
  END IF;
  IF p_new_status NOT IN ('Satışta','Görüşmede','Rezerve','Kapora Alındı','Satıldı') THEN
    RAISE EXCEPTION 'Geçersiz satış durumu.';
  END IF;

  SELECT a.status, a.code INTO v_old_status, v_code
  FROM public.apartments a
  WHERE a.id = p_apartment_id
    AND (
      EXISTS (
        SELECT 1 FROM public.apartment_assignments aa
        WHERE aa.apartment_id = a.id AND aa.advisor_id = auth.uid()
      )
      OR a.status = 'Satışta'
    )
  FOR UPDATE OF a;
  IF NOT FOUND THEN RAISE EXCEPTION 'Bu daire size açık değil veya daire bulunamadı.'; END IF;
  IF v_old_status = 'Toprak Sahibi' THEN RAISE EXCEPTION 'Toprak sahibi daireleri için satış talebi açılamaz.'; END IF;
  IF p_new_status IN ('Kapora Alındı','Satıldı') AND nullif(trim(coalesce(p_note,'')), '') IS NULL THEN
    RAISE EXCEPTION 'Kapora Alındı veya Satıldı talebinde açıklama zorunludur.';
  END IF;

  INSERT INTO public.status_change_requests (
    apartment_id, apartment_code, requested_by, requested_by_name,
    old_status, new_status, customer_name, customer_phone, note
  )
  VALUES (
    p_apartment_id, v_code, auth.uid(), v_name, v_old_status, p_new_status,
    nullif(trim(p_customer_name),''), nullif(trim(p_customer_phone),''), nullif(trim(p_note),'')
  )
  RETURNING id INTO v_request_id;
  RETURN v_request_id;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'Bu daire için zaten bekleyen bir durum talebi var.';
END;
$function$;

-- Approved transaction requests are assigned to the requester. Returning to
-- Satışta releases the assignment so all advisors can see the unit again.
CREATE OR REPLACE FUNCTION public.admin_review_status_request(
  p_request_id uuid,
  p_decision text,
  p_admin_note text DEFAULT NULL::text
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_req public.status_change_requests%rowtype;
  v_admin_name text;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Bu işlem için yönetici yetkisi gerekli.'; END IF;
  IF p_decision NOT IN ('approved','rejected') THEN RAISE EXCEPTION 'Karar approved veya rejected olmalıdır.'; END IF;
  SELECT * INTO v_req FROM public.status_change_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Talep bulunamadı.'; END IF;
  IF v_req.request_status <> 'pending' THEN RAISE EXCEPTION 'Bu talep daha önce sonuçlandırılmış.'; END IF;
  SELECT coalesce(full_name, email) INTO v_admin_name FROM public.profiles WHERE id = auth.uid();

  IF p_decision = 'approved' THEN
    UPDATE public.apartments
       SET status = v_req.new_status, updated_at = now(), updated_by = auth.uid()
     WHERE id = v_req.apartment_id AND status = v_req.old_status;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Dairenin durumu talep açıldıktan sonra değişmiş. Talebi reddedip yeniden talep oluşturun.';
    END IF;

    INSERT INTO public.status_history (
      apartment_id, apartment_code, old_status, new_status, changed_by, changed_by_name
    )
    VALUES (
      v_req.apartment_id, v_req.apartment_code,
      v_req.old_status, v_req.new_status, auth.uid(), v_admin_name
    );

    IF v_req.new_status = 'Satışta' THEN
      DELETE FROM public.apartment_assignments WHERE apartment_id = v_req.apartment_id;
    ELSE
      INSERT INTO public.apartment_assignments (apartment_id, advisor_id, assigned_by)
      VALUES (v_req.apartment_id, v_req.requested_by, auth.uid())
      ON CONFLICT (apartment_id)
      DO UPDATE SET advisor_id = EXCLUDED.advisor_id, assigned_by = auth.uid(), assigned_at = now();
    END IF;
  END IF;

  UPDATE public.status_change_requests
     SET request_status = p_decision,
         admin_note = nullif(trim(p_admin_note),''),
         reviewed_by = auth.uid(),
         reviewed_by_name = v_admin_name,
         reviewed_at = now()
   WHERE id = p_request_id;
END;
$function$;
