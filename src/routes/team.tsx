import { useEffect, useState } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, LogOut, ShieldCheck, UserRound, Users, Headphones, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { staffSupabase } from "@/lib/staff-client";
import { useAuth } from "@/hooks/useAuth";
import { StaffOperationsTab, StaffSelfServiceTab } from "@/components/admin/StaffOperationsTab";
import { SupportGrievanceTab } from "@/components/admin/SupportGrievanceTab";
import { LegalDocumentsTab } from "@/components/admin/LegalDocumentsTab";

const permissionLabels: Record<string, string> = {
  "dashboard.view": "Business dashboard",
  "bookings.view": "View bookings",
  "bookings.manage": "Manage bookings",
  "drivers.view": "View drivers",
  "drivers.manage": "Manage drivers",
  "customers.view": "View customers",
  "customers.manage": "Manage customers",
  "kyc.review": "Review KYC",
  "legal.manage": "Manage legal documents",
  "business.manage": "Business and tax settings",
  "finance.view": "Finance reports",
  "payouts.manage": "Manage payouts",
  "fares.manage": "Manage fares",
  "incentives.manage": "Manage incentives",
  "coupons.manage": "Manage coupons",
  "broadcast.send": "Send broadcasts",
  "support.manage": "Customer support inbox",
  "sms.view": "SMS delivery logs",
  "disputes.manage": "Manage disputes",
  "audit.view": "Audit and security reports",
  "hr.view": "View HR records",
  "hr.manage": "Manage HR operations",
};

const permissionKeys = Object.keys(permissionLabels);

export const Route = createFileRoute("/team")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/admin/login", replace: true });
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: data.user.id,
      _role: "admin",
    });
    if (isAdmin) throw redirect({ to: "/admin", replace: true });

    const checks = await Promise.all(
      permissionKeys.map((permission) =>
        staffSupabase.rpc("has_admin_permission", { _permission: permission }),
      ),
    );
    if (!checks.some((check) => check.data === true)) {
      throw redirect({ to: "/", replace: true });
    }
  },
  component: TeamWorkspace,
});

type DirectoryProfile = {
  full_name: string;
  work_email: string;
  job_title: string;
  department: string;
  role_key: string;
  invitation_status: string;
  invited_at: string;
  accepted_at: string | null;
};

function TeamWorkspace() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<DirectoryProfile | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("self");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!user?.id) return;
      setLoading(true);
      const [directoryResult, permissionResults] = await Promise.all([
        staffSupabase
          .from("admin_staff_directory")
          .select(
            "full_name,work_email,job_title,department,role_key,invitation_status,invited_at,accepted_at",
          )
          .eq("user_id", user.id)
          .maybeSingle(),
        Promise.all(
          permissionKeys.map(async (permission) => {
            const { data } = await staffSupabase.rpc("has_admin_permission", {
              _permission: permission,
            });
            return data === true ? permission : null;
          }),
        ),
      ]);
      if (cancelled) return;
      if (directoryResult.error) {
        setProfile(null);
      } else {
        setProfile(directoryResult.data as DirectoryProfile | null);
      }
      setPermissions(permissionResults.filter((value): value is string => value !== null));
      setLoading(false);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const can = (permission: string) => permissions.includes(permission);
  const signOut = async () => {
    await supabase.auth.signOut();
    window.location.assign("/");
  };

  const updatePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("The passwords do not match.");
      return;
    }
    setPasswordBusy(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setPasswordBusy(false);
    if (error) {
      toast.error("Could not update password: " + error.message);
      return;
    }
    setNewPassword("");
    setConfirmPassword("");
    toast.success("Your employee password has been set.");
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <main className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-muted-foreground">MiniPort company workspace</p>
          <h1 className="font-display text-3xl tracking-wide text-secondary">Team Portal</h1>
          <p className="text-sm text-muted-foreground">
            Your work tools are limited to permissions assigned by the company owner.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void signOut()}>
          <LogOut className="mr-2 h-4 w-4" /> Sign out
        </Button>
      </header>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>
              {profile?.full_name || user?.user_metadata?.full_name || "MiniPort employee"}
            </CardTitle>
            <Badge variant="secondary">
              <ShieldCheck className="mr-1 h-3.5 w-3.5" /> Employee access
            </Badge>
          </div>
          <CardDescription>
            {profile?.job_title || "Company team member"} · {profile?.department || "MiniPort"} ·{" "}
            {profile?.work_email || user?.email}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-sm text-muted-foreground">
            Assigned permissions ({permissions.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {permissions.map((permission) => (
              <Badge key={permission} variant="outline">
                {permissionLabels[permission] ?? permission}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Account security</CardTitle>
          <CardDescription>
            Set or change the password for your invited company email account.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(event) => void updatePassword(event)}
            className="grid gap-3 sm:grid-cols-2"
          >
            <div className="space-y-1.5">
              <Label htmlFor="team-new-password">New password</Label>
              <Input
                id="team-new-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="team-confirm-password">Confirm password</Label>
              <Input
                id="team-confirm-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={passwordBusy || !newPassword || !confirmPassword}>
                {passwordBusy ? "Updating…" : "Set employee password"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
        <TabsList className="h-auto flex-wrap justify-start">
          <TabsTrigger value="self">
            <UserRound className="mr-1.5 h-4 w-4" /> My Work
          </TabsTrigger>
          {(can("hr.view") || can("hr.manage")) && (
            <TabsTrigger value="hr">
              <Users className="mr-1.5 h-4 w-4" /> HR Operations
            </TabsTrigger>
          )}
          {can("support.manage") && (
            <TabsTrigger value="support">
              <Headphones className="mr-1.5 h-4 w-4" /> Support Inbox
            </TabsTrigger>
          )}
          {can("legal.manage") && (
            <TabsTrigger value="legal">
              <FileText className="mr-1.5 h-4 w-4" /> Legal Documents
            </TabsTrigger>
          )}
        </TabsList>
        <TabsContent value="self">
          <StaffSelfServiceTab />
        </TabsContent>
        {(can("hr.view") || can("hr.manage")) && (
          <TabsContent value="hr">
            <StaffOperationsTab readOnly={!can("hr.manage")} />
          </TabsContent>
        )}
        {can("support.manage") && (
          <TabsContent value="support">
            <SupportGrievanceTab />
          </TabsContent>
        )}
        {can("legal.manage") && (
          <TabsContent value="legal">
            <LegalDocumentsTab />
          </TabsContent>
        )}
      </Tabs>

      {permissions.some(
        (permission) =>
          !["hr.view", "hr.manage", "support.manage", "legal.manage"].includes(permission),
      ) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Additional assigned modules</CardTitle>
            <CardDescription>
              These permissions are recorded and checked by the database. Their employee-facing
              screens are not yet enabled in this portal; they are not being upgraded to
              administrator access.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {permissions
              .filter(
                (permission) =>
                  !["hr.view", "hr.manage", "support.manage", "legal.manage"].includes(permission),
              )
              .map((permission) => (
                <Badge key={permission} variant="outline">
                  {permissionLabels[permission] ?? permission}
                </Badge>
              ))}
          </CardContent>
        </Card>
      )}
    </main>
  );
}
