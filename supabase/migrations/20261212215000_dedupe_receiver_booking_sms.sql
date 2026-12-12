-- Prevent concurrent booking-confirmation requests from sending duplicate receiver SMS.
CREATE UNIQUE INDEX IF NOT EXISTS sms_logs_receiver_booked_uq
ON public.sms_logs (booking_id, recipient, event)
WHERE recipient = 'receiver' AND event = 'booked';
