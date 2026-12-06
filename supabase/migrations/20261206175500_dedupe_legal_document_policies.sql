-- Remove legacy admin-only legal CMS policies superseded by delegated access.
DROP POLICY IF EXISTS "Published legal documents are public" ON public.legal_documents;
DROP POLICY IF EXISTS "Admins insert legal documents" ON public.legal_documents;
DROP POLICY IF EXISTS "Admins update legal documents" ON public.legal_documents;
DROP POLICY IF EXISTS "Admins delete legal documents" ON public.legal_documents;
NOTIFY pgrst, 'reload schema';
