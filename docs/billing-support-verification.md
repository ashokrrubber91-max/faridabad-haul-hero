# Billing and customer support verification

## Result

The isolated real-screen browser check passed with no page errors. All 114 unit/contract tests passed (306 assertions). The preview reports build OK. No sample tax details, support messages, callback requests, bookings, payments, wallets or phone calls were written/sent to production.

After explicit approval, installed support storage and blank receipt-only business settings on the shared backend. Verified all five tables have RLS, the support tables have publication entries, and billing has no legal name, GSTIN or bank details; tax verification is false. Earlier pending support storage was applied in the same migration transaction. No existing business records were changed. No app deployment occurred.

## Test data and checked flows

- Supplier: MiniPort Test Logistics (SAMPLE); fictional checksum-valid GSTIN `06AAACM1234A1ZC`; Test Plot 1, Sector 0, Faridabad, Haryana 121001; state 06; sample SAC 996511; sample rate 5%; prefix TEST. These are fixtures, not actual tax/legal facts.
- Customer: Ravi Kumar (SAMPLE), account and callback mobile `9876543210`. Customer input `+91 98765 43210` persisted as `9876543210` in the in-memory test.
- Submitted customer message, verified its admin inbox readback, sent an admin reply, and verified the reply from the customer view after remount.
- Requested callback, verified number/summary/requester in Admin, checked the telephone link, and changed callback status to Called back. No actual telephone call was placed.
- Saved business drafts and read back cleaned fields. Invalid GSTIN refused without overwriting valid settings.
- Tax fixture generated a clearly marked SAMPLE — TEST ONLY invoice. ₹840 inclusive at 5% = ₹800 taxable + ₹20 CGST + ₹20 SGST. Discount ₹150 and waiting charge ₹40 were shown as informational breakdowns, not double-applied to the stored final fare.
- Receipt mode generated a sample payment receipt with no tax columns. Checked print-window opening; actual printer output was not checked.
- Mobile billing form fits 360px without horizontal overflow. Missing-service customer/admin notices disable unavailable actions.

## Fixed

- Configured invoice prefix was ignored; invoice output now uses it.
- Independently rounded tax lines could mismatch the total by a paisa; the split now reconciles in paise.
- Billing form now validates and normalizes filled fields.
- Customer callback mobile now fills after profile hydration.
- Admin support shows customer name and account mobile, plus the separate requested callback number.
- Missing storage no longer appears as an empty functioning inbox or exposes raw errors.
- My Rides passes saved customer business/GST details to the invoice builder when a verified profile exists.
- Live pilot rejects tax activation and bank writes in both the form and database; only draft business settings are writable by admins.

## Remaining blockers and scope of verification

- Real authenticated customer-to-admin persistence is NOT certified: no existing app account matches the requester, and creating/promoting synthetic accounts or inserting test tickets into the shared production backend was not authorised. Browser data was fully intercepted and in-memory; this does not test actual RLS, concurrent writes, authentication or real realtime delivery end-to-end.
- Callback notifications remain unverified; test interception intentionally blocked the push server call. A saved request is not proof of notification delivery. Callback action logs a request, not an automatic phone call.
- Staff permission infrastructure is absent. Installed support access is for actual administrators and the requesting customer/driver only; delegated support staff access remains unavailable.
- Real tax invoices remain disabled. Owner/CA verification, compliant immutable sequential invoice issuance and interstate/place-of-supply treatment must be installed and reviewed before activation. Sample rate/SAC are not tax advice.
- Official support/grievance contacts remain blank until the owner supplies and approves them.
- Pickup-contact SMS uses optional enum values not installed live; the generated-type mismatch was repaired without installing or changing SMS capability. That delivery flow remains unverified.
- Source changes are in preview only; the published frontend was not deployed.

## Repeat the isolated check

`python3 scripts/billing-support-preview.py` creates a temporary local harness, mounts the actual customer/admin controls, intercepts ALL data/server calls, runs checks, and removes the harness. Screenshots/results go under `/tmp/browser/billing-support`. It never creates a real session or writes business records.
