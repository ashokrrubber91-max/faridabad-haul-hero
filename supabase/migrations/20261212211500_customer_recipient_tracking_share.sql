-- Customer-to-recipient booking notifications and secure shared trip tracking.
-- Additive only: existing bookings and financial records are untouched.

ALTER TYPE public.sms_event ADD VALUE IF NOT EXISTS 'booked';
ALTER TYPE public.sms_recipient ADD VALUE IF NOT EXISTS 'receiver';

CREATE TABLE IF NOT EXISTS public.booking_share_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours'),
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS booking_share_links_booking_idx
  ON public.booking_share_links (booking_id);

ALTER TABLE public.booking_share_links ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.booking_share_links TO authenticated;
GRANT ALL ON public.booking_share_links TO service_role;

DROP POLICY IF EXISTS "Trip participants manage their share links" ON public.booking_share_links;
CREATE POLICY "Trip participants manage their share links"
ON public.booking_share_links FOR ALL TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.id = booking_share_links.booking_id
      AND (b.customer_id = (SELECT auth.uid()) OR b.driver_id = (SELECT auth.uid()))
  )
)
WITH CHECK (
  created_by = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.id = booking_share_links.booking_id
      AND (b.customer_id = (SELECT auth.uid()) OR b.driver_id = (SELECT auth.uid()))
  )
);

CREATE OR REPLACE FUNCTION public.create_booking_share_link(_booking_id uuid)
RETURNS public.booking_share_links
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _row public.booking_share_links;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Please sign in again'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.id = _booking_id AND (b.customer_id = _uid OR b.driver_id = _uid)
  ) THEN
    RAISE EXCEPTION 'You can only share your own trip';
  END IF;

  SELECT * INTO _row
  FROM public.booking_share_links
  WHERE booking_id = _booking_id
    AND created_by = _uid
    AND revoked_at IS NULL
    AND expires_at > now()
  ORDER BY created_at DESC
  LIMIT 1;

  IF _row.id IS NOT NULL THEN RETURN _row; END IF;

  INSERT INTO public.booking_share_links (booking_id, token, created_by)
  VALUES (_booking_id, encode(gen_random_bytes(24), 'hex'), _uid)
  RETURNING * INTO _row;
  RETURN _row;
END;
$function$;

CREATE OR REPLACE FUNCTION public.revoke_booking_share_links(_booking_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _count integer;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Please sign in again'; END IF;
  UPDATE public.booking_share_links l
  SET revoked_at = now()
  WHERE l.booking_id = _booking_id
    AND l.revoked_at IS NULL
    AND EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = l.booking_id AND (b.customer_id = _uid OR b.driver_id = _uid)
    );
  GET DIAGNOSTICS _count = ROW_COUNT;
  RETURN _count;
END;
$function$;

CREATE OR REPLACE FUNCTION public.shared_trip_view(_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  _link public.booking_share_links;
  _booking public.bookings;
  _driver_name text;
  _vehicle_number text;
  _location record;
BEGIN
  SELECT * INTO _link FROM public.booking_share_links WHERE token = _token;
  IF _link.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_found'); END IF;
  IF _link.revoked_at IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'reason', 'revoked'); END IF;
  IF _link.expires_at <= now() THEN RETURN jsonb_build_object('ok', false, 'reason', 'expired'); END IF;

  SELECT * INTO _booking FROM public.bookings WHERE id = _link.booking_id;
  IF _booking.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_found'); END IF;

  IF _booking.driver_id IS NOT NULL THEN
    SELECT split_part(btrim(p.name), ' ', 1) INTO _driver_name
    FROM public.profiles p WHERE p.id = _booking.driver_id;
    SELECT k.vehicle_number INTO _vehicle_number
    FROM public.driver_kyc k WHERE k.driver_id = _booking.driver_id;
    SELECT latitude, longitude, updated_at INTO _location
    FROM public.driver_locations WHERE driver_id = _booking.driver_id;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'status', _booking.status,
    'pickup_address', _booking.pickup_address,
    'drop_address', _booking.drop_address,
    'pickup', jsonb_build_object('lat', _booking.pickup_lat, 'lng', _booking.pickup_lng),
    'drop', jsonb_build_object('lat', _booking.drop_lat, 'lng', _booking.drop_lng),
    'distance_km', _booking.distance_km,
    'vehicle_label', (SELECT label FROM public.vehicle_types WHERE id = _booking.vehicle_type),
    'driver_first_name', _driver_name,
    'vehicle_number', _vehicle_number,
    'driver_location', CASE
      WHEN _location.latitude IS NULL THEN NULL
      ELSE jsonb_build_object('lat', _location.latitude, 'lng', _location.longitude, 'updated_at', _location.updated_at)
    END,
    'created_at', _booking.created_at,
    'expires_at', _link.expires_at
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.create_booking_share_link(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_booking_share_link(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.revoke_booking_share_links(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.revoke_booking_share_links(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.shared_trip_view(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.shared_trip_view(text) TO anon, authenticated, service_role;
