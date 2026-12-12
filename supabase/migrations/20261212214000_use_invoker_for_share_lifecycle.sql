-- Share-link lifecycle functions rely on participant RLS and caller identity;
-- they do not need SECURITY DEFINER privileges.
ALTER FUNCTION public.create_booking_share_link(uuid) SECURITY INVOKER;
ALTER FUNCTION public.revoke_booking_share_links(uuid) SECURITY INVOKER;
REVOKE ALL ON FUNCTION public.create_booking_share_link(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_booking_share_link(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.revoke_booking_share_links(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.revoke_booking_share_links(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.shared_trip_view(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.shared_trip_view(text) TO service_role;
