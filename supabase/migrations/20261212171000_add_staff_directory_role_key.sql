ALTER TABLE public.admin_staff_directory
  ADD COLUMN IF NOT EXISTS role_key text NOT NULL DEFAULT 'custom'
  CHECK (role_key IN ('operations','support','finance','compliance','marketing','hr','viewer','custom'));

NOTIFY pgrst, 'reload schema';
