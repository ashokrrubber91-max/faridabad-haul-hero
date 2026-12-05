-- REVIEW ONLY — NOT A LIVE MIGRATION.
-- Verified against the connected MiniPort schema on 2026-12-05.
-- Do not apply to production until the isolated staging test matrix in
-- docs/dispatch-acceptance-staging-test.md passes.
--
-- Preserves current wallet threshold, KYC/online gate, service-zone rule,
-- 20-second offer requirement, booking row lock, OTP stripping, and admin audit.
-- Adds a shared per-driver row lock to both acceptance paths and rechecks the
-- currently active, approved vehicle catalogue type immediately before assignment.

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

  -- Serialize this driver's accept attempts across different bookings.
  -- admin_assign_driver uses the same profile-row lock below.
  SELECT * INTO v_driver
  FROM public.profiles
  WHERE id = auth.uid()
  FOR UPDATE;

  IF NOT FOUND
     OR v_driver.is_online IS NOT TRUE
     OR v_driver.kyc_status <> 'approved'::public.kyc_status THEN
    RAISE EXCEPTION 'Driver must be online and verified';
  END IF;

  SELECT COALESCE(cash_balance, 0)
  INTO v_balance
  FROM public.wallet_accounts
  WHERE user_id = auth.uid();

  IF v_balance < 100 THEN
    RAISE EXCEPTION 'Minimum wallet balance of INR 100 is required to accept rides';
  END IF;

  -- This check happens after the per-driver lock, so two concurrent accepts
  -- from the same driver cannot both pass with zero active trips.
  SELECT count(*) INTO v_active
  FROM public.bookings
  WHERE driver_id = auth.uid()
    AND status IN ('accepted', 'in_progress')
    AND cancelled_at IS NULL;

  IF v_active > 0 THEN
    RAISE EXCEPTION 'Finish your current trip before accepting a new one';
  END IF;

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = _booking_id
  FOR UPDATE;

  IF NOT FOUND
     OR v_booking.driver_id IS NOT NULL
     OR v_booking.status <> 'pending'
     OR v_booking.cancelled_at IS NOT NULL THEN
    RAISE EXCEPTION 'Ride already accepted or closed';
  END IF;

  IF v_booking.service_zone IS DISTINCT FROM v_driver.service_zone THEN
    RAISE EXCEPTION 'Ride is outside your service zone';
  END IF;

  -- Match dispatch_next_driver's current vehicle resolution exactly:
  -- active driver_profiles value first, then approved KYC vehicle fallback.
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

  -- A driver may accept only the currently active, unexpired exclusive offer.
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
      status = 'accepted',
      updated_at = now()
  WHERE id = _booking_id
    AND driver_id IS NULL
    AND status = 'pending'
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

  -- Never return pickup/drop OTPs from the acceptance RPC.
  v_booking.pickup_otp := NULL;
  v_booking.drop_otp := NULL;
  RETURN v_booking;
END;
$function$;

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

  -- Use the same lock as accept_booking to serialize assignments per driver.
  SELECT * INTO _driver
  FROM public.profiles
  WHERE id = _driver_id
  FOR UPDATE;

  IF NOT FOUND
     OR NOT public.has_role(_driver_id, 'driver'::public.app_role)
     OR _driver.kyc_status <> 'approved'::public.kyc_status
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
     OR _b.status <> 'pending'::public.booking_status
     OR _b.cancelled_at IS NOT NULL THEN
    RAISE EXCEPTION 'Trip is no longer searching for an unassigned driver';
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

-- Existing live grants were verified read-only on 2026-12-05:
-- accept_booking: authenticated=true, anon=false.
-- admin_assign_driver: authenticated=true, anon=false.
-- No grant changes are required by this patch.
