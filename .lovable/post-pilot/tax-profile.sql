-- REVIEW ONLY. Do not apply until the Faridabad pilot ends and the owner is independently verified.
-- This file is deliberately outside supabase/migrations. No live schema is changed by this PR.

CREATE TABLE IF NOT EXISTS public.miniport_owner_control (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  owner_user_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  configured_at timestamptz,
  configured_by uuid REFERENCES auth.users(id)
);

CREATE TABLE IF NOT EXISTS public.miniport_business_tax_profile (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  legal_name text NOT NULL DEFAULT '',
  gstin text NOT NULL DEFAULT '',
  registered_address text NOT NULL DEFAULT '',
  state_code text NOT NULL DEFAULT '',
  sac text NOT NULL DEFAULT '',
  gst_rate numeric(5,2),
  gst_inclusive boolean NOT NULL DEFAULT true,
  invoice_prefix text NOT NULL DEFAULT 'MP',
  tax_enabled boolean NOT NULL DEFAULT false,
  ca_confirmed boolean NOT NULL DEFAULT false,
  verified_by uuid REFERENCES auth.users(id),
  verified_at timestamptz,
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.miniport_owner_bank_details (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  account_number text NOT NULL,
  bank_name text NOT NULL,
  ifsc text NOT NULL,
  updated_by uuid NOT NULL REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- A change request never changes the active settlement account automatically.
CREATE TABLE IF NOT EXISTS public.miniport_owner_bank_change_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_number text NOT NULL,
  bank_name text NOT NULL,
  ifsc text NOT NULL,
  requested_by uuid NOT NULL REFERENCES auth.users(id),
  requested_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by uuid REFERENCES auth.users(id),
  reviewed_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.miniport_legal_documents (
  document_key text PRIMARY KEY CHECK (document_key IN ('terms', 'privacy')),
  content text NOT NULL DEFAULT '',
  draft_content text NOT NULL DEFAULT '',
  published boolean NOT NULL DEFAULT false,
  version text NOT NULL DEFAULT '2026-09-14',
  updated_by uuid NOT NULL REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  published_by uuid REFERENCES auth.users(id),
  published_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.miniport_business_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid NOT NULL REFERENCES auth.users(id),
  action text NOT NULL,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.miniport_owner_control ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.miniport_business_tax_profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.miniport_owner_bank_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.miniport_owner_bank_change_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.miniport_legal_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.miniport_business_audit ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.miniport_owner_control, public.miniport_business_tax_profile,
  public.miniport_owner_bank_details, public.miniport_owner_bank_change_requests,
  public.miniport_legal_documents, public.miniport_business_audit FROM anon, authenticated;

-- GSTIN check digit: Luhn mod-36 variant, with alternating weights 1 and 2.
CREATE OR REPLACE FUNCTION public.miniport_gstin_checksum_valid(_gstin text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  alphabet constant text := '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  total integer := 0;
  char_value integer;
  product integer;
  expected text;
  i integer;
BEGIN
  IF _gstin IS NULL OR _gstin !~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$' THEN
    RETURN false;
  END IF;
  FOR i IN 1..14 LOOP
    char_value := strpos(alphabet, substr(_gstin, i, 1)) - 1;
    product := char_value * CASE WHEN mod(i, 2) = 1 THEN 1 ELSE 2 END;
    total := total + (product / 36) + mod(product, 36);
  END LOOP;
  expected := substr(alphabet, mod(36 - mod(total, 36), 36) + 1, 1);
  RETURN substr(_gstin, 15, 1) = expected;
END;
$$;
REVOKE ALL ON FUNCTION public.miniport_gstin_checksum_valid(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.miniport_get_business_tax_profile()
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE result jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  SELECT to_jsonb(p) - 'updated_by' INTO result
  FROM public.miniport_business_tax_profile p WHERE singleton = true;
  RETURN COALESCE(result, '{}'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.miniport_save_business_tax_profile(
  _legal_name text, _gstin text, _registered_address text, _state_code text,
  _sac text, _gst_rate numeric, _gst_inclusive boolean, _invoice_prefix text
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE old_row jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  IF length(btrim(_legal_name)) NOT BETWEEN 2 AND 160
    OR length(btrim(_registered_address)) NOT BETWEEN 5 AND 500
    OR NOT public.miniport_gstin_checksum_valid(upper(btrim(_gstin)))
    OR _state_code !~ '^[0-9]{2}$'
    OR left(upper(btrim(_gstin)), 2) <> _state_code
    OR _sac !~ '^[0-9]{4,8}$'
    OR _gst_rate IS NULL OR _gst_rate NOT IN (0, 5, 12, 18, 28, 40)
    OR _invoice_prefix !~ '^[A-Z0-9/-]{1,12}$'
  THEN
    RAISE EXCEPTION 'Business tax details failed validation' USING ERRCODE = '22023';
  END IF;

  SELECT to_jsonb(p) INTO old_row
  FROM public.miniport_business_tax_profile p WHERE singleton = true;

  INSERT INTO public.miniport_business_tax_profile
    (singleton, legal_name, gstin, registered_address, state_code, sac, gst_rate,
     gst_inclusive, invoice_prefix, tax_enabled, ca_confirmed, verified_by, verified_at,
     updated_by, updated_at)
  VALUES
    (true, btrim(_legal_name), upper(btrim(_gstin)), btrim(_registered_address),
     _state_code, _sac, _gst_rate, _gst_inclusive, upper(_invoice_prefix),
     false, false, NULL, NULL, auth.uid(), now())
  ON CONFLICT (singleton) DO UPDATE SET
    legal_name = EXCLUDED.legal_name,
    gstin = EXCLUDED.gstin,
    registered_address = EXCLUDED.registered_address,
    state_code = EXCLUDED.state_code,
    sac = EXCLUDED.sac,
    gst_rate = EXCLUDED.gst_rate,
    gst_inclusive = EXCLUDED.gst_inclusive,
    invoice_prefix = EXCLUDED.invoice_prefix,
    tax_enabled = false,
    ca_confirmed = false,
    verified_by = NULL,
    verified_at = NULL,
    updated_by = auth.uid(),
    updated_at = now();

  INSERT INTO public.miniport_business_audit(actor_id, action, before_data, after_data)
  VALUES (auth.uid(), 'save_business_tax_profile', old_row,
    (SELECT to_jsonb(p) FROM public.miniport_business_tax_profile p WHERE singleton = true));
  RETURN public.miniport_get_business_tax_profile();
END;
$$;

CREATE OR REPLACE FUNCTION public.miniport_set_ca_confirmation(_confirmed boolean)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.miniport_owner_control c
    WHERE c.singleton = true AND c.owner_user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Verified business owner access required' USING ERRCODE = '42501';
  END IF;
  UPDATE public.miniport_business_tax_profile
  SET ca_confirmed = _confirmed,
      tax_enabled = CASE WHEN _confirmed THEN tax_enabled ELSE false END,
      verified_by = CASE WHEN _confirmed THEN verified_by ELSE NULL END,
      verified_at = CASE WHEN _confirmed THEN verified_at ELSE NULL END,
      updated_by = auth.uid(), updated_at = now()
  WHERE singleton = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Save the business tax profile first' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.miniport_business_audit(actor_id, action, after_data)
  VALUES (auth.uid(), 'set_ca_confirmation', jsonb_build_object('ca_confirmed', _confirmed));
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.miniport_get_legal_document(_document_key text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE result jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  IF _document_key NOT IN ('terms', 'privacy') THEN
    RAISE EXCEPTION 'Unknown legal document' USING ERRCODE = '22023';
  END IF;
  SELECT to_jsonb(d) INTO result
  FROM public.miniport_legal_documents d WHERE document_key = _document_key;
  RETURN COALESCE(result, jsonb_build_object(
    'document_key', _document_key, 'content', '', 'draft_content', '', 'published', false
  ));
END;
$$;

CREATE OR REPLACE FUNCTION public.miniport_save_legal_document(_document_key text, _content text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE old_row jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  IF _document_key NOT IN ('terms', 'privacy') OR length(_content) > 30000 THEN
    RAISE EXCEPTION 'Legal document failed validation' USING ERRCODE = '22023';
  END IF;
  SELECT to_jsonb(d) INTO old_row
  FROM public.miniport_legal_documents d WHERE document_key = _document_key;
  INSERT INTO public.miniport_legal_documents(document_key, content, draft_content, published, updated_by, updated_at)
  VALUES (_document_key, '', _content, false, auth.uid(), now())
  ON CONFLICT (document_key) DO UPDATE SET
    draft_content = EXCLUDED.draft_content,
    updated_by = auth.uid(),
    updated_at = now();
  INSERT INTO public.miniport_business_audit(actor_id, action, before_data, after_data)
  VALUES (auth.uid(), 'save_legal_draft_' || _document_key, old_row,
    (SELECT to_jsonb(d) FROM public.miniport_legal_documents d WHERE document_key = _document_key));
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.miniport_publish_legal_document(_document_key text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.miniport_owner_control c
    WHERE c.singleton = true AND c.owner_user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Verified business owner access required' USING ERRCODE = '42501';
  END IF;
  IF _document_key NOT IN ('terms', 'privacy') THEN
    RAISE EXCEPTION 'Unknown legal document' USING ERRCODE = '22023';
  END IF;
  UPDATE public.miniport_legal_documents
  SET version = CASE
        WHEN content IS DISTINCT FROM draft_content
          THEN to_char(clock_timestamp() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24MISS.US"Z"')
        ELSE version
      END,
      content = draft_content, published = true,
      published_by = auth.uid(), published_at = now()
  WHERE document_key = _document_key AND length(btrim(draft_content)) > 0;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Save a non-empty legal draft before publishing' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.miniport_business_audit(actor_id, action, after_data)
  VALUES (auth.uid(), 'publish_legal_' || _document_key,
    jsonb_build_object('document_key', _document_key));
  RETURN true;
END;
$$;

-- Consent checks use the currently published policy versions.
CREATE OR REPLACE FUNCTION public.miniport_get_policy_versions()
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $
DECLARE
  terms_version text;
  privacy_version text;
BEGIN
  SELECT d.version INTO terms_version
  FROM public.miniport_legal_documents d
  WHERE d.document_key = 'terms' AND d.published = true;
  SELECT d.version INTO privacy_version
  FROM public.miniport_legal_documents d
  WHERE d.document_key = 'privacy' AND d.published = true;
  RETURN jsonb_build_object(
    'terms_version', COALESCE(terms_version, '2026-09-14'),
    'privacy_version', COALESCE(privacy_version, '2026-09-14')
  );
END;
$;

-- Public readers can retrieve only the owner-published legal text; drafts stay private.
CREATE OR REPLACE FUNCTION public.miniport_get_public_legal_document(_document_key text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE result text;
BEGIN
  IF _document_key NOT IN ('terms', 'privacy') THEN
    RAISE EXCEPTION 'Unknown legal document' USING ERRCODE = '22023';
  END IF;
  SELECT d.content INTO result
  FROM public.miniport_legal_documents d
  WHERE d.document_key = _document_key AND d.published = true;
  RETURN result;
END;
$$;

-- Bank data is intentionally unavailable to admins. Owner identity is inserted
-- into miniport_owner_control manually after out-of-band identity verification.
CREATE OR REPLACE FUNCTION public.miniport_get_owner_bank_details()
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE result jsonb;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.miniport_owner_control c
    WHERE c.singleton = true AND c.owner_user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Verified business owner access required' USING ERRCODE = '42501';
  END IF;
  SELECT to_jsonb(b) - 'updated_by' INTO result
  FROM public.miniport_owner_bank_details b WHERE singleton = true;
  RETURN COALESCE(result, '{}'::jsonb);
END;
$$;

-- Every bank change is queued for manual proof review. It never overwrites the active account.
CREATE OR REPLACE FUNCTION public.miniport_save_owner_bank_details(
  _account_number text, _bank_name text, _ifsc text
)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE request_id uuid;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.miniport_owner_control c
    WHERE c.singleton = true AND c.owner_user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Verified business owner access required' USING ERRCODE = '42501';
  END IF;
  IF _account_number !~ '^[0-9]{8,18}$'
    OR length(btrim(_bank_name)) NOT BETWEEN 2 AND 100
    OR upper(btrim(_ifsc)) !~ '^[A-Z]{4}0[A-Z0-9]{6}$'
  THEN
    RAISE EXCEPTION 'Bank details failed validation' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.miniport_owner_bank_change_requests
    (account_number, bank_name, ifsc, requested_by)
  VALUES (_account_number, btrim(_bank_name), upper(btrim(_ifsc)), auth.uid())
  RETURNING id INTO request_id;
  INSERT INTO public.miniport_business_audit(actor_id, action, after_data)
  VALUES (auth.uid(), 'owner_bank_change_requested',
    jsonb_build_object(
      'request_id', request_id,
      'account_number', '***REDACTED***',
      'bank_name', btrim(_bank_name),
      'ifsc', upper(btrim(_ifsc)),
      'status', 'pending'
    ));
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.miniport_verify_tax_profile()
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.miniport_owner_control c
    WHERE c.singleton = true AND c.owner_user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Verified business owner access required' USING ERRCODE = '42501';
  END IF;
  UPDATE public.miniport_business_tax_profile
  SET tax_enabled = true, verified_by = auth.uid(), verified_at = now(),
      updated_by = auth.uid(), updated_at = now()
  WHERE singleton = true
    AND legal_name <> '' AND gstin <> '' AND registered_address <> ''
    AND state_code <> '' AND sac <> '' AND gst_rate IS NOT NULL
    AND ca_confirmed = true
    AND public.miniport_gstin_checksum_valid(gstin);
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Complete business profile and CA confirmation before enabling tax invoices'
      USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.miniport_business_audit(actor_id, action)
  VALUES (auth.uid(), 'verify_tax_profile');
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.miniport_get_business_tax_profile() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.miniport_save_business_tax_profile(text,text,text,text,text,numeric,boolean,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.miniport_set_ca_confirmation(boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.miniport_get_legal_document(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.miniport_save_legal_document(text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.miniport_publish_legal_document(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.miniport_get_public_legal_document(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.miniport_get_policy_versions() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.miniport_get_owner_bank_details() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.miniport_save_owner_bank_details(text,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.miniport_verify_tax_profile() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.miniport_get_business_tax_profile() TO authenticated;
GRANT EXECUTE ON FUNCTION public.miniport_save_business_tax_profile(text,text,text,text,text,numeric,boolean,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.miniport_set_ca_confirmation(boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.miniport_get_legal_document(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.miniport_save_legal_document(text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.miniport_publish_legal_document(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.miniport_get_public_legal_document(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.miniport_get_policy_versions() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.miniport_get_owner_bank_details() TO authenticated;
GRANT EXECUTE ON FUNCTION public.miniport_save_owner_bank_details(text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.miniport_verify_tax_profile() TO authenticated;

-- MANUAL OWNER SETUP REQUIRED AFTER THE PILOT:
-- 1. Verify the business owner's identity outside the app.
-- 2. Insert exactly one verified owner UUID below using a trusted database session.
-- 3. Never let an admin/customer/driver set or replace owner_user_id.
-- INSERT INTO public.miniport_owner_control(singleton, owner_user_id, configured_at, configured_by)
-- VALUES (true, '<verified-auth-user-uuid>', now(), '<trusted-operator-auth-user-uuid>');
--
-- Bank account changes remain pending until the bank proof is checked out-of-band.
-- A trusted operator must manually review the request and update the active bank row.
-- Do not auto-approve a bank change request or log the full account number.
