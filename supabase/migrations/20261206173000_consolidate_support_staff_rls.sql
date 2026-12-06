-- Consolidate support RLS policies to avoid duplicate permissive policies.
DROP POLICY IF EXISTS "published support contacts are readable" ON public.support_contact_settings;
DROP POLICY IF EXISTS "Support staff read published contacts and admin settings" ON public.support_contact_settings;
DROP POLICY IF EXISTS "admins insert support contacts" ON public.support_contact_settings;
DROP POLICY IF EXISTS "Support staff insert contacts" ON public.support_contact_settings;
DROP POLICY IF EXISTS "admins update support contacts" ON public.support_contact_settings;
DROP POLICY IF EXISTS "Support staff update contacts" ON public.support_contact_settings;

CREATE POLICY "Support contacts readable by public or authorised team"
ON public.support_contact_settings FOR SELECT TO public
USING (is_published IS TRUE OR public.has_admin_permission('support.manage'));
CREATE POLICY "Authorised team insert support contacts"
ON public.support_contact_settings FOR INSERT TO authenticated
WITH CHECK (public.has_admin_permission('support.manage') AND updated_by = (SELECT auth.uid()));
CREATE POLICY "Authorised team update support contacts"
ON public.support_contact_settings FOR UPDATE TO authenticated
USING (public.has_admin_permission('support.manage'))
WITH CHECK (public.has_admin_permission('support.manage') AND updated_by = (SELECT auth.uid()));

DROP POLICY IF EXISTS "users and admins read support conversations" ON public.support_conversations;
DROP POLICY IF EXISTS "Support staff read conversations" ON public.support_conversations;
DROP POLICY IF EXISTS "admins update support conversations" ON public.support_conversations;
DROP POLICY IF EXISTS "Support staff update conversations" ON public.support_conversations;
CREATE POLICY "Users and authorised support team read conversations"
ON public.support_conversations FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()) OR public.has_admin_permission('support.manage'));
CREATE POLICY "Authorised support team update conversations"
ON public.support_conversations FOR UPDATE TO authenticated
USING (public.has_admin_permission('support.manage'))
WITH CHECK (public.has_admin_permission('support.manage'));

DROP POLICY IF EXISTS "conversation participants read support messages" ON public.support_messages;
DROP POLICY IF EXISTS "Support staff read messages" ON public.support_messages;
DROP POLICY IF EXISTS "conversation participants send support messages" ON public.support_messages;
DROP POLICY IF EXISTS "Support staff send messages" ON public.support_messages;
CREATE POLICY "Participants and authorised support team read messages"
ON public.support_messages FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.support_conversations c
  WHERE c.id = support_messages.conversation_id
    AND (c.user_id = (SELECT auth.uid()) OR public.has_admin_permission('support.manage'))
));
CREATE POLICY "Participants and authorised support team send messages"
ON public.support_messages FOR INSERT TO authenticated
WITH CHECK (
  sender_id = (SELECT auth.uid())
  AND (
    (
      sender_role = ANY (ARRAY['customer'::text, 'driver'::text])
      AND public.has_role((SELECT auth.uid()), sender_role::public.app_role)
      AND EXISTS (
        SELECT 1 FROM public.support_conversations c
        WHERE c.id = support_messages.conversation_id
          AND c.user_id = (SELECT auth.uid())
          AND c.user_role = support_messages.sender_role
      )
    )
    OR (
      sender_role = 'admin'
      AND public.has_admin_permission('support.manage')
      AND EXISTS (SELECT 1 FROM public.support_conversations c WHERE c.id = support_messages.conversation_id)
    )
  )
);

DROP POLICY IF EXISTS "requester and admins read callback requests" ON public.support_callback_requests;
DROP POLICY IF EXISTS "Support staff read callback requests" ON public.support_callback_requests;
DROP POLICY IF EXISTS "admins update callback requests" ON public.support_callback_requests;
DROP POLICY IF EXISTS "Support staff update callback requests" ON public.support_callback_requests;
CREATE POLICY "Requesters and authorised support team read callbacks"
ON public.support_callback_requests FOR SELECT TO authenticated
USING (requester_id = (SELECT auth.uid()) OR public.has_admin_permission('support.manage'));
CREATE POLICY "Authorised support team update callbacks"
ON public.support_callback_requests FOR UPDATE TO authenticated
USING (public.has_admin_permission('support.manage'))
WITH CHECK (public.has_admin_permission('support.manage'));

NOTIFY pgrst, 'reload schema';
