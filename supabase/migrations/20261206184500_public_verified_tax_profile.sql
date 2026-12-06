CREATE OR REPLACE FUNCTION public.get_public_tax_profile()
RETURNS TABLE (
  document_mode text,
  legal_name text,
  gstin text,
  registered_address text,
  state_code text,
  sac text,
  rate_percent numeric,
  invoice_prefix text,
  tax_profile_verified boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT s.document_mode, s.legal_name, s.gstin, s.registered_address,
         s.state_code, s.sac, s.rate_percent, s.invoice_prefix, s.tax_profile_verified
  FROM public.business_billing_settings s
  WHERE s.id IS TRUE
    AND s.document_mode = 'tax_invoice'
    AND s.tax_profile_verified IS TRUE
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.get_public_tax_profile() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_public_tax_profile() TO authenticated;
