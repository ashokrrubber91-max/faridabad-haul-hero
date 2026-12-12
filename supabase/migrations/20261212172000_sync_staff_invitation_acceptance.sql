-- Mark employee invitations accepted when the invited email is confirmed.
-- Does not grant or change permissions; it only synchronizes directory status.
CREATE OR REPLACE FUNCTION private.mark_staff_invitation_accepted()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $function$
BEGIN
  IF OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL THEN
    UPDATE public.admin_staff_directory
    SET invitation_status = 'accepted',
        accepted_at = COALESCE(accepted_at, NEW.email_confirmed_at),
        updated_at = now()
    WHERE user_id = NEW.id
      AND invitation_status = 'invited';
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.mark_staff_invitation_accepted() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_staff_invitation_accepted ON auth.users;
CREATE TRIGGER on_staff_invitation_accepted
AFTER UPDATE OF email_confirmed_at ON auth.users
FOR EACH ROW
WHEN (OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL)
EXECUTE FUNCTION private.mark_staff_invitation_accepted();
