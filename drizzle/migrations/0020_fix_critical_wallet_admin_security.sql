-- 1. Wallet balances are server-owned: no direct client writes.
DROP POLICY IF EXISTS "owner inits wallet" ON public.wallet_accounts;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.wallet_accounts FROM authenticated, anon;

-- 2. Wallet deduction is bound to the signed-in customer and their own open booking.
CREATE OR REPLACE FUNCTION public.apply_booking_wallet_deduction(_booking_id uuid, _customer_id uuid, _requested_amount numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_balance numeric;
  v_fare numeric;
  v_status public.booking_status;
  v_payment public.payment_status;
  v_already numeric;
  v_deduct numeric;
  v_payable numeric;
BEGIN
  IF v_uid IS NULL OR _customer_id IS NULL OR v_uid <> _customer_id THEN
    RAISE EXCEPTION 'You can only use your own wallet';
  END IF;
  IF _requested_amount IS NULL OR _requested_amount < 0 THEN
    RAISE EXCEPTION 'Invalid wallet amount';
  END IF;

  SELECT fare, status, payment_status, COALESCE(wallet_deducted_amount, 0)
    INTO v_fare, v_status, v_payment, v_already
  FROM public.bookings
  WHERE id = _booking_id AND customer_id = v_uid
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Booking not found'; END IF;
  IF v_status NOT IN ('pending'::public.booking_status, 'scheduled'::public.booking_status)
     OR v_payment <> 'pending'::public.payment_status THEN
    RAISE EXCEPTION 'Wallet can only be used on a new, unpaid booking';
  END IF;
  IF v_already > 0 THEN
    RAISE EXCEPTION 'Wallet has already been used for this booking';
  END IF;

  SELECT cash_balance INTO v_balance FROM public.wallet_accounts WHERE user_id = v_uid FOR UPDATE;
  v_balance := COALESCE(v_balance, 0);
  IF _requested_amount > v_balance OR _requested_amount > v_fare THEN
    RAISE EXCEPTION 'Wallet balance changed. Please review your fare and try again.';
  END IF;

  v_deduct := _requested_amount;
  v_payable := GREATEST(0, v_fare - v_deduct);

  IF v_deduct > 0 THEN
    UPDATE public.wallet_accounts
      SET cash_balance = cash_balance - v_deduct, updated_at = now()
      WHERE user_id = v_uid;
    INSERT INTO public.wallet_transactions(user_id, booking_id, delta, reason)
      VALUES (v_uid, _booking_id, -v_deduct, 'Wallet used for booking');
  END IF;

  PERFORM set_config('miniport.trusted_write', 'on', true);
  UPDATE public.bookings
    SET wallet_deducted_amount = v_deduct, final_payable_amount = v_payable
    WHERE id = _booking_id;
  PERFORM set_config('miniport.trusted_write', 'off', true);

  RETURN jsonb_build_object(
    'wallet_deducted_amount', v_deduct,
    'final_payable_amount', v_payable,
    'wallet_balance', v_balance - v_deduct
  );
END $function$;

REVOKE ALL ON FUNCTION public.apply_booking_wallet_deduction(uuid, uuid, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.apply_booking_wallet_deduction(uuid, uuid, numeric) TO authenticated, service_role;

-- 3. The amount to pay cannot be edited by a customer or driver.
CREATE OR REPLACE FUNCTION public.bookings_protect_financials()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  uid uuid := auth.uid();
  trusted boolean := public.is_trusted_booking_write();
BEGIN
  IF uid IS NULL OR public.has_role(uid, 'admin'::app_role) THEN
    RETURN NEW;
  END IF;

  IF NOT trusted THEN
    NEW.fare := OLD.fare;
    NEW.wallet_deducted_amount := OLD.wallet_deducted_amount;
    NEW.final_payable_amount := OLD.final_payable_amount;
    NEW.loading_overtime_minutes := OLD.loading_overtime_minutes;
    NEW.unloading_overtime_minutes := OLD.unloading_overtime_minutes;
    NEW.overtime_charge := OLD.overtime_charge;
    NEW.final_fare := OLD.final_fare;
    NEW.loading_started_at := OLD.loading_started_at;
    NEW.loading_stopped_at := OLD.loading_stopped_at;
    NEW.unloading_started_at := OLD.unloading_started_at;
    NEW.unloading_stopped_at := OLD.unloading_stopped_at;
    NEW.pickup_verified_at := OLD.pickup_verified_at;
    NEW.drop_verified_at := OLD.drop_verified_at;
    NEW.pod_photo_url := OLD.pod_photo_url;
    NEW.service_zone := OLD.service_zone;
    NEW.expires_at := OLD.expires_at;
    NEW.helper_count := OLD.helper_count;
    NEW.helper_fee := OLD.helper_fee;
  END IF;

  NEW.coupon_code := OLD.coupon_code;
  NEW.coupon_discount := OLD.coupon_discount;
  NEW.coins_redeemed := OLD.coins_redeemed;
  NEW.commission_rate := OLD.commission_rate;
  NEW.payment_method := OLD.payment_method;
  NEW.distance_km := OLD.distance_km;
  NEW.customer_id := OLD.customer_id;
  IF NOT (trusted AND current_setting('miniport.vehicle_recovery', true) = 'on') THEN NEW.vehicle_type := OLD.vehicle_type; END IF;

  IF NOT trusted THEN
    NEW.commission_amount := OLD.commission_amount;
    NEW.driver_net_earning := OLD.driver_net_earning;
    NEW.payment_status := OLD.payment_status;
  END IF;

  IF NEW.driver_id IS DISTINCT FROM OLD.driver_id
     AND NOT trusted
     AND NOT (
       OLD.driver_id IS NULL
       AND NEW.driver_id = uid
       AND public.has_role(uid, 'driver'::app_role)
     )
  THEN
    NEW.driver_id := OLD.driver_id;
  END IF;

  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.bookings_enforce_insert_financials()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  base numeric; per_km numeric; gross numeric; disc numeric := 0; cpn record;
  coin_cap numeric; bal numeric; v_weight integer;
  helper_count_safe smallint; helper_fee_safe numeric;
  stop_count integer; stop_fee numeric;
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin'::app_role) THEN
    IF NEW.expires_at IS NULL THEN
      NEW.expires_at := COALESCE(NEW.scheduled_for, now()) + interval '30 minutes';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.customer_id <> auth.uid() THEN
    RAISE EXCEPTION 'You can only book for your own account';
  END IF;

  IF NEW.scheduled_for IS NOT NULL THEN
    IF NEW.scheduled_for < now() + interval '31 minutes' OR NEW.scheduled_for > now() + interval '30 days' THEN
      RAISE EXCEPTION 'Scheduled pickup must be between 31 minutes and 30 days from now';
    END IF;
    NEW.status := 'scheduled'::booking_status;
    NEW.expires_at := NEW.scheduled_for + interval '30 minutes';
  ELSE
    NEW.status := 'pending'::booking_status;
    NEW.expires_at := now() + interval '30 minutes';
  END IF;

  NEW.payment_status := 'pending'::payment_status;
  SELECT s.commission_rate INTO NEW.commission_rate FROM public.platform_settings s WHERE s.id;
  NEW.commission_rate := COALESCE(NEW.commission_rate, 0.10);
  NEW.commission_amount := 0;
  NEW.driver_net_earning := 0;
  NEW.driver_id := NULL;
  NEW.pickup_verified_at := NULL;
  NEW.drop_verified_at := NULL;
  NEW.rating := NULL;
  NEW.review := NULL;
  NEW.pod_photo_url := NULL;
  NEW.wallet_deducted_amount := 0;
  NEW.final_payable_amount := NULL;

  SELECT v.base_fare, v.per_km_fare, v.weight_limit_kg INTO base, per_km, v_weight
  FROM public.vehicle_types v WHERE v.id::text = NEW.vehicle_type::text AND v.active;
  IF base IS NULL THEN
    RAISE EXCEPTION 'This vehicle is not available for booking';
  END IF;

  helper_count_safe := GREATEST(LEAST(COALESCE(NEW.helper_count, 0), 2), 0)::smallint;
  IF COALESCE(v_weight, 0) <= 20 THEN helper_count_safe := 0; END IF;
  helper_fee_safe := helper_count_safe * 250;
  NEW.helper_count := helper_count_safe;
  NEW.helper_fee := helper_fee_safe;

  stop_count := GREATEST(LEAST(COALESCE(NEW.total_stops, 1), 4), 1);
  NEW.total_stops := stop_count;
  NEW.is_multi_stop := stop_count > 1;
  stop_fee := GREATEST(stop_count - 1, 0) * 50;

  NEW.distance_km := GREATEST(COALESCE(NEW.distance_km, 0), 0);
  gross := round(base + per_km * NEW.distance_km + helper_fee_safe + stop_fee);

  IF NEW.coupon_code IS NOT NULL AND btrim(NEW.coupon_code) <> '' THEN
    SELECT * INTO cpn FROM public.validate_coupon(NEW.coupon_code, gross, NEW.customer_id);
    IF cpn.message = 'ok' AND cpn.discount > 0 THEN
      NEW.coupon_code := cpn.code; NEW.coupon_discount := cpn.discount;
    ELSE
      NEW.coupon_code := NULL; NEW.coupon_discount := 0;
    END IF;
  ELSE
    NEW.coupon_code := NULL; NEW.coupon_discount := 0;
  END IF;

  SELECT coins_balance INTO bal FROM public.wallet_accounts WHERE user_id = NEW.customer_id;
  coin_cap := LEAST(floor(gross * 0.5), COALESCE(bal, 0));
  NEW.coins_redeemed := GREATEST(LEAST(COALESCE(NEW.coins_redeemed, 0), coin_cap), 0);
  disc := COALESCE(NEW.coupon_discount, 0) + COALESCE(NEW.coins_redeemed, 0);
  NEW.fare := GREATEST(gross - disc, 0);
  RETURN NEW;
END $function$;

-- 4. Admin access is only granted by an existing admin.
DROP FUNCTION IF EXISTS public.claim_first_admin(uuid);