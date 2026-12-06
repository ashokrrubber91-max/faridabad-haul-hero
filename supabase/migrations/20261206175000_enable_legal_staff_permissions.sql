-- Allow explicitly delegated legal editors to manage legal CMS content.
DROP POLICY IF EXISTS "Admins manage legal documents" ON public.legal_documents;
DROP POLICY IF EXISTS "Published documents and admin read access" ON public.legal_documents;
CREATE POLICY "Published documents and authorised legal team can read"
ON public.legal_documents FOR SELECT TO anon, authenticated
USING (
  status = 'published'
  OR public.has_admin_permission('legal.manage')
);
CREATE POLICY "Authorised legal team insert documents"
ON public.legal_documents FOR INSERT TO authenticated
WITH CHECK (public.has_admin_permission('legal.manage'));
CREATE POLICY "Authorised legal team update documents"
ON public.legal_documents FOR UPDATE TO authenticated
USING (public.has_admin_permission('legal.manage'))
WITH CHECK (public.has_admin_permission('legal.manage'));
CREATE POLICY "Authorised legal team delete documents"
ON public.legal_documents FOR DELETE TO authenticated
USING (public.has_admin_permission('legal.manage'));
NOTIFY pgrst, 'reload schema';
