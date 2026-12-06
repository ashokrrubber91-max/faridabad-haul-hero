-- Keep employee-access RPCs inside the caller's RLS and table grants.
-- The prior SECURITY DEFINER versions bypassed table privileges; these do not.
CREATE OR REPLACE FUNCTION public.grant_admin_staff_access(
  p_user_id uuid,
  p_permission_keys text[],
  p_active boolean DEFAULT true,
  p_expires_at timestamptz DEFAULT NULL,
  p_notes text DEFAULT ''
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  actor uuid := auth.uid();
  target_id uuid;
  seat_limit integer;
  active_seats integer;
  allowed_permissions constant text[] := ARRAY[
    'dashboard.view','bookings.view','bookings.manage','drivers.view',
    'drivers.manage','customers.view','customers.manage','kyc.review',
    'legal.manage','business.manage','finance.view','payouts.manage',
    'fares.manage','incentives.manage','coupons.manage','broadcast.send',
    'support.manage','sms.view','disputes.manage','audit.view'
  ];
BEGIN
  IF actor IS NULL OR NOT public.has_role(actor, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Only an owner admin can manage employee access';
  END IF;
  IF p_user_id IS NULL OR p_user_id = actor THEN
    RAISE EXCEPTION 'Choose a different registered employee account';
  END IF;
  IF public.has_role(p_user_id, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'An existing admin does not need employee access';
  END IF;
  IF p_permission_keys IS NULL OR cardinality(p_permission_keys) < 1 OR cardinality(p_permission_keys) > 40 THEN
    RAISE EXCEPTION 'Select between 1 and 40 permissions';
  END IF;
  IF EXISTS (SELECT 1 FROM unnest(p_permission_keys) AS k WHERE NOT (k = ANY(allowed_permissions))) THEN
    RAISE EXCEPTION 'One or more permission keys are not recognised';
  END IF;
  IF p_expires_at IS NOT NULL AND p_expires_at <= now() AND p_active THEN
    RAISE EXCEPTION 'An active employee access expiry must be in the future';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('miniport_admin_staff_seat_limit'));
  SELECT max_active_staff INTO seat_limit
  FROM public.admin_workspace_settings WHERE id = true FOR UPDATE;
  IF seat_limit IS NULL THEN seat_limit := 10; END IF;

  IF p_active THEN
    SELECT count(*) INTO active_seats
    FROM public.admin_staff_access
    WHERE active = true
      AND (expires_at IS NULL OR expires_at > now())
      AND user_id <> p_user_id;
    IF active_seats >= seat_limit THEN
      RAISE EXCEPTION 'Maximum active employee seat limit (%) reached', seat_limit;
    END IF;
  END IF;

  INSERT INTO public.admin_staff_access
    (user_id, permission_keys, active, expires_at, notes, created_by)
  VALUES
    (p_user_id, p_permission_keys, p_active, p_expires_at, coalesce(p_notes, ''), actor)
  ON CONFLICT (user_id) DO UPDATE SET
    permission_keys = EXCLUDED.permission_keys,
    active = EXCLUDED.active,
    expires_at = EXCLUDED.expires_at,
    notes = EXCLUDED.notes
  RETURNING id INTO target_id;

  RETURN target_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_admin_staff_access(
  p_user_id uuid,
  p_permanently boolean DEFAULT false
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Only an owner admin can manage employee access';
  END IF;
  IF p_permanently THEN
    DELETE FROM public.admin_staff_access WHERE user_id = p_user_id;
  ELSE
    UPDATE public.admin_staff_access SET active = false WHERE user_id = p_user_id;
  END IF;
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.audit_admin_staff_access_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  target_user uuid;
  action_name text;
  snapshot jsonb;
BEGIN
  target_user := COALESCE(NEW.user_id, OLD.user_id);
  action_name := CASE
    WHEN TG_OP = 'INSERT' THEN 'staff_access_created'
    WHEN TG_OP = 'DELETE' THEN 'staff_access_deleted'
    ELSE 'staff_access_updated'
  END;
  snapshot := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  INSERT INTO public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  VALUES ((SELECT auth.uid()), target_user, action_name,
    jsonb_build_object('active', snapshot->'active',
      'permission_keys', snapshot->'permission_keys',
      'expires_at', snapshot->'expires_at'));
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_staff_access TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_workspace_settings TO authenticated;
GRANT SELECT, INSERT ON public.admin_staff_access_audit TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.admin_staff_access_audit_id_seq TO authenticated;
REVOKE ALL ON FUNCTION public.grant_admin_staff_access(uuid,text[],boolean,timestamptz,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.revoke_admin_staff_access(uuid,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.grant_admin_staff_access(uuid,text[],boolean,timestamptz,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_admin_staff_access(uuid,boolean) TO authenticated;
NOTIFY pgrst, 'reload schema';
