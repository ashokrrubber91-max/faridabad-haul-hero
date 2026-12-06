-- Permit staff with explicit support.manage permission to work only in
-- the support and grievance workspace. Owner/admin access remains unchanged.
DROP POLICY IF EXISTS "Support staff read published contacts and admin settings" ON public.support_contact_settings;
CREATE POLICY "Support staff read published contacts and admin settings"
ON public.support_contact_settings FOR SELECT TO authenticated
USING (is_published IS TRUE OR public.has_admin_permission('support.manage'));

DROP POLICY IF EXISTS "Support staff insert contacts" ON public.support_contact_settings;
CREATE POLICY "Support staff insert contacts"
ON public.support_contact_settings FOR INSERT TO authenticated
WITH CHECK (public.has_admin_permission('support.manage') AND updated_by = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Support staff update contacts" ON public.support_contact_settings;
CREATE POLICY "Support staff update contacts"
ON public.support_contact_settings FOR UPDATE TO authenticated
USING (public.has_admin_permission('support.manage'))
WITH CHECK (public.has_admin_permission('support.manage') AND updated_by = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Support staff read conversations" ON public.support_conversations;
CREATE POLICY "Support staff read conversations"
ON public.support_conversations FOR SELECT TO authenticated
USING (public.has_admin_permission('support.manage'));

DROP POLICY IF EXISTS "Support staff update conversations" ON public.support_conversations;
CREATE POLICY "Support staff update conversations"
ON public.support_conversations FOR UPDATE TO authenticated
USING (public.has_admin_permission('support.manage'))
WITH CHECK (public.has_admin_permission('support.manage'));

DROP POLICY IF EXISTS "Support staff read messages" ON public.support_messages;
CREATE POLICY "Support staff read messages"
ON public.support_messages FOR SELECT TO authenticated
USING (public.has_admin_permission('support.manage'));

DROP POLICY IF EXISTS "Support staff send messages" ON public.support_messages;
CREATE POLICY "Support staff send messages"
ON public.support_messages FOR INSERT TO authenticated
WITH CHECK (
  sender_id = (SELECT auth.uid())
  AND sender_role = 'admin'
  AND public.has_admin_permission('support.manage')
  AND EXISTS (SELECT 1 FROM public.support_conversations c WHERE c.id = conversation_id)
);

DROP POLICY IF EXISTS "Support staff read callback requests" ON public.support_callback_requests;
CREATE POLICY "Support staff read callback requests"
ON public.support_callback_requests FOR SELECT TO authenticated
USING (public.has_admin_permission('support.manage'));

DROP POLICY IF EXISTS "Support staff update callback requests" ON public.support_callback_requests;
CREATE POLICY "Support staff update callback requests"
ON public.support_callback_requests FOR UPDATE TO authenticated
USING (public.has_admin_permission('support.manage'))
WITH CHECK (public.has_admin_permission('support.manage'));

NOTIFY pgrst, 'reload schema';
