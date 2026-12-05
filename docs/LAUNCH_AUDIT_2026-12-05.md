# MiniPort launch audit — 5 December 2026

**Scope:** source and repository review only. This document records code/document findings and previously documented read-only live checks. No production database query, mutation, migration, deployment, account creation, booking, payment, or GPS write was performed for this review.

## Monitoring item: driver acceptance / sequential dispatch

**Finding:** The repository roadmap records a dispatch regression: the nearest-first acceptance path retained distance-window enforcement, but did not preserve the earlier exclusive-offer/settlement checks and does not re-check the approved vehicle at acceptance. The prior read-only live-schema review recorded that `booking_dispatch_offers` and `dispatch_next_driver` were absent in the connected database; the repair migration also references PostGIS columns/functions that were not present in that review.

**Cause:** Source migrations and the live database schema are out of sync. The client feed and acceptance RPC cannot safely be treated as sequential exclusive dispatch until the required schema and database function are installed and verified together.

**Safe disposition:** No frontend bypass, broad driver broadcast, or production migration. The existing draft dispatch work must be reviewed against the exact target schema and tested on an isolated database with two concurrent sessions, vehicle mismatch, expired offer, wallet boundary, KYC/online status and service-zone cases. Only then can a reviewed migration be considered.

**Additional scheduling gap:** The 4 December launch plan records that `pg_cron` is not enabled, so offer auto-advance and scheduled dispatch automation are not proven to run. A scheduled booking record in the UI is not evidence that a background dispatcher is active.

## Customer audit

| Area | Verified source state | Gap / safe next step |
|---|---|---|
| Account and consent | Policy acceptance is checked against stored versions; lookup errors throw and the onboarding flow offers retry. | Keep fail-closed behaviour. Test with a dedicated preview customer account; no account was created for this review. |
| Booking input | Shared name/mobile validation is used by booking stop-contact schemas and server booking validation. | Run form-level Android tests for invalid/valid names and numbers. Database constraints remain review-only until separately approved. |
| Booking and tracking | Customer routes support booking, searching/tracking, history, cancellation, rating and rebooking in source. | Authenticated real booking, live GPS, SMS and full lifecycle have not been verified in this review. |
| Payments | Customer document builder is configured as a payment receipt; tax-invoice generation is gated by a verified tax profile. | Live payment keys/webhook and end-to-end payment reconciliation still need provider verification. Do not enable GST invoices without owner and CA confirmation. |
| Scheduled booking | The booking path can store a scheduled pickup time. | Background dispatch is not verified; `pg_cron` absence is recorded in the launch plan. |
| Deletion | In-app deletion exists and is blocked while a trip is open; the public deletion page exists. | Publish a real privacy/support contact and confirm the off-app request process and retention schedule. |

## Driver audit

| Area | Verified source state | Gap / safe next step |
|---|---|---|
| Onboarding/KYC | Driver verification and eligibility gates exist in application source. | Walk through with a dedicated preview driver; no real driver session was available for this review. |
| Live location | Source implements active-service location sharing, stale-fix handling and cleanup. | Verify permission and location accuracy on a real Android device; do not use fake coordinates in production. |
| Job feed | Nearest-first feed and eligibility filtering are represented in source and the prior read-only live review. | Confirm the live feed on an isolated environment and ensure customer phone/OTP fields remain excluded. |
| Accept / reject | Acceptance RPC exists and the nearest-first migration defines distance windows. | Exclusive offer, settlement and vehicle re-check regression remains open; see Monitoring item above. |
| Scheduled jobs | Scheduled booking fields and automation migrations exist in the repository. | No verified live scheduler; confirm extension/job state in a disposable staging project before any deployment. |
| Vehicle data | The 4 December plan records legacy driver vehicle fields containing registration plates where a vehicle type is expected. | Run a read-only preflight report and manually reconcile records; do not bulk rewrite pilot data. |

## Admin audit

| Area | Verified source state | Gap / safe next step |
|---|---|---|
| Admin isolation | Admin route uses server-side role checks; admin system-status endpoint checks admin role. | Verify customer/driver denial and admin access with three dedicated test accounts. |
| Provider readiness | Admin Go-live checklist reports booleans for payment, webhook, push, maps, SMS and AI configuration. | A configured key does not prove provider delivery; run controlled provider sandbox checks. |
| Business/tax details | Main-branch roadmap records the Business & Tax panel as read-only during the pilot. | Keep disabled until owner identity, tax profile, CA confirmation and approved schema are available. |
| Settlement bank changes | Owner-protected workflow is described in the draft legal/admin work. | Require independent owner verification and manual proof review; never allow an ordinary admin or public API to replace the settlement account. |
| Trip issues and operations | Admin operations screens include trip-issue and operational views in source. | Test with non-production records and role-scoped accounts; no production issue was edited. |

## Legal publication hold

The Terms and Privacy documents are draft-only until the owner provides and approves:
- Full legal entity name and entity type.
- Registered/principal address.
- Grievance officer name/designation and verified contact details.
- Cancellation, refund, damaged/lost goods and dispute wording that matches the actual app.
- Category-specific data retention periods and backup deletion rules.
- Exact production processors, subprocessors, hosting/data regions, analytics and cookie behaviour.
- Legal review and final effective date.

The application currently generates payment receipts, not GST tax invoices. Supplier GSTIN, legal name, registered address, SAC, rate, scheme and place-of-supply treatment must not be invented. A chartered accountant must confirm tax treatment before invoice functionality is enabled.

The static legal pages have been prepared as clearly labelled drafts on this feature branch. Do not merge or publish them, or bump the live consent versions, until the owner has approved the completed documents. When final text is approved, update the policy versions and trigger re-consent for the final published versions.

## Cross-cutting release blockers

- No dedicated authenticated customer, driver and admin preview accounts were available for this GitHub-only review.
- Real-device Android permission, GPS, call, notification and upload walkthroughs remain outstanding.
- Live SMS delivery, payment-provider webhook verification, push delivery and production-origin Maps configuration require provider credentials and controlled tests.
- No live database concurrent-acceptance test was run. In-memory simulations do not prove Postgres transaction locking.
- The 4 December PR #16 CI report records a dependency-audit failure with three transitive advisories (cross-spawn: one critical and one high; ws: one high). Re-run audit on the exact final PR head before merge.
- Production schema drift, RLS, grants, SECURITY DEFINER functions, storage policies and scheduled jobs require a read-only review against the confirmed target project, followed by isolated staging tests.

## Changes made in this review

- Prepared draft Terms and Privacy HTML pages with conspicuous draft notices and explicit owner-provided fields.
- Added this audit report.
- No database, production data, payment, dispatch, authentication, DNS, hosting or deployment changes.
- No Lovable credits used.
