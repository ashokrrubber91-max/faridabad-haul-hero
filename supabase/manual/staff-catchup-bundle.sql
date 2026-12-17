-- MiniPort: catch-up bundle for the staff / HR / team-access migrations.
-- Fixes: "Could not find the table public.staff_shifts / public.admin_staff_access in the schema cache".
-- Run ONCE in the Supabase SQL editor (Run as a single script). Each migration runs in its own block;
-- a block that hits "already exists" is skipped (NOTICE) because it was applied earlier.
-- Any other error stops the script and names the migration - send me that message.

-- ===== 20261206162000_harden_legal_documents_rls.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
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
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261206162000_harden_legal_documents_rls.sql';
END $outer$;

-- ===== 20261206163000_seed_admin_settings_and_reload_api_schema.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
-- Seed singleton admin settings rows so the editor always has a persisted
-- receipt-only default and contact settings can be edited immediately.
INSERT INTO public.business_billing_settings (id, document_mode, tax_profile_verified)
VALUES (true, 'receipt_only', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.support_contact_settings (id, is_published)
VALUES (true, false)
ON CONFLICT (id) DO NOTHING;

-- Refresh PostgREST's schema cache after the support, billing and consent
-- objects were introduced so browser clients can resolve them immediately.
NOTIFY pgrst, 'reload schema';
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261206163000_seed_admin_settings_and_reload_api_schema.sql';
END $outer$;

-- ===== 20261206170000_admin_staff_access_control.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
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
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261206170000_admin_staff_access_control.sql';
END $outer$;

-- ===== 20261206170000_legal_document_cms.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
-- Admin-managed legal document CMS.
-- Applied to the connected Supabase project after owner approval.
CREATE TABLE IF NOT EXISTS public.legal_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 160),
  content text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  CHECK (status <> 'published' OR length(btrim(content)) > 0)
);

CREATE INDEX IF NOT EXISTS legal_documents_public_idx
  ON public.legal_documents (slug) WHERE status = 'published';

ALTER TABLE public.legal_documents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.legal_documents FROM anon, authenticated;
GRANT SELECT ON TABLE public.legal_documents TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.legal_documents TO authenticated;

DROP POLICY IF EXISTS "Published legal documents are public" ON public.legal_documents;
CREATE POLICY "Published legal documents are public"
  ON public.legal_documents FOR SELECT TO anon, authenticated
  USING (status = 'published');

DROP POLICY IF EXISTS "Admins manage legal documents" ON public.legal_documents;
CREATE POLICY "Admins manage legal documents"
  ON public.legal_documents FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.legal_documents_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  IF NEW.status = 'published' AND OLD.status IS DISTINCT FROM 'published' THEN
    NEW.published_at := now();
    NEW.version := OLD.version + 1;
  ELSIF NEW.status = 'published' AND NEW.content IS DISTINCT FROM OLD.content THEN
    NEW.published_at := now();
    NEW.version := OLD.version + 1;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS legal_documents_updated_at ON public.legal_documents;
CREATE TRIGGER legal_documents_updated_at
  BEFORE UPDATE ON public.legal_documents
  FOR EACH ROW EXECUTE FUNCTION public.legal_documents_set_updated_at();

INSERT INTO public.legal_documents (slug, title, content, status)
VALUES
('terms', 'Terms & Conditions', $legal$# Terms & Conditions

**DRAFT — complete the operator identity and obtain Indian legal review before publishing.**

MiniPort is initially intended for local goods-transport bookings in Faridabad, Haryana. The contracting operator and its legal role for each booking must be clearly identified before publication.

## Accounts and bookings
Provide accurate account, pickup, drop and shipment information. A request is not confirmed until the app shows confirmation and an eligible transport partner accepts it. Availability and estimated arrival may change with traffic, weather, network and driver availability.

## Customer responsibilities
Describe goods accurately, package them safely, provide lawful shipment documents and ensure pickup and receiver availability. Do not request carriage of illegal, dangerous or restricted goods.

## Fare and payment
The booking summary must show the applicable fare and disclosed charges before confirmation. Payment receipts are not GST tax invoices. GST tax invoices will be issued only after the supplier identity and tax treatment are verified.

## Cancellation, delivery and complaints
See the separate Cancellation & Refund, Transportation & Delivery and Grievance policies. Nothing in these terms removes rights that cannot lawfully be excluded.

**OWNER MUST COMPLETE:** legal entity name, registered address, actual carrier/agent role, charges, cancellation rules, contact details, governing-law wording and effective date.$legal$, 'draft'),
('privacy', 'Privacy Policy', $legal$# Privacy Policy

**DRAFT — production data map and legal review required.**

MiniPort may process account name and mobile, booking addresses, trip details, driver verification records, relevant trip location, payment references, support messages, uploaded documents and device/notification data when needed for the features used.

Purposes may include account access, booking and dispatch, driver verification, trip coordination, payments/refunds, support, safety, fraud prevention and legal compliance. Data may be shared with the assigned customer/driver and service providers actually used for hosting, maps, payments, OTP/SMS and notifications, and with authorities where legally required.

Location is subject to device permissions and network/GPS accuracy. The production notice must state exact collection timing and controls.

Publish a category-specific retention/deletion schedule, actual subprocessors and hosting regions, rights/request channels, privacy contact and grievance officer. Do not claim data is anonymous or deleted from backups unless verified. Check DPDP Act/Rules commencement dates applicable on the publication date.

**OWNER MUST COMPLETE:** legal identity, data map, provider list, retention periods, deletion workflow, rights process, privacy contact and effective date.$legal$, 'draft'),
('cancellation-refund', 'Cancellation & Refund Policy', $legal$# Cancellation & Refund Policy

**DRAFT — exact rules must match the live app and payment provider.**

The app must show cancellation eligibility and any fee before the customer confirms. The final policy must explain customer cancellation before/after driver acceptance and arrival, driver cancellation/no-show, no driver assigned, operator cancellation, failed/duplicate/pending payment, partial trip, breakdown, wallet/reward reversal and refund route.

Refund initiation by MiniPort is different from credit by a bank/payment provider. Do not promise instant credit. Refunds should be routed to the original payment source where supported, or another lawful method with user consent.

**OWNER MUST COMPLETE:** free cancellation window, exact fees/triggers, refund eligibility, operational timelines, wallet/coins treatment and support escalation. Verify against backend state transitions.$legal$, 'draft'),
('transportation-delivery', 'Transportation & Delivery Policy', $legal$# Transportation & Delivery Policy

**DRAFT — carrier identity, insurance and claims require legal review.**

Initial service geography: serviceable areas displayed in Faridabad, Haryana. Customers must choose a suitable vehicle, accurately disclose goods, weight/dimensions and handling requirements, package safely and provide required documents. Drivers must maintain licences, permits, registration, fitness and insurance required for the actual service.

The Operator must state whether it contracts as carrier/transporter or arranges an independent transport partner. Restricted goods, loading/unloading, waiting, delays, proof of delivery, failed delivery, return-to-origin and cargo loss/damage claims must be described consistently with the actual service and insurance. No blanket disclaimer removes non-excludable liability.

**OWNER MUST COMPLETE:** approved restricted-goods schedule, carrier identity, insurance details, claims channel, notice/evidence process and loading/waiting rules.$legal$, 'draft'),
('payment', 'Payment Policy', $legal$# Payment Policy

**DRAFT — payment provider and tax review required.**

Display fare, lawful taxes, disclosed charges, discounts and payment method before booking confirmation. Explain cash and online payment separately. Payment authorisation, capture, settlement and refund are different events and must be shown accurately. Provide support for failed, pending and duplicate debits and cash reconciliation.

Do not store full card credentials or authentication data in MiniPort. A payment receipt is not a GST tax invoice.

**OWNER MUST COMPLETE:** payment provider identity, cash collection process, reconciliation, refund timelines and CA-approved tax treatment.$legal$, 'draft'),
('customer-agreement', 'Customer Service Agreement', $legal$# Customer Service Agreement

**DRAFT — booking-level agreement requires counsel review.**

By affirmatively confirming a booking, the customer accepts the booking-specific vehicle, pickup/drop, shipment description, fare, disclosed charges, payment method and displayed policy versions. The app should record the accepted versions and timestamp.

The contracting Operator/carrier must be identified before confirmation. The customer must not request unlawful carriage and must provide accurate shipment information and lawful documents.

**OWNER MUST COMPLETE:** contracting entity, exact service model, booking fields and acceptance capture.$legal$, 'draft'),
('driver-agreement', 'Driver / Transport Partner Agreement', $legal$# Driver / Transport Partner Agreement

**DRAFT — employment/contractor classification and transport counsel review required.**

Partners must maintain valid licences, permits, registration, fitness and insurance; use approved vehicles; protect cargo and customer data; follow trip-status and proof-of-delivery procedures; and report accidents, breakdowns and document expiry. No undisclosed customer charges, fake trip status, account sharing, location spoofing, harassment or cargo tampering.

The agreement must state earnings, commission, deductions, payout cycle, tax/TDS, cash reconciliation, insurance, cargo liability, suspension/appeal and termination. Calling a person an independent partner does not determine legal status.

**OWNER MUST COMPLETE:** legal relationship, compensation schedule, payout and tax terms, insurance and dispute provisions.$legal$, 'draft'),
('grievance-redressal', 'Grievance Redressal & Contact', $legal$# Grievance Redressal & Contact

**DRAFT — contact details must be real and monitored.**

Grievance Officer: [OWNER TO INSERT]

Designation: [OWNER TO INSERT]

Postal address: [OWNER TO INSERT]

Email: [MONITORED OFFICIAL EMAIL]

Phone: [MONITORED OFFICIAL PHONE]

Support hours: [OWNER TO INSERT]

The support workflow should create a ticket when a customer or driver requests a callback/chat, notify authorised support staff, record agent replies and status, restrict ticket access and retain an audit history. A call request is not a completed call. Confirm applicable Consumer Protection (E-Commerce) Rules grievance timelines with counsel before publication.$legal$, 'draft'),
('disclaimer', 'Disclaimer', $legal$# Disclaimer

**DRAFT — confirm MiniPort’s legal role before publishing.**

Availability, driver assignment, route and estimated arrival may depend on driver availability, traffic, weather, network, GPS and road restrictions. Map/location estimates may be inaccurate or delayed. In-app emergency actions do not make MiniPort an emergency-response provider. Nothing excludes statutory rights or liability that cannot lawfully be excluded.

**OWNER MUST COMPLETE:** legally accurate description of the Operator’s role and approved liability wording.$legal$, 'draft'),
('cookie-notice', 'Cookie & Similar Technologies Notice', $legal$# Cookie & Similar Technologies Notice

**DRAFT — publish only after a production website/app technology audit.**

List actual cookies, local storage, analytics, advertising pixels, crash reporting and SDKs, with provider, purpose, data, duration and user controls. Distinguish essential session/authentication storage from optional analytics or advertising. Do not claim “no cookies” unless verified.

**OWNER MUST COMPLETE:** production domain/app inventory, providers, durations and opt-out controls.$legal$, 'draft'),
('gst-tax-invoice', 'GST & Tax Invoice Information', $legal$# GST & Tax Invoice Information

**DRAFT — no GST tax invoice should be issued until CA verification.**

MiniPort must verify the actual supplier for each service, GST registration status, legal/trade name, GSTIN, registered address, recipient particulars, invoice serial/date, SAC/service description, taxable value, applicable rate, place of supply, state code, reverse-charge status and other required particulars. E-invoice/e-way bill obligations must be assessed where applicable.

Until the supplier and tax treatment are approved, issue only a payment/trip receipt clearly marked “Not a GST tax invoice”. Never assume GST rate, SAC or registration details.$legal$, 'draft'),
('account-deletion', 'Account Deletion & Data Retention', $legal$# Account Deletion & Data Retention

**DRAFT — confirm the actual deletion workflow and statutory retention schedule before publishing.**

Customers and drivers should be able to request account deletion through the in-app account controls or the published support channel. Explain identity verification, the steps taken to disable access, what personal data is deleted, what is retained for tax/accounting, payment disputes, safety or legal claims, and the reason and lawful basis for each retention category.

Do not claim that retained trip/payment records are anonymous unless re-identification is not reasonably possible. State realistic deletion timing for live systems, backups and service providers only after end-to-end testing. Account deletion does not necessarily erase records that the Operator is legally required to retain.

**OWNER MUST COMPLETE:** tested in-app deletion path, off-app request contact, category-specific retention periods, backup/vendor deletion timing and applicable legal exceptions.$legal$, 'draft'),
('support-contact', 'Customer Support & Contact', $legal$# Customer Support & Contact

**DRAFT — owner must insert monitored contact details.**

Support name/team: [OWNER TO INSERT]

Email: [MONITORED EMAIL]

Phone: [MONITORED PHONE]

Working hours: [OWNER TO INSERT]

In-app callback/chat requests should create a support ticket and notify the authorised support team. Agents may call back or reply by chat; the app should record request, assignment, response and closure status. Never expose private customer/driver contact details to unauthorised staff.$legal$, 'draft')
ON CONFLICT (slug) DO NOTHING;
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261206170000_legal_document_cms.sql';
END $outer$;

-- ===== 20261206171000_harden_admin_staff_access_policies.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
-- Consolidate staff table SELECT access and keep trigger/helper functions
-- from being callable as standalone RPC endpoints.
DROP POLICY IF EXISTS "Admins manage staff access" ON public.admin_staff_access;
DROP POLICY IF EXISTS "Staff can read own access" ON public.admin_staff_access;

CREATE POLICY "Admins manage staff access rows"
ON public.admin_staff_access FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
);

CREATE POLICY "Admins insert staff access rows"
ON public.admin_staff_access FOR INSERT TO authenticated
WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE POLICY "Admins update staff access rows"
ON public.admin_staff_access FOR UPDATE TO authenticated
USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE POLICY "Admins delete staff access rows"
ON public.admin_staff_access FOR DELETE TO authenticated
USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.has_admin_permission(_permission text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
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

REVOKE ALL ON FUNCTION public.audit_admin_staff_access_change() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_admin_permission(text) TO authenticated;
NOTIFY pgrst, 'reload schema';
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261206171000_harden_admin_staff_access_policies.sql';
END $outer$;

-- ===== 20261206172000_enable_support_staff_permissions.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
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
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261206172000_enable_support_staff_permissions.sql';
END $outer$;

-- ===== 20261206173000_consolidate_support_staff_rls.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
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
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261206173000_consolidate_support_staff_rls.sql';
END $outer$;

-- ===== 20261206174000_enforce_employee_seat_limits.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
-- Enforce employee seat limits and permission grants inside the database.
-- The browser cannot bypass the limit by issuing parallel requests.
CREATE OR REPLACE FUNCTION public.grant_admin_staff_access(
  p_user_id uuid,
  p_permission_keys text[],
  p_active boolean DEFAULT true,
  p_expires_at timestamptz DEFAULT NULL,
  p_notes text DEFAULT ''
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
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
SECURITY DEFINER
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

REVOKE ALL ON FUNCTION public.grant_admin_staff_access(uuid,text[],boolean,timestamptz,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.revoke_admin_staff_access(uuid,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.grant_admin_staff_access(uuid,text[],boolean,timestamptz,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_admin_staff_access(uuid,boolean) TO authenticated;

REVOKE INSERT, UPDATE, DELETE ON public.admin_staff_access FROM authenticated;
GRANT SELECT ON public.admin_staff_access TO authenticated;
NOTIFY pgrst, 'reload schema';
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261206174000_enforce_employee_seat_limits.sql';
END $outer$;

-- ===== 20261206175000_enable_legal_staff_permissions.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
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
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261206175000_enable_legal_staff_permissions.sql';
END $outer$;

-- ===== 20261206175500_dedupe_legal_document_policies.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
-- Remove legacy admin-only legal CMS policies superseded by delegated access.
DROP POLICY IF EXISTS "Published legal documents are public" ON public.legal_documents;
DROP POLICY IF EXISTS "Admins insert legal documents" ON public.legal_documents;
DROP POLICY IF EXISTS "Admins update legal documents" ON public.legal_documents;
DROP POLICY IF EXISTS "Admins delete legal documents" ON public.legal_documents;
NOTIFY pgrst, 'reload schema';
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261206175500_dedupe_legal_document_policies.sql';
END $outer$;

-- ===== 20261206180000_use_invoker_for_staff_access_rpc.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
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
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261206180000_use_invoker_for_staff_access_rpc.sql';
END $outer$;

-- ===== 20261206181000_staff_operations_hrm.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
-- Employee operations: shifts, attendance, leave and performance notes.
CREATE TABLE IF NOT EXISTS public.staff_shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  shift_start timestamptz NOT NULL,
  shift_end timestamptz NOT NULL,
  break_minutes integer NOT NULL DEFAULT 0 CHECK (break_minutes BETWEEN 0 AND 480),
  work_location text NOT NULL DEFAULT 'Faridabad',
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','cancelled','completed')),
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (shift_end > shift_start)
);

CREATE TABLE IF NOT EXISTS public.staff_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  work_date date NOT NULL DEFAULT current_date,
  clock_in timestamptz NOT NULL DEFAULT now(),
  clock_out timestamptz,
  status text NOT NULL DEFAULT 'present' CHECK (status IN ('present','late','half_day','absent')),
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (staff_user_id, work_date),
  CHECK (clock_out IS NULL OR clock_out >= clock_in)
);

CREATE TABLE IF NOT EXISTS public.staff_leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  leave_type text NOT NULL CHECK (leave_type IN ('casual','sick','unpaid','other')),
  start_date date NOT NULL,
  end_date date NOT NULL,
  reason text NOT NULL CHECK (length(trim(reason)) BETWEEN 3 AND 1000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','cancelled')),
  reviewed_by uuid REFERENCES auth.users(id),
  reviewed_at timestamptz,
  reviewer_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS public.staff_performance_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  period_start date NOT NULL,
  period_end date NOT NULL,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  goals_met text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (period_end >= period_start)
);

CREATE INDEX IF NOT EXISTS staff_shifts_user_start_idx ON public.staff_shifts(staff_user_id, shift_start DESC);
CREATE INDEX IF NOT EXISTS staff_attendance_user_date_idx ON public.staff_attendance(staff_user_id, work_date DESC);
CREATE INDEX IF NOT EXISTS staff_leave_user_date_idx ON public.staff_leave_requests(staff_user_id, start_date DESC);
CREATE INDEX IF NOT EXISTS staff_performance_user_period_idx ON public.staff_performance_reviews(staff_user_id, period_end DESC);

ALTER TABLE public.staff_shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_performance_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff and HR read assigned shifts" ON public.staff_shifts
FOR SELECT TO authenticated
USING (staff_user_id = (SELECT auth.uid()) OR public.has_admin_permission('hr.view'));
CREATE POLICY "HR manage shifts" ON public.staff_shifts
FOR ALL TO authenticated
USING (public.has_admin_permission('hr.manage'))
WITH CHECK (public.has_admin_permission('hr.manage'));

CREATE POLICY "Staff and HR read attendance" ON public.staff_attendance
FOR SELECT TO authenticated
USING (staff_user_id = (SELECT auth.uid()) OR public.has_admin_permission('hr.view'));
CREATE POLICY "Staff clock in attendance" ON public.staff_attendance
FOR INSERT TO authenticated
WITH CHECK (staff_user_id = (SELECT auth.uid()) AND work_date = current_date);
CREATE POLICY "Staff clock out own attendance" ON public.staff_attendance
FOR UPDATE TO authenticated
USING (staff_user_id = (SELECT auth.uid()) AND clock_out IS NULL)
WITH CHECK (staff_user_id = (SELECT auth.uid()));
CREATE POLICY "HR manage attendance" ON public.staff_attendance
FOR ALL TO authenticated
USING (public.has_admin_permission('hr.manage'))
WITH CHECK (public.has_admin_permission('hr.manage'));

CREATE POLICY "Staff and HR read leave requests" ON public.staff_leave_requests
FOR SELECT TO authenticated
USING (staff_user_id = (SELECT auth.uid()) OR public.has_admin_permission('hr.view'));
CREATE POLICY "Staff submit own leave requests" ON public.staff_leave_requests
FOR INSERT TO authenticated
WITH CHECK (staff_user_id = (SELECT auth.uid()) AND status = 'pending');
CREATE POLICY "Staff cancel pending leave requests" ON public.staff_leave_requests
FOR UPDATE TO authenticated
USING (staff_user_id = (SELECT auth.uid()) AND status = 'pending')
WITH CHECK (staff_user_id = (SELECT auth.uid()) AND status = 'cancelled');
CREATE POLICY "HR manage leave requests" ON public.staff_leave_requests
FOR ALL TO authenticated
USING (public.has_admin_permission('hr.manage'))
WITH CHECK (public.has_admin_permission('hr.manage'));

CREATE POLICY "Staff and HR read performance reviews" ON public.staff_performance_reviews
FOR SELECT TO authenticated
USING (staff_user_id = (SELECT auth.uid()) OR public.has_admin_permission('hr.view'));
CREATE POLICY "HR manage performance reviews" ON public.staff_performance_reviews
FOR ALL TO authenticated
USING (public.has_admin_permission('hr.manage'))
WITH CHECK (public.has_admin_permission('hr.manage'));

CREATE OR REPLACE FUNCTION public.enforce_staff_attendance_clock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
     OR public.has_admin_permission('hr.manage') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.staff_user_id := (SELECT auth.uid());
    NEW.work_date := current_date;
    NEW.clock_in := now();
    NEW.clock_out := NULL;
    NEW.status := 'present';
    RETURN NEW;
  END IF;
  IF NEW.staff_user_id <> OLD.staff_user_id
     OR NEW.work_date <> OLD.work_date
     OR NEW.clock_in <> OLD.clock_in
     OR NEW.note <> OLD.note
     OR OLD.clock_out IS NOT NULL
     OR NEW.clock_out IS NULL THEN
    RAISE EXCEPTION 'Employees may only clock out their own open attendance record';
  END IF;
  NEW.clock_out := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_staff_attendance_clock ON public.staff_attendance;
CREATE TRIGGER enforce_staff_attendance_clock
BEFORE INSERT OR UPDATE ON public.staff_attendance
FOR EACH ROW EXECUTE FUNCTION public.enforce_staff_attendance_clock();

CREATE OR REPLACE FUNCTION public.staff_clock_in()
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE new_id uuid;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  INSERT INTO public.staff_attendance(staff_user_id, work_date, clock_in)
  VALUES ((SELECT auth.uid()), current_date, now())
  RETURNING id INTO new_id;
  RETURN new_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.staff_clock_out()
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  UPDATE public.staff_attendance
  SET clock_out = now()
  WHERE staff_user_id = (SELECT auth.uid())
    AND work_date = current_date
    AND clock_out IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'No open attendance record for today'; END IF;
  RETURN true;
END;
$$;

GRANT SELECT, INSERT, UPDATE ON public.staff_attendance TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.staff_leave_requests TO authenticated;
GRANT SELECT ON public.staff_shifts, public.staff_performance_reviews TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.staff_shifts, public.staff_performance_reviews TO authenticated;
GRANT EXECUTE ON FUNCTION public.staff_clock_in() TO authenticated;
GRANT EXECUTE ON FUNCTION public.staff_clock_out() TO authenticated;
REVOKE ALL ON FUNCTION public.staff_clock_in() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.staff_clock_out() FROM PUBLIC, anon;
NOTIFY pgrst, 'reload schema';
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261206181000_staff_operations_hrm.sql';
END $outer$;

-- ===== 20261206182000_add_hr_employee_permissions.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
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
    'support.manage','sms.view','disputes.manage','audit.view','hr.view','hr.manage'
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
  SELECT max_active_staff INTO seat_limit FROM public.admin_workspace_settings WHERE id = true FOR UPDATE;
  IF seat_limit IS NULL THEN seat_limit := 10; END IF;
  IF p_active THEN
    SELECT count(*) INTO active_seats FROM public.admin_staff_access
    WHERE active = true AND (expires_at IS NULL OR expires_at > now()) AND user_id <> p_user_id;
    IF active_seats >= seat_limit THEN
      RAISE EXCEPTION 'Maximum active employee seat limit (%) reached', seat_limit;
    END IF;
  END IF;
  INSERT INTO public.admin_staff_access(user_id, permission_keys, active, expires_at, notes, created_by)
  VALUES (p_user_id, p_permission_keys, p_active, p_expires_at, coalesce(p_notes, ''), actor)
  ON CONFLICT (user_id) DO UPDATE SET
    permission_keys = EXCLUDED.permission_keys,
    active = EXCLUDED.active,
    expires_at = EXCLUDED.expires_at,
    notes = EXCLUDED.notes
  RETURNING id INTO target_id;
  RETURN target_id;
END;
$$;
REVOKE ALL ON FUNCTION public.grant_admin_staff_access(uuid,text[],boolean,timestamptz,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.grant_admin_staff_access(uuid,text[],boolean,timestamptz,text) TO authenticated;
NOTIFY pgrst, 'reload schema';
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261206182000_add_hr_employee_permissions.sql';
END $outer$;

-- ===== 20261206183000_harden_hr_profile_and_attendance_access.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
-- HR managers can see only the profiles of accounts explicitly added to MiniPort staff access.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE OR REPLACE FUNCTION public.has_admin_permission(_permission text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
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
        AND (
          _permission = ANY(a.permission_keys)
          OR (_permission = 'hr.view' AND 'hr.manage' = ANY(a.permission_keys))
        )
    )
  END;
$$;

CREATE OR REPLACE FUNCTION private.can_view_staff_profile(_profile_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN false; END IF;
  IF NOT public.has_admin_permission('hr.view') THEN RETURN false; END IF;
  RETURN EXISTS (
    SELECT 1
    FROM public.admin_staff_access a
    WHERE a.user_id = _profile_id
      AND a.active = true
      AND (a.expires_at IS NULL OR a.expires_at > now())
  );
END;
$$;
REVOKE ALL ON FUNCTION private.can_view_staff_profile(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.can_view_staff_profile(uuid) TO authenticated;

DROP POLICY IF EXISTS "HR managers read active employee profiles" ON public.profiles;
CREATE POLICY "HR managers read active employee profiles"
ON public.profiles FOR SELECT TO authenticated
USING (private.can_view_staff_profile(id));

CREATE OR REPLACE FUNCTION public.enforce_staff_attendance_clock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
     OR public.has_admin_permission('hr.manage') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.staff_user_id := (SELECT auth.uid());
    NEW.work_date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
    NEW.clock_in := now();
    NEW.clock_out := NULL;
    NEW.status := 'present';
    NEW.note := '';
    RETURN NEW;
  END IF;
  IF NEW.staff_user_id <> OLD.staff_user_id
     OR NEW.work_date <> OLD.work_date
     OR NEW.clock_in <> OLD.clock_in
     OR NEW.note <> OLD.note
     OR NEW.status <> OLD.status
     OR OLD.clock_out IS NOT NULL
     OR NEW.clock_out IS NULL THEN
    RAISE EXCEPTION 'Employees may only clock out their own open attendance record';
  END IF;
  NEW.clock_out := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.staff_clock_in()
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE new_id uuid;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  INSERT INTO public.staff_attendance(staff_user_id, work_date, clock_in)
  VALUES ((SELECT auth.uid()), (now() AT TIME ZONE 'Asia/Kolkata')::date, now())
  RETURNING id INTO new_id;
  RETURN new_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.staff_clock_out()
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  UPDATE public.staff_attendance
  SET clock_out = now()
  WHERE staff_user_id = (SELECT auth.uid())
    AND work_date = (now() AT TIME ZONE 'Asia/Kolkata')::date
    AND clock_out IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'No open attendance record for today'; END IF;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_staff_leave_request_access()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
     OR public.has_admin_permission('hr.manage') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.staff_user_id := (SELECT auth.uid());
    NEW.status := 'pending';
    NEW.reviewed_by := NULL;
    NEW.reviewed_at := NULL;
    NEW.reviewer_note := '';
    RETURN NEW;
  END IF;
  IF NEW.staff_user_id <> OLD.staff_user_id
     OR NEW.leave_type <> OLD.leave_type
     OR NEW.start_date <> OLD.start_date
     OR NEW.end_date <> OLD.end_date
     OR NEW.reason <> OLD.reason
     OR OLD.status <> 'pending'
     OR NEW.status <> 'cancelled'
     OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
     OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
     OR NEW.reviewer_note <> OLD.reviewer_note THEN
    RAISE EXCEPTION 'Employees may only cancel their own pending leave request';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS enforce_staff_leave_request_access ON public.staff_leave_requests;
CREATE TRIGGER enforce_staff_leave_request_access
BEFORE INSERT OR UPDATE ON public.staff_leave_requests
FOR EACH ROW EXECUTE FUNCTION public.enforce_staff_leave_request_access();

NOTIFY pgrst, 'reload schema';
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261206183000_harden_hr_profile_and_attendance_access.sql';
END $outer$;

-- ===== 20261206183000_support_consent_billing_settings.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
-- MiniPort human support inbox, callback requests and published grievance contacts.
-- Review-only migration: do not apply until the target database is verified and staging tests pass.

create table if not exists public.support_contact_settings (
  id boolean primary key default true check (id is true),
  customer_support_name text,
  customer_support_email text,
  customer_support_phone text,
  grievance_officer_name text,
  grievance_officer_designation text,
  grievance_officer_email text,
  grievance_officer_phone text,
  is_published boolean not null default false,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  constraint support_contact_lengths check (
    (customer_support_name is null or char_length(btrim(customer_support_name)) <= 120)
    and (customer_support_email is null or char_length(btrim(customer_support_email)) <= 254)
    and (customer_support_phone is null or char_length(btrim(customer_support_phone)) between 7 and 24)
    and (grievance_officer_name is null or char_length(btrim(grievance_officer_name)) <= 120)
    and (grievance_officer_designation is null or char_length(btrim(grievance_officer_designation)) <= 120)
    and (grievance_officer_email is null or char_length(btrim(grievance_officer_email)) <= 254)
    and (grievance_officer_phone is null or char_length(btrim(grievance_officer_phone)) between 7 and 24)
  )
);
--> statement-breakpoint
alter table public.support_contact_settings enable row level security;
--> statement-breakpoint
revoke all on public.support_contact_settings from anon, authenticated;
--> statement-breakpoint
grant select on public.support_contact_settings to anon, authenticated;
--> statement-breakpoint
grant insert, update on public.support_contact_settings to authenticated;
--> statement-breakpoint
drop policy if exists "published support contacts are readable" on public.support_contact_settings;
--> statement-breakpoint
create policy "published support contacts are readable"
  on public.support_contact_settings for select
  using (
    is_published is true
    or public.has_role((select auth.uid()), 'admin'::public.app_role)
  );
--> statement-breakpoint
drop policy if exists "admins insert support contacts" on public.support_contact_settings;
--> statement-breakpoint
create policy "admins insert support contacts"
  on public.support_contact_settings for insert to authenticated
  with check (
    public.has_role((select auth.uid()), 'admin'::public.app_role)
    and updated_by = (select auth.uid())
  );
--> statement-breakpoint
drop policy if exists "admins update support contacts" on public.support_contact_settings;
--> statement-breakpoint
create policy "admins update support contacts"
  on public.support_contact_settings for update to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role))
  with check (
    public.has_role((select auth.uid()), 'admin'::public.app_role)
    and updated_by = (select auth.uid())
  );
--> statement-breakpoint
create table if not exists public.support_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  user_role text not null check (user_role in ('customer', 'driver')),
  subject text not null default 'Support request'
    check (char_length(btrim(subject)) between 1 and 160),
  status text not null default 'new'
    check (status in ('new', 'in_progress', 'called_back', 'resolved')),
  assigned_admin_id uuid references auth.users(id),
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
--> statement-breakpoint
create index if not exists support_conversations_user_role_updated_idx
  on public.support_conversations(user_id, user_role, updated_at desc);
--> statement-breakpoint
create index if not exists support_conversations_status_last_message_idx
  on public.support_conversations(status, last_message_at desc);
--> statement-breakpoint
alter table public.support_conversations enable row level security;
--> statement-breakpoint
revoke all on public.support_conversations from anon, authenticated;
--> statement-breakpoint
grant select, insert, update on public.support_conversations to authenticated;
--> statement-breakpoint
drop policy if exists "users and admins read support conversations" on public.support_conversations;
--> statement-breakpoint
create policy "users and admins read support conversations"
  on public.support_conversations for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.has_role((select auth.uid()), 'admin'::public.app_role)
  );
--> statement-breakpoint
drop policy if exists "users create own support conversations" on public.support_conversations;
--> statement-breakpoint
create policy "users create own support conversations"
  on public.support_conversations for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and user_role in ('customer', 'driver')
    and public.has_role((select auth.uid()), user_role::public.app_role)
    and status = 'new'
  );
--> statement-breakpoint
drop policy if exists "admins update support conversations" on public.support_conversations;
--> statement-breakpoint
create policy "admins update support conversations"
  on public.support_conversations for update to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role))
  with check (public.has_role((select auth.uid()), 'admin'::public.app_role));
--> statement-breakpoint
create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.support_conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  sender_role text not null check (sender_role in ('customer', 'driver', 'admin')),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
--> statement-breakpoint
create index if not exists support_messages_conversation_created_idx
  on public.support_messages(conversation_id, created_at);
--> statement-breakpoint
alter table public.support_messages enable row level security;
--> statement-breakpoint
revoke all on public.support_messages from anon, authenticated;
--> statement-breakpoint
grant select, insert on public.support_messages to authenticated;
--> statement-breakpoint
drop policy if exists "conversation participants read support messages" on public.support_messages;
--> statement-breakpoint
create policy "conversation participants read support messages"
  on public.support_messages for select to authenticated
  using (
    exists (
      select 1
      from public.support_conversations c
      where c.id = support_messages.conversation_id
        and (
          c.user_id = (select auth.uid())
          or public.has_role((select auth.uid()), 'admin'::public.app_role)
        )
    )
  );
--> statement-breakpoint
drop policy if exists "conversation participants send support messages" on public.support_messages;
--> statement-breakpoint
create policy "conversation participants send support messages"
  on public.support_messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and (
      (
        sender_role in ('customer', 'driver')
        and public.has_role((select auth.uid()), sender_role::public.app_role)
        and exists (
          select 1
          from public.support_conversations c
          where c.id = support_messages.conversation_id
            and c.user_id = (select auth.uid())
            and c.user_role = sender_role
        )
      )
      or (
        sender_role = 'admin'
        and public.has_role((select auth.uid()), 'admin'::public.app_role)
        and exists (
          select 1
          from public.support_conversations c
          where c.id = support_messages.conversation_id
        )
      )
    )
  );
--> statement-breakpoint
create table if not exists public.support_callback_requests (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.support_conversations(id) on delete cascade,
  requester_id uuid not null references auth.users(id) on delete cascade,
  phone_number text not null check (phone_number ~ '^[6-9][0-9]{9}$'),
  issue_summary text not null check (char_length(btrim(issue_summary)) between 1 and 1000),
  status text not null default 'new'
    check (status in ('new', 'in_progress', 'called_back', 'resolved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
--> statement-breakpoint
create index if not exists support_callback_requests_status_created_idx
  on public.support_callback_requests(status, created_at desc);
--> statement-breakpoint
create index if not exists support_callback_requests_requester_created_idx
  on public.support_callback_requests(requester_id, created_at desc);
--> statement-breakpoint
alter table public.support_callback_requests enable row level security;
--> statement-breakpoint
revoke all on public.support_callback_requests from anon, authenticated;
--> statement-breakpoint
grant select, insert, update on public.support_callback_requests to authenticated;
--> statement-breakpoint
drop policy if exists "requester and admins read callback requests" on public.support_callback_requests;
--> statement-breakpoint
create policy "requester and admins read callback requests"
  on public.support_callback_requests for select to authenticated
  using (
    requester_id = (select auth.uid())
    or public.has_role((select auth.uid()), 'admin'::public.app_role)
  );
--> statement-breakpoint
drop policy if exists "users create own callback requests" on public.support_callback_requests;
--> statement-breakpoint
create policy "users create own callback requests"
  on public.support_callback_requests for insert to authenticated
  with check (
    requester_id = (select auth.uid())
    and status = 'new'
    and exists (
      select 1
      from public.support_conversations c
      where c.id = support_callback_requests.conversation_id
        and c.user_id = (select auth.uid())
        and public.has_role((select auth.uid()), c.user_role::public.app_role)
    )
  );
--> statement-breakpoint
drop policy if exists "admins update callback requests" on public.support_callback_requests;
--> statement-breakpoint
create policy "admins update callback requests"
  on public.support_callback_requests for update to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role))
  with check (public.has_role((select auth.uid()), 'admin'::public.app_role));
--> statement-breakpoint
create or replace function public.guard_support_message_identity()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.sender_id is distinct from (select auth.uid()) then
    raise exception 'Invalid support message sender';
  end if;

  if new.sender_role = 'admin' then
    if not public.has_role((select auth.uid()), 'admin'::public.app_role) then
      raise exception 'Admin role required';
    end if;
  elsif new.sender_role in ('customer', 'driver') then
    if not public.has_role((select auth.uid()), new.sender_role::public.app_role)
       or not exists (
         select 1
         from public.support_conversations c
         where c.id = new.conversation_id
           and c.user_id = (select auth.uid())
           and c.user_role = new.sender_role
       ) then
      raise exception 'Conversation participant required';
    end if;
  else
    raise exception 'Invalid support sender role';
  end if;

  return new;
end;
$$;
--> statement-breakpoint
revoke all on function public.guard_support_message_identity() from public, anon;
--> statement-breakpoint
drop trigger if exists support_message_identity_guard on public.support_messages;
--> statement-breakpoint
create trigger support_message_identity_guard
  before insert on public.support_messages
  for each row execute function public.guard_support_message_identity();
--> statement-breakpoint
create or replace function public.touch_support_conversation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.support_conversations
  set last_message_at = new.created_at, updated_at = now()
  where id = new.conversation_id;
  return new;
end;
$$;
--> statement-breakpoint
revoke all on function public.touch_support_conversation() from public, anon, authenticated;
--> statement-breakpoint
drop trigger if exists support_message_touch_conversation on public.support_messages;
--> statement-breakpoint
create trigger support_message_touch_conversation
  after insert on public.support_messages
  for each row execute function public.touch_support_conversation();
--> statement-breakpoint
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'support_conversations'
    ) then
      execute 'alter publication supabase_realtime add table public.support_conversations';
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'support_messages'
    ) then
      execute 'alter publication supabase_realtime add table public.support_messages';
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'support_callback_requests'
    ) then
      execute 'alter publication supabase_realtime add table public.support_callback_requests';
    end if;
  end if;
end;
$$;


-- Consent storage: isolated from the older account-deletion migration so no
-- booking/payment foreign keys or account deletion functions are modified.
CREATE TABLE IF NOT EXISTS public.user_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  terms_version text NOT NULL,
  privacy_version text NOT NULL,
  source text NOT NULL DEFAULT 'signup'
    CHECK (source IN ('signup', 'reconsent', 'account')),
  accepted_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, terms_version, privacy_version)
);
ALTER TABLE public.user_consents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_consents FROM anon;
GRANT SELECT, INSERT ON public.user_consents TO authenticated;
DROP POLICY IF EXISTS user_consents_own_select ON public.user_consents;
CREATE POLICY user_consents_own_select ON public.user_consents
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS user_consents_own_insert ON public.user_consents;
CREATE POLICY user_consents_own_insert ON public.user_consents
  FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS user_consents_admin_select ON public.user_consents;
CREATE POLICY user_consents_admin_select ON public.user_consents
  FOR SELECT TO authenticated USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.record_consent(
  _terms_version text, _privacy_version text, _source text DEFAULT 'signup'
) RETURNS public.user_consents
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE accepted public.user_consents;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF coalesce(trim(_terms_version), '') = '' OR coalesce(trim(_privacy_version), '') = '' THEN
    RAISE EXCEPTION 'Policy version is required';
  END IF;
  IF _source NOT IN ('signup', 'reconsent', 'account') THEN
    RAISE EXCEPTION 'Invalid consent source';
  END IF;
  INSERT INTO public.user_consents (user_id, terms_version, privacy_version, source)
  VALUES (auth.uid(), trim(_terms_version), trim(_privacy_version), _source)
  ON CONFLICT (user_id, terms_version, privacy_version)
  DO UPDATE SET user_id = public.user_consents.user_id
  RETURNING * INTO accepted;
  RETURN accepted;
END $$;
REVOKE ALL ON FUNCTION public.record_consent(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_consent(text, text, text) TO authenticated;

-- Admin-controlled receipt/tax-invoice mode and owner-supplied business profile.
-- Defaults to payment receipt only; tax invoices require complete verified details.
CREATE TABLE IF NOT EXISTS public.business_billing_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id IS TRUE),
  document_mode text NOT NULL DEFAULT 'receipt_only'
    CHECK (document_mode IN ('receipt_only', 'tax_invoice')),
  legal_name text,
  gstin text,
  registered_address text,
  state_code text,
  sac text,
  rate_percent numeric(5,2),
  invoice_prefix text,
  bank_name text,
  bank_account_number text,
  bank_ifsc text,
  tax_profile_verified boolean NOT NULL DEFAULT false,
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT business_billing_lengths CHECK (
    (legal_name IS NULL OR char_length(btrim(legal_name)) <= 200)
    AND (gstin IS NULL OR char_length(btrim(gstin)) <= 15)
    AND (registered_address IS NULL OR char_length(btrim(registered_address)) <= 500)
    AND (state_code IS NULL OR char_length(btrim(state_code)) = 2)
    AND (sac IS NULL OR char_length(btrim(sac)) = 6)
    AND (rate_percent IS NULL OR rate_percent > 0 AND rate_percent <= 28)
    AND (invoice_prefix IS NULL OR char_length(btrim(invoice_prefix)) <= 12)
    AND (bank_name IS NULL OR char_length(btrim(bank_name)) <= 120)
    AND (bank_account_number IS NULL OR bank_account_number ~ '^[0-9]{8,18}$')
    AND (bank_ifsc IS NULL OR bank_ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$')
  ),
  CONSTRAINT tax_invoice_requires_verified_profile CHECK (
    document_mode <> 'tax_invoice' OR (
      tax_profile_verified IS TRUE
      AND nullif(btrim(legal_name), '') IS NOT NULL
      AND gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9][A-Z0-9][A-Z0-9]$'
      AND substring(gstin from 1 for 2) = state_code
      AND nullif(btrim(registered_address), '') IS NOT NULL
      AND state_code ~ '^[0-9]{2}$'
      AND sac ~ '^[0-9]{6}$'
      AND rate_percent > 0 AND rate_percent <= 28
      AND nullif(btrim(invoice_prefix), '') IS NOT NULL
    )
  )
);
ALTER TABLE public.business_billing_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.business_billing_settings FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.business_billing_settings TO authenticated;
DROP POLICY IF EXISTS admins_manage_business_billing_settings ON public.business_billing_settings;
CREATE POLICY admins_manage_business_billing_settings ON public.business_billing_settings
  FOR ALL TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261206183000_support_consent_billing_settings.sql';
END $outer$;

-- ===== 20261206184000_consolidate_staff_rls_policies.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
-- Consolidate permissive policies while preserving staff self-service and HR controls.
DROP POLICY IF EXISTS "HR managers read active employee profiles" ON public.profiles;
DROP POLICY IF EXISTS "Allow users to read own profile" ON public.profiles;
CREATE POLICY "Users and HR read permitted profiles"
ON public.profiles FOR SELECT TO authenticated
USING ((SELECT auth.uid()) = id OR private.can_view_staff_profile(id));

DROP POLICY IF EXISTS "HR manage shifts" ON public.staff_shifts;
DROP POLICY IF EXISTS "Staff and HR read assigned shifts" ON public.staff_shifts;
CREATE POLICY "Staff and HR read assigned shifts"
ON public.staff_shifts FOR SELECT TO authenticated
USING (staff_user_id = (SELECT auth.uid()) OR public.has_admin_permission('hr.view'));
CREATE POLICY "HR insert shifts"
ON public.staff_shifts FOR INSERT TO authenticated
WITH CHECK (public.has_admin_permission('hr.manage'));
CREATE POLICY "HR update shifts"
ON public.staff_shifts FOR UPDATE TO authenticated
USING (public.has_admin_permission('hr.manage'))
WITH CHECK (public.has_admin_permission('hr.manage'));
CREATE POLICY "HR delete shifts"
ON public.staff_shifts FOR DELETE TO authenticated
USING (public.has_admin_permission('hr.manage'));

DROP POLICY IF EXISTS "HR manage attendance" ON public.staff_attendance;
DROP POLICY IF EXISTS "Staff and HR read attendance" ON public.staff_attendance;
DROP POLICY IF EXISTS "Staff clock in attendance" ON public.staff_attendance;
DROP POLICY IF EXISTS "Staff clock out own attendance" ON public.staff_attendance;
CREATE POLICY "Staff and HR read attendance"
ON public.staff_attendance FOR SELECT TO authenticated
USING (staff_user_id = (SELECT auth.uid()) OR public.has_admin_permission('hr.view'));
CREATE POLICY "Staff or HR insert attendance"
ON public.staff_attendance FOR INSERT TO authenticated
WITH CHECK (
  public.has_admin_permission('hr.manage')
  OR (staff_user_id = (SELECT auth.uid()) AND work_date = (now() AT TIME ZONE 'Asia/Kolkata')::date)
);
CREATE POLICY "Staff clock out or HR update attendance"
ON public.staff_attendance FOR UPDATE TO authenticated
USING (
  public.has_admin_permission('hr.manage')
  OR (staff_user_id = (SELECT auth.uid()) AND clock_out IS NULL)
)
WITH CHECK (
  public.has_admin_permission('hr.manage')
  OR staff_user_id = (SELECT auth.uid())
);
CREATE POLICY "HR delete attendance"
ON public.staff_attendance FOR DELETE TO authenticated
USING (public.has_admin_permission('hr.manage'));

DROP POLICY IF EXISTS "HR manage leave requests" ON public.staff_leave_requests;
DROP POLICY IF EXISTS "Staff and HR read leave requests" ON public.staff_leave_requests;
DROP POLICY IF EXISTS "Staff submit own leave requests" ON public.staff_leave_requests;
DROP POLICY IF EXISTS "Staff cancel pending leave requests" ON public.staff_leave_requests;
CREATE POLICY "Staff and HR read leave requests"
ON public.staff_leave_requests FOR SELECT TO authenticated
USING (staff_user_id = (SELECT auth.uid()) OR public.has_admin_permission('hr.view'));
CREATE POLICY "Staff or HR insert leave requests"
ON public.staff_leave_requests FOR INSERT TO authenticated
WITH CHECK (
  public.has_admin_permission('hr.manage')
  OR (staff_user_id = (SELECT auth.uid()) AND status = 'pending')
);
CREATE POLICY "Staff cancel or HR update leave requests"
ON public.staff_leave_requests FOR UPDATE TO authenticated
USING (
  public.has_admin_permission('hr.manage')
  OR (staff_user_id = (SELECT auth.uid()) AND status = 'pending')
)
WITH CHECK (
  public.has_admin_permission('hr.manage')
  OR (staff_user_id = (SELECT auth.uid()) AND status = 'cancelled')
);
CREATE POLICY "HR delete leave requests"
ON public.staff_leave_requests FOR DELETE TO authenticated
USING (public.has_admin_permission('hr.manage'));

DROP POLICY IF EXISTS "HR manage performance reviews" ON public.staff_performance_reviews;
DROP POLICY IF EXISTS "Staff and HR read performance reviews" ON public.staff_performance_reviews;
CREATE POLICY "Staff and HR read performance reviews"
ON public.staff_performance_reviews FOR SELECT TO authenticated
USING (staff_user_id = (SELECT auth.uid()) OR public.has_admin_permission('hr.view'));
CREATE POLICY "HR insert performance reviews"
ON public.staff_performance_reviews FOR INSERT TO authenticated
WITH CHECK (public.has_admin_permission('hr.manage'));
CREATE POLICY "HR update performance reviews"
ON public.staff_performance_reviews FOR UPDATE TO authenticated
USING (public.has_admin_permission('hr.manage'))
WITH CHECK (public.has_admin_permission('hr.manage'));
CREATE POLICY "HR delete performance reviews"
ON public.staff_performance_reviews FOR DELETE TO authenticated
USING (public.has_admin_permission('hr.manage'));
NOTIFY pgrst, 'reload schema';
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261206184000_consolidate_staff_rls_policies.sql';
END $outer$;

-- ===== 20261206184500_public_verified_tax_profile.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
CREATE OR REPLACE FUNCTION public.get_public_tax_profile()
RETURNS TABLE (
  document_mode text,
  legal_name text,
  gstin text,
  registered_address text,
  state_code text,
  sac text,
  rate_percent numeric,
  invoice_prefix text,
  tax_profile_verified boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT s.document_mode, s.legal_name, s.gstin, s.registered_address,
         s.state_code, s.sac, s.rate_percent, s.invoice_prefix, s.tax_profile_verified
  FROM public.business_billing_settings s
  WHERE s.id IS TRUE
    AND s.document_mode = 'tax_invoice'
    AND s.tax_profile_verified IS TRUE
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.get_public_tax_profile() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_public_tax_profile() TO authenticated;
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261206184500_public_verified_tax_profile.sql';
END $outer$;

-- ===== 20261206190000_combine_consent_select_policy.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
DROP POLICY IF EXISTS user_consents_admin_select ON public.user_consents;
DROP POLICY IF EXISTS user_consents_own_select ON public.user_consents;
CREATE POLICY user_consents_select_own_or_admin ON public.user_consents
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
  );
NOTIFY pgrst, 'reload schema';
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261206190000_combine_consent_select_policy.sql';
END $outer$;

-- ===== 20261209210600_admin_only_staff_access_records.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
-- Admin workspace access records are privileged admin data.
-- Staff may use explicitly delegated operational modules, but cannot read
-- the underlying owner-controlled access-control table.
DROP POLICY IF EXISTS "Admins manage staff access rows" ON public.admin_staff_access;
CREATE POLICY "Only admins read staff access rows"
ON public.admin_staff_access
FOR SELECT
TO authenticated
USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

NOTIFY pgrst, 'reload schema';
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261209210600_admin_only_staff_access_records.sql';
END $outer$;

-- ===== 20261212160000_fix_staff_permission_rls_lookup.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
-- Make employee permission checks work with admin-only RLS on the access table.
-- The helper can inspect only the caller's own grant; it accepts no target user ID.
CREATE OR REPLACE FUNCTION private.has_admin_permission_for_current_user(_permission text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $function$
  SELECT CASE
    WHEN (SELECT auth.uid()) IS NULL THEN false
    WHEN public.has_role((SELECT auth.uid()), 'admin'::public.app_role) THEN true
    ELSE EXISTS (
      SELECT 1
      FROM public.admin_staff_access AS a
      WHERE a.user_id = (SELECT auth.uid())
        AND a.active IS TRUE
        AND (a.expires_at IS NULL OR a.expires_at > now())
        AND (
          _permission = ANY(a.permission_keys)
          OR (_permission = 'hr.view' AND 'hr.manage' = ANY(a.permission_keys))
        )
    )
  END;
$function$;

REVOKE ALL ON FUNCTION private.has_admin_permission_for_current_user(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.has_admin_permission_for_current_user(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.has_admin_permission(_permission text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $function$
  SELECT private.has_admin_permission_for_current_user(_permission);
$function$;

REVOKE ALL ON FUNCTION public.has_admin_permission(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_admin_permission(text) TO authenticated;

NOTIFY pgrst, 'reload schema';
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261212160000_fix_staff_permission_rls_lookup.sql';
END $outer$;

-- ===== 20261212162115_team_permission_scoped_workspaces_and_actions.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
-- Permission-scoped employee workspaces. Views expose only fields needed by each module;
-- base customer/driver/booking tables remain protected by their existing RLS policies.
create or replace view public.team_dashboard_metrics with (security_barrier = true) as
select
  (select count(*)::integer from public.bookings) as booking_count,
  (select count(*)::integer from public.bookings where status = 'pending'::public.booking_status) as pending_bookings,
  (select count(*)::integer from public.bookings where status = 'in_progress'::public.booking_status) as active_bookings,
  (select count(*)::integer from public.user_roles where role = 'driver'::public.app_role) as driver_count,
  (select count(*)::integer from public.profiles p join public.user_roles r on r.user_id = p.id where r.role = 'driver'::public.app_role and p.is_online is true) as online_drivers
where public.has_admin_permission('dashboard.view');

create or replace view public.team_booking_overview with (security_barrier = true) as
select b.id, b.customer_id, b.driver_id, b.status::text as status,
       b.pickup_address, b.drop_address, b.vehicle_type::text as vehicle_type,
       b.distance_km, b.fare, b.service_zone, b.scheduled_for, b.created_at
from public.bookings b
where public.has_admin_permission('bookings.view') or public.has_admin_permission('bookings.manage');

create or replace view public.team_driver_directory with (security_barrier = true) as
select p.id, p.name, right(regexp_replace(coalesce(p.phone, ''), '\\D', '', 'g'), 4) as phone_last4,
       p.kyc_status::text as kyc_status, p.is_online, p.service_zone,
       dp.vehicle_type, dp.vehicle_number, p.created_at
from public.profiles p
join public.user_roles r on r.user_id = p.id and r.role = 'driver'::public.app_role
left join public.driver_profiles dp on dp.user_id = p.id
where public.has_admin_permission('drivers.view')
   or public.has_admin_permission('drivers.manage')
   or public.has_admin_permission('kyc.review');

create or replace view public.team_customer_directory with (security_barrier = true) as
select p.id, p.name, right(regexp_replace(coalesce(p.phone, ''), '\\D', '', 'g'), 4) as phone_last4,
       p.onboarding_completed, p.created_at
from public.profiles p
join public.user_roles r on r.user_id = p.id and r.role = 'customer'::public.app_role
where public.has_admin_permission('customers.view') or public.has_admin_permission('customers.manage');

create or replace view public.team_kyc_queue with (security_barrier = true) as
select k.driver_id, k.full_name, k.city, k.vehicle_id, k.vehicle_number,
       k.status::text as status, k.rejection_reason, k.submitted_at, k.reviewed_at, k.updated_at,
       (k.dl_front_url is not null) as has_dl_front,
       (k.dl_back_url is not null) as has_dl_back,
       (k.rc_url is not null) as has_rc,
       (k.id_proof_url is not null) as has_id_proof,
       (k.vehicle_photo_url is not null) as has_vehicle_photo,
       (k.insurance_url is not null) as has_insurance,
       (k.puc_url is not null) as has_puc
from public.driver_kyc k
where public.has_admin_permission('kyc.review');

create or replace view public.team_dispute_queue with (security_barrier = true) as
select i.id, i.booking_id, i.reporter_id, i.issue_type, i.created_at,
       i.resolved_at, i.resolved_by, i.resolution_note
from public.trip_issues i
where public.has_admin_permission('disputes.manage');

create or replace view public.team_sms_delivery with (security_barrier = true) as
select s.id, s.booking_id, s.recipient::text as recipient, s.event::text as event,
       s.status::text as status,
       right(regexp_replace(coalesce(s.phone, ''), '\\D', '', 'g'), 4) as phone_last4,
       left(coalesce(s.error, ''), 240) as error, s.sent_at, s.created_at
from public.sms_logs s
where public.has_admin_permission('sms.view');

create or replace view public.team_finance_daily with (security_barrier = true) as
select (b.created_at at time zone 'Asia/Kolkata')::date as business_date,
       count(*)::integer as bookings,
       count(*) filter (where b.status = 'completed'::public.booking_status)::integer as completed_bookings,
       coalesce(sum(b.fare) filter (where b.payment_status = 'paid'::public.payment_status), 0)::numeric(14,2) as paid_fare_total
from public.bookings b
where public.has_admin_permission('finance.view')
group by (b.created_at at time zone 'Asia/Kolkata')::date;

create or replace view public.team_payout_queue with (security_barrier = true) as
select w.id, w.driver_id, w.amount, w.method, w.status::text as status,
       right(coalesce(w.upi_id, ''), 4) as upi_last4, w.created_at, w.processed_at
from public.withdrawal_requests w
where public.has_admin_permission('payouts.manage') or public.has_admin_permission('finance.view');

create or replace view public.team_broadcast_history with (security_barrier = true) as
select b.id, b.audience, b.title, b.recipient_count, b.channel, b.sms_status, b.created_at
from public.broadcasts b
where public.has_admin_permission('broadcast.send');

create or replace view public.team_business_profile with (security_barrier = true) as
select b.id, b.document_mode, b.legal_name, b.gstin, b.registered_address,
       b.state_code, b.sac, b.rate_percent, b.invoice_prefix,
       b.tax_profile_verified, b.updated_at
from public.business_billing_settings b
where public.has_admin_permission('business.manage');

create or replace view public.team_vehicle_fares with (security_barrier = true) as
select v.id, v.label, v.capacity_label, v.weight_limit_kg, v.base_fare,
       v.per_km_fare, v.free_loading_minutes, v.free_unloading_minutes,
       v.overtime_rate_per_min, v.active, v.sort_order, v.updated_at
from public.vehicle_types v
where public.has_admin_permission('fares.manage');

create or replace view public.team_incentive_tiers with (security_barrier = true) as
select i.id, i.rides_required, i.bonus_amount, i.label, i.active, i.created_at
from public.driver_incentive_config i
where public.has_admin_permission('incentives.manage');

create or replace view public.team_coupon_list with (security_barrier = true) as
select c.id, c.code, c.kind::text as kind, c.value, c.min_fare, c.max_discount,
       c.max_uses, c.uses, c.active, c.expires_at, c.created_at
from public.coupons c
where public.has_admin_permission('coupons.manage');

create or replace view public.team_staff_audit with (security_barrier = true) as
select a.id, a.actor_id, a.staff_user_id, a.action, a.details, a.created_at
from public.admin_staff_access_audit a
where public.has_admin_permission('audit.view');

revoke all on public.team_dashboard_metrics, public.team_booking_overview,
  public.team_driver_directory, public.team_customer_directory, public.team_kyc_queue,
  public.team_dispute_queue, public.team_sms_delivery, public.team_finance_daily,
  public.team_payout_queue, public.team_broadcast_history, public.team_business_profile,
  public.team_vehicle_fares, public.team_incentive_tiers, public.team_coupon_list,
  public.team_staff_audit from public, anon;
grant select on public.team_dashboard_metrics, public.team_booking_overview,
  public.team_driver_directory, public.team_customer_directory, public.team_kyc_queue,
  public.team_dispute_queue, public.team_sms_delivery, public.team_finance_daily,
  public.team_payout_queue, public.team_broadcast_history, public.team_business_profile,
  public.team_vehicle_fares, public.team_incentive_tiers, public.team_coupon_list,
  public.team_staff_audit to authenticated;

create policy "Staff with coupon permission manage coupons" on public.coupons for all to authenticated
using (public.has_admin_permission('coupons.manage'))
with check (public.has_admin_permission('coupons.manage'));

create policy "Staff with fare permission manage vehicle types" on public.vehicle_types for all to authenticated
using (public.has_admin_permission('fares.manage'))
with check (public.has_admin_permission('fares.manage'));

create policy "Staff with incentive permission manage tiers" on public.driver_incentive_config for all to authenticated
using (public.has_admin_permission('incentives.manage'))
with check (public.has_admin_permission('incentives.manage'));

create or replace function public.staff_resolve_trip_issue(_issue_id uuid, _resolution_note text)
returns public.trip_issues language plpgsql security definer set search_path = ''
as $function$
declare _issue public.trip_issues; _actor uuid := auth.uid();
begin
  if _actor is null or not public.has_admin_permission('disputes.manage') then raise exception 'You do not have permission to resolve trip issues'; end if;
  if length(coalesce(btrim(_resolution_note), '')) < 2 then raise exception 'Add a resolution note'; end if;
  select * into _issue from public.trip_issues where id = _issue_id for update;
  if not found then raise exception 'Trip issue not found'; end if;
  if _issue.resolved_at is not null then return _issue; end if;
  update public.trip_issues set resolved_at = now(), resolved_by = _actor,
    resolution_note = left(btrim(_resolution_note), 500)
    where id = _issue_id returning * into _issue;
  insert into public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  values (_actor, _actor, 'trip_issue_resolved', jsonb_build_object('issue_id', _issue_id, 'resolution_note', left(btrim(_resolution_note), 500)));
  return _issue;
end; $function$;

create or replace function public.staff_assign_driver(_booking_id uuid, _driver_id uuid)
returns public.bookings language plpgsql security definer set search_path = ''
as $function$
declare _b public.bookings; _driver public.profiles; _actor uuid := auth.uid();
begin
  if _actor is null or not public.has_admin_permission('bookings.manage') then raise exception 'You do not have permission to assign drivers'; end if;
  select * into _driver from public.profiles where id = _driver_id for share;
  if not found or not public.has_role(_driver_id, 'driver'::public.app_role)
    or _driver.kyc_status <> 'approved'::public.kyc_status or _driver.is_online is not true then
    raise exception 'Driver must be online and approved to take trips';
  end if;
  if exists (select 1 from public.bookings b where b.driver_id = _driver_id
    and b.status in ('accepted'::public.booking_status, 'in_progress'::public.booking_status) and b.id <> _booking_id) then
    raise exception 'That driver is already on a trip';
  end if;
  select * into _b from public.bookings where id = _booking_id for update;
  if not found then raise exception 'Trip not found'; end if;
  if _b.status <> 'pending'::public.booking_status or _b.cancelled_at is not null then raise exception 'Trip is no longer searching for a driver'; end if;
  if _b.service_zone is distinct from _driver.service_zone then raise exception 'Driver is outside the trip service zone'; end if;
  update public.bookings set driver_id = _driver_id, status = 'accepted'::public.booking_status, updated_at = now()
    where id = _booking_id returning * into _b;
  insert into public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  values (_actor, _actor, 'booking_driver_assigned', jsonb_build_object('booking_id', _booking_id, 'driver_id', _driver_id));
  return _b;
end; $function$;

create or replace function public.staff_set_driver_online(_driver_id uuid, _is_online boolean)
returns public.profiles language plpgsql security definer set search_path = ''
as $function$
declare _actor uuid := auth.uid(); _profile public.profiles;
begin
  if _actor is null or not public.has_admin_permission('drivers.manage') then raise exception 'You do not have permission to change driver availability'; end if;
  if not public.has_role(_driver_id, 'driver'::public.app_role) then raise exception 'Driver account not found'; end if;
  update public.profiles set is_online = _is_online,
    active_mode = case when _is_online then 'driver'::public.active_mode else active_mode end,
    updated_at = now() where id = _driver_id returning * into _profile;
  insert into public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  values (_actor, _actor, 'driver_availability_changed', jsonb_build_object('driver_id', _driver_id, 'is_online', _is_online));
  return _profile;
end; $function$;

create or replace function public.staff_send_broadcast(_audience text, _title text, _body text, _idempotency_key text default null)
returns public.broadcasts language plpgsql security definer set search_path = ''
as $function$
declare _broadcast public.broadcasts; _actor uuid := auth.uid(); _count integer := 0;
  _key text := nullif(btrim(coalesce(_idempotency_key, '')), '');
begin
  if _actor is null or not public.has_admin_permission('broadcast.send') then raise exception 'You do not have permission to send broadcasts'; end if;
  if _audience not in ('customer', 'driver', 'all') then raise exception 'Choose a valid audience'; end if;
  if btrim(coalesce(_title, '')) = '' or btrim(coalesce(_body, '')) = '' then raise exception 'Title and message are both required'; end if;
  if _key is not null then select * into _broadcast from public.broadcasts where idempotency_key = _key; if found then return _broadcast; end if; end if;
  insert into public.broadcasts(audience, title, body, idempotency_key, created_by)
    values (_audience, left(btrim(_title), 120), left(btrim(_body), 1000), _key, _actor) returning * into _broadcast;
  with targets as (
    select distinct ur.user_id from public.user_roles ur
    where (_audience = 'all' and ur.role in ('customer'::public.app_role, 'driver'::public.app_role))
      or (_audience = 'customer' and ur.role = 'customer'::public.app_role)
      or (_audience = 'driver' and ur.role = 'driver'::public.app_role)
  ), inserted as (
    insert into public.notifications(user_id, broadcast_id, title, body, kind)
    select t.user_id, _broadcast.id, _broadcast.title, _broadcast.body, 'broadcast' from targets t returning 1
  ) select count(*) into _count from inserted;
  update public.broadcasts set recipient_count = _count where id = _broadcast.id returning * into _broadcast;
  insert into public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  values (_actor, _actor, 'broadcast_sent', jsonb_build_object('broadcast_id', _broadcast.id, 'audience', _audience, 'recipient_count', _count));
  return _broadcast;
end; $function$;

create or replace function public.staff_process_withdrawal(p_request_id uuid, p_status text, p_utr_number text default null, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare _actor uuid := auth.uid(); _request public.withdrawal_requests; _status public.withdrawal_status;
  _utr text := nullif(btrim(coalesce(p_utr_number, '')), ''); _reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if _actor is null or not public.has_admin_permission('payouts.manage') then raise exception 'You do not have permission to process payouts'; end if;
  if p_status not in ('approved', 'rejected') then raise exception 'Invalid payout status'; end if;
  if p_status = 'approved' then _status := 'paid'::public.withdrawal_status; if _utr is null then raise exception 'UTR / transaction reference is required'; end if;
  else _status := 'rejected'::public.withdrawal_status; if _reason is null then raise exception 'Rejection reason is required'; end if; end if;
  select * into _request from public.withdrawal_requests where id = p_request_id for update;
  if not found then raise exception 'Withdrawal request not found'; end if;
  if _request.status <> 'requested'::public.withdrawal_status then raise exception 'This withdrawal has already been processed'; end if;
  if _status = 'rejected'::public.withdrawal_status then
    insert into public.wallet_accounts(user_id, coins_balance, cash_balance) values (_request.driver_id, 0, 0) on conflict (user_id) do nothing;
    update public.wallet_accounts set cash_balance = cash_balance + _request.amount, updated_at = now() where user_id = _request.driver_id;
    insert into public.wallet_transactions(user_id, delta, reason) values (_request.driver_id, _request.amount, 'Withdrawal rejected — refund');
  end if;
  update public.withdrawal_requests set status = _status,
    utr_number = case when _status = 'paid'::public.withdrawal_status then _utr else null end,
    rejection_reason = case when _status = 'rejected'::public.withdrawal_status then _reason else null end,
    processed_at = now() where id = p_request_id returning * into _request;
  insert into public.notifications(user_id, title, body, kind)
  values (_request.driver_id,
    case when _status = 'paid'::public.withdrawal_status then 'Withdrawal approved' else 'Withdrawal rejected' end,
    case when _status = 'paid'::public.withdrawal_status
      then 'Your withdrawal of ₹' || round(_request.amount, 0)::text || ' has been approved. UTR: ' || _request.utr_number
      else 'Your withdrawal of ₹' || round(_request.amount, 0)::text || ' was rejected. ' || _request.rejection_reason || ' The amount has been returned to your wallet.' end,
    'withdrawal');
  insert into public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  values (_actor, _actor, 'payout_processed', jsonb_build_object('request_id', _request.id, 'status', _request.status, 'amount', _request.amount));
  return jsonb_build_object('success', true, 'request_id', _request.id, 'status', _request.status,
    'amount', _request.amount, 'utr_number', _request.utr_number, 'rejection_reason', _request.rejection_reason);
end; $function$;

revoke all on function public.staff_resolve_trip_issue(uuid, text) from public, anon;
revoke all on function public.staff_assign_driver(uuid, uuid) from public, anon;
revoke all on function public.staff_set_driver_online(uuid, boolean) from public, anon;
revoke all on function public.staff_send_broadcast(text, text, text, text) from public, anon;
revoke all on function public.staff_process_withdrawal(uuid, text, text, text) from public, anon;
grant execute on function public.staff_resolve_trip_issue(uuid, text) to authenticated;
grant execute on function public.staff_assign_driver(uuid, uuid) to authenticated;
grant execute on function public.staff_set_driver_online(uuid, boolean) to authenticated;
grant execute on function public.staff_send_broadcast(text, text, text, text) to authenticated;
grant execute on function public.staff_process_withdrawal(uuid, text, text, text) to authenticated;
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261212162115_team_permission_scoped_workspaces_and_actions.sql';
END $outer$;

-- ===== 20261212162431_secure_employee_kyc_and_driver_actions.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
create or replace function public.driver_kyc_protect_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null
     or public.has_role(auth.uid(), 'admin'::public.app_role)
     or public.has_admin_permission('kyc.review') then
    return new;
  end if;
  new.status := old.status;
  new.reviewed_by := old.reviewed_by;
  new.reviewed_at := old.reviewed_at;
  new.rejection_reason := old.rejection_reason;
  new.driver_id := old.driver_id;
  return new;
end;
$function$;

create or replace function public.staff_review_driver_kyc(
  _driver_id uuid, _decision public.kyc_status, _reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare _actor uuid := auth.uid(); _row public.driver_kyc;
begin
  if _actor is null or not public.has_admin_permission('kyc.review') then raise exception 'You do not have permission to review driver KYC'; end if;
  if _decision not in ('approved'::public.kyc_status, 'rejected'::public.kyc_status) then raise exception 'Decision must be approved or rejected'; end if;
  if _decision = 'rejected'::public.kyc_status and coalesce(length(btrim(_reason)), 0) < 4 then raise exception 'Add a rejection reason the applicant can act on'; end if;
  select * into _row from public.driver_kyc where driver_id = _driver_id for update;
  if not found then raise exception 'KYC application not found'; end if;
  update public.driver_kyc set status = _decision,
    rejection_reason = case when _decision = 'rejected'::public.kyc_status then left(btrim(_reason), 500) else null end,
    reviewed_at = now(), reviewed_by = _actor
  where driver_id = _driver_id returning * into _row;
  insert into public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  values (_actor, _actor, 'driver_kyc_reviewed', jsonb_build_object('driver_id', _driver_id, 'decision', _decision::text));
  return jsonb_build_object('driver_id', _row.driver_id, 'status', _row.status::text,
    'reviewed_at', _row.reviewed_at, 'rejection_reason', _row.rejection_reason);
end;
$function$;

drop function public.staff_assign_driver(uuid, uuid);
create function public.staff_assign_driver(_booking_id uuid, _driver_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare _b public.bookings; _driver public.profiles; _actor uuid := auth.uid();
begin
  if _actor is null or not public.has_admin_permission('bookings.manage') then raise exception 'You do not have permission to assign drivers'; end if;
  select * into _driver from public.profiles where id = _driver_id for share;
  if not found or not public.has_role(_driver_id, 'driver'::public.app_role)
     or _driver.kyc_status <> 'approved'::public.kyc_status or _driver.is_online is not true then
    raise exception 'Driver must be online and approved to take trips';
  end if;
  if exists (select 1 from public.bookings b where b.driver_id = _driver_id
    and b.status in ('accepted'::public.booking_status, 'in_progress'::public.booking_status) and b.id <> _booking_id) then
    raise exception 'That driver is already on a trip';
  end if;
  select * into _b from public.bookings where id = _booking_id for update;
  if not found then raise exception 'Trip not found'; end if;
  if _b.status <> 'pending'::public.booking_status or _b.cancelled_at is not null then raise exception 'Trip is no longer searching for a driver'; end if;
  if _b.service_zone is distinct from _driver.service_zone then raise exception 'Driver is outside the trip service zone'; end if;
  update public.bookings set driver_id = _driver_id, status = 'accepted'::public.booking_status, updated_at = now()
    where id = _booking_id returning * into _b;
  insert into public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  values (_actor, _actor, 'booking_driver_assigned', jsonb_build_object('booking_id', _booking_id, 'driver_id', _driver_id));
  return jsonb_build_object('booking_id', _b.id, 'driver_id', _b.driver_id, 'status', _b.status::text, 'updated_at', _b.updated_at);
end;
$function$;

create or replace function public.staff_set_driver_online(_driver_id uuid, _is_online boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare _actor uuid := auth.uid(); _profile public.profiles;
begin
  if _actor is null or not public.has_admin_permission('drivers.manage') then raise exception 'You do not have permission to change driver availability'; end if;
  if not public.has_role(_driver_id, 'driver'::public.app_role) then raise exception 'Driver account not found'; end if;
  select * into _profile from public.profiles where id = _driver_id for update;
  if _is_online and not public.is_kyc_approved(_driver_id) then raise exception 'Only KYC-approved drivers can be marked online'; end if;
  update public.profiles set is_online = _is_online,
    active_mode = case when _is_online then 'driver'::public.active_mode else active_mode end,
    updated_at = now() where id = _driver_id returning * into _profile;
  insert into public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  values (_actor, _actor, 'driver_availability_changed', jsonb_build_object('driver_id', _driver_id, 'is_online', _is_online));
  return jsonb_build_object('driver_id', _profile.id, 'is_online', _profile.is_online, 'kyc_status', _profile.kyc_status::text);
end;
$function$;

revoke all on function public.staff_review_driver_kyc(uuid, public.kyc_status, text) from public, anon;
grant execute on function public.staff_review_driver_kyc(uuid, public.kyc_status, text) to authenticated;
grant execute on function public.staff_assign_driver(uuid, uuid) to authenticated;
grant execute on function public.staff_set_driver_online(uuid, boolean) to authenticated;
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261212162431_secure_employee_kyc_and_driver_actions.sql';
END $outer$;

-- ===== 20261212162502_secure_staff_kyc_storage_and_driver_actions.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
-- Allow KYC reviewers to read private driver documents and review through a scoped RPC.
create policy "Staff with KYC permission read driver submissions"
on public.driver_kyc for select to authenticated
using (public.has_admin_permission('kyc.review'));

create policy "Staff with KYC permission read KYC files"
on storage.objects for select to authenticated
using (bucket_id = 'driver-kyc' and public.has_admin_permission('kyc.review'));

create or replace view public.team_kyc_queue with (security_barrier = true) as
select k.driver_id, k.full_name, k.city, k.vehicle_id, k.vehicle_number,
       k.status::text as status, k.rejection_reason, k.submitted_at, k.reviewed_at, k.updated_at,
       (k.dl_front_url is not null) as has_dl_front,
       (k.dl_back_url is not null) as has_dl_back,
       (k.rc_url is not null) as has_rc,
       (k.id_proof_url is not null) as has_id_proof,
       (k.vehicle_photo_url is not null) as has_vehicle_photo,
       (k.insurance_url is not null) as has_insurance,
       (k.puc_url is not null) as has_puc,
       k.dl_front_url, k.dl_back_url, k.rc_url, k.id_proof_url,
       k.vehicle_photo_url, k.insurance_url, k.puc_url, k.number_plate_url
from public.driver_kyc k
where public.has_admin_permission('kyc.review');

create or replace function public.driver_kyc_protect_review()
returns trigger language plpgsql security definer set search_path = ''
as $function$
begin
  if auth.uid() is null
     or public.has_role(auth.uid(), 'admin'::public.app_role)
     or public.has_admin_permission('kyc.review') then
    return new;
  end if;
  new.status := old.status;
  new.reviewed_by := old.reviewed_by;
  new.reviewed_at := old.reviewed_at;
  new.rejection_reason := old.rejection_reason;
  new.driver_id := old.driver_id;
  return new;
end;
$function$;

create or replace function public.staff_review_driver_kyc(
  _driver_id uuid, _decision public.kyc_status, _reason text default null
)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare _actor uuid := auth.uid(); _row public.driver_kyc;
begin
  if _actor is null or not public.has_admin_permission('kyc.review') then raise exception 'You do not have permission to review driver KYC'; end if;
  if _decision not in ('approved'::public.kyc_status, 'rejected'::public.kyc_status) then raise exception 'Decision must be approved or rejected'; end if;
  if _decision = 'rejected'::public.kyc_status and coalesce(length(btrim(_reason)), 0) < 4 then raise exception 'Add a rejection reason the applicant can act on'; end if;
  select * into _row from public.driver_kyc where driver_id = _driver_id for update;
  if not found then raise exception 'KYC application not found'; end if;
  update public.driver_kyc set status = _decision,
    rejection_reason = case when _decision = 'rejected'::public.kyc_status then left(btrim(_reason), 500) else null end,
    reviewed_at = now(), reviewed_by = _actor
  where driver_id = _driver_id returning * into _row;
  insert into public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  values (_actor, _actor, 'driver_kyc_reviewed', jsonb_build_object('driver_id', _driver_id, 'decision', _decision::text));
  return jsonb_build_object('driver_id', _row.driver_id, 'status', _row.status::text,
    'reviewed_at', _row.reviewed_at, 'rejection_reason', _row.rejection_reason);
end;
$function$;

drop function public.staff_assign_driver(uuid, uuid);
create function public.staff_assign_driver(_booking_id uuid, _driver_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare _b public.bookings; _driver public.profiles; _actor uuid := auth.uid();
begin
  if _actor is null or not public.has_admin_permission('bookings.manage') then raise exception 'You do not have permission to assign drivers'; end if;
  select * into _driver from public.profiles where id = _driver_id for share;
  if not found or not public.has_role(_driver_id, 'driver'::public.app_role)
     or _driver.kyc_status <> 'approved'::public.kyc_status or _driver.is_online is not true then
    raise exception 'Driver must be online and approved to take trips';
  end if;
  if exists (select 1 from public.bookings b where b.driver_id = _driver_id
    and b.status in ('accepted'::public.booking_status, 'in_progress'::public.booking_status) and b.id <> _booking_id) then
    raise exception 'That driver is already on a trip';
  end if;
  select * into _b from public.bookings where id = _booking_id for update;
  if not found then raise exception 'Trip not found'; end if;
  if _b.status <> 'pending'::public.booking_status or _b.cancelled_at is not null then raise exception 'Trip is no longer searching for a driver'; end if;
  if _b.service_zone is distinct from _driver.service_zone then raise exception 'Driver is outside the trip service zone'; end if;
  update public.bookings set driver_id = _driver_id, status = 'accepted'::public.booking_status, updated_at = now()
    where id = _booking_id returning * into _b;
  insert into public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  values (_actor, _actor, 'booking_driver_assigned', jsonb_build_object('booking_id', _booking_id, 'driver_id', _driver_id));
  return jsonb_build_object('booking_id', _b.id, 'driver_id', _b.driver_id, 'status', _b.status::text, 'updated_at', _b.updated_at);
end;
$function$;

drop function public.staff_set_driver_online(uuid, boolean);
create function public.staff_set_driver_online(_driver_id uuid, _is_online boolean)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare _actor uuid := auth.uid(); _profile public.profiles;
begin
  if _actor is null or not public.has_admin_permission('drivers.manage') then raise exception 'You do not have permission to change driver availability'; end if;
  if not public.has_role(_driver_id, 'driver'::public.app_role) then raise exception 'Driver account not found'; end if;
  select * into _profile from public.profiles where id = _driver_id for update;
  if _is_online and not public.is_kyc_approved(_driver_id) then raise exception 'Only KYC-approved drivers can be marked online'; end if;
  update public.profiles set is_online = _is_online,
    active_mode = case when _is_online then 'driver'::public.active_mode else active_mode end,
    updated_at = now() where id = _driver_id returning * into _profile;
  insert into public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  values (_actor, _actor, 'driver_availability_changed', jsonb_build_object('driver_id', _driver_id, 'is_online', _is_online));
  return jsonb_build_object('driver_id', _profile.id, 'is_online', _profile.is_online, 'kyc_status', _profile.kyc_status::text);
end;
$function$;

revoke all on function public.staff_review_driver_kyc(uuid, public.kyc_status, text) from public, anon;
grant execute on function public.staff_review_driver_kyc(uuid, public.kyc_status, text) to authenticated;
grant execute on function public.staff_assign_driver(uuid, uuid) to authenticated;
grant execute on function public.staff_set_driver_online(uuid, boolean) to authenticated;
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261212162502_secure_staff_kyc_storage_and_driver_actions.sql';
END $outer$;

-- ===== 20261212162632_include_driver_candidates_for_booking_managers.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
create or replace view public.team_driver_directory with (security_barrier = true) as
select p.id, p.name, right(regexp_replace(coalesce(p.phone, ''), '\\D', '', 'g'), 4) as phone_last4,
       p.kyc_status::text as kyc_status, p.is_online, p.service_zone,
       dp.vehicle_type, dp.vehicle_number, p.created_at
from public.profiles p
join public.user_roles r on r.user_id = p.id and r.role = 'driver'::public.app_role
left join public.driver_profiles dp on dp.user_id = p.id
where public.has_admin_permission('drivers.view')
   or public.has_admin_permission('drivers.manage')
   or public.has_admin_permission('kyc.review')
   or public.has_admin_permission('bookings.manage');
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261212162632_include_driver_candidates_for_booking_managers.sql';
END $outer$;

-- ===== 20261212162833_replace_team_definer_views_with_permission_rpc.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
-- Replace public SECURITY DEFINER views with a single permission-checked RPC.
CREATE OR REPLACE FUNCTION public.get_team_module_data(_module text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare _result jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in is required'; end if;

  case _module
    when 'dashboard' then
      if not public.has_admin_permission('dashboard.view') then raise exception 'Not authorised for dashboard'; end if;
      select jsonb_build_object(
        'booking_count', (select count(*)::integer from public.bookings),
        'pending_bookings', (select count(*)::integer from public.bookings where status = 'pending'::public.booking_status),
        'active_bookings', (select count(*)::integer from public.bookings where status = 'in_progress'::public.booking_status),
        'driver_count', (select count(*)::integer from public.user_roles where role = 'driver'::public.app_role),
        'online_drivers', (select count(*)::integer from public.profiles p join public.user_roles r on r.user_id = p.id where r.role = 'driver'::public.app_role and p.is_online is true)
      ) into _result;

    when 'bookings' then
      if not (public.has_admin_permission('bookings.view') or public.has_admin_permission('bookings.manage')) then raise exception 'Not authorised for bookings'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc), '[]'::jsonb) into _result
      from (select b.id, b.customer_id, b.driver_id, b.status::text as status,
        b.pickup_address, b.drop_address, b.vehicle_type::text as vehicle_type,
        b.distance_km, b.fare, b.service_zone, b.scheduled_for, b.created_at
        from public.bookings b order by b.created_at desc limit 50) q;

    when 'drivers' then
      if not (public.has_admin_permission('drivers.view') or public.has_admin_permission('drivers.manage')
        or public.has_admin_permission('kyc.review') or public.has_admin_permission('bookings.manage')) then raise exception 'Not authorised for drivers'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc), '[]'::jsonb) into _result
      from (select p.id, p.name, right(regexp_replace(coalesce(p.phone, ''), '\\D', '', 'g'), 4) as phone_last4,
        p.kyc_status::text as kyc_status, p.is_online, p.service_zone,
        dp.vehicle_type, dp.vehicle_number, p.created_at
        from public.profiles p
        join public.user_roles r on r.user_id = p.id and r.role = 'driver'::public.app_role
        left join public.driver_profiles dp on dp.user_id = p.id
        order by p.created_at desc limit 100) q;

    when 'customers' then
      if not (public.has_admin_permission('customers.view') or public.has_admin_permission('customers.manage')) then raise exception 'Not authorised for customers'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc), '[]'::jsonb) into _result
      from (select p.id, p.name, right(regexp_replace(coalesce(p.phone, ''), '\\D', '', 'g'), 4) as phone_last4,
        p.onboarding_completed, p.created_at
        from public.profiles p
        join public.user_roles r on r.user_id = p.id and r.role = 'customer'::public.app_role
        order by p.created_at desc limit 100) q;

    when 'kyc' then
      if not public.has_admin_permission('kyc.review') then raise exception 'Not authorised for KYC'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.submitted_at desc), '[]'::jsonb) into _result
      from (select k.driver_id, k.full_name, k.city, k.vehicle_id, k.vehicle_number,
        k.status::text as status, k.rejection_reason, k.submitted_at, k.reviewed_at, k.updated_at,
        k.dl_front_url, k.dl_back_url, k.rc_url, k.id_proof_url, k.vehicle_photo_url,
        k.insurance_url, k.puc_url, k.number_plate_url
        from public.driver_kyc k order by k.submitted_at desc limit 100) q;

    when 'disputes' then
      if not public.has_admin_permission('disputes.manage') then raise exception 'Not authorised for disputes'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc), '[]'::jsonb) into _result
      from (select i.id, i.booking_id, i.reporter_id, i.issue_type, i.created_at,
        i.resolved_at, i.resolved_by, i.resolution_note
        from public.trip_issues i order by i.created_at desc limit 100) q;

    when 'sms' then
      if not public.has_admin_permission('sms.view') then raise exception 'Not authorised for SMS logs'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc), '[]'::jsonb) into _result
      from (select s.id, s.booking_id, s.recipient::text as recipient, s.event::text as event,
        s.status::text as status, right(regexp_replace(coalesce(s.phone, ''), '\\D', '', 'g'), 4) as phone_last4,
        left(coalesce(s.error, ''), 240) as error, s.sent_at, s.created_at
        from public.sms_logs s order by s.created_at desc limit 100) q;

    when 'finance' then
      if not public.has_admin_permission('finance.view') then raise exception 'Not authorised for finance'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.business_date desc), '[]'::jsonb) into _result
      from (select (b.created_at at time zone 'Asia/Kolkata')::date as business_date,
        count(*)::integer as bookings,
        count(*) filter (where b.status = 'completed'::public.booking_status)::integer as completed_bookings,
        coalesce(sum(b.fare) filter (where b.payment_status = 'paid'::public.payment_status), 0)::numeric(14,2) as paid_fare_total
        from public.bookings b group by (b.created_at at time zone 'Asia/Kolkata')::date
        order by (b.created_at at time zone 'Asia/Kolkata')::date desc limit 60) q;

    when 'payouts' then
      if not (public.has_admin_permission('payouts.manage') or public.has_admin_permission('finance.view')) then raise exception 'Not authorised for payouts'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc), '[]'::jsonb) into _result
      from (select w.id, w.driver_id, w.amount, w.method, w.status::text as status,
        right(coalesce(w.upi_id, ''), 4) as upi_last4, w.created_at, w.processed_at
        from public.withdrawal_requests w order by w.created_at desc limit 100) q;

    when 'broadcasts' then
      if not public.has_admin_permission('broadcast.send') then raise exception 'Not authorised for broadcasts'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc), '[]'::jsonb) into _result
      from (select b.id, b.audience, b.title, b.recipient_count, b.channel, b.sms_status, b.created_at
        from public.broadcasts b order by b.created_at desc limit 50) q;

    when 'business' then
      if not public.has_admin_permission('business.manage') then raise exception 'Not authorised for business settings'; end if;
      select to_jsonb(q) into _result from
        (select b.id, b.document_mode, b.legal_name, b.gstin, b.registered_address,
          b.state_code, b.sac, b.rate_percent, b.invoice_prefix, b.tax_profile_verified, b.updated_at
         from public.business_billing_settings b where b.id is true limit 1) q;
      _result := coalesce(_result, 'null'::jsonb);

    when 'fares' then
      if not public.has_admin_permission('fares.manage') then raise exception 'Not authorised for fare settings'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.sort_order), '[]'::jsonb) into _result
      from (select v.id, v.label, v.capacity_label, v.weight_limit_kg, v.base_fare,
        v.per_km_fare, v.free_loading_minutes, v.free_unloading_minutes,
        v.overtime_rate_per_min, v.active, v.sort_order, v.updated_at
        from public.vehicle_types v order by v.sort_order) q;

    when 'incentives' then
      if not public.has_admin_permission('incentives.manage') then raise exception 'Not authorised for incentives'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.rides_required), '[]'::jsonb) into _result
      from (select i.id, i.rides_required, i.bonus_amount, i.label, i.active, i.created_at
        from public.driver_incentive_config i order by i.rides_required) q;

    when 'coupons' then
      if not public.has_admin_permission('coupons.manage') then raise exception 'Not authorised for coupons'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc), '[]'::jsonb) into _result
      from (select c.id, c.code, c.kind::text as kind, c.value, c.min_fare, c.max_discount,
        c.max_uses, c.uses, c.active, c.expires_at, c.created_at
        from public.coupons c order by c.created_at desc) q;

    when 'audit' then
      if not public.has_admin_permission('audit.view') then raise exception 'Not authorised for audit history'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc), '[]'::jsonb) into _result
      from (select a.id, a.actor_id, a.staff_user_id, a.action, a.details, a.created_at
        from public.admin_staff_access_audit a order by a.created_at desc limit 100) q;

    else
      raise exception 'Unknown employee module';
  end case;
  return _result;
end;
$function$
;

revoke all on function public.get_team_module_data(text) from public, anon;
grant execute on function public.get_team_module_data(text) to authenticated;

drop view if exists public.team_dashboard_metrics;
drop view if exists public.team_booking_overview;
drop view if exists public.team_driver_directory;
drop view if exists public.team_customer_directory;
drop view if exists public.team_kyc_queue;
drop view if exists public.team_dispute_queue;
drop view if exists public.team_sms_delivery;
drop view if exists public.team_finance_daily;
drop view if exists public.team_payout_queue;
drop view if exists public.team_broadcast_history;
drop view if exists public.team_business_profile;
drop view if exists public.team_vehicle_fares;
drop view if exists public.team_incentive_tiers;
drop view if exists public.team_coupon_list;
drop view if exists public.team_staff_audit;
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261212162833_replace_team_definer_views_with_permission_rpc.sql';
END $outer$;

-- ===== 20261212162900_revoke_anon_employee_action_rpc_access.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
revoke all on function public.staff_assign_driver(uuid, uuid) from public, anon;
revoke all on function public.staff_set_driver_online(uuid, boolean) from public, anon;
grant execute on function public.staff_assign_driver(uuid, uuid) to authenticated;
grant execute on function public.staff_set_driver_online(uuid, boolean) to authenticated;
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261212162900_revoke_anon_employee_action_rpc_access.sql';
END $outer$;

-- ===== 20261212163101_audit_employee_config_and_manage_business_profile.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
create or replace function public.log_staff_config_change()
returns trigger language plpgsql security definer set search_path = ''
as $function$
declare _actor uuid := auth.uid(); _permission text; _old jsonb; _new jsonb; _row jsonb;
begin
  if _actor is null then if tg_op = 'DELETE' then return old; else return new; end if; end if;
  _permission := case tg_table_name
    when 'coupons' then 'coupons.manage'
    when 'vehicle_types' then 'fares.manage'
    when 'driver_incentive_config' then 'incentives.manage'
    else null end;
  if _permission is null or not public.has_admin_permission(_permission) then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;
  if tg_op = 'DELETE' then _old := to_jsonb(old); _row := _old; _new := null;
  elsif tg_op = 'INSERT' then _new := to_jsonb(new); _row := _new; _old := null;
  else _old := to_jsonb(old); _new := to_jsonb(new); _row := _new; end if;
  insert into public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  values (_actor, _actor, 'config_' || tg_table_name || '_' || lower(tg_op),
    jsonb_build_object('table', tg_table_name, 'row_id', _row->>'id', 'old', _old, 'new', _new));
  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$function$;

revoke all on function public.log_staff_config_change() from public, anon, authenticated;
drop trigger if exists staff_audit_coupon_changes on public.coupons;
create trigger staff_audit_coupon_changes after insert or update or delete on public.coupons
for each row execute function public.log_staff_config_change();
drop trigger if exists staff_audit_vehicle_fare_changes on public.vehicle_types;
create trigger staff_audit_vehicle_fare_changes after insert or update or delete on public.vehicle_types
for each row execute function public.log_staff_config_change();
drop trigger if exists staff_audit_incentive_changes on public.driver_incentive_config;
create trigger staff_audit_incentive_changes after insert or update or delete on public.driver_incentive_config
for each row execute function public.log_staff_config_change();

create or replace function public.staff_update_business_profile(
  _legal_name text, _gstin text, _registered_address text, _state_code text,
  _sac text, _rate_percent numeric, _invoice_prefix text
)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare
  _actor uuid := auth.uid();
  _gstin text := upper(btrim(coalesce(_gstin, '')));
  _row public.business_billing_settings;
begin
  if _actor is null or not public.has_admin_permission('business.manage') then raise exception 'You do not have permission to edit business settings'; end if;
  if length(btrim(coalesce(_legal_name, ''))) < 3 then raise exception 'Enter the registered legal business name'; end if;
  if length(btrim(coalesce(_registered_address, ''))) < 10 then raise exception 'Enter the complete registered address'; end if;
  if coalesce(_state_code, '') !~ '^[0-9]{2}$' then raise exception 'State code must contain two digits'; end if;
  if _gstin <> '' and _gstin !~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$' then raise exception 'Enter a valid 15-character GSTIN'; end if;
  if _sac !~ '^[0-9]{6}$' then raise exception 'SAC must contain six digits'; end if;
  if _rate_percent is null or _rate_percent < 0 or _rate_percent > 28 then raise exception 'Tax rate must be between 0 and 28 percent'; end if;
  if coalesce(_invoice_prefix, '') !~ '^[A-Za-z0-9_-]{1,12}$' then raise exception 'Invoice prefix must be 1–12 letters, numbers, underscores or hyphens'; end if;
  update public.business_billing_settings set legal_name = btrim(_legal_name), gstin = nullif(_gstin, ''),
    registered_address = btrim(_registered_address), state_code = btrim(_state_code), sac = btrim(_sac),
    rate_percent = _rate_percent, invoice_prefix = upper(btrim(_invoice_prefix)),
    tax_profile_verified = false, updated_by = _actor, updated_at = now()
    where id is true returning * into _row;
  if not found then raise exception 'Business billing profile is not configured'; end if;
  insert into public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  values (_actor, _actor, 'business_billing_profile_updated',
    jsonb_build_object('legal_name', _row.legal_name, 'gstin_changed', true, 'state_code', _row.state_code,
      'sac', _row.sac, 'rate_percent', _row.rate_percent, 'tax_profile_verified', false));
  return jsonb_build_object('success', true, 'tax_profile_verified', false, 'updated_at', _row.updated_at);
end;
$function$;
revoke all on function public.staff_update_business_profile(text,text,text,text,text,numeric,text) from public, anon;
grant execute on function public.staff_update_business_profile(text,text,text,text,text,numeric,text) to authenticated;
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261212163101_audit_employee_config_and_manage_business_profile.sql';
END $outer$;

-- ===== 20261212163110_fix_employee_business_profile_validation_variable.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
-- Use a distinct local variable name; the parameter remains _gstin.
create or replace function public.staff_update_business_profile(
  _legal_name text, _gstin text, _registered_address text, _state_code text,
  _sac text, _rate_percent numeric, _invoice_prefix text
)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare
  _actor uuid := auth.uid();
  _normalized_gstin text := upper(btrim(coalesce(_gstin, '')));
  _row public.business_billing_settings;
begin
  if _actor is null or not public.has_admin_permission('business.manage') then raise exception 'You do not have permission to edit business settings'; end if;
  if length(btrim(coalesce(_legal_name, ''))) < 3 then raise exception 'Enter the registered legal business name'; end if;
  if length(btrim(coalesce(_registered_address, ''))) < 10 then raise exception 'Enter the complete registered address'; end if;
  if coalesce(_state_code, '') !~ '^[0-9]{2}$' then raise exception 'State code must contain two digits'; end if;
  if _normalized_gstin <> '' and _normalized_gstin !~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$' then raise exception 'Enter a valid 15-character GSTIN'; end if;
  if coalesce(_sac, '') !~ '^[0-9]{6}$' then raise exception 'SAC must contain six digits'; end if;
  if _rate_percent is null or _rate_percent < 0 or _rate_percent > 28 then raise exception 'Tax rate must be between 0 and 28 percent'; end if;
  if coalesce(_invoice_prefix, '') !~ '^[A-Za-z0-9_-]{1,12}$' then raise exception 'Invoice prefix must be 1–12 letters, numbers, underscores or hyphens'; end if;
  update public.business_billing_settings set legal_name = btrim(_legal_name), gstin = nullif(_normalized_gstin, ''),
    registered_address = btrim(_registered_address), state_code = btrim(_state_code), sac = btrim(_sac),
    rate_percent = _rate_percent, invoice_prefix = upper(btrim(_invoice_prefix)),
    tax_profile_verified = false, updated_by = _actor, updated_at = now()
    where id is true returning * into _row;
  if not found then raise exception 'Business billing profile is not configured'; end if;
  insert into public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  values (_actor, _actor, 'business_billing_profile_updated',
    jsonb_build_object('legal_name', _row.legal_name, 'gstin_changed', true, 'state_code', _row.state_code,
      'sac', _row.sac, 'rate_percent', _row.rate_percent, 'tax_profile_verified', false));
  return jsonb_build_object('success', true, 'tax_profile_verified', false, 'updated_at', _row.updated_at);
end;
$function$;
revoke all on function public.staff_update_business_profile(text,text,text,text,text,numeric,text) from public, anon;
grant execute on function public.staff_update_business_profile(text,text,text,text,text,numeric,text) to authenticated;
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261212163110_fix_employee_business_profile_validation_variable.sql';
END $outer$;

-- ===== 20261212163610_require_complete_documents_for_staff_kyc_approval.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
create or replace function public.staff_review_driver_kyc(
  _driver_id uuid, _decision public.kyc_status, _reason text default null
)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare _actor uuid := auth.uid(); _row public.driver_kyc;
begin
  if _actor is null or not public.has_admin_permission('kyc.review') then raise exception 'You do not have permission to review driver KYC'; end if;
  if _decision not in ('approved'::public.kyc_status, 'rejected'::public.kyc_status) then raise exception 'Decision must be approved or rejected'; end if;
  if _decision = 'rejected'::public.kyc_status and coalesce(length(btrim(_reason)), 0) < 4 then raise exception 'Add a rejection reason the applicant can act on'; end if;
  select * into _row from public.driver_kyc where driver_id = _driver_id for update;
  if not found then raise exception 'KYC application not found'; end if;
  if _decision = 'approved'::public.kyc_status and (
    _row.dl_front_url is null or _row.dl_back_url is null or _row.rc_url is null
    or _row.id_proof_url is null or _row.vehicle_photo_url is null
  ) then raise exception 'All required identity, driving licence, RC and vehicle documents must be present before approval'; end if;
  update public.driver_kyc set status = _decision,
    rejection_reason = case when _decision = 'rejected'::public.kyc_status then left(btrim(_reason), 500) else null end,
    reviewed_at = now(), reviewed_by = _actor
  where driver_id = _driver_id returning * into _row;
  insert into public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  values (_actor, _actor, 'driver_kyc_reviewed', jsonb_build_object('driver_id', _driver_id, 'decision', _decision::text));
  return jsonb_build_object('driver_id', _row.driver_id, 'status', _row.status::text,
    'reviewed_at', _row.reviewed_at, 'rejection_reason', _row.rejection_reason);
end;
$function$;
revoke all on function public.staff_review_driver_kyc(uuid, public.kyc_status, text) from public, anon;
grant execute on function public.staff_review_driver_kyc(uuid, public.kyc_status, text) to authenticated;
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261212163610_require_complete_documents_for_staff_kyc_approval.sql';
END $outer$;

-- ===== 20261212170000_staff_directory_invitation_metadata.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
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
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261212170000_staff_directory_invitation_metadata.sql';
END $outer$;

-- ===== 20261212171000_add_staff_directory_role_key.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
ALTER TABLE public.admin_staff_directory
  ADD COLUMN IF NOT EXISTS role_key text NOT NULL DEFAULT 'custom'
  CHECK (role_key IN ('operations','support','finance','compliance','marketing','hr','viewer','custom'));

NOTIFY pgrst, 'reload schema';
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261212171000_add_staff_directory_role_key.sql';
END $outer$;

-- ===== 20261212172000_sync_staff_invitation_acceptance.sql =====
DO $outer$ BEGIN
  EXECUTE $mig_bundle$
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
$mig_bundle$;
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_function OR duplicate_column THEN
  RAISE NOTICE 'skipped (already applied): %', '20261212172000_sync_staff_invitation_acceptance.sql';
END $outer$;

NOTIFY pgrst, 'reload schema';