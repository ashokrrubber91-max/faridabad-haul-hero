-- Restore the server-side dispatch acceptance guards removed by
-- 20261107180000_nearest_first_dispatch_windows.sql.
--
-- IMPORTANT: This migration is source-reviewed only. Do not apply it to the
-- production database until the Supabase project configured in supabase/config.toml
-- is accessible, the deployed function definitions are compared, and the
-- isolated staging test plan in docs/dispatch-acceptance-staging-test.md passes.
-- This migration changes functions only; it does not update existing rows.
--
-- Preserves nearest-first distance windows while restoring:
-- - the active, unexpired exclusive 20-second offer requirement;
-- - the currently approved active vehicle match;
-- - the paid-or-COD dispatch condition and booking expiry check;
-- - per-driver serialization across simultaneous accept/admin-assign requests;
-- - OTP stripping from the driver acceptance RPC response.

-- Fail early with a clear message if this target schema does not have
-- the sequential-offer and nearest-first prerequisites.
DO $preflight$
BEGIN
  IF to_regclass('public.booking_dispatch_offers') IS NULL
     OR to_regclass('public.driver_profiles') IS NULL
     OR to_regclass('public.driver_kyc') IS NULL
     OR to_regclass('public.vehicle_types') IS NULL
     OR to_regclass('public.wallet_accounts') IS NULL
     OR to_regclass('public.audit_logs') IS NULL THEN
    RAISE EXCEPTION 'Dispatch acceptance prerequisites are missing; verify the target schema and apply prerequisite migrations in staging first';
  END IF;

  IF to_regprocedure('public.driver_in_dispatch_window(uuid,public.bookings)') IS NULL THEN
    RAISE EXCEPTION 'Nearest-first driver_in_dispatch_window(uuid, bookings) is missing; apply its prerequisite migration in staging first';
  END IF;
END;
$preflight$;

CREATE OR REPLACE FUNCTION public.accept_booking(_booking_id uuid)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_driver public.profiles%ROWTYPE;
  v_booking public.bookings%ROWTYPE;
  v_balance numeric := 0;
  v_active integer := 0;
  v_vehicle_type text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'driver'::public.app_role) THEN
    RAISE EXCEPTION 'Only drivers can accept rides';
  END IF;

  -- This lock serializes all accept/admin-assign attempts for this driver.
  SELECT * INTO v_driver
  FROM public.profiles
  WHERE id = auth.uid()
  FOR UPDATE;

  IF NOT FOUND
     OR v_driver.is_online IS NOT TRUE
     OR v_driver.kyc_status IS DISTINCT FROM 'approved'::public.kyc_status THEN
    RAISE EXCEPTION 'Driver must be online and verified';
  END IF;

  -- A missing wallet row is a zero balance, not NULL (which would bypass < 100).
  SELECT COALESCE(
    (SELECT w.cash_balance
     FROM public.wallet_accounts w
     WHERE w.user_id = auth.uid()),
    0
  )
  INTO v_balance;

  IF v_balance < 100 THEN
    RAISE EXCEPTION 'Minimum wallet balance of INR 100 is required to accept rides';
  END IF;

  -- Evaluate this only after taking the driver lock. Two concurrent accepts
  -- for different bookings from the same driver cannot both pass this check.
  SELECT count(*) INTO v_active
  FROM public.bookings
  WHERE driver_id = auth.uid()
    AND status IN ('accepted'::public.booking_status, 'in_progress'::public.booking_status)
    AND cancelled_at IS NULL;

  IF v_active > 0 THEN
    RAISE EXCEPTION 'Finish your current trip before accepting a new one';
  END IF;

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = _booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ride not found or no longer available';
  END IF;

  IF v_booking.driver_id IS NOT NULL
     OR v_booking.status <> 'pending'::public.booking_status
     OR v_booking.cancelled_at IS NOT NULL THEN
    RAISE EXCEPTION 'Ride already accepted or closed';
  END IF;

  IF v_booking.expires_at IS NOT NULL AND v_booking.expires_at <= now() THEN
    RAISE EXCEPTION 'This ride has expired';
  END IF;

  IF v_booking.payment_method IS DISTINCT FROM 'cod'::public.payment_method
     AND v_booking.payment_status IS DISTINCT FROM 'paid'::public.payment_status THEN
    RAISE EXCEPTION 'Payment must be confirmed before a driver can accept this ride';
  END IF;

  IF v_booking.service_zone IS DISTINCT FROM v_driver.service_zone THEN
    RAISE EXCEPTION 'Ride is outside your service zone';
  END IF;

  -- Preserve the nearest-first distance window enforced by the existing helper.
  IF NOT public.driver_in_dispatch_window(auth.uid(), v_booking) THEN
    RAISE EXCEPTION 'This ride is not open to you yet';
  END IF;

  -- Resolve the current approved vehicle exactly as dispatch_next_driver does:
  -- active driver_profiles value first, then the approved KYC vehicle fallback.
  SELECT COALESCE(
    (
      SELECT dp.vehicle_type
      FROM public.driver_profiles dp
      JOIN public.vehicle_types vt
        ON vt.id = dp.vehicle_type
       AND vt.active IS TRUE
      WHERE dp.user_id = auth.uid()
    ),
    (
      SELECT dk.vehicle_id
      FROM public.driver_kyc dk
      JOIN public.vehicle_types vt
        ON vt.id = dk.vehicle_id
       AND vt.active IS TRUE
      WHERE dk.driver_id = auth.uid()
        AND dk.status = 'approved'::public.kyc_status
      ORDER BY dk.updated_at DESC
      LIMIT 1
    )
  )
  INTO v_vehicle_type;

  IF v_vehicle_type IS DISTINCT FROM v_booking.vehicle_type::text THEN
    RAISE EXCEPTION 'Your currently approved vehicle does not match this ride';
  END IF;

  -- A driver can accept only their own active, unexpired sequential offer.
  IF NOT EXISTS (
    SELECT 1
    FROM public.booking_dispatch_offers o
    WHERE o.booking_id = _booking_id
      AND o.driver_id = auth.uid()
      AND o.status = 'offered'
      AND o.expires_at > now()
  ) THEN
    RAISE EXCEPTION 'This ride is not currently offered to you or the 20-second timer has expired';
  END IF;

  UPDATE public.bookings
  SET driver_id = auth.uid(),
      status = 'accepted'::public.booking_status,
      updated_at = now()
  WHERE id = _booking_id
    AND driver_id IS NULL
    AND status = 'pending'::public.booking_status
    AND cancelled_at IS NULL
  RETURNING * INTO v_booking;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ride already accepted or closed';
  END IF;

  UPDATE public.booking_dispatch_offers
  SET status = 'accepted',
      responded_at = now()
  WHERE booking_id = _booking_id
    AND driver_id = auth.uid()
    AND status = 'offered';

  UPDATE public.booking_dispatch_offers
  SET status = 'skipped',
      responded_at = now()
  WHERE booking_id = _booking_id
    AND status = 'offered'
    AND driver_id <> auth.uid();

  -- Do not return either OTP in the acceptance response.
  v_booking.pickup_otp := NULL;
  v_booking.drop_otp := NULL;
  RETURN v_booking;
END;
$function$;

REVOKE ALL ON FUNCTION public.accept_booking(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_booking(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_assign_driver(_booking_id uuid, _driver_id uuid)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  _b public.bookings;
  _driver public.profiles;
  _vehicle_type text;
  _active integer := 0;
BEGIN
  IF NOT public.has_role((SELECT auth.uid()), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Only the operations team can assign drivers';
  END IF;

  -- Use the same per-driver lock as accept_booking so the two paths serialize.
  SELECT * INTO _driver
  FROM public.profiles
  WHERE id = _driver_id
  FOR UPDATE;

  IF NOT FOUND
     OR NOT public.has_role(_driver_id, 'driver'::public.app_role)
     OR _driver.kyc_status IS DISTINCT FROM 'approved'::public.kyc_status
     OR _driver.is_online IS NOT TRUE THEN
    RAISE EXCEPTION 'Driver must be online and approved to take trips';
  END IF;

  SELECT count(*) INTO _active
  FROM public.bookings b
  WHERE b.driver_id = _driver_id
    AND b.status IN ('accepted'::public.booking_status, 'in_progress'::public.booking_status)
    AND b.cancelled_at IS NULL
    AND b.id <> _booking_id;

  IF _active > 0 THEN
    RAISE EXCEPTION 'That driver is already on a trip';
  END IF;

  SELECT * INTO _b
  FROM public.bookings
  WHERE id = _booking_id
  FOR UPDATE;

  IF NOT FOUND
     OR _b.driver_id IS NOT NULL
     OR _b.status IS DISTINCT FROM 'pending'::public.booking_status
     OR _b.cancelled_at IS NOT NULL THEN
    RAISE EXCEPTION 'Trip is no longer searching for an unassigned driver';
  END IF;

  IF _b.expires_at IS NOT NULL AND _b.expires_at <= now() THEN
    RAISE EXCEPTION 'This ride has expired';
  END IF;

  IF _b.payment_method IS DISTINCT FROM 'cod'::public.payment_method
     AND _b.payment_status IS DISTINCT FROM 'paid'::public.payment_status THEN
    RAISE EXCEPTION 'Payment must be confirmed before assigning this ride';
  END IF;

  IF _b.service_zone IS DISTINCT FROM _driver.service_zone THEN
    RAISE EXCEPTION 'Driver is outside the trip service zone';
  END IF;

  SELECT COALESCE(
    (
      SELECT dp.vehicle_type
      FROM public.driver_profiles dp
      JOIN public.vehicle_types vt
        ON vt.id = dp.vehicle_type
       AND vt.active IS TRUE
      WHERE dp.user_id = _driver_id
    ),
    (
      SELECT dk.vehicle_id
      FROM public.driver_kyc dk
      JOIN public.vehicle_types vt
        ON vt.id = dk.vehicle_id
       AND vt.active IS TRUE
      WHERE dk.driver_id = _driver_id
        AND dk.status = 'approved'::public.kyc_status
      ORDER BY dk.updated_at DESC
      LIMIT 1
    )
  )
  INTO _vehicle_type;

  IF _vehicle_type IS DISTINCT FROM _b.vehicle_type::text THEN
    RAISE EXCEPTION 'Driver approved vehicle does not match the trip vehicle';
  END IF;

  UPDATE public.bookings
  SET driver_id = _driver_id,
      status = 'accepted'::public.booking_status,
      updated_at = now()
  WHERE id = _booking_id
    AND driver_id IS NULL
    AND status = 'pending'::public.booking_status
    AND cancelled_at IS NULL
  RETURNING * INTO _b;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Trip is no longer searching for an unassigned driver';
  END IF;

  UPDATE public.booking_dispatch_offers
  SET status = 'skipped', responded_at = now()
  WHERE booking_id = _booking_id AND status = 'offered';

  INSERT INTO public.audit_logs (actor_id, action, table_name, row_id, new_data)
  VALUES (
    (SELECT auth.uid()),
    'admin_assign_driver',
    'bookings',
    _booking_id,
    jsonb_build_object('driver_id', _driver_id)
  );

  RETURN _b;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_assign_driver(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_assign_driver(uuid, uuid) TO authenticated;
