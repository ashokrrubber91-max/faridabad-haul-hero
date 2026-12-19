import type { SupabaseClient as UntypedClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { MINIPORT_TEST_MODE, TEST_OTP } from "@/lib/testing";
import { CUSTOMER_LOGIN_REFUSED } from "@/lib/login-separation";
import { personNameSchema } from "@/lib/validation";

const AUDIENCE_CHECK_FAILED = "We could not sign you in right now. Please try again in a moment.";

/**
 * Phone verification for MiniPort sign-up and sign-in.
 *
 * The one-time code is created, delivered and checked by Twilio Verify. It is
 * never returned to the browser, never logged and never stored by MiniPort.
 * User-facing messages are deliberately generic so nothing about the provider
 * or about which numbers already have an account leaks out.
 */

const INDIAN_MOBILE = /^[6-9]\d{9}$/;

function normalise(raw: string): string | null {
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return INDIAN_MOBILE.test(digits) ? digits : null;
}

function normaliseTestingPhone(raw: string): string | null {
  const phone = normalise(raw);
  if (!phone || !INDIAN_MOBILE.test(phone)) return null;
  // Keep test OTP available, but reject obvious dummy/placeholder numbers.
  if (/^(\d)\1{9}$/.test(phone) || /^[6-9]0{8,9}$/.test(phone)) return null;
  return phone;
}

function loginEmail(phone: string): string {
  return `${phone}@miniport.app`;
}

const startSchema = z.object({
  phone: z.string().trim().min(10).max(13),
  intent: z.enum(["signin", "signup"]),
});

export const startPhoneOtp = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => startSchema.parse(input))
  .handler(async ({ data }) => {
    const phone = MINIPORT_TEST_MODE ? normaliseTestingPhone(data.phone) : normalise(data.phone);
    if (!phone) {
      return { ok: false as const, message: "Enter a valid 10-digit Indian mobile number." };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { throttleSend, findUserByEmail, accountAudience } =
      await import("@/lib/phone-auth.server");

    const existing = await findUserByEmail(supabaseAdmin, loginEmail(phone));
    // Team numbers never receive a customer/driver code, in test mode too.
    if (existing) {
      const audience = await accountAudience(supabaseAdmin, existing.id);
      if (audience !== "public") {
        return {
          ok: false as const,
          message: audience === "unknown" ? AUDIENCE_CHECK_FAILED : CUSTOMER_LOGIN_REFUSED,
        };
      }
    }
    if (data.intent === "signup" && existing) {
      return {
        ok: false as const,
        message: "This number already has a MiniPort account. Please sign in instead.",
      };
    }
    if (data.intent === "signin" && !existing) {
      return {
        ok: false as const,
        message: "No MiniPort account uses this number yet. Please sign up first.",
      };
    }

    if (MINIPORT_TEST_MODE) {
      return { ok: true as const, testMode: true, testOtp: TEST_OTP };
    }

    const { isVerifyConfigured, startVerification } = await import("@/lib/twilio-verify.server");
    if (!isVerifyConfigured()) {
      return {
        ok: false as const,
        message:
          "Number verification is not switched on for this app yet, so no code could be sent.",
      };
    }

    const gate = await throttleSend(supabaseAdmin, phone);
    if (!gate.allowed) {
      return {
        ok: false as const,
        message:
          gate.reason === "cooldown"
            ? `Please wait ${gate.retryAfterSeconds} seconds before asking for another code.`
            : "Too many code requests for this number. Please try again later.",
      };
    }

    const result = await startVerification(`+91${phone}`);
    if (result.outcome === "sent") return { ok: true as const };
    if (result.outcome === "too_many_attempts") {
      return {
        ok: false as const,
        message: "Too many code requests for this number. Please try again later.",
      };
    }
    if (result.outcome === "not_configured") {
      return {
        ok: false as const,
        message:
          "Number verification is not switched on for this app yet, so no code could be sent.",
      };
    }
    return {
      ok: false as const,
      message: "We could not send the code right now. Please try again in a moment.",
    };
  });

const verifySchema = z.object({
  phone: z.string().min(1),
  code: z.string().min(4).max(10),
  intent: z.enum(["signin", "signup"]),
  name: personNameSchema.optional(),
  acceptedTerms: z.boolean().optional(),
  referralCode: z
    .string()
    .trim()
    .regex(/^MP[A-Z0-9]{8}$/)
    .optional(),
  requestedRole: z.enum(["customer", "driver"]).optional(),
});

export const verifyPhoneOtp = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => verifySchema.parse(input))
  .handler(async ({ data }) => {
    const phone = MINIPORT_TEST_MODE ? normaliseTestingPhone(data.phone) : normalise(data.phone);
    if (!phone) {
      return { ok: false as const, message: "Enter a valid 10-digit Indian mobile number." };
    }
    if (data.intent === "signup" && (!data.acceptedTerms || !data.name)) {
      return {
        ok: false as const,
        message: "Please enter your name and accept the Terms & Conditions and Privacy Policy.",
      };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { registerCheck, clearAttempts, findUserByEmail, issueSessionToken, accountAudience } =
      await import("@/lib/phone-auth.server");

    // Checked before the code, so a team number can never be turned into a
    // customer/driver session here, whatever code is entered.
    const teamCheck = await findUserByEmail(supabaseAdmin, loginEmail(phone));
    if (teamCheck) {
      const audience = await accountAudience(supabaseAdmin, teamCheck.id);
      if (audience !== "public") {
        return {
          ok: false as const,
          message: audience === "unknown" ? AUDIENCE_CHECK_FAILED : CUSTOMER_LOGIN_REFUSED,
        };
      }
    }

    if (MINIPORT_TEST_MODE) {
      if (data.code.replace(/\D/g, "") !== TEST_OTP) {
        return { ok: false as const, message: `Testing mode OTP is ${TEST_OTP}.` };
      }
    } else {
      const { checkVerification } = await import("@/lib/twilio-verify.server");
      if (!(await registerCheck(supabaseAdmin, phone))) {
        return {
          ok: false as const,
          message: "Too many incorrect codes for this number. Please try again later.",
        };
      }

      const result = await checkVerification(`+91${phone}`, data.code.replace(/\D/g, ""));
      if (result.outcome !== "approved") {
        const message =
          result.outcome === "expired"
            ? "That code has expired. Please ask for a new one."
            : result.outcome === "too_many_attempts"
              ? "Too many incorrect codes for this number. Please try again later."
              : result.outcome === "not_configured"
                ? "Number verification is not switched on for this app yet."
                : result.outcome === "invalid_code"
                  ? "That code is not correct. Please check and try again."
                  : "We could not check that code right now. Please try again in a moment.";
        return { ok: false as const, message };
      }
    }

    if (data.intent === "signup" && data.referralCode) {
      const { data: referrer, error: referralError } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("referral_code", data.referralCode)
        .maybeSingle();
      if (referralError || !referrer) {
        return {
          ok: false as const,
          message: "This referral code is invalid. Check it and try again.",
        };
      }
    }

    const email = loginEmail(phone);
    let user = await findUserByEmail(supabaseAdmin, email);
    let created_new = false;

    if (!user) {
      if (data.intent === "signin") {
        return {
          ok: false as const,
          message: "No MiniPort account uses this number yet. Please sign up first.",
        };
      }
      const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
        email,
        email_confirm: true,
        password: crypto.randomUUID() + crypto.randomUUID(),
        // The database decides the role: every new account starts as a customer.
        user_metadata: { phone, name: data.name },
      });
      if (error || !created?.user) {
        console.error(`Account creation failed: ${error?.message ?? "unknown"}`);
        return {
          ok: false as const,
          message: "We could not finish creating your account. Please try again.",
        };
      }
      user = { id: created.user.id };
      created_new = true;

      // Store referral attribution server-side; referral rewards are awarded only
      // by the database after the invited user's qualifying ride action.
      if (data.referralCode) {
        await (supabaseAdmin as unknown as UntypedClient).rpc("attach_referral_to_new_user", {
          _referred_user_id: user.id,
          _referral_code: data.referralCode,
          _referred_type: data.requestedRole === "driver" ? "driver" : "customer",
        });
      }
    }

    const tokenHash = await issueSessionToken(supabaseAdmin, email);
    if (!tokenHash) {
      return {
        ok: false as const,
        message: "We could not sign you in right now. Please try again in a moment.",
      };
    }

    if (!MINIPORT_TEST_MODE) await clearAttempts(supabaseAdmin, phone);
    return { ok: true as const, tokenHash, isNewAccount: created_new };
  });

/** Checks a referral code before OTP/account creation without exposing referrer data. */
export const checkReferralCode = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        code: z
          .string()
          .trim()
          .regex(/^MP[A-Z0-9]{8}$/),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: referrer, error } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("referral_code", data.code)
      .maybeSingle();
    if (error || !referrer)
      return { valid: false as const, message: "Referral code is invalid or expired." };
    return { valid: true as const, message: "Referral code verified." };
  });
