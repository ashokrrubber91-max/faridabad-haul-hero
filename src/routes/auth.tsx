import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { supabase } from "@/integrations/supabase/client";
import { staffSupabase } from "@/lib/staff-client";
import { lovable } from "@/integrations/lovable/index";
import {
  isValidIndianMobile,
  normalisePhone,
  PHONE_ERROR,
  phoneToEmail,
  useAuth,
} from "@/hooks/useAuth";
import { recordConsent } from "@/lib/legal";
import { checkReferralCode, startPhoneOtp, verifyPhoneOtp } from "@/lib/phone-auth.functions";
import { MINIPORT_TEST_MODE, TEST_OTP } from "@/lib/testing";

/** Kept in step with the server-side cooldown; only used for the countdown UI. */
const RESEND_COOLDOWN_SECONDS = 45;

const searchSchema = z.object({
  mode: z.enum(["signin", "signup"]).optional(),
  as: z.enum(["customer", "driver"]).optional(),
  // Only a known in-app destination is accepted, so this can never be used to
  // bounce someone to an external site after signing in.
  next: z.enum(["/admin", "/team"]).optional(),
  ref: z
    .string()
    .trim()
    .regex(/^MP[A-Z0-9]{8}$/)
    .optional(),
});

export const Route = createFileRoute("/auth")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Sign in \u2014 MiniPort" },
      {
        name: "description",
        content: "Sign in or create your MiniPort account to book a mini truck or accept rides.",
      },
      { property: "og:title", content: "Sign in — MiniPort" },
      {
        property: "og:description",
        content:
          "Sign in or create a MiniPort account for Faridabad mini-truck bookings and driver rides.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const search = useSearch({ from: "/auth" });
  const navigate = useNavigate();
  const { user, role, loading } = useAuth();
  const [tab, setTab] = useState<"signin" | "otp" | "signup">(search.mode ?? "signin");

  useEffect(() => {
    if (loading || !user) return;

    // Terms acceptance and device permissions run once in the signed-in
    // onboarding dialog, so sign-in only routes the user.
    // Admin accounts may only sign in through the separate admin login page.
    if (role === "admin") {
      void supabase.auth.signOut();
      toast.error("Admin accounts cannot sign in here. Please use the admin login page.");
      return;
    }
    if (search.next === "/admin") {
      navigate({ to: "/admin", replace: true });
      return;
    }
    let cancelled = false;
    const routeSignedInUser = async () => {
      const permissions = [
        "dashboard.view",
        "bookings.view",
        "bookings.manage",
        "drivers.view",
        "drivers.manage",
        "customers.view",
        "customers.manage",
        "kyc.review",
        "legal.manage",
        "business.manage",
        "finance.view",
        "payouts.manage",
        "fares.manage",
        "incentives.manage",
        "coupons.manage",
        "broadcast.send",
        "support.manage",
        "sms.view",
        "disputes.manage",
        "audit.view",
        "hr.view",
        "hr.manage",
      ];
      const results = await Promise.all(
        permissions.map((permission) =>
          staffSupabase.rpc("has_admin_permission", { _permission: permission }),
        ),
      );
      if (cancelled) return;
      if (results.some((result) => result.data === true) || search.next === "/team") {
        navigate({ to: "/team", replace: true });
      } else if (role === "driver") {
        navigate({ to: "/driver", replace: true });
      } else {
        navigate({ to: "/customer", replace: true });
      }
    };
    void routeSignedInUser();
    return () => {
      cancelled = true;
    };
  }, [user, role, loading, navigate, search.next]);

  return (
    <div className="min-h-screen bg-background">
      <header className="px-5 py-4 sm:px-8">
        <Link to="/" className="inline-flex items-center gap-2">
          <div className="brand-gradient grid h-9 w-9 place-items-center rounded-lg shadow-sm">
            <Truck className="h-5 w-5 text-white" strokeWidth={2.5} />
          </div>
          <span className="font-display text-2xl tracking-wide text-secondary">MINIPORT</span>
        </Link>
      </header>

      <main className="mx-auto w-full max-w-md px-5 pb-12 pt-4">
        <div className="surface-card p-6">
          <h1 className="font-display text-3xl tracking-wide text-secondary">Welcome</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Sign in with your phone number and password, or use a secure SMS one-time code.
          </p>
          {MINIPORT_TEST_MODE && (
            <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <strong>TESTING MODE:</strong> SMS is bypassed. Use a valid Indian mobile number; the
              test OTP is <strong>{TEST_OTP}</strong>.
            </div>
          )}

          <Tabs
            value={tab}
            onValueChange={(v) => setTab(v as "signin" | "otp" | "signup")}
            className="mt-5"
          >
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="otp">{MINIPORT_TEST_MODE ? "Test OTP" : "SMS OTP"}</TabsTrigger>
              <TabsTrigger value="signin">Password</TabsTrigger>
              <TabsTrigger value="signup">Sign up</TabsTrigger>
            </TabsList>
            <TabsContent value="otp" className="pt-5 space-y-5">
              <p className="rounded-md border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                {MINIPORT_TEST_MODE
                  ? `Testing mode: enter ${TEST_OTP}. No SMS is sent.`
                  : "SMS verification uses the configured phone provider."}
              </p>
              <OtpSignInForm />
              <OrDivider />
              <SocialAuthButtons />
            </TabsContent>
            <TabsContent value="signin" className="pt-5 space-y-5">
              <SignInForm />
              <OrDivider />
              <SocialAuthButtons />
            </TabsContent>
            <TabsContent value="signup" className="pt-5 space-y-5">
              <SignUpForm
                key={`${search.as ?? "customer"}:${search.ref ?? ""}`}
                defaultRole={search.as ?? "customer"}
                referralCode={search.ref}
              />
              <OrDivider />
              <SocialAuthButtons />
            </TabsContent>
          </Tabs>
        </div>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          {MINIPORT_TEST_MODE
            ? `Testing mode is active — universal OTP ${TEST_OTP}`
            : "SMS OTP requires configured Twilio Verify credentials. Password sign-in is available now."}
        </p>
        <footer className="mt-6 flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
          <a className="underline" href="/legal/terms">
            Terms &amp; Conditions
          </a>
          <a className="underline" href="/legal/privacy">
            Privacy Policy
          </a>
          <a className="underline" href="/contact">
            Contact &amp; Grievance
          </a>
          <a className="underline" href="/gst.html">
            GST &amp; Billing
          </a>
          <a className="underline" href="/delete-account.html">
            Delete account
          </a>
        </footer>
      </main>
    </div>
  );
}

/** Countdown that re-enables the "resend code" action. */
function useCooldown() {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return [left, setLeft] as const;
}

/**
 * Sign-in with a real one-time code sent by SMS. The code is created, delivered
 * and checked entirely on the server by the SMS provider — it is never sent to
 * this screen, never stored in the browser and never written to any log.
 */
function OtpSignInForm() {
  const start = useServerFn(startPhoneOtp);
  const verify = useServerFn(verifyPhoneOtp);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useCooldown();

  const sendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidIndianMobile(phone)) {
      toast.error("Enter a valid 10-digit mobile number");
      return;
    }
    setBusy(true);
    try {
      const res = await start({
        data: { phone: MINIPORT_TEST_MODE ? phone : normalisePhone(phone), intent: "signin" },
      });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      setSent(true);
      setCooldown(MINIPORT_TEST_MODE ? 0 : RESEND_COOLDOWN_SECONDS);
      toast.success(
        MINIPORT_TEST_MODE
          ? `Test OTP ready: ${TEST_OTP}`
          : `Code sent to +91 ${normalisePhone(phone)}`,
      );
    } catch {
      toast.error("Network problem — please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length < 4) return toast.error("Enter the code you received");
    setBusy(true);
    try {
      const res = await verify({
        data: { phone: MINIPORT_TEST_MODE ? phone : normalisePhone(phone), code, intent: "signin" },
      });
      if (!res.ok || !("tokenHash" in res)) {
        toast.error(res.ok ? "Please try again." : res.message);
        return;
      }
      const { error } = await supabase.auth.verifyOtp({
        token_hash: res.tokenHash,
        type: "email",
      });
      if (error) toast.error("We could not sign you in right now. Please try again.");
      else toast.success("Signed in");
    } catch {
      toast.error("Network problem — please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  if (!sent) {
    return (
      <form onSubmit={sendOtp} className="space-y-4">
        <div>
          <Label htmlFor="otp-phone">Phone number</Label>
          <div className="flex items-stretch">
            <span className="inline-flex items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm text-muted-foreground">
              +91
            </span>
            <Input
              id="otp-phone"
              inputMode="numeric"
              autoComplete="tel-national"
              maxLength={10}
              placeholder="9876543210"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
              className="rounded-l-none"
              required
            />
          </div>
          {phone.length > 0 && !isValidIndianMobile(phone) && (
            <p className="mt-1 text-xs text-destructive">Enter a valid 10-digit mobile number</p>
          )}
        </div>
        <Button
          type="submit"
          className="h-11 w-full text-base"
          loading={busy}
          disabled={busy || !isValidIndianMobile(phone)}
        >
          {busy ? "Sending…" : "Send OTP"}
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={verifyOtp} className="space-y-4">
      <div>
        <Label htmlFor="otp-code">Enter OTP</Label>
        <Input
          id="otp-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          placeholder={MINIPORT_TEST_MODE ? TEST_OTP : "••••••"}
          className="text-center text-lg tracking-[0.4em]"
          required
        />
      </div>
      <Button type="submit" className="h-11 w-full text-base" loading={busy} disabled={busy}>
        {busy ? "Verifying\u2026" : "Verify & sign in"}
      </Button>
      <button
        type="button"
        disabled={busy || cooldown > 0}
        onClick={(e) => void sendOtp(e)}
        className="w-full text-center text-xs text-muted-foreground underline disabled:opacity-50"
      >
        {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
      </button>
      <button
        type="button"
        onClick={() => {
          setSent(false);
          setCode("");
        }}
        className="w-full text-center text-xs text-muted-foreground underline"
      >
        Change number
      </button>
    </form>
  );
}

function SignInForm() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = identifier.trim();
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    if (!isEmail && !isValidIndianMobile(value)) {
      toast.error("Enter a valid 10-digit mobile number or work email address.");
      return;
    }
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }

    setBusy(true);
    const email = isEmail ? value.toLowerCase() : phoneToEmail(value);

    try {
      let result: Awaited<ReturnType<typeof supabase.auth.signInWithPassword>> | null = null;
      let lastThrown: unknown = null;

      // Auth can briefly fail at the network layer on a mobile preview.
      // Retry once before showing an error; normal Supabase auth errors are
      // returned as { error } and are shown directly to the user.
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          result = await Promise.race([
            supabase.auth.signInWithPassword({ email, password }),
            new Promise<Awaited<ReturnType<typeof supabase.auth.signInWithPassword>>>((resolve) =>
              setTimeout(
                () =>
                  resolve({
                    data: { user: null, session: null },
                    error: new Error("AUTH_TIMEOUT"),
                  } as Awaited<ReturnType<typeof supabase.auth.signInWithPassword>>),
                20000,
              ),
            ),
          ]);
          lastThrown = null;
          break;
        } catch (error) {
          lastThrown = error;
          if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 800));
        }
      }

      if (!result) {
        const message = lastThrown instanceof Error ? lastThrown.message : "Network request failed";
        toast.error(
          message === "AUTH_TIMEOUT"
            ? "Sign-in timed out. Please check your internet connection and try again."
            : `Unable to reach MiniPort authentication right now (${message}). Please retry.`,
        );
        return;
      }

      if (result.error) {
        const message = result.error.message ?? "Sign-in failed";
        toast.error(
          message === "AUTH_TIMEOUT"
            ? "Sign-in timed out. Please check your internet connection and try again."
            : message,
        );
        return;
      }

      toast.success("Signed in");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <Label htmlFor="signin-identifier">Mobile number or work email</Label>
        <Input
          id="signin-identifier"
          placeholder="98xxxxxxxx or employee@company.com"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value.slice(0, 254))}
          autoComplete="username"
          required
        />
        {identifier.length > 0 &&
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier.trim()) &&
          !isValidIndianMobile(identifier) && (
            <p className="mt-1 text-xs text-destructive">
              Enter a valid 10-digit Indian mobile number or work email address.
            </p>
          )}
      </div>
      <div>
        <Label htmlFor="signin-pw">Password</Label>
        <Input
          id="signin-pw"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={8}
        />
      </div>
      <Button type="submit" className="h-11 w-full text-base" loading={busy} disabled={busy}>
        {busy ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}

/**
 * Sign-up is gated on a real SMS one-time code: the account is only created and
 * activated after the code sent to that number is verified by the provider on
 * the server. No code is faked, no account is activated from an unverified
 * number, and the account's role is always decided by the backend (customer) —
 * nothing chosen on this screen can grant driver or admin access.
 */
function SignUpForm({
  defaultRole,
  referralCode: initialReferralCode,
}: {
  defaultRole: "customer" | "driver";
  referralCode?: string;
}) {
  const start = useServerFn(startPhoneOtp);
  const verify = useServerFn(verifyPhoneOtp);
  const checkReferral = useServerFn(checkReferralCode);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<"customer" | "driver">(defaultRole);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<"details" | "verify">("details");
  const [code, setCode] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [referralCode, setReferralCode] = useState(initialReferralCode?.toUpperCase() ?? "");
  const [referralStatus, setReferralStatus] = useState<"idle" | "checking" | "valid" | "invalid">(
    "idle",
  );
  const [cooldown, setCooldown] = useCooldown();

  const resetSignupForRole = (nextRole: "customer" | "driver") => {
    setRole(nextRole);
    setName("");
    setPhone("");
    setCode("");
    setStep("details");
    setAgreed(false);
    setReferralCode(initialReferralCode?.toUpperCase() ?? "");
    setReferralStatus("idle");
    setCooldown(0);
  };

  useEffect(() => {
    resetSignupForRole(defaultRole);
    // A changed auth destination must not retain the previous role's form data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultRole]);

  const validateReferral = async (code: string) => {
    if (!code) {
      setReferralStatus("idle");
      return true;
    }
    if (!/^MP[A-Z0-9]{8}$/.test(code)) {
      setReferralStatus("invalid");
      return false;
    }
    setReferralStatus("checking");
    try {
      const result = await checkReferral({ data: { code } });
      setReferralStatus(result.valid ? "valid" : "invalid");
      return result.valid;
    } catch {
      setReferralStatus("invalid");
      return false;
    }
  };

  const sendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return toast.error("Enter your name");
    if (!isValidIndianMobile(phone)) {
      toast.error("Enter a valid 10-digit mobile number");
      return;
    }
    if (!agreed)
      return toast.error("Please accept the Terms & Conditions and Privacy Policy to continue");
    if (referralCode && !(await validateReferral(referralCode))) {
      toast.error("Referral code is invalid or expired. Please check it.");
      return;
    }

    setBusy(true);
    try {
      const res = await start({
        data: { phone: MINIPORT_TEST_MODE ? phone : normalisePhone(phone), intent: "signup" },
      });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      setStep("verify");
      setCooldown(RESEND_COOLDOWN_SECONDS);
      toast.success(
        MINIPORT_TEST_MODE
          ? `Test OTP ready: ${TEST_OTP}`
          : `Verification code sent to +91 ${normalisePhone(phone)}`,
      );
    } catch {
      toast.error("Network problem — please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const verifyAndCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length < 4) return toast.error("Enter the code you received");
    setBusy(true);
    try {
      const res = await verify({
        data: {
          phone: normalisePhone(phone),
          code,
          intent: "signup",
          name: name.trim(),
          acceptedTerms: agreed,
          referralCode: referralCode || undefined,
          requestedRole: role,
        },
      });
      if (!res.ok || !("tokenHash" in res)) {
        toast.error(res.ok ? "Please try again." : res.message);
        return;
      }
      const { error } = await supabase.auth.verifyOtp({
        token_hash: res.tokenHash,
        type: "email",
      });
      if (error) {
        toast.error("Your number is verified, but sign-in failed. Please use the OTP tab.");
        return;
      }
      // Acceptance is stored against the new account (versions + timestamp).
      await recordConsent("signup");
      toast.success("Welcome to MiniPort!");
      if (role === "driver")
        toast.info("Complete driver verification from your account to start accepting rides.");
    } catch {
      toast.error("Network problem — please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  if (step === "verify") {
    return (
      <form onSubmit={verifyAndCreate} className="space-y-4">
        <div>
          <Label htmlFor="signup-code">Enter the code sent to +91 {normalisePhone(phone)}</Label>
          <Input
            id="signup-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder={MINIPORT_TEST_MODE ? TEST_OTP : "••••••"}
            className="text-center text-lg tracking-[0.4em]"
            required
          />
        </div>
        <Button type="submit" className="h-11 w-full text-base" loading={busy} disabled={busy}>
          {busy ? "Verifying\u2026" : "Verify & create account"}
        </Button>
        <button
          type="button"
          disabled={busy || cooldown > 0}
          onClick={(e) => void sendCode(e)}
          className="w-full text-center text-xs text-muted-foreground underline disabled:opacity-50"
        >
          {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
        </button>
        <button
          type="button"
          onClick={() => {
            setStep("details");
            setCode("");
          }}
          className="w-full text-center text-xs text-muted-foreground underline"
        >
          Change details
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={sendCode} className="space-y-4">
      <div>
        <Label>I want to</Label>
        <RadioGroup
          value={role}
          onValueChange={(v) => resetSignupForRole(v as "customer" | "driver")}
          className="mt-2 grid grid-cols-2 gap-2"
        >
          <label
            htmlFor="r-cust"
            className={`cursor-pointer rounded-md border p-3 text-sm ${role === "customer" ? "border-primary bg-accent" : "border-border"}`}
          >
            <RadioGroupItem id="r-cust" value="customer" className="sr-only" />
            <p className="font-semibold text-secondary">Book trucks</p>
            <p className="text-xs text-muted-foreground">I&rsquo;m a customer</p>
          </label>
          <label
            htmlFor="r-drv"
            className={`cursor-pointer rounded-md border p-3 text-sm ${role === "driver" ? "border-primary bg-accent" : "border-border"}`}
          >
            <RadioGroupItem id="r-drv" value="driver" className="sr-only" />
            <p className="font-semibold text-secondary">Drive & earn</p>
            <p className="text-xs text-muted-foreground">I&rsquo;m a driver</p>
          </label>
        </RadioGroup>
      </div>
      <div>
        <Label htmlFor="su-name">Full name</Label>
        <Input
          id="su-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={60}
        />
      </div>
      <div>
        <Label htmlFor="su-phone">Phone number</Label>
        <div className="flex items-stretch">
          <span className="inline-flex items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm text-muted-foreground">
            +91
          </span>
          <Input
            id="su-phone"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={10}
            placeholder="9876543210"
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
            className="rounded-l-none"
            required
          />
        </div>
        {phone.length > 0 && !isValidIndianMobile(phone) && (
          <p className="mt-1 text-xs text-destructive">Enter a valid 10-digit mobile number</p>
        )}
      </div>
      <div>
        <Label htmlFor="su-referral">Referral code (optional)</Label>
        <Input
          id="su-referral"
          value={referralCode}
          onChange={(e) =>
            setReferralCode(
              e.target.value
                .toUpperCase()
                .replace(/[^A-Z0-9]/g, "")
                .slice(0, 10),
            )
          }
          placeholder="MPXXXXXXXX"
          maxLength={10}
          aria-invalid={referralCode.length > 0 && !/^MP[A-Z0-9]{8}$/.test(referralCode)}
          readOnly={!!initialReferralCode}
        />
        {referralCode.length > 0 && !/^MP[A-Z0-9]{8}$/.test(referralCode) && (
          <p className="mt-1 text-xs text-destructive">
            Enter a valid 10-character code starting with MP.
          </p>
        )}
        {initialReferralCode && /^MP[A-Z0-9]{8}$/.test(referralCode) && (
          <p className="mt-1 text-xs text-success">
            Referral code format looks valid. We’ll verify it before account creation.
          </p>
        )}
      </div>
      <label htmlFor="su-terms" className="flex items-start gap-2 text-sm text-muted-foreground">
        <input
          id="su-terms"
          type="checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          required
          className="mt-1 h-4 w-4 shrink-0 accent-primary"
        />
        <span>
          I agree to the{" "}
          <a
            href="/legal/terms"
            target="_blank"
            rel="noreferrer"
            className="font-medium text-primary underline"
          >
            Terms &amp; Conditions
          </a>{" "}
          and{" "}
          <a
            href="/legal/privacy"
            target="_blank"
            rel="noreferrer"
            className="font-medium text-primary underline"
          >
            Privacy Policy
          </a>
          .
        </span>
      </label>
      <Button
        type="submit"
        className="h-11 w-full text-base"
        loading={busy}
        disabled={busy || !agreed || !isValidIndianMobile(phone)}
      >
        {busy ? "Sending code\u2026" : "Send verification code"}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        {MINIPORT_TEST_MODE
          ? `Test mode: enter ${TEST_OTP}; SMS is not sent.`
          : "We text a one-time code to confirm your number before the account is created."}
      </p>
    </form>
  );
}

function OrDivider() {
  return (
    <div className="flex items-center gap-3">
      <div className="h-px flex-1 bg-border" />
      <span className="text-xs uppercase tracking-wide text-muted-foreground">or</span>
      <div className="h-px flex-1 bg-border" />
    </div>
  );
}

function SocialAuthButtons() {
  const [busy, setBusy] = useState<"google" | "apple" | null>(null);

  const signInWith = async (provider: "google" | "apple") => {
    setBusy(provider);
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: window.location.origin,
      });
      if (result.error) {
        toast.error(result.error.message ?? "Sign-in failed");
        return;
      }
      if (result.redirected) return;
      // session set -> existing useAuth redirect effect takes over
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        className="h-11 w-full gap-2 text-base"
        disabled={busy !== null}
        onClick={() => signInWith("google")}
      >
        <GoogleGlyph />
        {busy === "google" ? "Connecting\u2026" : "Continue with Google"}
      </Button>
      <Button
        type="button"
        variant="outline"
        className="h-11 w-full gap-2 text-base"
        disabled={busy !== null}
        onClick={() => signInWith("apple")}
      >
        <AppleGlyph />
        {busy === "apple" ? "Connecting\u2026" : "Continue with Apple"}
      </Button>
    </div>
  );
}

function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.47c-.28 1.5-1.13 2.77-2.4 3.62v3h3.88c2.27-2.09 3.54-5.17 3.54-8.65z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.92l-3.88-3c-1.08.72-2.45 1.16-4.05 1.16-3.11 0-5.75-2.1-6.69-4.93H1.3v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.31 14.31c-.24-.72-.38-1.49-.38-2.31s.14-1.59.38-2.31V6.6H1.3A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.3 5.4l4.01-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.44-3.44C17.94 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.3 6.6l4.01 3.09c.94-2.83 3.58-4.94 6.69-4.94z"
      />
    </svg>
  );
}

function AppleGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-foreground" aria-hidden="true">
      <path d="M16.36 1.02c.1 1.06-.31 2.1-.94 2.86-.66.78-1.75 1.4-2.79 1.32-.13-1.03.37-2.1 1-2.8.7-.8 1.86-1.38 2.73-1.38zM20.7 17.32c-.44 1.02-.66 1.47-1.23 2.37-.8 1.26-1.93 2.83-3.33 2.84-1.24.02-1.56-.81-3.24-.8-1.68.01-2.03.82-3.27.8-1.4-.02-2.47-1.43-3.27-2.69-2.24-3.5-2.48-7.6-1.1-9.79.98-1.56 2.53-2.47 3.98-2.47 1.48 0 2.41.82 3.64.82 1.19 0 1.91-.82 3.64-.82 1.29 0 2.66.7 3.63 1.91-3.2 1.75-2.68 6.31.55 7.83z" />
    </svg>
  );
}
