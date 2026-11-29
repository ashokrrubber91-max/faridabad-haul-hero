-- Harden driver acceptance at the database boundary.
-- Serialize accepts per driver so simultaneous requests for different bookings
-- cannot both pass the active-trip check. Revalidate the current offer,
-- booking expiry/payment state, service zone and approved vehicle catalogue.
-- This migration changes no existing booking, wallet or payment rows.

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
  IF auth.uid() IS NULL
     OR NOT public.has_role(auth.uid(), 'driver'::public.app_role) THEN
    RAISE EXCEPTION 'Only drivers can accept rides';
  END IF;

  -- Per-driver mutex: concurrent accepts for separate bookings serialize here.
  SELECT *
    INTO v_driver
    FROM public.profiles
   WHERE id = auth.uid()
   FOR UPDATE;

  IF NOT FOUND
     OR v_driver.is_online IS NOT TRUE
     OR v_driver.kyc_status <> 'approved'::public.kyc_status THEN
    RAISE EXCEPTION 'Driver must be online and verified';
  END IF;

  -- COALESCE the scalar subquery as well: SELECT INTO with no wallet row
  -- otherwise assigns NULL, and a NULL comparison would not reject the driver.
  SELECT COALESCE(
    (SELECT cash_balance FROM public.wallet_accounts WHERE user_id = auth.uid()),
    0
  )
  INTO v_balance;

  IF v_balance < 100 THEN
    RAISE EXCEPTION 'Minimum wallet balance of INR 100 is required to accept rides';
  END IF;

  SELECT count(*)
    INTO v_active
    FROM public.bookings
   WHERE driver_id = auth.uid()
     AND status IN ('accepted', 'in_progress')
     AND cancelled_at IS NULL;

  IF v_active > 0 THEN
    RAISE EXCEPTION 'Finish your current trip before accepting a new one';
  END IF;

  SELECT *
    INTO v_booking
    FROM public.bookings
   WHERE id = _booking_id
   FOR UPDATE;

  IF NOT FOUND
     OR v_booking.driver_id IS NOT NULL
     OR v_booking.status <> 'pending'
     OR v_booking.cancelled_at IS NOT NULL
     OR (v_booking.expires_at IS NOT NULL AND v_booking.expires_at <= now())
     OR (v_booking.payment_method <> 'cod'::public.payment_method
         AND v_booking.payment_status <> 'paid'::public.payment_status) THEN
    RAISE EXCEPTION 'Ride already accepted, unpaid, expired or closed';
  END IF;

  IF v_booking.service_zone IS DISTINCT FROM v_driver.service_zone THEN
    RAISE EXCEPTION 'Ride is outside your service zone';
  END IF;

  -- Resolve only an active catalogue vehicle approved for this driver.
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

  IF v_vehicle_type IS NULL
     OR v_vehicle_type IS DISTINCT FROM v_booking.vehicle_type::text THEN
    RAISE EXCEPTION 'Your approved vehicle does not match this ride';
  END IF;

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
     AND status = 'offered'
     AND expires_at > now();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The driver offer expired before acceptance completed';
  END IF;

  UPDATE public.booking_dispatch_offers
     SET status = 'skipped',
         responded_at = now()
   WHERE booking_id = _booking_id
     AND status = 'offered'
     AND driver_id <> auth.uid();

  v_booking.pickup_otp := NULL;
  v_booking.drop_otp := NULL;
  RETURN v_booking;
END;
$function$;


-- Keep the administrative assignment path consistent with driver acceptance:
-- lock the driver before checking active trips, and enforce the approved vehicle.
CREATE OR REPLACE FUNCTION public.admin_assign_driver(_booking_id uuid, _driver_id uuid)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_booking public.bookings%ROWTYPE;
  v_driver public.profiles%ROWTYPE;
  v_vehicle_type text;
BEGIN
  IF auth.uid() IS NULL
     OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Only the operations team can assign drivers';
  END IF;

  -- Share the same per-driver mutex used by accept_booking.
  SELECT *
    INTO v_driver
    FROM public.profiles
   WHERE id = _driver_id
   FOR UPDATE;

  IF NOT FOUND
     OR NOT public.has_role(_driver_id, 'driver'::public.app_role)
     OR v_driver.kyc_status <> 'approved'::public.kyc_status
     OR v_driver.is_online IS NOT TRUE THEN
    RAISE EXCEPTION 'Driver must be online and approved to take trips';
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
  INTO v_vehicle_type;

  IF EXISTS (
    SELECT 1
      FROM public.bookings b
     WHERE b.driver_id = _driver_id
       AND b.status IN (
         'accepted'::public.booking_status,
         'in_progress'::public.booking_status
       )
       AND b.id <> _booking_id
       AND b.cancelled_at IS NULL
  ) THEN
    RAISE EXCEPTION 'That driver is already on a trip';
  END IF;

  SELECT *
    INTO v_booking
    FROM public.bookings
   WHERE id = _booking_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Trip not found';
  END IF;

  IF v_booking.status <> 'pending'::public.booking_status
     OR v_booking.cancelled_at IS NOT NULL THEN
    RAISE EXCEPTION 'Trip is no longer searching for a driver';
  END IF;

  IF v_booking.service_zone IS DISTINCT FROM v_driver.service_zone THEN
    RAISE EXCEPTION 'Driver is outside the trip service zone';
  END IF;

  IF v_vehicle_type IS NULL
     OR v_vehicle_type IS DISTINCT FROM v_booking.vehicle_type::text THEN
    RAISE EXCEPTION 'Driver vehicle does not match the booking';
  END IF;

  UPDATE public.bookings
     SET driver_id = _driver_id,
         status = 'accepted'::public.booking_status,
         updated_at = now()
   WHERE id = _booking_id
  RETURNING * INTO v_booking;

  INSERT INTO public.audit_logs (actor_id, action, table_name, row_id, new_data)
  VALUES (
    auth.uid(),
    'admin_assign_driver',
    'bookings',
    _booking_id,
    jsonb_build_object('driver_id', _driver_id)
  );

  RETURN v_booking;
END;
$function$;
