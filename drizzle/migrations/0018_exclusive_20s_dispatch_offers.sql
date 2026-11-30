CREATE TABLE IF NOT EXISTS public.booking_dispatch_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  driver_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sequence_no integer NOT NULL,
  status text NOT NULL DEFAULT 'offered' CHECK (status IN ('offered','accepted','declined','expired','skipped')),
  offered_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '20 seconds'),
  responded_at timestamptz,
  distance_km numeric,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (booking_id, driver_id),
  UNIQUE (booking_id, sequence_no)
);
CREATE INDEX IF NOT EXISTS booking_dispatch_offers_driver_idx ON public.booking_dispatch_offers (driver_id, status, expires_at);
CREATE UNIQUE INDEX IF NOT EXISTS booking_dispatch_offers_one_live_idx ON public.booking_dispatch_offers (booking_id) WHERE status = 'offered';
REVOKE ALL ON public.booking_dispatch_offers FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.booking_dispatch_offers TO authenticated;
GRANT ALL ON public.booking_dispatch_offers TO service_role;
ALTER TABLE public.booking_dispatch_offers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Drivers read own dispatch offers" ON public.booking_dispatch_offers;
CREATE POLICY "Drivers read own dispatch offers" ON public.booking_dispatch_offers
  FOR SELECT TO authenticated USING (driver_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.driver_vehicle_type(_driver uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(
    (SELECT NULLIF(dp.vehicle_type, '') FROM public.driver_profiles dp WHERE dp.user_id = _driver AND dp.vehicle_type IN (SELECT id FROM public.vehicle_types)),
    (SELECT k.vehicle_id FROM public.driver_kyc k WHERE k.driver_id = _driver AND k.vehicle_id IN (SELECT id FROM public.vehicle_types)))
$$;
REVOKE ALL ON FUNCTION public.driver_vehicle_type(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.driver_vehicle_type(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.dispatch_next_driver(_booking_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b public.bookings%ROWTYPE; v_driver uuid; v_dist numeric; v_seq integer;
BEGIN
  SELECT * INTO b FROM public.bookings WHERE id = _booking_id FOR UPDATE;
  IF NOT FOUND OR b.status <> 'pending' OR b.driver_id IS NOT NULL OR b.cancelled_at IS NOT NULL
     OR b.pickup_lat IS NULL OR b.pickup_lng IS NULL THEN RETURN NULL; END IF;
  UPDATE public.booking_dispatch_offers SET status = 'expired', responded_at = now()
    WHERE booking_id = _booking_id AND status = 'offered' AND expires_at <= now();
  IF EXISTS (SELECT 1 FROM public.booking_dispatch_offers WHERE booking_id = _booking_id AND status = 'offered') THEN RETURN NULL; END IF;
  SELECT dl.driver_id, round(public.haversine_km(dl.latitude, dl.longitude, b.pickup_lat, b.pickup_lng)::numeric, 3)
    INTO v_driver, v_dist
  FROM public.driver_locations dl
  JOIN public.profiles p ON p.id = dl.driver_id
  WHERE public.has_role(dl.driver_id, 'driver'::public.app_role)
    AND p.is_online IS TRUE AND p.kyc_status = 'approved'::public.kyc_status
    AND p.service_zone = b.service_zone
    AND dl.updated_at >= now() - interval '5 minutes'
    AND public.driver_vehicle_type(dl.driver_id) = b.vehicle_type
    AND public.haversine_km(dl.latitude, dl.longitude, b.pickup_lat, b.pickup_lng) <= 10
    AND COALESCE((SELECT w.cash_balance FROM public.wallet_accounts w WHERE w.user_id = dl.driver_id), 0) >= 100
    AND NOT EXISTS (SELECT 1 FROM public.driver_booking_passes x WHERE x.booking_id = _booking_id AND x.driver_id = dl.driver_id)
    AND NOT EXISTS (SELECT 1 FROM public.booking_dispatch_offers x WHERE x.booking_id = _booking_id AND x.driver_id = dl.driver_id)
    AND NOT EXISTS (SELECT 1 FROM public.bookings a WHERE a.driver_id = dl.driver_id AND a.status IN ('accepted','in_progress') AND a.cancelled_at IS NULL)
  ORDER BY public.haversine_km(dl.latitude, dl.longitude, b.pickup_lat, b.pickup_lng), dl.updated_at DESC
  LIMIT 1;
  IF v_driver IS NULL THEN RETURN NULL; END IF;
  SELECT COALESCE(max(sequence_no), 0) + 1 INTO v_seq FROM public.booking_dispatch_offers WHERE booking_id = _booking_id;
  INSERT INTO public.booking_dispatch_offers (booking_id, driver_id, sequence_no, distance_km)
    VALUES (_booking_id, v_driver, v_seq, v_dist);
  RETURN v_driver;
END $$;
REVOKE ALL ON FUNCTION public.dispatch_next_driver(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_next_driver(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.bookings_start_dispatch()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'pending' AND NEW.driver_id IS NULL THEN
    BEGIN PERFORM public.dispatch_next_driver(NEW.id);
    EXCEPTION WHEN OTHERS THEN RAISE WARNING 'dispatch start skipped for %: %', NEW.id, SQLERRM; END;
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.bookings_start_dispatch() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS zzzzz_bookings_start_dispatch ON public.bookings;
CREATE TRIGGER zzzzz_bookings_start_dispatch AFTER INSERT ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.bookings_start_dispatch();

CREATE OR REPLACE FUNCTION public.accept_booking(_booking_id uuid)
RETURNS bookings LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  v_driver public.profiles; v_booking public.bookings; v_cash_balance numeric := 0; v_active int := 0; v_own_offer boolean := false;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'driver'::public.app_role) THEN
    RAISE EXCEPTION 'Only drivers can accept rides';
  END IF;
  SELECT * INTO v_driver FROM public.profiles WHERE id = auth.uid();
  IF NOT FOUND OR v_driver.is_online IS NOT TRUE OR v_driver.kyc_status <> 'approved'::public.kyc_status THEN
    RAISE EXCEPTION 'Driver must be online and verified';
  END IF;
  SELECT COALESCE(w.cash_balance, 0) INTO v_cash_balance FROM public.wallet_accounts w WHERE w.user_id = auth.uid();
  IF COALESCE(v_cash_balance, 0) < 100 THEN
    RAISE EXCEPTION 'Minimum wallet balance of INR 100 is required to accept rides';
  END IF;
  SELECT count(*) INTO v_active FROM public.bookings
    WHERE driver_id = auth.uid() AND status IN ('accepted'::public.booking_status, 'in_progress'::public.booking_status) AND cancelled_at IS NULL;
  IF v_active > 0 THEN RAISE EXCEPTION 'Finish your current trip before accepting a new one'; END IF;
  SELECT * INTO v_booking FROM public.bookings WHERE id = _booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ride not found or no longer available'; END IF;
  IF v_booking.driver_id IS NOT NULL OR v_booking.status <> 'pending'::public.booking_status OR v_booking.cancelled_at IS NOT NULL THEN
    RAISE EXCEPTION 'Ride already accepted or closed';
  END IF;
  IF v_booking.service_zone IS DISTINCT FROM v_driver.service_zone THEN RAISE EXCEPTION 'Ride is outside your service zone'; END IF;
  IF public.driver_vehicle_type(auth.uid()) IS DISTINCT FROM v_booking.vehicle_type THEN
    RAISE EXCEPTION 'This ride needs a different vehicle type';
  END IF;
  IF EXISTS (SELECT 1 FROM public.driver_booking_passes x WHERE x.booking_id = _booking_id AND x.driver_id = auth.uid()) THEN
    RAISE EXCEPTION 'You passed on this ride';
  END IF;
  UPDATE public.booking_dispatch_offers SET status = 'expired', responded_at = now()
    WHERE booking_id = _booking_id AND status = 'offered' AND expires_at <= now();
  SELECT EXISTS (SELECT 1 FROM public.booking_dispatch_offers o WHERE o.booking_id = _booking_id AND o.status = 'offered' AND o.driver_id = auth.uid()) INTO v_own_offer;
  IF NOT v_own_offer THEN
    IF EXISTS (SELECT 1 FROM public.booking_dispatch_offers o WHERE o.booking_id = _booking_id AND o.status = 'offered') THEN
      RAISE EXCEPTION 'This ride is currently offered to another driver';
    END IF;
    IF NOT public.driver_in_dispatch_window(auth.uid(), v_booking) THEN
      RAISE EXCEPTION 'This ride is not open to you yet';
    END IF;
  END IF;
  UPDATE public.bookings SET driver_id = auth.uid(), status = 'accepted'::public.booking_status
  WHERE id = _booking_id AND driver_id IS NULL AND status = 'pending'::public.booking_status AND cancelled_at IS NULL
  RETURNING * INTO v_booking;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ride already accepted or closed'; END IF;
  UPDATE public.booking_dispatch_offers SET status = CASE WHEN driver_id = auth.uid() THEN 'accepted' ELSE 'skipped' END, responded_at = now()
    WHERE booking_id = _booking_id AND status = 'offered';
  RETURN v_booking;
END;
$function$;
REVOKE ALL ON FUNCTION public.accept_booking(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_booking(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.decline_booking(_booking_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE v_driver public.profiles; v_available boolean; v_had_offer integer := 0;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'driver'::public.app_role) THEN
    RAISE EXCEPTION 'Only drivers can pass rides';
  END IF;
  SELECT * INTO v_driver FROM public.profiles WHERE id = auth.uid();
  IF NOT FOUND OR v_driver.kyc_status <> 'approved'::public.kyc_status THEN RAISE EXCEPTION 'Driver must be verified'; END IF;
  SELECT EXISTS (SELECT 1 FROM public.bookings b WHERE b.id = _booking_id AND b.driver_id IS NULL
      AND b.status = 'pending'::public.booking_status AND b.cancelled_at IS NULL AND b.service_zone = v_driver.service_zone)
    INTO v_available;
  IF v_available THEN
    INSERT INTO public.driver_booking_passes (booking_id, driver_id) VALUES (_booking_id, auth.uid())
      ON CONFLICT (booking_id, driver_id) DO NOTHING;
    UPDATE public.booking_dispatch_offers SET status = 'declined', responded_at = now()
      WHERE booking_id = _booking_id AND driver_id = auth.uid() AND status = 'offered';
    GET DIAGNOSTICS v_had_offer = ROW_COUNT;
    IF v_had_offer > 0 THEN PERFORM public.dispatch_next_driver(_booking_id); END IF;
  END IF;
  RETURN v_available;
END;
$function$;
REVOKE ALL ON FUNCTION public.decline_booking(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.decline_booking(uuid) TO authenticated;