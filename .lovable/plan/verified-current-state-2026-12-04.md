- MiniPort launch-readiness plan: legal, GST, validation, audit

Audited at main `bd8b870` (read-only; nothing changed).

## Verified current state

- `src/lib/invoice.ts`: `GST_RATE = 0.05`, back-calculates taxable value from the total, fixed CGST 2.5% + SGST 2.5% split, hardcoded "SAC 9965", "Faridabad, Haryana", titled "Tax Invoice", number built from booking id + date (`invoiceNumber`). No supplier GSTIN, legal name or registered address.
- Used only by `src/routes/_authenticated/orders.tsx` (`downloadInvoice`, button at ~line 317).
- Live DB: `platform_settings` holds only `commission_rate`; no tax/business config table. Customer GSTINs live in `customer_gstins` / `customer_profiles.default_gstin_id`.
- `public/terms.html`, `public/privacy.html`, `public/delete-account.html` exist (static).
- `src/lib/legal.ts` `hasCurrentConsent` returns `true` on query error (fail-open); consumed by `OnboardingGate.tsx` and `LegalConsentCard.tsx`.
- `src/lib/validation.ts` has Unicode `personNameSchema` and a 10-digit mobile schema; no vehicle-number schema.
- Live DB checks: only `driver_profiles_vehicle_number_len` (4–20 chars) and `profiles_active_mode_check`. No name or phone checks (six existing phones violate strict format, found earlier). Draft limits already in `.lovable/post-pilot/input-limits.sql`, not applied.

## 1. GST: disable tax invoice, offer a safe receipt

- Replace "Tax Invoice" with a **Payment Receipt** for paid/completed bookings: show the amount paid, booking reference, date, route and payment method only. No GST rate, CGST/SGST, SAC, GSTIN or "tax invoice" wording. Footer: "This is a payment receipt, not a GST tax invoice."
- Show the customer's GSTIN on the receipt only as "Customer GSTIN (for reference)", or leave it out (owner decides).
- Keep the tax-invoice builder behind a config gate: it renders only when a verified business tax profile exists and is enabled. Until then, the code path is unreachable.
- The proposed tax profile (migration for review only) is an owner/admin-managed singleton holding:
  - legal name, GSTIN, registered address and state code
  - SAC, rate and whether GST is included in the fare
  - invoice-number prefix
  - an `enabled` flag plus `verified_by` / `verified_at`
- Proposed access on the tax profile:
  - readable by authenticated users only when `enabled`
  - writable only through an admin-only SECURITY DEFINER RPC
- Tax computation when it is enabled:
  - IGST vs CGST/SGST chosen from the supplier state vs the place of supply. The rule needs CA confirmation.
  - Invoice numbers come from a sequential per-financial-year series issued server-side and stored once per booking (proposed `booking_invoices` table, unique on booking).
  - The client never computes the number.

## 2. Owner-only GST configuration (admin)

- New admin panel section "Business & tax details". Read-only until the migration is approved. After that, it saves through the RPC with zod validation:
  - GSTIN regex plus checksum
  - state code consistent with the GSTIN
  - SAC must be digits
  - rate chosen from an allowed list the owner confirms
- Audit row per change (proposed `tax_profile_audit`).

## 3. Legal pages and consent

- Keep the static pages. Add an owner-fill checklist instead of invented content:
  - legal entity, address and grievance officer (needed for India's IT Rules)
  - refund/cancellation policy (must match the current cancellation logic text, no new promises)
  - data retention
  - processors: Lovable Cloud, maps, Razorpay, push, speech in the browser
- Privacy page analytics section: follow the visitor-analytics wording after reading publish settings and `__root.tsx` in full. Describe the hosting cookie and sign-in storage.
- Footer/auth links to `/terms.html`, `/privacy.html` and the delete-account page on the home and auth screens (check for existing ones first, add only missing ones).
- `hasCurrentConsent`: return `{ status: "granted" | "missing" | "error" }`. On error, `OnboardingGate` shows a retry state and does not mark consent as accepted. It also does not hard-block existing sessions from viewing an active trip (the trip screen remains reachable). `TERMS_VERSION` bump only when the page text changes.
- `recordConsent`: keep as is. Proposed (review only): an insert-only RLS check that `user_id = auth.uid()` (verify current policy first).

## 4. Name, mobile and vehicle validation (frontend + backend)

- Frontend: add `vehicleNumberSchema` to `validation.ts`:
  - Indian registration format (e.g. `HR51AB1234`, BH series), normalised to uppercase without spaces
  - applied in KYC, driver profile and admin create-account forms
- Reuse `personNameSchema` and the mobile schema in:
  - signup, account profile and KYC
  - admin create-account (the `adminCreateAccount` zod validator)
  - booking stop contacts
- Backend, server functions: apply the same schemas inside `.inputValidator` of the admin `*.functions.ts` and the `routing.functions.ts` contact fields.
- Backend, DB: extend `.lovable/post-pilot/input-limits.sql` with CHECK constraints added `NOT VALID`, so existing rows are kept and only new writes are checked. Covers:
  - `profiles.full_name`
  - `profiles.phone`
  - `driver_kyc` / `driver_profiles` vehicle number
- Before any `VALIDATE`, a review query lists the violating rows (including the six phones). For review only; not applied during the pilot.

## 5. Launch audit (read-only checks to run in build mode)

- **Customer:**
  - sign-up/sign-in and consent
  - booking (instant and scheduled)
  - searching/tracking and OTP display stages
  - cancel, payment, receipt, rating, rebook, chat, delete account
- **Driver:**
  - KYC gate and online toggle
  - offers (20 s exclusivity), accept, pickup/drop OTP, extra stops
  - earnings, Daily Pass, withdraw
- **Admin:**
  - `/admin/login` isolation (admin blocked on `/auth`, customer/driver blocked on `/admin`)
  - KYC review, accounts, commission, trip issues, tax profile view
- **Cross-cutting:**
  - security scan and DB linter
  - RLS grants per table
  - console/runtime logs
  - mobile 360px layout
  - typecheck, lint, `bun test tests`, build
- Known open items carried forward:
  - historical 4 Dec report: no `pg_cron`; not re-verified on the configured project on 5 Dec because that Supabase project is not accessible through the connected account
  - `apply_booking_wallet_deduction` caller-supplied id (post-pilot)
  - source-level dispatch acceptance regression: nearest-first migration omits the exclusive-offer gate, current approved-vehicle recheck, per-driver serialization and OTP stripping; correction drafted in `supabase/migrations/20261205110000_restore_dispatch_acceptance_guards.sql`, not applied
  - 8 of 14 driver vehicle fields hold plates

## Implementation sequence

1. Receipt mode in `invoice.ts` and the label change in `orders.tsx` (frontend only, no tax maths).
2. Consent fail-closed with retry (`legal.ts`, `OnboardingGate.tsx`, `LegalConsentCard.tsx`).
3. `vehicleNumberSchema` and wiring the schemas into forms and server validators.
4. Legal page links and placeholders marked "Owner to confirm" (not published).
5. Draft migrations in `.lovable/post-pilot/`: `tax-profile.sql`, extended `input-limits.sql`.
6. Admin tax-details panel, read-only.
7. Launch audit run and report, then update `roadmap.md` and `AGENTS.md`.

## Files to change

- `src/lib/invoice.ts`
- `src/routes/_authenticated/orders.tsx`
- `src/lib/legal.ts`
- `src/components/onboarding/OnboardingGate.tsx`
- `src/components/account/LegalConsentCard.tsx`
- `src/lib/validation.ts`
- `src/lib/admin.functions.ts`
- `src/lib/routing.functions.ts`
- KYC/profile form components (located during the build)
- `src/routes/auth.tsx`
- `src/routes/index.tsx`
- `src/routes/admin.tsx`
- `public/terms.html`, `public/privacy.html` (placeholders only)
- `.lovable/post-pilot/*.sql`
- `tests/validation.test.js`, new `tests/receipt.test.js`, new `tests/consent.test.js`

## Tests

- Receipt contains no GST/SAC/CGST wording and the amounts equal the booking total. The tax builder is refused when the profile is absent or disabled.
- Consent: error leads to "error" (not granted); missing version leads to "missing".
- Validation:
  - Hindi/Unicode names pass; digits and symbols fail
  - `+91 98765 43210` normalises; 9- and 11-digit numbers fail
  - `HR51AB1234` / `22BH1234AA` pass, junk fails
  - the server validators reject the same input as the forms

## Blockers / owner approvals

- Verified business identity:
  - legal name, GSTIN, registered address
  - grievance officer contact
- A CA's confirmation of:
  - SAC, GST rate and scheme (5% without ITC vs 12%, or RCM for a GTA)
  - inter/intra-state rule
  - invoice-series format
- Refund/cancellation policy text, data-retention period and the list of processors.
- Approval to apply the DB migrations after the pilot, and a cleanup decision for the existing invalid phones/vehicle fields.
- Whether the customer GSTIN appears on receipts.
- Please also include these in the Admin panel's new section before building:
- 1. Make the Business & Tax details form editable and saveable right away (instead of read-only).
- 2. Add fields to save/update Bank Account Number, Bank Name, and IFSC code.
- 3. Add a text editor in the Admin panel so I can directly write and update the Terms & Conditions anytime.
- &nbsp;

## Not touched

OTP, auth security, payments/fares, dispatch, wallet, booking lifecycle, live data, DNS, deployment.


## Implementation update on PR #16 branch — 4 December 2026

The source-only implementation is now on miniport/legal-gst-owner-admin: neutral paid receipts; owner/admin Business & Tax editor; GSTIN checksum validation; owner-only CA confirmation; owner-only bank-change requests with manual verification; draft-first legal editor and owner-only publishing; dynamic public Terms/Privacy pages; published-policy version checks with fail-closed consent retry; and shared name/mobile/vehicle validation across the relevant forms and server validators.

Both SQL files remain review-only under .lovable/post-pilot/. No live migration has been applied. The owner identity, CA review, legal wording, legacy-data cleanup and full CI/launch audit remain pending. Do not merge or deploy until checks pass and the owner approvals are complete.


## CI verification — 4 December 2026 (branch head dae6802)

- TypeScript typecheck: PASS.
- Unit tests: PASS — 78 tests, 0 failures, 168 assertions.
- ESLint: PASS — warning count remains within the workflow threshold.
- Production build: PASS.
- Dependency audit: BLOCKED — 3 existing transitive dependency advisories remain: cross-spawn (1 critical, 1 high) and ws (1 high). No dependency overrides or lockfile changes were made because this work was scoped to no package additions and the lockfile must be regenerated/tested safely.
- Live Supabase migration: NOT APPLIED.
- Authenticated customer/driver/admin UI walkthrough and read-only database security audit: NOT RUN; no dedicated test account was available in this GitHub-only session.


## Supabase project access correction — 5 December 2026

The repository's `supabase/config.toml` identifies the MiniPort project as `dpxaelivsmszrneyitoy`. The currently connected Supabase account exposes only `tecubkfkeyllqxwpbvto` and denies access to the configured project. Accordingly, the historical `no pg_cron` and dispatch-schema findings above are not re-verified current facts. Do not apply migrations or make live-schema decisions from those notes until the configured project is accessible and its current schema, logs and migration history are inspected.
