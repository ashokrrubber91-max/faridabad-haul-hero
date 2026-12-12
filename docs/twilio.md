# Twilio setup

MiniPort uses Twilio Verify for phone sign-in/sign-up OTP and may use Programmable Messaging for customer/driver SMS alerts. Credentials must remain server-side.

## Required for SMS OTP

Configure the following in the hosting provider's server-side secret store:

```text
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_VERIFY_SERVICE_SID=VA...
```

The alternative Lovable Twilio connector transport uses server-side `LOVABLE_API_KEY` and `TWILIO_API_KEY`, but it still requires the explicit `TWILIO_VERIFY_SERVICE_SID`.

MiniPort deliberately does not discover or guess the first Verify service in an account. An account may contain multiple services, and silently selecting one could route authentication through the wrong configuration.

## SMS alerts

For direct Programmable Messaging, configure `TWILIO_FROM_NUMBER` in the server-side secret store in addition to the direct account SID and auth token. Verify that the sender is permitted for the destination country and that applicable Indian sender/template/consent requirements are satisfied with the provider before production use.

## Recipient tracking SMS

Set `APP_URL` to the public HTTPS origin of the MiniPort app (for example, your verified production domain). MiniPort uses it to create the absolute `/trip/<token>` link sent to the pickup contact. The link is private, expires after 24 hours, and can be revoked by a trip participant. Keep Twilio credentials server-side. Pickup-contact notifications are sent only after booking/payment confirmation; delivery is recorded in `sms_logs`.

## Safe verification checklist

1. Store secrets only in the server/deployment secret manager. Never use `VITE_` prefixes and never commit real values.
2. Confirm the admin Go-live checklist reports Phone verification as Ready only after the transport credentials and explicit Verify service SID are present.
3. Test OTP send and one-time verification on a permitted real device and number in a non-production test setup first.
4. Verify provider delivery status and rate limits in the Twilio console.
5. Do not enable production sign-up until real-device OTP delivery and verification have been confirmed.

The source code being configured does not prove that credentials are present or that SMS delivery works.
