-- Employee directory metadata for secure owner-issued invitations.
-- Existing access grants and employee records are preserved.
CREATE TABLE IF NOT EXISTS public.admin_staff_directory (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 120),
  work_email text NOT NULL CHECK (work_email = lower(btrim(work_email))),
  job_title text NOT NULL CHECK (char_length(btrim(job_title)) BETWEEN 2 AND 100),
  department text NOT NULL CHECK (char_length(btrim(department)) BETWEEN 2 AND 80),
  invitation_status text NOT NULL DEFAULT 'invited'
    CHECK (invitation_status IN ('invited','accepted','active','revoked')),
  invited_by uuid NOT NULL REFERENCES auth.users(id),
  invited_at timestamptz NOT NULL DEFAULT now(),
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_staff_directory ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage staff directory" ON public.admin_staff_directory;
CREATE POLICY "Admins manage staff directory"
ON public.admin_staff_directory
FOR ALL TO authenticated
USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Employees view own directory profile" ON public.admin_staff_directory;
CREATE POLICY "Employees view own directory profile"
ON public.admin_staff_directory
FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()));

REVOKE ALL ON public.admin_staff_directory FROM anon, PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_staff_directory TO authenticated;
GRANT ALL ON public.admin_staff_directory TO service_role;

CREATE INDEX IF NOT EXISTS admin_staff_directory_email_idx
ON public.admin_staff_directory (work_email);

NOTIFY pgrst, 'reload schema';
