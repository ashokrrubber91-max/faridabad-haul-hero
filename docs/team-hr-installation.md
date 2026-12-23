# Team Access and HR installation verification

The owner approved safe installation on 21 December 2026. Installed scope is employee access and HR only; it does not activate customer, booking, support, payment, tax or legal permissions.

## Installed and verified

- Eight employee/HR tables exist with RLS enabled. Ten seats is the initial default; there are no staff-access or attendance records.
- Authenticated callers can read access/settings/directory/audit/attendance only through RLS. They cannot insert or update those tables directly. Anonymous callers have no read grant.
- Admin-only routines grant/revoke access and change seat limits with one advisory lock. A one-seat concurrent two-grant test allowed exactly one grant.
- The only grantable permissions are `staff.self`, `hr.view`, `hr.manage`, and `audit.view`. Customer, booking, support, money and legal access remain unchanged.
- Attendance timestamps are written only by active-staff routines. Employees read only their own records. Ordinary customers, expired staff and revoked staff cannot clock in or submit leave.
- Employees may cancel unchanged pending leave but cannot approve it or alter reviewer fields. HR review records the actual reviewer. Revocation retains a blocked-login marker, including permanent removal requests.
- Access and directory/audit updates are atomic. The browser no longer updates those records independently, and seat settings use the guarded routine.
- Admin-created staff accounts use protected `staff.self` access rather than an unsupported `staff` enum role.

## Sign-in and screens

- Admins and employees use `/admin/login`; employees enter `/team`, admins `/admin`. Employee logout returns to admin login.
- Customer/driver password login takes only a mobile number. OTP checks reject team accounts before issuing a code/token; the public sign-in checks stored audience for password and social sessions before routing.
- Social sign-in returns to the public auth page, not directly to the home/admin redirect.
- Refusals do not say the number is registered as admin. Expired/revoked staff are blocked on either sign-in door.
- Isolated mobile browser checks exercised missing and available HR/team states, retry, honest permission failures, customer mobile-only input, team sign-in labels and the signed-out employee redirect.
- Email invitation controls are disabled. Grant access to an existing employee, or create a staff account from the admin account screen. No invitation email was sent.

## Checks

- `bun test tests`: 125 tests, 334 assertions, all passed.
- `scripts/staff-hr-security-test.py`: all tests passed against the exact installed SQL in a loopback-only disposable PostgreSQL. No synthetic Cloud records were written.
- Changed-file lint passed and the preview build entry is clean.
- Cloud linter flags callable SECURITY DEFINER routines; the new narrowly scoped routines deliberately require verified admin or active employee identity. Their denial and isolation boundaries were tested in the disposable database; the linter is not a clean security certification.

## Unverified / remaining blockers

The requester has no matching app account, so a real admin-password rejection and real employee login, attendance and leave flow were not exercised on Cloud. No accounts were seeded/promoted for testing. Email delivery is not enabled or verified. The app was not published, and no existing customer, booking, wallet or role records were changed by installation.
