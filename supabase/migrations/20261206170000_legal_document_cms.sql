-- Admin-managed legal document CMS.
-- This migration is staged in GitHub; it is not applied to the live Supabase project by this commit.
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
