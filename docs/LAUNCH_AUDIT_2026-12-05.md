# MiniPort launch audit — 5 December 2026

**Scope:** GitHub source, Lovable project metadata and repository configuration review. No production database mutation, migration, account creation, booking, payment, GPS write, deployment or publication was performed.

## Critical access qualification

The MiniPort Lovable project is `e45d5501-b34b-49ce-866f-d49d7e5639f6`. Its checked-in `supabase/config.toml` identifies the configured Supabase project as `dpxaelivsmszrneyitoy`.

The currently connected Supabase tool account lists only project `tecubkfkeyllqxwpbvto`; attempts to read `dpxaelivsmszrneyitoy` return a permission error. Therefore **no live database, migration-history, RLS, advisor, cron, edge-log or Postgres-log conclusion in this audit is claimed for MiniPort's actual configured database**. Earlier reads against `tecubkfkeyllqxwpbvto` are not evidence about MiniPort and must not be used for a launch decision.

The exact Supabase project must be made accessible before the live monitoring error can be diagnosed or any SQL patch can be considered. No unverified dispatch SQL patch is retained in this PR.

## Monitoring item — not yet verifiable

- No open GitHub issue matching “monitoring” was found in this repository.
- Latest CI on commit `17bafb4` passed: typecheck, 78 unit tests, lint, production build and high/critical dependency audit. The audit checked 619 packages and found no vulnerabilities at or above the high threshold (three lower-severity advisories remain).
- The actual Supabase project logs and health checks could not be read because the configured project is not available through the connected Supabase account.
- The repository's latest nearest-first migration replaces `accept_booking` with a distance-window-only path and omits the active, unexpired exclusive-offer check, current approved-vehicle recheck, per-driver serialization and OTP stripping that existed in the earlier sequential-offer function. A corrective source migration, `supabase/migrations/20261205110000_restore_dispatch_acceptance_guards.sql`, is now included in this PR with an isolated test plan. It has not been applied or run against a database. The live deployed function remains unverified.
- Do not apply dispatch migrations or run fixture/concurrency tests against production. Verify the actual target schema first, then test in a disposable Supabase branch.

## Customer audit

| Area | Verified source state | Gap / safe next step |
|---|---|---|
| Account and consent | The feature branch's consent lookup fails closed and exposes a retry state when the lookup errors. Signup and re-consent call the consent recording path. | Confirm the required RPCs, tables, grants and policies exist in the configured live project. No authenticated customer walkthrough was possible. |
| Booking input | Shared Unicode name, Indian mobile and vehicle-number schemas are wired into customer booking contacts and the relevant server validators. | Run Android form tests with a dedicated preview customer; no test account was created. |
| Booking and tracking | Source includes instant/scheduled booking, tracking, history, cancellation, rating, rebooking and customer/driver chat flows. | Live booking lifecycle, tracking, cancellation and realtime chat have not been verified against the configured database. |
| Payments | The feature branch replaces unverified tax calculations with a paid/completed payment receipt. | Verify payment keys, webhook signatures and reconciliation in provider sandbox. Do not issue GST tax invoices until the owner and CA verify the supplier tax profile and treatment. |
| Scheduled booking | Source includes scheduled booking fields and scheduled-dispatch migrations. | The actual database scheduler and job execution are unverified because the configured Supabase project is inaccessible. |
| Account deletion | Source calls `delete_my_account`, removes returned storage paths and then deletes the signed-in Auth user. The repository contains the intended SQL function migration. | Confirm the function and its dependencies are installed in the configured database and test deletion with a synthetic account. The public deletion page is now explicitly marked draft; it does not promise immediate production deletion. |

## Driver audit

| Area | Verified source state | Gap / safe next step |
|---|---|---|
| Onboarding/KYC | Driver verification and eligibility gates exist in application source. | Walk through with a dedicated preview driver; no real driver session was available. |
| Online toggle | Source calls the server-side `set_driver_online` RPC and checks KYC status. | Verify the RPC, trigger and RLS behaviour in the configured database. |
| Live location | Source implements active-service location sharing, stale-fix handling and subscription cleanup. | Verify Android permission handling and location accuracy on a real test device; do not use fake coordinates in production. |
| Job feed | Source uses a protected driver feed and filters by offer/eligibility. | Verify the deployed RPC, grants, RLS and absence of customer phone/OTP fields in the configured database. |
| Accept / reject | Source uses `accept_booking` and `decline_booking`; the repository's sequential dispatch migrations describe 20-second exclusive offers. | Source-level vehicle recheck and same-driver concurrent-accept risks remain. Live function definitions and concurrency are unverified; see Monitoring item. |
| Scheduled jobs | Source includes queue-processing and scheduled-dispatch migrations. | Confirm actual cron jobs and successful executions in the configured project. |
| Vehicle data | Earlier repository audit records legacy driver vehicle fields containing registration plates where a vehicle-type id is expected. | Re-run a read-only preflight against the correct project and manually reconcile only after owner approval. |

## Admin audit

| Area | Verified source state | Gap / safe next step |
|---|---|---|
| Admin isolation | Source includes server-side role checks for admin routes and admin server functions. | Verify customer/driver denial and admin access with three separate synthetic accounts. |
| Provider readiness | Admin Go-live checklist reports booleans for payment, webhook, push, maps, SMS and AI configuration. | A configured key does not prove delivery; run controlled provider sandbox checks. |
| Business/tax details | Feature branch adds the Business & Tax editor. Its storage/RPC migration remains review-only under `.lovable/post-pilot/tax-profile.sql`. | Do not claim production save capability until the configured database schema exists and owner identity is independently verified. |
| Settlement bank changes | Feature branch adds an owner-only bank-change request workflow requiring manual proof review. | Do not activate until the owner-control record is configured and the database RPC/RLS is verified. Ordinary admins must not be able to replace settlement details. |
| Terms/Privacy editor | Feature branch adds owner-controlled draft/publish controls. | Publishing remains blocked pending verified owner identity, completed legal details and the required database migration. |
| Trip issues and operations | Admin operations screens include trip-issue and operational views in source. | Test with non-production records and role-scoped accounts; no production issue was edited. |

## Legal publication hold

The Terms, Privacy and account-deletion pages in this branch are marked **DRAFT / noindex**. They use source-verified product behaviour and mark missing owner-provided details rather than inventing them.

The owner must provide or confirm before publication:
- Full legal entity / proprietor name and entity type.
- Registered/principal business address.
- Grievance officer name/designation and verified contact details.
- Approved cancellation, refund, damaged/lost goods and dispute wording that matches the live application.
- Category-specific retention periods and backup deletion rules.
- Exact production processors, subprocessors, hosting/data regions, analytics and cookie behaviour.
- A working privacy/support contact and tested off-app deletion request process.
- Legal review and final effective date.

The booking UI currently displays a prohibited-goods checklist; the draft Terms now reproduces those categories rather than adding unsupported categories. The Privacy draft describes shared-trip information shown by the public trip page and explicitly says that production analytics/cookies and the active processor list still need owner/hosting verification.

The current customer document flow in the feature branch is a payment receipt, not a GST tax invoice. Supplier GSTIN, legal name, registered address, SAC, rate, scheme and place-of-supply treatment must not be invented. A chartered accountant must confirm tax treatment before invoice functionality is enabled.

## Cross-cutting release blockers

- The configured Supabase project `dpxaelivsmszrneyitoy` is not available through the currently connected Supabase tool account; live DB security, RLS, grants, migrations, logs, cron jobs and advisor checks are blocked.
- No dedicated authenticated customer, driver and admin preview accounts were available.
- Real-device Android permission, GPS, camera/upload, notification and call handoff walkthroughs remain outstanding.
- Live SMS delivery, payment-provider webhook verification, push delivery and production-origin Maps configuration require provider credentials and controlled tests.
- No live concurrent-acceptance test was run. In-memory simulations do not prove Postgres transaction locking.
- The previous CI run passed on commit `51b9041`; re-run CI on the latest PR head after the legal-page edits.
- No production database change, migration, test write, account creation, booking, payment, deployment or publication was performed.

## Changes made in this review

- Corrected the draft Terms prohibited-goods list to match the current booking checklist.
- Expanded the Privacy draft's shared-trip disclosure to describe the visible fields and 24-hour revocable link behaviour present in source.
- Removed the unverified fraud-prevention retention claim and made production deletion verification explicit.
- Marked the account-deletion page as draft/noindex and removed unsupported promises about immediate completion and an unverified off-app contact channel.
- Added a source-based dispatch acceptance correction and isolated staging test plan after identifying the regression in repository migrations. The migration remains unapplied because the configured Supabase project is not accessible.
- No Lovable build message was sent and no Lovable credits were used.
