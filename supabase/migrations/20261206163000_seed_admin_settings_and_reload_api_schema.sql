-- Seed singleton admin settings rows so the editor always has a persisted
-- receipt-only default and contact settings can be edited immediately.
INSERT INTO public.business_billing_settings (id, document_mode, tax_profile_verified)
VALUES (true, 'receipt_only', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.support_contact_settings (id, is_published)
VALUES (true, false)
ON CONFLICT (id) DO NOTHING;

-- Refresh PostgREST's schema cache after the support, billing and consent
-- objects were introduced so browser clients can resolve them immediately.
NOTIFY pgrst, 'reload schema';
