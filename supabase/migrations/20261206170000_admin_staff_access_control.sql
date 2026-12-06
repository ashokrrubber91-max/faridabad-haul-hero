-- Professional owner-controlled employee access management.
CREATE TABLE IF NOT EXISTS public.admin_workspace_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  max_active_staff integer NOT NULL DEFAULT 10 CHECK (max_active_staff BETWEEN 1 AND 500),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id)
);

INSERT INTO public.admin_workspace_settings (id, max_active_staff)
VALUES (true, 10)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.admin_staff_access (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  permission_keys text[] NOT NULL DEFAULT '{}',
  active boolean NOT NULL DEFAULT true,
  expires_at timestamptz,
  notes text NOT NULL DEFAULT '',
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT admin_staff_access_permission_limit CHECK (cardinality(permission_keys) <= 40)
);

CREATE TABLE IF NOT EXISTS public.admin_staff_access_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid REFERENCES auth.users(id),
  staff_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_workspace_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_staff_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_staff_access_audit ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage workspace settings" ON public.admin_workspace_settings;
CREATE POLICY "Admins manage workspace settings"
ON public.admin_workspace_settings FOR ALL TO authenticated
USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins manage staff access" ON public.admin_staff_access;
CREATE POLICY "Admins manage staff access"
ON public.admin_staff_access FOR ALL TO authenticated
USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Staff can read own access" ON public.admin_staff_access;
CREATE POLICY "Staff can read own access"
ON public.admin_staff_access FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Admins read staff access audit" ON public.admin_staff_access_audit;
CREATE POLICY "Admins read staff access audit"
ON public.admin_staff_access_audit FOR SELECT TO authenticated
USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins insert staff access audit" ON public.admin_staff_access_audit;
CREATE POLICY "Admins insert staff access audit"
ON public.admin_staff_access_audit FOR INSERT TO authenticated
WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.has_admin_permission(_permission text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN (SELECT auth.uid()) IS NULL THEN false
    WHEN public.has_role((SELECT auth.uid()), 'admin'::public.app_role) THEN true
    ELSE EXISTS (
      SELECT 1
      FROM public.admin_staff_access a
      WHERE a.user_id = (SELECT auth.uid())
        AND a.active = true
        AND (a.expires_at IS NULL OR a.expires_at > now())
        AND _permission = ANY(a.permission_keys)
    )
  END;
$$;

REVOKE ALL ON FUNCTION public.has_admin_permission(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_admin_permission(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.audit_admin_staff_access_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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
  snapshot := CASE
    WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD)
    ELSE to_jsonb(NEW)
  END;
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

DROP TRIGGER IF EXISTS audit_admin_staff_access_change ON public.admin_staff_access;
CREATE TRIGGER audit_admin_staff_access_change
BEFORE INSERT OR UPDATE OR DELETE ON public.admin_staff_access
FOR EACH ROW EXECUTE FUNCTION public.audit_admin_staff_access_change();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_staff_access TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.admin_workspace_settings TO authenticated;
GRANT SELECT, INSERT ON public.admin_staff_access_audit TO authenticated;

NOTIFY pgrst, 'reload schema';
