# MiniPort customer, driver and admin launch audit

Audit performed 9–10 December 2026. **Verdict: not launch-certified.** Compilation is healthy, but it is not evidence that the live workflows are ready. No live records, migrations, credentials, permissions or deployments were changed.

## Evidence and limits

- Full type check passed on 9 December. The final regression suite passed all 96 tests (222 assertions), including three new optional-backend availability tests. These are local tests, not live transactions.
- Preview harness reported `build OK` after the source fixes, most recently 10 December at 02:12:50 UTC. Contact missing-storage handling was rechecked in the browser at desktop and mobile widths and showed the unpublished-details message without overflow.
- Basic backend security scan found no issues. The dependency scan found no known vulnerabilities across 60 production dependencies. Deep security review was started on 10 December; its result is pending and is not included in this verdict.
- Initial full lint timed out after 50 minutes. After excluding the generated `.oj-cache` directory, the full rerun completed with **0 errors and 17 warnings**. The timeout was not reported as a pass.
- Browser checks at 1280px and 360px opened home, sign-in, admin sign-in and contact with no horizontal overflow; signed-out customer, driver, orders and wallet went to sign-in, and `/admin` went to `/admin/login`.
- Both legal links opened their existing, clearly labelled static drafts. The absent legal table still produces handled 404 requests. Draft readability is **not** approved publication or valid current-policy consent certification.
- A signed-in session was unavailable: the account-session tool reported no matching account. Creating a tester would write to the shared pilot backend and was not attempted. Customer booking-to-receipt, driver acceptance-to-payout, and admin review actions therefore remain **unverified end-to-end**.

## Customer

| Area                      | Result / remaining blocker                                                                                                                                                                                                                                                                                      |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sign-in and sign-up       | Password entry renders. Preview explicitly displays universal testing OTP; do not treat this as real SMS verification. Twilio Verify credentials are absent, so production phone verification/new phone sign-up cannot be certified. Never ship testing flags or enable a universal code against real accounts. |
| Consent and policies      | Existing drafts are readable, but `legal_documents` is absent. Approved owner-reviewed policies, published versions and consent against those versions remain blocked. Legal entity, address, grievance contact and reviewed refund/retention terms still require the owner.                                    |
| Booking, offers, tracking | Code was inspected; real authenticated booking, road routing, search/track, cancellation, stop OTP and chat were not exercised. Backend has the dispatch table and guarded acceptance RPC now; older notes claiming they are absent are superseded.                                                             |
| Receipts                  | Completed cash trips retain the pending-payment Trip Receipt path; paid completed trips retain Payment Receipt. Missing public tax-profile RPC must not enable GST. Real Orders download/readback remains unverified.                                                                                           |
| Payment                   | Razorpay key names are present; the webhook signing secret is absent. Payment callbacks intentionally reject when it is missing. External provider delivery and payment reconciliation are not verified.                                                                                                        |
| Human support/contact     | Four support tables are absent. Contact now reports unpublished details instead of retrying indefinitely; the in-account panel identifies missing support and disables sending/callbacks. This does not install a working human inbox or supply contact details.                                                |

## Driver

| Area                   | Result / remaining blocker                                                                                                                                                                                                                                                                                                                                                          |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| KYC and eligibility    | Read-only data shows four approved drivers with valid catalogue vehicle IDs; earlier empty/invalid-vehicle findings are no longer current. KYC approval and online actions were not exercised.                                                                                                                                                                                      |
| Dispatch               | Live acceptance checks driver role, online/KYC, ₹100 wallet minimum, active trip, zone, vehicle, passed offers, exclusive offer and booking row lock. This is source/definition inspection, not a concurrent database test. `pg_cron` is absent and there is no verified unattended expiry/offer-advancement scheduler. Two pending requests were past their expiry with no offers. |
| GPS and push           | Approved drivers had no fresh location fix; all saved locations were older than five minutes, and two had no location row. No device tokens existed. Background push and real-device tracking cannot be certified. Some approved drivers also had old active trips or balances below ₹100. No records were changed.                                                                 |
| Trip completion        | Four accepted/in-progress historical trips remain open. Pickup/drop OTP, proof upload, intermediate stops and sender/receiver calls require safe signed-in physical testing.                                                                                                                                                                                                        |
| Wallet/pass/withdrawal | No negative cash balances were found. Wallet ledger integrity, concurrent withdrawals and settlement were not tested live. Preview test recharge references an absent RPC; it is not a usable recharge path.                                                                                                                                                                        |

## Admin

| Area             | Result / remaining blocker                                                                                                                                                                                                                                     |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Access isolation | Signed-out `/admin` redirects to the dedicated login. Current guard checks server-stored admin role before rendering. Signed-in customer/driver rejection and admin login/logout were not exercised. Admin actions keep their existing server/database checks. |
| Core operations  | Accounts, KYC, commission, assignment, refunds and trip-issue actions were inspected but not executed. A paid expired trip and two completed non-cash pending-payment trips exist historically; these require owner reconciliation, not automatic repair.      |
| Staff/HR         | Access/settings/audit, attendance, leave, reviews and shifts tables are absent; grant/revoke and clock-in/out RPCs are absent. Typed clients fixed compilation only, not installation. These screens are not operational.                                      |
| Legal/billing    | Legal and billing storage and public verified-tax-profile RPC are absent. Do not publish drafts or enable tax invoices to make a screen look complete. Owner/CA review and approved post-pilot installation remain required.                                   |
| Human inbox      | Support tables are absent. No genuine message/callback workflow is available.                                                                                                                                                                                  |

## Cross-cutting findings

- All 45 live public tables had row-level security enabled. All live security-definer functions had a configured search path. The audit log table with zero policies is intentionally locked for ordinary clients and written/read through admin-checked server code; zero policies alone is not an exposure.
- Realtime publication covers bookings, profiles, roles, SMS, KYC, driver passes, booking messages and trip issues. Code also subscribes to driver locations, notifications and withdrawals which are not in that publication; immediate updates on those paths are not certified. Support realtime additionally depends on absent tables. No publication change was applied.
- Thirteen tables used by source are absent: three staff access/settings/audit tables, four HR tables, four support tables, legal documents and business billing settings. Six source-called RPCs are absent: public tax profile, staff grant/revoke, clock-in/out and preview test recharge.
- SMS/WhatsApp transport is unconfigured; Firebase and maps secret names are present, not proof of successful delivery or provider configuration.

## Narrow source fixes during this audit

- Added a shared missing-backend classifier with concrete regression tests; it does not classify access-denied or network failures as missing features.
- Contact displays unpublished details for missing storage; human support explains unavailability and blocks impossible sends/callbacks. Other failures remain failures, and user toasts do not expose raw backend errors.
- Added missing contact share metadata and excluded generated compiler cache from lint. Existing branding, booking, fare, payment, wallet, role and dispatch logic were left unchanged.

## Release gates

1. Owner explicitly ends the pilot restriction and approves isolated verification plus reviewed backend changes; no production installation is authorised by this report.
2. Configure genuine phone verification and payment callback signing; verify delivery and reconciliation without universal login codes.
3. Supply and independently review legal/contact/tax facts; approve policy publication and compliant consent/version handling. Keep tax invoices disabled until then.
4. Approve/install the missing staff/support capabilities or explicitly exclude them from release; test their permissions after installation.
5. Verify unattended offer/expiry scheduling and realtime delivery, with fresh driver GPS, adequate wallets, no blocking old trips and registered devices.
6. Reconcile historical paid/expired and non-cash pending/completed records through authorised operations.
7. Complete authenticated customer, driver and admin physical flows plus database race/RLS tests on an isolated test environment. Do not use the shared live pilot for synthetic booking or money tests.
8. Review the pending deep security result and the 17 lint warnings; compilation alone is not release approval.
