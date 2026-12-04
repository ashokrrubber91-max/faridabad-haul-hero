# MiniPort legal owner checklist — not for publication

Complete these items before publishing replacement legal wording from Admin → Business & Tax.

## Business identity
- Confirm the exact registered legal entity / proprietor name.
- Confirm the registered business address and state.
- Confirm the grievance officer's name, postal address, email and phone required for the applicable Indian rules.
- Confirm the business support/privacy contact to be published.

## Terms & Conditions
- Compare cancellation and refund wording with the live booking cancellation/payment flows.
- Confirm the actual waiting/loading/unloading, failed-payment and COD wording against configured behaviour.
- Confirm prohibited goods and service-area statements.
- Do not add refund timing or service guarantees that the app does not actually provide.

## Privacy
- Confirm data retention periods for profile, KYC, trip, invoice, payment, payout, support and consent records.
- Confirm the actual production processors and services (hosting/authentication, maps, Razorpay, push notifications, browser speech and any analytics).
- Code inspection (4 Dec 2026): `src/routes/__root.tsx` and `vite.config.ts` contain no visitor-analytics script or analytics plugin. The Supabase client persists auth through `brokeredPreviewStorage()`: normal website origins use browser localStorage; embedded Lovable preview origins can broker auth storage to the trusted editor with localStorage fallback.
- Still inspect the active hosting/publish dashboard settings before making any claim about hosting-level analytics, cookies, CDN logs or platform telemetry; those settings are not represented in this GitHub repository.
- Confirm account deletion effects and records retained for tax, accounting, fraud prevention and disputes.

## Tax and bank safeguards
- CA must confirm GST scheme, SAC, rate, fare inclusion, place of supply and IGST vs CGST/SGST treatment.
- Verify GSTIN and registered address against official business records.
- Independently verify owner identity before setting `miniport_owner_control.owner_user_id`.
- Every settlement-bank change must be checked against bank proof by a trusted human before changing the active bank row.

## Publishing
- Save changes as drafts first.
- Only the independently verified owner can publish Terms / Privacy from the Admin panel.
- Record the effective policy version and trigger re-consent only when published policy text materially changes.
- Have an Indian legal professional / CA review the final wording before production use.
