-- Complete the SMS lifecycle enum and keep the public token resolver server-only.
ALTER TYPE public.sms_status ADD VALUE IF NOT EXISTS 'sending';
ALTER TYPE public.sms_status ADD VALUE IF NOT EXISTS 'not_configured';

REVOKE ALL ON FUNCTION public.shared_trip_view(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.shared_trip_view(text) TO service_role;
