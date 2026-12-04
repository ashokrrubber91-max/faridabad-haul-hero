-- REVIEW ONLY. Do not apply until the physical pilot ends and owner identity is verified.
-- This migration is deliberately stored outside supabase/migrations.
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
  updated_by uuid NOT NULL REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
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
  public.miniport_owner_bank_details, public.miniport_owner_bank_change_requests, public.miniport_legal_documents,
  public.miniport_business_audit FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.miniport_get_business_tax_profile()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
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
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE old_row jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  IF length(btrim(_legal_name)) NOT BETWEEN 2 AND 160
    OR length(btrim(_registered_address)) NOT BETWEEN 5 AND 500
    OR _gstin !~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]
    OR _state_code !~ '^[0-9]{2}$'
    OR left(_gstin, 2) <> _state_code
    OR _sac !~ '^[0-9]{4,8}$'
    OR _gst_rate IS NULL OR _gst_rate < 0 OR _gst_rate > 100
    OR _invoice_prefix !~ '^[A-Z0-9/-]{1,12}$'
  THEN RAISE EXCEPTION 'Business tax details failed validation' USING ERRCODE = '22023';
  END IF;

  SELECT to_jsonb(p) INTO old_row
  FROM public.miniport_business_tax_profile p WHERE singleton = true;

  INSERT INTO public.miniport_business_tax_profile
    (singleton, legal_name, gstin, registered_address, state_code, sac, gst_rate,
     gst_inclusive, invoice_prefix, tax_enabled, verified_by, verified_at, updated_by, updated_at)
  VALUES
    (true, btrim(_legal_name), upper(btrim(_gstin)), btrim(_registered_address),
     _state_code, _sac, _gst_rate, _gst_inclusive, upper(_invoice_prefix),
     false, NULL, NULL, auth.uid(), now())
  ON CONFLICT (singleton) DO UPDATE SET
    legal_name = EXCLUDED.legal_name, gstin = EXCLUDED.gstin,
    registered_address = EXCLUDED.registered_address, state_code = EXCLUDED.state_code,
    sac = EXCLUDED.sac, gst_rate = EXCLUDED.gst_rate,
    gst_inclusive = EXCLUDED.gst_inclusive, invoice_prefix = EXCLUDED.invoice_prefix,
    tax_enabled = false, ca_confirmed = false, verified_by = NULL, verified_at = NULL,
    updated_by = auth.uid(), updated_at = now();

  INSERT INTO public.miniport_business_audit(actor_id, action, before_data, after_data)
  VALUES (auth.uid(), 'save_business_tax_profile', old_row,
    (SELECT to_jsonb(p) FROM public.miniport_business_tax_profile p WHERE singleton = true));
  RETURN public.miniport_get_business_tax_profile();
END;
$$;

CREATE OR REPLACE FUNCTION public.miniport_get_legal_document(_document_key text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE result jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  IF _document_key NOT IN ('terms', 'privacy') THEN
    RAISE EXCEPTION 'Unknown legal document' USING ERRCODE = '22023';
  END IF;
  SELECT to_jsonb(d) INTO result FROM public.miniport_legal_documents d
  WHERE document_key = _document_key;
  RETURN COALESCE(result, jsonb_build_object('document_key', _document_key, 'content', ''));
END;
$$;

CREATE OR REPLACE FUNCTION public.miniport_save_legal_document(_document_key text, _content text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE old_row jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  IF _document_key NOT IN ('terms', 'privacy') OR length(_content) > 30000 THEN
    RAISE EXCEPTION 'Legal document failed validation' USING ERRCODE = '22023';
  END IF;
  SELECT to_jsonb(d) INTO old_row FROM public.miniport_legal_documents d
  WHERE document_key = _document_key;
  INSERT INTO public.miniport_legal_documents(document_key, content, updated_by, updated_at)
  VALUES (_document_key, _content, auth.uid(), now())
  ON CONFLICT (document_key) DO UPDATE SET
    content = EXCLUDED.content, updated_by = auth.uid(), updated_at = now();
  INSERT INTO public.miniport_business_audit(actor_id, action, before_data, after_data)
  VALUES (auth.uid(), 'save_legal_' || _document_key, old_row,
    (SELECT to_jsonb(d) FROM public.miniport_legal_documents d WHERE document_key = _document_key));
  RETURN true;
END;
$$;

-- Bank data is intentionally unavailable to admins. Owner identity must be inserted
-- into miniport_owner_control manually after out-of-band identity verification.
CREATE OR REPLACE FUNCTION public.miniport_get_owner_bank_details()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE result jsonb;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.miniport_owner_control c
    WHERE c.singleton = true AND c.owner_user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Verified business owner access required' USING ERRCODE = '42501';
  END IF;
  SELECT to_jsonb(b) - 'updated_by' INTO result
  FROM public.miniport_owner_bank_details b WHERE singleton = true;
  RETURN COALESCE(result, '{}'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.miniport_save_owner_bank_details(
  _account_number text, _bank_name text, _ifsc text
)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE request_id uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.miniport_owner_control c
    WHERE c.singleton = true AND c.owner_user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Verified business owner access required' USING ERRCODE = '42501';
  END IF;
  IF _account_number !~ '^[0-9]{8,18}$'
    OR length(btrim(_bank_name)) NOT BETWEEN 2 AND 100
    OR upper(btrim(_ifsc)) !~ '^[A-Z]{4}0[A-Z0-9]{6}$'
  THEN RAISE EXCEPTION 'Bank details failed validation' USING ERRCODE = '22023';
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
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.miniport_owner_control c
    WHERE c.singleton = true AND c.owner_user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Verified business owner access required' USING ERRCODE = '42501';
  END IF;
  UPDATE public.miniport_business_tax_profile
  SET tax_enabled = true, verified_by = auth.uid(), verified_at = now(),
      updated_by = auth.uid(), updated_at = now()
  WHERE singleton = true AND legal_name <> '' AND gstin <> ''
    AND registered_address <> '' AND state_code <> '' AND sac <> '' AND gst_rate IS NOT NULL
    AND ca_confirmed = true;
  IF NOT FOUND THEN RAISE EXCEPTION 'Complete business tax profile and record CA confirmation first' USING ERRCODE = '22023'; END IF;
  INSERT INTO public.miniport_business_audit(actor_id, action)
  VALUES (auth.uid(), 'verify_tax_profile');
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.miniport_get_business_tax_profile() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.miniport_save_business_tax_profile(text,text,text,text,text,numeric,boolean,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.miniport_get_legal_document(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.miniport_save_legal_document(text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.miniport_get_owner_bank_details() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.miniport_save_owner_bank_details(text,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.miniport_verify_tax_profile() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.miniport_get_business_tax_profile() TO authenticated;
GRANT EXECUTE ON FUNCTION public.miniport_save_business_tax_profile(text,text,text,text,text,numeric,boolean,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.miniport_get_legal_document(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.miniport_save_legal_document(text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.miniport_get_owner_bank_details() TO authenticated;
GRANT EXECUTE ON FUNCTION public.miniport_save_owner_bank_details(text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.miniport_verify_tax_profile() TO authenticated;

-- MANUAL OWNER SETUP REQUIRED AFTER PILOT:
-- Bank changes are requests only. A trusted human must verify the bank proof out-of-band,
-- then manually copy the pending request into miniport_owner_bank_details and mark it approved.
-- Never auto-activate a request from this RPC; this is an intentional settlement-takeover safeguard.
-- INSERT INTO public.miniport_owner_control(singleton, owner_user_id, configured_at, configured_by)
-- VALUES (true, '<verified-auth-user-uuid>', now(), '<verified-auth-user-uuid>');
-- Never replace the placeholder until the business owner identity is independently verified.

    OR _state_code !~ '^[0-9]{2}$'
    OR left(_gstin, 2) <> _state_code
    OR _sac !~ '^[0-9]{4,8}$'
    OR _gst_rate IS NULL OR _gst_rate < 0 OR _gst_rate > 100
    OR _invoice_prefix !~ '^[A-Z0-9/-]{1,12}$'
  THEN RAISE EXCEPTION 'Business tax details failed validation' USING ERRCODE = '22023';
  END IF;

  SELECT to_jsonb(p) INTO old_row
  FROM public.miniport_business_tax_profile p WHERE singleton = true;

  INSERT INTO public.miniport_business_tax_profile
    (singleton, legal_name, gstin, registered_address, state_code, sac, gst_rate,
     gst_inclusive, invoice_prefix, tax_enabled, verified_by, verified_at, updated_by, updated_at)
  VALUES
    (true, btrim(_legal_name), upper(btrim(_gstin)), btrim(_registered_address),
     _state_code, _sac, _gst_rate, _gst_inclusive, upper(_invoice_prefix),
     false, NULL, NULL, auth.uid(), now())
  ON CONFLICT (singleton) DO UPDATE SET
    legal_name = EXCLUDED.legal_name, gstin = EXCLUDED.gstin,
    registered_address = EXCLUDED.registered_address, state_code = EXCLUDED.state_code,
    sac = EXCLUDED.sac, gst_rate = EXCLUDED.gst_rate,
    gst_inclusive = EXCLUDED.gst_inclusive, invoice_prefix = EXCLUDED.invoice_prefix,
    tax_enabled = false, verified_by = NULL, verified_at = NULL,
    updated_by = auth.uid(), updated_at = now();

  INSERT INTO public.miniport_business_audit(actor_id, action, before_data, after_data)
  VALUES (auth.uid(), 'save_business_tax_profile', old_row,
    (SELECT to_jsonb(p) FROM public.miniport_business_tax_profile p WHERE singleton = true));
  RETURN public.miniport_get_business_tax_profile();
END;
$$;

CREATE OR REPLACE FUNCTION public.miniport_get_legal_document(_document_key text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE result jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  IF _document_key NOT IN ('terms', 'privacy') THEN
    RAISE EXCEPTION 'Unknown legal document' USING ERRCODE = '22023';
  END IF;
  SELECT to_jsonb(d) INTO result FROM public.miniport_legal_documents d
  WHERE document_key = _document_key;
  RETURN COALESCE(result, jsonb_build_object('document_key', _document_key, 'content', ''));
END;
$$;

CREATE OR REPLACE FUNCTION public.miniport_save_legal_document(_document_key text, _content text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE old_row jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  IF _document_key NOT IN ('terms', 'privacy') OR length(_content) > 30000 THEN
    RAISE EXCEPTION 'Legal document failed validation' USING ERRCODE = '22023';
  END IF;
  SELECT to_jsonb(d) INTO old_row FROM public.miniport_legal_documents d
  WHERE document_key = _document_key;
  INSERT INTO public.miniport_legal_documents(document_key, content, updated_by, updated_at)
  VALUES (_document_key, _content, auth.uid(), now())
  ON CONFLICT (document_key) DO UPDATE SET
    content = EXCLUDED.content, updated_by = auth.uid(), updated_at = now();
  INSERT INTO public.miniport_business_audit(actor_id, action, before_data, after_data)
  VALUES (auth.uid(), 'save_legal_' || _document_key, old_row,
    (SELECT to_jsonb(d) FROM public.miniport_legal_documents d WHERE document_key = _document_key));
  RETURN true;
END;
$$;

-- Bank data is intentionally unavailable to admins. Owner identity must be inserted
-- into miniport_owner_control manually after out-of-band identity verification.
CREATE OR REPLACE FUNCTION public.miniport_get_owner_bank_details()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE result jsonb;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.miniport_owner_control c
    WHERE c.singleton = true AND c.owner_user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Verified business owner access required' USING ERRCODE = '42501';
  END IF;
  SELECT to_jsonb(b) - 'updated_by' INTO result
  FROM public.miniport_owner_bank_details b WHERE singleton = true;
  RETURN COALESCE(result, '{}'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.miniport_save_owner_bank_details(
  _account_number text, _bank_name text, _ifsc text
)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE old_row jsonb;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.miniport_owner_control c
    WHERE c.singleton = true AND c.owner_user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Verified business owner access required' USING ERRCODE = '42501';
  END IF;
  IF _account_number !~ '^[0-9]{8,18}$'
    OR length(btrim(_bank_name)) NOT BETWEEN 2 AND 100
    OR upper(btrim(_ifsc)) !~ '^[A-Z]{4}0[A-Z0-9]{6}$'
  THEN RAISE EXCEPTION 'Bank details failed validation' USING ERRCODE = '22023';
  END IF;
  SELECT to_jsonb(b) INTO old_row FROM public.miniport_owner_bank_details b
  WHERE singleton = true;
  INSERT INTO public.miniport_owner_bank_details
    (singleton, account_number, bank_name, ifsc, updated_by, updated_at)
  VALUES (true, _account_number, btrim(_bank_name), upper(btrim(_ifsc)), auth.uid(), now())
  ON CONFLICT (singleton) DO UPDATE SET
    account_number = EXCLUDED.account_number, bank_name = EXCLUDED.bank_name,
    ifsc = EXCLUDED.ifsc, updated_by = auth.uid(), updated_at = now();
  INSERT INTO public.miniport_business_audit(actor_id, action, before_data, after_data)
  VALUES (auth.uid(), 'owner_bank_details_change', old_row,
    (SELECT to_jsonb(b) - 'account_number' || jsonb_build_object('account_number', '***REDACTED***')
      FROM public.miniport_owner_bank_details b WHERE singleton = true));
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.miniport_verify_tax_profile()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.miniport_owner_control c
    WHERE c.singleton = true AND c.owner_user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Verified business owner access required' USING ERRCODE = '42501';
  END IF;
  UPDATE public.miniport_business_tax_profile
  SET tax_enabled = true, verified_by = auth.uid(), verified_at = now(),
      updated_by = auth.uid(), updated_at = now()
  WHERE singleton = true AND legal_name <> '' AND gstin <> ''
    AND registered_address <> '' AND state_code <> '' AND sac <> '' AND gst_rate IS NOT NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Complete business tax profile first' USING ERRCODE = '22023'; END IF;
  INSERT INTO public.miniport_business_audit(actor_id, action)
  VALUES (auth.uid(), 'verify_tax_profile');
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.miniport_get_business_tax_profile() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.miniport_save_business_tax_profile(text,text,text,text,text,numeric,boolean,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.miniport_get_legal_document(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.miniport_save_legal_document(text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.miniport_get_owner_bank_details() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.miniport_save_owner_bank_details(text,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.miniport_verify_tax_profile() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.miniport_get_business_tax_profile() TO authenticated;
GRANT EXECUTE ON FUNCTION public.miniport_save_business_tax_profile(text,text,text,text,text,numeric,boolean,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.miniport_get_legal_document(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.miniport_save_legal_document(text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.miniport_get_owner_bank_details() TO authenticated;
GRANT EXECUTE ON FUNCTION public.miniport_save_owner_bank_details(text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.miniport_verify_tax_profile() TO authenticated;

-- MANUAL OWNER SETUP REQUIRED AFTER PILOT:
-- INSERT INTO public.miniport_owner_control(singleton, owner_user_id, configured_at, configured_by)
-- VALUES (true, '<verified-auth-user-uuid>', now(), '<verified-auth-user-uuid>');
-- Never replace the placeholder until the business owner identity is independently verified.
