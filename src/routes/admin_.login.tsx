import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2, ShieldCheck, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { phoneToEmail, useAuth } from "@/hooks/useAuth";
import { useQueryClient } from "@tanstack/react-query";
import { getSignInAudience } from "@/lib/admin.functions";
import { teamDestination } from "@/lib/login-separation";

export const Route = createFileRoute("/admin_/login")({
  head: () => ({
    meta: [
      { title: "Team sign-in — MiniPort Admin" },
      {
        name: "description",
        content: "Secure sign-in for the MiniPort operations team control room.",
      },
      { property: "og:title", content: "Team sign-in — MiniPort Admin" },
      {
        property: "og:description",
        content: "Secure sign-in for the MiniPort operations team control room.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { denied?: boolean } =>
    s["denied"] === true || s["denied"] === "true" ? { denied: true } : {},
  component: AdminLoginPage,
});

function AdminLoginPage() {
  const navigate = useNavigate();
  const { user, roles, loading } = useAuth();
  const checkAccess = useServerFn(getSignInAudience);
  const qc = useQueryClient();
  const search = Route.useSearch();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(Boolean(search.denied));

  // An account that already holds the team role goes straight to the control room.
  useEffect(() => {
    if (loading || !user) return;
    if (roles.includes("admin")) navigate({ to: "/admin", replace: true });
  }, [loading, user, roles, navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = email.trim();
    // Team accounts created by phone sign in with their 10-digit number too.
    const loginEmail = /^[\d\s+-]+$/.test(id) ? phoneToEmail(id) : id.toLowerCase();
    if (!loginEmail.includes("@")) {
      toast.error("Enter your team email address or mobile number");
      return;
    }
    setBusy(true);
    setDenied(false);
    let error: Error | null = null;
    try {
      const result = await Promise.race([
        supabase.auth.signInWithPassword({
          email: loginEmail,
          password,
        }),
        new Promise<{ data: { user: null; session: null }; error: Error }>((resolve) =>
          setTimeout(
            () =>
              resolve({ data: { user: null, session: null }, error: new Error("AUTH_TIMEOUT") }),
            15000,
          ),
        ),
      ]);
      error = result.error;
    } catch {
      error = new Error("AUTH_REQUEST_FAILED");
    }
    if (error) {
      setBusy(false);
      toast.error(
        error.message === "AUTH_TIMEOUT"
          ? "Sign-in timed out. Check your connection and try again."
          : error.message === "AUTH_REQUEST_FAILED"
            ? "Could not sign in right now. Please check your connection and try again."
            : "Incorrect email, mobile number or password.",
      );
      return;
    }
    // The role is confirmed by the server, never by anything the browser holds.
    try {
      const { audience } = await checkAccess({});
      setBusy(false);
      // Admins open the control room, employees their team workspace.
      const destination = teamDestination(audience);
      if (destination) {
        navigate({ to: destination, replace: true });
        return;
      }
      // Customers and drivers never keep a session from the admin entry point.
      setDenied(true);
      await qc.cancelQueries();
      qc.clear();
      await supabase.auth.signOut();
    } catch {
      setBusy(false);
      await supabase.auth.signOut();
      toast.error("Could not confirm your access. Try again.");
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <div className="inline-flex items-center gap-2">
          <div className="brand-gradient grid h-9 w-9 place-items-center rounded-lg shadow-sm">
            <Truck className="h-5 w-5 text-white" strokeWidth={2.5} />
          </div>
          <span className="font-display text-xl tracking-wide text-secondary sm:text-2xl">
            MINIPORT
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md px-5 pb-12 pt-4">
        <div className="surface-card p-6">
          <ShieldCheck className="h-6 w-6 text-primary" />
          <h1 className="mt-2 font-display text-2xl tracking-wide text-secondary sm:text-3xl">
            Admin / Team sign in
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            For MiniPort admins and employees only.
          </p>

          {denied ? (
            <div className="mt-5 rounded-md border border-destructive/40 bg-destructive/5 p-4 text-sm">
              <p className="font-semibold text-secondary">Access denied</p>
              <p className="mt-1 text-muted-foreground">
                This account is not a MiniPort team account, so it has been signed out. Customers
                and drivers sign in from the MiniPort app instead.
              </p>
            </div>
          ) : null}

          <form onSubmit={submit} className="mt-5 space-y-4">
            <div>
              <Label htmlFor="admin-email">Email or mobile number</Label>
              <Input
                id="admin-email"
                type="text"
                inputMode="email"
                autoComplete="username"
                placeholder="you@miniport.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="admin-pw">Password</Label>
              <Input
                id="admin-pw"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>
            <Button type="submit" className="h-11 w-full text-base" disabled={busy}>
              {busy ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Signing in…
                </>
              ) : (
                "Sign in to control room"
              )}
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
}
