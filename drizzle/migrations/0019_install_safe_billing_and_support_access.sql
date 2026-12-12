CREATE TABLE public.business_billing_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id IS TRUE),
  document_mode text NOT NULL DEFAULT 'receipt_only' CHECK (document_mode = 'receipt_only'),
  legal_name text CHECK (legal_name IS NULL OR length(btrim(legal_name)) <= 200),
  gstin text CHECK (gstin IS NULL OR gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  registered_address text CHECK (registered_address IS NULL OR length(btrim(registered_address)) <= 500),
  state_code text CHECK (state_code IS NULL OR state_code ~ '^[0-9]{2}$'),
  sac text CHECK (sac IS NULL OR sac ~ '^[0-9]{6}$'),
  rate_percent numeric(5,2) CHECK (rate_percent IS NULL OR rate_percent > 0 AND rate_percent <= 28),
  invoice_prefix text CHECK (invoice_prefix IS NULL OR invoice_prefix ~ '^[A-Za-z0-9-]{1,12}$'),
  bank_name text CHECK (bank_name IS NULL),
  bank_account_number text CHECK (bank_account_number IS NULL),
  bank_ifsc text CHECK (bank_ifsc IS NULL),
  tax_profile_verified boolean NOT NULL DEFAULT false CHECK (tax_profile_verified IS FALSE),
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT billing_gstin_state_matches CHECK (gstin IS NULL OR state_code IS NULL OR left(gstin, 2) = state_code)
);
GRANT SELECT, INSERT, UPDATE ON public.business_billing_settings TO authenticated;
GRANT ALL ON public.business_billing_settings TO service_role;
ALTER TABLE public.business_billing_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Billing admins read drafts" ON public.business_billing_settings FOR SELECT TO authenticated
USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Billing admins insert drafts" ON public.business_billing_settings FOR INSERT TO authenticated
WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')) AND updated_by = (SELECT auth.uid()));
CREATE POLICY "Billing admins update drafts" ON public.business_billing_settings FOR UPDATE TO authenticated
USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')))
WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')) AND updated_by = (SELECT auth.uid()));
INSERT INTO public.business_billing_settings (id) VALUES (true);
COMMENT ON TABLE public.business_billing_settings IS 'Draft business details only. Tax invoicing and bank writes remain blocked pending verified owner/CA review and compliant invoice issuance.';
CREATE OR REPLACE FUNCTION public.get_public_tax_profile()
RETURNS TABLE (document_mode text, legal_name text, gstin text, registered_address text, state_code text, sac text, rate_percent numeric, invoice_prefix text, tax_profile_verified boolean)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
SELECT s.document_mode, s.legal_name, s.gstin, s.registered_address, s.state_code, s.sac, s.rate_percent, s.invoice_prefix, s.tax_profile_verified
FROM public.business_billing_settings s WHERE false;
$$;
REVOKE ALL ON FUNCTION public.get_public_tax_profile() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_public_tax_profile() TO authenticated, service_role;
GRANT ALL ON public.support_contact_settings, public.support_conversations, public.support_messages, public.support_callback_requests TO service_role;
DROP POLICY IF EXISTS "published support contacts are readable" ON public.support_contact_settings;
CREATE POLICY "Public reads published support contacts" ON public.support_contact_settings FOR SELECT TO anon USING (is_published IS TRUE);
CREATE POLICY "Users read published contacts and admins read drafts" ON public.support_contact_settings FOR SELECT TO authenticated
USING (is_published IS TRUE OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE INDEX IF NOT EXISTS support_conversations_assigned_admin_idx ON public.support_conversations(assigned_admin_id);
CREATE INDEX IF NOT EXISTS support_messages_sender_idx ON public.support_messages(sender_id);
CREATE INDEX IF NOT EXISTS support_callbacks_conversation_idx ON public.support_callback_requests(conversation_id);
NOTIFY pgrst, 'reload schema';