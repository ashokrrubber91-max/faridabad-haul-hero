-- Keep published documents public while allowing admins to manage drafts.
-- Split write policies from SELECT to avoid duplicate permissive SELECT policies.
DROP POLICY IF EXISTS "Admins manage legal documents" ON public.legal_documents;
DROP POLICY IF EXISTS "Published legal documents are public" ON public.legal_documents;

CREATE POLICY "Published documents and admin read access"
  ON public.legal_documents FOR SELECT TO anon, authenticated
  USING (
    status = 'published'
    OR (
      (SELECT auth.uid()) IS NOT NULL
      AND public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
    )
  );

CREATE POLICY "Admins insert legal documents"
  ON public.legal_documents FOR INSERT TO authenticated
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE POLICY "Admins update legal documents"
  ON public.legal_documents FOR UPDATE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE POLICY "Admins delete legal documents"
  ON public.legal_documents FOR DELETE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
