ALTER POLICY "Bookings: driver update" ON public.bookings
  USING (has_role(auth.uid(), 'driver'::app_role) AND driver_id = auth.uid())
  WITH CHECK (has_role(auth.uid(), 'driver'::app_role) AND driver_id = auth.uid() AND EXISTS (
    SELECT 1 FROM private.booking_snapshot(bookings.id) s(status, driver_id, fare, payment_status)
    WHERE NOT (bookings.fare IS DISTINCT FROM s.fare)
      AND NOT (bookings.payment_status IS DISTINCT FROM s.payment_status)
      AND NOT (bookings.status IS DISTINCT FROM s.status)
      AND s.driver_id = auth.uid()));
REVOKE EXECUTE ON FUNCTION public.generate_unique_referral_code() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.process_referral_booking_reward() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.profiles_assign_referral_code() FROM PUBLIC, anon, authenticated;