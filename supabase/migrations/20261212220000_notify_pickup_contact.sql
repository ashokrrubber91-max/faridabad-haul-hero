-- The notified third party is the person at pickup, not the drop recipient.
ALTER TYPE public.sms_recipient RENAME VALUE 'receiver' TO 'pickup_contact';

DROP INDEX IF EXISTS public.sms_logs_receiver_booked_uq;
CREATE UNIQUE INDEX IF NOT EXISTS sms_logs_pickup_contact_booked_uq
ON public.sms_logs (booking_id, recipient, event)
WHERE recipient = 'pickup_contact' AND event = 'booked';
