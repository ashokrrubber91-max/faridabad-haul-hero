import type { AnyRow } from "@/lib/rows";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { processSmsQueue } from "@/lib/notifications.functions";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Loader2,
  ArrowRight,
  MapPin,
  Users,
  Truck,
  IndianRupee,
  MessageSquare,
  LayoutDashboard,
  Landmark,
  UserCog,
  UserRound,
  Radio,
  Percent,
  Trophy,
  Ticket,
  Ban,
  ShieldCheck,
  Wallet as WalletIcon,
  Send,
  Search,
  LogOut,
  Clock3,
  CheckCircle2,
  FileText,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { staffSupabase } from "@/lib/staff-client";
import { useAuth } from "@/hooks/useAuth";
import { vehicleLabel, STATUS_META, BOOKING_FIELDS } from "@/lib/booking";
import { KycReviewTab } from "@/components/admin/KycReviewTab";
import { FaresVehiclesTab } from "@/components/admin/FaresVehiclesTab";
import { BroadcastTab } from "@/components/admin/BroadcastTab";
import { BusinessTaxTab } from "@/components/admin/BusinessTaxTab";
import { DrillDownDialog, type DrillDownColumn } from "@/components/admin/DrillDownDialog";
import {
  WithdrawalsTab,
  DisputesTab,
  AuditTab,
  TripIssuesTab,
  DriverPassesTab,
} from "@/components/admin/OpsTabs";
import { getAdminSetupState, claimFirstAdmin } from "@/lib/admin.functions";
import { SystemStatus } from "@/components/admin/SystemStatus";
import { signOutEverywhere } from "@/lib/session";
import { RouteErrorFallback } from "@/components/RouteErrorFallback";
import { AccountManagementTab } from "@/components/admin/AccountManagementTab";
import { SupportGrievanceTab } from "@/components/admin/SupportGrievanceTab";
import { LegalDocumentsTab } from "@/components/admin/LegalDocumentsTab";
import { StaffAccessTab } from "@/components/admin/StaffAccessTab";
import { StaffOperationsTab, StaffSelfServiceTab } from "@/components/admin/StaffOperationsTab";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin — MiniPort" },
      {
        name: "description",
        content: "MiniPort operations for bookings, drivers, support and payouts.",
      },
      { property: "og:title", content: "Admin — MiniPort" },
      {
        property: "og:description",
        content: "Manage Faridabad bookings, driver verification and MiniPort operations.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  // The session lives in the browser, so the role check runs client-side
  // against the server (never trusting cached roles) before anything renders.
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/admin/login", replace: true });
    let state: { adminExists: boolean; isAdmin: boolean };
    try {
      state = await getAdminSetupState({});
    } catch {
      throw redirect({ to: "/admin/login", replace: true });
    }
    // Existing admins use the full console. Other signed-in accounts may
    // enter only when an active, unexpired employee access record exists.
    if (!state.isAdmin && state.adminExists) {
      const { data: staffAccess } = await staffSupabase
        .from("admin_staff_access")
        .select("active, expires_at, permission_keys")
        .eq("user_id", data.user.id)
        .maybeSingle();
      const validStaff =
        staffAccess?.active === true &&
        (!staffAccess.expires_at || new Date(staffAccess.expires_at).getTime() > Date.now()) &&
        (staffAccess.permission_keys ?? []).length > 0;
      if (!validStaff) {
        throw redirect({ to: "/admin/login", search: { denied: true }, replace: true });
      }
    }
  },
  component: AdminGate,
  errorComponent: RouteErrorFallback,
});

/**
 * Access is decided by the account's stored role, not by a shared passcode.
 * Every admin action is additionally checked by the database itself.
 */
function AdminGate() {
  const { loading, user, roles } = useAuth();
  const navigate = useNavigate();
  const [staffPermissions, setStaffPermissions] = useState<string[] | null>(null);
  const isAdmin = roles.includes("admin");

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/admin/login", replace: true });
  }, [loading, user, navigate]);

  useEffect(() => {
    let active = true;
    if (!loading && user && !isAdmin) {
      void staffSupabase
        .from("admin_staff_access")
        .select("active,expires_at,permission_keys")
        .eq("user_id", user.id)
        .maybeSingle()
        .then(({ data }) => {
          if (!active) return;
          const valid =
            data?.active === true &&
            (!data.expires_at || new Date(data.expires_at).getTime() > Date.now());
          setStaffPermissions(valid ? (data.permission_keys ?? []) : []);
        });
    }
    return () => {
      active = false;
    };
  }, [loading, user, isAdmin]);

  if (loading || !user || (!isAdmin && staffPermissions === null)) {
    return (
      <div className="mt-24 flex justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAdmin) {
    if (staffPermissions && staffPermissions.length > 0)
      return <StaffWorkspace permissions={staffPermissions} />;
    return <AdminSetupOrDenied />;
  }

  return <AdminPage />;
}

function StaffWorkspace({ permissions }: { permissions: string[] }) {
  const qc = useQueryClient();
  const permissionLabels: Record<string, string> = {
    "dashboard.view": "Business dashboard",
    "bookings.view": "Bookings and trip details",
    "bookings.manage": "Booking operations",
    "drivers.view": "Driver directory",
    "drivers.manage": "Driver operations",
    "customers.view": "Customer directory",
    "customers.manage": "Customer account support",
    "kyc.review": "Driver KYC review",
    "legal.manage": "Legal documents",
    "business.manage": "Business and tax settings",
    "finance.view": "Financial reports",
    "payouts.manage": "Payout processing",
    "fares.manage": "Fares and commissions",
    "incentives.manage": "Driver incentives",
    "coupons.manage": "Coupons and promotions",
    "broadcast.send": "Customer and driver broadcasts",
    "support.manage": "Support and grievance cases",
    "sms.view": "SMS delivery logs",
    "disputes.manage": "Disputes and trip issues",
    "audit.view": "Audit and security reports",
    "hr.view": "View employee operations",
    "hr.manage": "Manage employee shifts, attendance, leave and reviews",
  };
  const liveStaffModules = new Set<string>(
    permissions.filter(
      (key) => key === "support.manage" || key === "legal.manage" || key === "hr.manage",
    ),
  );
  const configuredOnly = permissions.filter((key) => !liveStaffModules.has(key));
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl tracking-wide text-secondary">
            MiniPort Staff Workspace
          </h2>
          <p className="text-sm text-muted-foreground">
            Restricted employee access · Owner-controlled permissions
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => void signOutEverywhere(qc, "/admin/login")}
        >
          <LogOut className="mr-1 h-3.5 w-3.5" /> Log out
        </Button>
      </div>
      <section className="surface-card space-y-3 p-4">
        <h3 className="font-display text-xl tracking-wide text-secondary">Your assigned access</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {permissions.map((key) => (
            <div
              key={key}
              className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm"
            >
              <span>{permissionLabels[key] ?? key}</span>
              <Badge variant={liveStaffModules.has(key) ? "default" : "secondary"}>
                {liveStaffModules.has(key) ? "Available" : "Configured"}
              </Badge>
            </div>
          ))}
        </div>
        {configuredOnly.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Some permissions are saved for your role, but their dedicated staff screens and database
            rules are still being integrated. They do not grant owner-console access. Only modules
            marked Available can currently be used here.
          </p>
        )}
      </section>
      {permissions.includes("support.manage") && <SupportGrievanceTab />}
      {permissions.includes("legal.manage") && <LegalDocumentsTab />}
      {permissions.includes("hr.manage") && <StaffOperationsTab />}
      <StaffSelfServiceTab />
      {liveStaffModules.size === 0 && (
        <section className="surface-card p-4 text-sm text-muted-foreground">
          No active staff workspace module is enabled for this account yet. Contact the MiniPort
          owner.
        </section>
      )}
    </div>
  );
}

/**
 * A signed-in account without the admin role either needs an existing admin to
 * grant access, or — when the platform has no admin at all — can complete the
 * one-time setup. The database refuses the setup call once any admin exists.
 */
function AdminSetupOrDenied() {
  const qc = useQueryClient();
  const setupState = useServerFn(getAdminSetupState);
  const claim = useServerFn(claimFirstAdmin);
  const [busy, setBusy] = useState(false);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin-setup-state"],
    queryFn: () => setupState({}),
  });

  if (isLoading) {
    return (
      <div className="mt-24 flex justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="mx-auto mt-24 max-w-sm rounded-lg border bg-card p-6 text-center shadow-sm">
        <Ban className="mx-auto mb-2 h-6 w-6 text-destructive" />
        <h1 className="font-display text-2xl tracking-wide text-secondary">
          Could not check access
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">Check your connection and try again.</p>
        <Button variant="outline" className="mt-4 w-full" onClick={() => refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  if (data && !data.adminExists) {
    return (
      <div className="mx-auto mt-24 max-w-sm rounded-lg border bg-card p-6 text-center shadow-sm">
        <ShieldCheck className="mx-auto mb-2 h-6 w-6 text-primary" />
        <h1 className="font-display text-2xl tracking-wide text-secondary">Set up your team</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          No team account exists yet. Claim this signed-in account as the first MiniPort admin. This
          is available only once — afterwards, access is granted by an existing admin.
        </p>
        <Button
          className="mt-4 w-full"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await claim({});
              toast.success("You are now the MiniPort admin");
              window.location.reload();
            } catch (e) {
              toast.error(e instanceof Error ? e.message : "Setup failed");
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Setting up\u2026" : "Make me the first admin"}
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto mt-24 max-w-sm rounded-lg border bg-card p-6 text-center shadow-sm">
      <Ban className="mx-auto mb-2 h-6 w-6 text-destructive" />
      <h1 className="font-display text-2xl tracking-wide text-secondary">Not authorised</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        This area is limited to MiniPort team accounts. Ask an existing admin to grant you access.
      </p>
      <Button
        variant="outline"
        className="mt-4 w-full"
        onClick={() => void signOutEverywhere(qc, "/admin/login")}
      >
        Sign out
      </Button>
    </div>
  );
}

type Booking = {
  id: string;
  customer_id: string | null;
  driver_id: string | null;
  pickup_address: string;
  drop_address: string;
  vehicle_type: string;
  distance_km: number;
  fare: number;
  status: string;
  created_at: string;
  commission_amount: number;
  driver_net_earning: number;
  payment_method: string;
  stops?: Array<{
    sequence: number;
    address: string;
    lat?: number;
    lng?: number;
    status?: string;
    contact_name?: string | null;
    contact_phone?: string | null;
  }>;
  is_multi_stop?: boolean;
  total_stops?: number;
};
type Profile = { id: string; name: string; phone: string; active_mode: string; is_online: boolean };

function AdminPage() {
  const { role, loading } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState("overview");
  const [adminSearch, setAdminSearch] = useState("");
  // Keep searchable shortcuts aligned with the admin tabs rendered below.
  const adminShortcuts = [
    { value: "overview", label: "Overview", group: "Dashboard" },
    { value: "accounts", label: "Authentication & Accounts", group: "People" },
    { value: "team", label: "Team Access & HR", group: "People" },
    { value: "drivers", label: "Drivers", group: "People" },
    { value: "kyc", label: "KYC Review", group: "People" },
    { value: "customers", label: "Customers", group: "People" },
    { value: "trips", label: "Live Trips", group: "Operations" },
    { value: "fares", label: "Fares & Commission", group: "Finance" },
    { value: "incentives", label: "Driver Incentives", group: "Finance" },
    { value: "coupons", label: "Coupons & Promotions", group: "Finance" },
    { value: "payouts", label: "Payouts", group: "Finance" },
    { value: "disputes", label: "Disputes", group: "Support" },
    { value: "issues", label: "Trip Issues", group: "Operations" },
    { value: "passes", label: "Driver Passes", group: "Operations" },
    { value: "audit", label: "Audit & Security", group: "Settings" },
    { value: "sms", label: "SMS Delivery Log", group: "Support" },
    { value: "broadcast", label: "Broadcast", group: "Support" },
    { value: "business", label: "Business & Tax", group: "Settings" },
    { value: "legal", label: "Legal Documents", group: "Settings" },
    { value: "support", label: "Support & Grievance", group: "Support" },
  ];
  const matchingAdminShortcuts = adminShortcuts.filter((item) =>
    `${item.label} ${item.group}`.toLowerCase().includes(adminSearch.trim().toLowerCase()),
  );
  const [drill, setDrill] = useState<{
    kind: "bookings" | "profiles";
    title: string;
    rows: AnyRow[];
    showCommission?: boolean;
  } | null>(null);

  const bookings = useQuery({
    queryKey: ["admin-bookings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bookings")
        .select(BOOKING_FIELDS)
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data ?? []) as unknown as Booking[];
    },
  });

  useEffect(() => {
    const ch = supabase
      .channel("admin-operations-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, () => {
        void qc.invalidateQueries({ queryKey: ["admin-bookings"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "trip_issues" }, () => {
        void qc.invalidateQueries({ queryKey: ["admin-trip-issues"] });
      })
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "driver_booking_passes" },
        () => {
          void qc.invalidateQueries({ queryKey: ["admin-driver-booking-passes"] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [qc]);

  const profiles = useQuery({
    queryKey: ["admin-profiles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, name, phone, active_mode, is_online");
      if (error) throw error;
      return (data ?? []) as Profile[];
    },
  });

  const userRoles = useQuery({
    queryKey: ["admin-user-roles"],
    queryFn: async () => {
      const { data, error } = await supabase.from("user_roles").select("user_id, role");
      if (error) throw error;
      return data ?? [];
    },
  });

  const wallets = useQuery({
    queryKey: ["admin-wallets"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("wallet_accounts")
        .select("user_id, cash_balance, coins_balance");
      if (error) throw error;
      return data ?? [];
    },
  });

  const smsLogs = useQuery({
    queryKey: ["admin-sms-logs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sms_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data ?? [];
    },
  });

  const incentives = useQuery({
    queryKey: ["admin-incentives"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("driver_incentive_config")
        .select("*")
        .order("rides_required");
      if (error) throw error;
      return data ?? [];
    },
  });

  const coupons = useQuery({
    queryKey: ["admin-coupons"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("coupons")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  useEffect(() => {
    const ch = supabase
      .channel("admin-feed")
      .on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, () =>
        qc.invalidateQueries({ queryKey: ["admin-bookings"] }),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "sms_logs" }, () =>
        qc.invalidateQueries({ queryKey: ["admin-sms-logs"] }),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, () =>
        qc.invalidateQueries({ queryKey: ["admin-profiles"] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [qc]);

  const profileMap = useMemo(() => {
    const m = new Map<string, Profile>();
    (profiles.data ?? []).forEach((p) => m.set(p.id, p));
    return m;
  }, [profiles.data]);

  const rolesByUser = useMemo(() => {
    const m = new Map<string, string[]>();
    (userRoles.data ?? []).forEach((r) => {
      const arr = m.get(r.user_id) ?? [];
      arr.push(r.role);
      m.set(r.user_id, arr);
    });
    return m;
  }, [userRoles.data]);

  const walletMap = useMemo(() => {
    const m = new Map<string, { cash_balance: number; coins_balance: number }>();
    (wallets.data ?? []).forEach((w) => m.set(w.user_id, w));
    return m;
  }, [wallets.data]);

  if (loading)
    return (
      <Center>
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
      </Center>
    );
  // Role-gated in AdminGate above (and again by the database on every action).
  void role;

  const all = bookings.data ?? [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayBookings = all.filter((b) => new Date(b.created_at) >= today);
  const pending = all.filter((b) => b.status === "pending").length;
  const active = all.filter((b) => b.status === "accepted" || b.status === "in_progress");
  const completedAll = all.filter((b) => b.status === "completed");
  const completedToday = todayBookings.filter((b) => b.status === "completed");
  const revenueToday = completedToday.reduce((s, b) => s + Number(b.fare), 0);
  const commissionAll = completedAll.reduce((s, b) => s + Number(b.commission_amount ?? 0), 0);
  const revenueAll = completedAll.reduce((s, b) => s + Number(b.fare), 0);

  const drivers = (profiles.data ?? []).filter((p) => rolesByUser.get(p.id)?.includes("driver"));
  const customers = (profiles.data ?? []).filter(
    (p) =>
      (rolesByUser.get(p.id) ?? ["customer"]).includes("customer") &&
      !rolesByUser.get(p.id)?.includes("driver"),
  );
  const onlineDrivers = drivers.filter((d) => d.is_online).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl tracking-wide text-secondary">Admin Console</h2>
          <p className="text-sm text-muted-foreground">MiniPort operations · Faridabad</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            className="text-destructive"
            onClick={() => void signOutEverywhere(qc, "/admin/login")}
          >
            <LogOut className="h-3.5 w-3.5" /> Log out
          </Button>
        </div>
      </div>

      <section className="surface-card space-y-3 p-4">
        <div>
          <h3 className="text-sm font-semibold text-secondary">Find an admin feature</h3>
          <p className="text-xs text-muted-foreground">
            Search by feature or business area, then open it directly.
          </p>
        </div>
        <Input
          value={adminSearch}
          onChange={(event) => setAdminSearch(event.target.value)}
          placeholder="Search bookings, drivers, payouts, support, settings..."
          aria-label="Search admin features"
        />
        {adminSearch.trim() && (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {matchingAdminShortcuts.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => {
                  setTab(item.value);
                  setAdminSearch("");
                }}
                className="flex min-h-12 items-center justify-between rounded-lg border border-border bg-background px-3 py-2 text-left text-sm transition-colors hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="font-medium text-secondary">{item.label}</span>
                <span className="ml-2 text-xs text-muted-foreground">{item.group}</span>
              </button>
            ))}
            {matchingAdminShortcuts.length === 0 && (
              <p className="text-sm text-muted-foreground">
                No matching feature. Try another keyword.
              </p>
            )}
          </div>
        )}
        {!adminSearch.trim() && (
          <div className="flex flex-wrap gap-2">
            {["Operations", "People", "Finance", "Support", "Settings"].map((group) => (
              <button
                key={group}
                type="button"
                onClick={() => setAdminSearch(group)}
                className="rounded-full border border-border px-3 py-1 text-xs font-medium text-muted-foreground hover:bg-muted"
              >
                {group}
              </button>
            ))}
          </div>
        )}
      </section>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex h-auto w-full flex-nowrap justify-start gap-1 overflow-x-auto overflow-y-hidden bg-muted/50">
          <TabsTrigger value="accounts" className="shrink-0 whitespace-nowrap gap-1.5">
            \n <UserCog className="h-3.5 w-3.5" />
            \n Authentication\n{" "}
          </TabsTrigger>
          \n{" "}
          <TabsTrigger value="team" className="shrink-0 whitespace-nowrap gap-1.5">
            <UserCog className="h-3.5 w-3.5" />
            Team Access
          </TabsTrigger>
          <TabsTrigger value="overview" className="shrink-0 whitespace-nowrap gap-1.5">
            <LayoutDashboard className="h-3.5 w-3.5" />
            Overview
          </TabsTrigger>
          <TabsTrigger value="drivers" className="shrink-0 whitespace-nowrap gap-1.5">
            <UserCog className="h-3.5 w-3.5" />
            Drivers
          </TabsTrigger>
          <TabsTrigger value="kyc" className="shrink-0 whitespace-nowrap gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" />
            KYC Review
          </TabsTrigger>
          <TabsTrigger value="customers" className="shrink-0 whitespace-nowrap gap-1.5">
            <UserRound className="h-3.5 w-3.5" />
            Customers
          </TabsTrigger>
          <TabsTrigger value="trips" className="shrink-0 whitespace-nowrap gap-1.5">
            <Radio className="h-3.5 w-3.5" />
            Live Trips
          </TabsTrigger>
          <TabsTrigger value="fares" className="shrink-0 whitespace-nowrap gap-1.5">
            <Percent className="h-3.5 w-3.5" />
            Fares & Commission
          </TabsTrigger>
          <TabsTrigger value="incentives" className="shrink-0 whitespace-nowrap gap-1.5">
            <Trophy className="h-3.5 w-3.5" />
            Incentives
          </TabsTrigger>
          <TabsTrigger value="coupons" className="shrink-0 whitespace-nowrap gap-1.5">
            <Ticket className="h-3.5 w-3.5" />
            Coupons
          </TabsTrigger>
          <TabsTrigger value="payouts" className="shrink-0 whitespace-nowrap gap-1.5">
            <WalletIcon className="h-3.5 w-3.5" />
            Payouts
          </TabsTrigger>
          <TabsTrigger value="disputes" className="shrink-0 whitespace-nowrap gap-1.5">
            <Ban className="h-3.5 w-3.5" />
            Disputes
          </TabsTrigger>
          <TabsTrigger value="issues" className="shrink-0 whitespace-nowrap gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Trip Issues
          </TabsTrigger>
          <TabsTrigger value="passes" className="shrink-0 whitespace-nowrap gap-1.5">
            <Clock3 className="h-3.5 w-3.5" />
            Driver Passes
          </TabsTrigger>
          <TabsTrigger value="audit" className="shrink-0 whitespace-nowrap gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" />
            Audit & Security
          </TabsTrigger>
          <TabsTrigger value="sms" className="shrink-0 whitespace-nowrap gap-1.5">
            <MessageSquare className="h-3.5 w-3.5" />
            SMS Log
          </TabsTrigger>
          <TabsTrigger value="broadcast" className="shrink-0 whitespace-nowrap gap-1.5">
            <Send className="h-3.5 w-3.5" />
            Broadcast
          </TabsTrigger>
          <TabsTrigger value="business" className="shrink-0 whitespace-nowrap gap-1.5">
            <Landmark className="h-3.5 w-3.5" />
            Business &amp; Tax
          </TabsTrigger>
          <TabsTrigger value="legal" className="shrink-0 whitespace-nowrap gap-1.5">
            <FileText className="h-3.5 w-3.5" />
            Legal Documents
          </TabsTrigger>
          <TabsTrigger value="support" className="shrink-0 whitespace-nowrap gap-1.5">
            <MessageSquare className="h-3.5 w-3.5" />
            Support &amp; Grievance
          </TabsTrigger>
        </TabsList>
        <TabsContent value="team" className="space-y-6">
          <StaffAccessTab />
          <StaffOperationsTab />
        </TabsContent>
        <TabsContent value="accounts" className="space-y-4">
          \n <AccountManagementTab />
          \n{" "}
        </TabsContent>
        \n\n {/* OVERVIEW */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat
              icon={<IndianRupee className="h-4 w-4" />}
              label="Revenue Today"
              value={`₹${revenueToday.toFixed(0)}`}
              tone="primary"
              onClick={() =>
                setDrill({
                  kind: "bookings",
                  title: "Revenue today — bookings",
                  rows: completedToday,
                })
              }
            />
            <Stat
              icon={<IndianRupee className="h-4 w-4" />}
              label="Commission (all)"
              value={`₹${commissionAll.toFixed(0)}`}
              tone="success"
              onClick={() =>
                setDrill({
                  kind: "bookings",
                  title: "Commission — completed bookings",
                  rows: completedAll,
                  showCommission: true,
                })
              }
            />
            <Stat
              icon={<Truck className="h-4 w-4" />}
              label="Live trips"
              value={active.length}
              tone="warning"
              onClick={() => setDrill({ kind: "bookings", title: "Live trips", rows: active })}
            />
            <Stat
              icon={<Truck className="h-4 w-4" />}
              label="Completed today"
              value={completedToday.length}
              tone="ink"
              onClick={() =>
                setDrill({ kind: "bookings", title: "Completed today", rows: completedToday })
              }
            />
            <Stat
              icon={<Users className="h-4 w-4" />}
              label="Drivers"
              value={`${onlineDrivers}/${drivers.length}`}
              tone="primary"
              onClick={() => setDrill({ kind: "profiles", title: "Drivers", rows: drivers })}
            />
            <Stat
              icon={<Users className="h-4 w-4" />}
              label="Customers"
              value={customers.length}
              tone="ink"
              onClick={() => setDrill({ kind: "profiles", title: "Customers", rows: customers })}
            />
            <Stat
              icon={<Truck className="h-4 w-4" />}
              label="Pending req."
              value={pending}
              tone="warning"
              onClick={() =>
                setDrill({
                  kind: "bookings",
                  title: "Pending requests",
                  rows: all.filter((b) => b.status === "pending"),
                })
              }
            />
            <Stat
              icon={<IndianRupee className="h-4 w-4" />}
              label="Lifetime revenue"
              value={`₹${revenueAll.toFixed(0)}`}
              tone="success"
              onClick={() =>
                setDrill({
                  kind: "bookings",
                  title: "Lifetime revenue — completed bookings",
                  rows: completedAll,
                })
              }
            />
          </div>

          <SystemStatus />

          <section className="surface-card">
            <div className="border-b border-border px-4 py-3">
              <h3 className="font-display text-xl tracking-wide text-secondary">Recent bookings</h3>
            </div>
            <BookingsList
              bookings={all.slice(0, 15)}
              profileMap={profileMap}
              loading={bookings.isLoading}
              error={bookings.isError}
              onRetry={() => bookings.refetch()}
            />
          </section>

          <DrillDownDialog
            open={!!drill}
            onOpenChange={(o) => !o && setDrill(null)}
            title={drill?.title ?? ""}
            rows={drill?.rows ?? []}
            columns={
              (drill?.kind === "profiles"
                ? profileDrillColumns
                : bookingDrillColumns(drill?.showCommission)) as DrillDownColumn<AnyRow>[]
            }
            searchFn={
              drill?.kind === "profiles"
                ? (row: AnyRow, q: string) =>
                    row.name?.toLowerCase().includes(q.toLowerCase()) || row.phone?.includes(q)
                : (row: AnyRow, q: string) => {
                    const query = q.toLowerCase();
                    const customer = profileMap.get(row.customer_id);
                    const driver = row.driver_id ? profileMap.get(row.driver_id) : null;
                    return (
                      row.pickup_address?.toLowerCase().includes(query) ||
                      row.drop_address?.toLowerCase().includes(query) ||
                      customer?.name?.toLowerCase().includes(query) ||
                      driver?.name?.toLowerCase().includes(query) ||
                      row.status?.toLowerCase().includes(query)
                    );
                  }
            }
          />
        </TabsContent>
        {/* DRIVERS */}
        <TabsContent value="drivers">
          <DriversTab
            drivers={drivers}
            walletMap={walletMap}
            bookings={all}
            onChanged={() => {
              qc.invalidateQueries({ queryKey: ["admin-profiles"] });
              qc.invalidateQueries({ queryKey: ["admin-wallets"] });
            }}
          />
        </TabsContent>
        {/* KYC REVIEW */}
        <TabsContent value="kyc">
          <KycReviewTab />
        </TabsContent>
        {/* CUSTOMERS */}
        <TabsContent value="customers">
          <CustomersTab
            customers={customers}
            bookings={all}
            loading={profiles.isLoading || userRoles.isLoading}
            error={profiles.isError || userRoles.isError}
            onRetry={() => {
              void profiles.refetch();
              void userRoles.refetch();
            }}
          />
        </TabsContent>
        {/* LIVE TRIPS */}
        <TabsContent value="trips">
          <LiveTripsTab
            bookings={all}
            profileMap={profileMap}
            drivers={drivers}
            onChanged={() => qc.invalidateQueries({ queryKey: ["admin-bookings"] })}
          />
        </TabsContent>
        {/* FARES */}
        <TabsContent value="fares">
          <FaresVehiclesTab
            lifetimeCommission={all
              .filter((b) => b.status === "completed")
              .reduce((sum, b) => sum + Number(b.commission_amount ?? 0), 0)}
          />
        </TabsContent>
        {/* INCENTIVES */}
        <TabsContent value="incentives">
          <IncentivesTab
            tiers={incentives.data ?? []}
            onChanged={() => qc.invalidateQueries({ queryKey: ["admin-incentives"] })}
          />
        </TabsContent>
        {/* COUPONS */}
        <TabsContent value="coupons">
          <CouponsTab
            coupons={coupons.data ?? []}
            onChanged={() => qc.invalidateQueries({ queryKey: ["admin-coupons"] })}
          />
        </TabsContent>
        {/* PAYOUTS */}
        <TabsContent value="payouts">
          <WithdrawalsTab />
        </TabsContent>
        {/* DISPUTES */}
        <TabsContent value="disputes">
          <DisputesTab profileMap={profileMap} />
        </TabsContent>
        <TabsContent value="issues">
          <TripIssuesTab profileMap={profileMap} />
        </TabsContent>
        <TabsContent value="passes">
          <DriverPassesTab />
        </TabsContent>
        {/* AUDIT & SECURITY */}
        <TabsContent value="audit">
          <AuditTab profileMap={profileMap} />
        </TabsContent>
        {/* SMS */}
        <TabsContent value="sms">
          <SmsLogsSection logs={smsLogs.data ?? []} />
        </TabsContent>
        {/* BROADCAST */}
        <TabsContent value="broadcast">
          <BroadcastTab drivers={drivers} customers={customers} />
        </TabsContent>
        {/* BUSINESS & TAX — read-only until the post-pilot storage is approved */}
        <TabsContent value="business">
          <BusinessTaxTab />
        </TabsContent>
        <TabsContent value="legal">
          <LegalDocumentsTab />
        </TabsContent>
        <TabsContent value="support">
          <SupportGrievanceTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* ============================== Drivers ============================== */
function DriversTab({
  drivers,
  walletMap,
  bookings,
  onChanged,
}: {
  drivers: Profile[];
  walletMap: Map<string, { cash_balance: number; coins_balance: number }>;
  bookings: Booking[];
  onChanged: () => void;
}) {
  const [q, setQ] = useState("");
  const [topupFor, setTopupFor] = useState<Profile | null>(null);
  const [kycFor, setKycFor] = useState<Profile | null>(null);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const filtered = drivers.filter(
    (d) => !q || d.name.toLowerCase().includes(q.toLowerCase()) || d.phone.includes(q),
  );

  const onTrip = (id: string) =>
    bookings.some(
      (b) => b.driver_id === id && (b.status === "accepted" || b.status === "in_progress"),
    );

  const toggleBlock = async (d: Profile) => {
    // "Block" = force offline
    const { error } = await supabase.from("profiles").update({ is_online: false }).eq("id", d.id);
    if (error) return toast.error(error.message);
    toast.success(`${d.name} taken offline`);
    onChanged();
  };

  const doTopup = async () => {
    if (!topupFor) return;
    const delta = Number(amount);
    if (!Number.isFinite(delta) || delta === 0) return toast.error("Enter a non-zero amount");
    if (!reason.trim()) return toast.error("Add a reason for this adjustment");
    setBusy(true);
    // The balance change is applied inside the database so the amount can never
    // be decided by the browser, and every adjustment is recorded.
    const { data, error } = await supabase.rpc("admin_adjust_wallet", {
      _user_id: topupFor.id,
      _delta: delta,
      _reason: reason.trim(),
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(`Wallet updated by ₹${delta} · new balance ₹${Number(data ?? 0).toFixed(0)}`);
    setTopupFor(null);
    setAmount("");
    setReason("");
    onChanged();
  };

  return (
    <section className="surface-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h3 className="font-display text-xl tracking-wide text-secondary">Driver management</h3>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name / phone"
            className="h-9 w-full min-w-0 pl-7 text-xs sm:w-52"
          />
        </div>
      </div>
      <div className="divide-y divide-border">
        {filtered.length === 0 && (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">No drivers.</p>
        )}
        {filtered.map((d) => {
          const w = walletMap.get(d.id);
          const busy = onTrip(d.id);
          const status = busy ? "On trip" : d.is_online ? "Online" : "Offline";
          const trips = bookings.filter(
            (b) => b.driver_id === d.id && b.status === "completed",
          ).length;
          return (
            <div
              key={d.id}
              className="grid gap-2 px-4 py-3 sm:grid-cols-[1fr_auto] sm:items-center"
            >
              <div>
                <p className="text-sm font-semibold text-secondary">
                  {d.name}
                  <span className="ml-2 text-xs font-normal text-muted-foreground">{d.phone}</span>
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Badge className={statusTone(status)}>{status}</Badge>
                  <span>
                    Trips: <strong className="text-secondary">{trips}</strong>
                  </span>
                  <span>
                    Cash wallet:{" "}
                    <strong className="text-secondary">
                      ₹{Number(w?.cash_balance ?? 0).toFixed(0)}
                    </strong>
                  </span>
                  <span>
                    Coins:{" "}
                    <strong className="text-secondary">
                      {Number(w?.coins_balance ?? 0).toFixed(0)}
                    </strong>
                  </span>
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setTopupFor(d)}>
                  <WalletIcon className="mr-1 h-3.5 w-3.5" />
                  Top-up
                </Button>
                <Button size="sm" variant="outline" onClick={() => toggleBlock(d)} disabled={busy}>
                  <Ban className="mr-1 h-3.5 w-3.5" />
                  Force offline
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setKycFor(d)}>
                  <ShieldCheck className="mr-1 h-3.5 w-3.5" />
                  KYC
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={!!kycFor} onOpenChange={(o) => !o && setKycFor(null)}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Documents — {kycFor?.name}</DialogTitle>
          </DialogHeader>
          {kycFor && <KycReviewTab driverId={kycFor.id} />}
        </DialogContent>
      </Dialog>

      <Dialog open={!!topupFor} onOpenChange={(o) => !o && setTopupFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adjust wallet — {topupFor?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label>Amount (₹, negative to deduct)</Label>
            <Input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 500"
            />
            <Label>Reason (recorded in the activity log)</Label>
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Refund for cancelled trip #1234"
            />
            <p className="text-xs text-muted-foreground">
              Current cash: ₹
              {Number(walletMap.get(topupFor?.id ?? "")?.cash_balance ?? 0).toFixed(0)}
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTopupFor(null)}>
              Cancel
            </Button>
            <Button onClick={doTopup} disabled={busy || !amount || !reason.trim()}>
              {busy ? "Saving..." : "Apply"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/* ============================== Customers ============================== */
function CustomersTab({
  customers,
  bookings,
  loading,
  error,
  onRetry,
}: {
  customers: Profile[];
  bookings: Booking[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
}) {
  const [q, setQ] = useState("");
  const filtered = customers.filter(
    (c) =>
      !q ||
      String(c.name ?? "")
        .toLowerCase()
        .includes(q.toLowerCase()) ||
      String(c.phone ?? "").includes(q),
  );

  return (
    <section className="surface-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h3 className="font-display text-xl tracking-wide text-secondary">
          Customers ({customers.length})
        </h3>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search"
            className="h-8 w-52 pl-7 text-xs"
          />
        </div>
      </div>
      {loading ? (
        <div className="px-4 py-10 text-center text-sm text-muted-foreground">
          <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />
          Loading customer accounts…
        </div>
      ) : error ? (
        <div className="px-4 py-8 text-center text-sm">
          <p className="text-muted-foreground">
            Customer accounts could not be loaded. Check the connection or admin permissions.
          </p>
          <Button size="sm" variant="outline" className="mt-3" onClick={onRetry}>
            Retry
          </Button>
        </div>
      ) : (
        <div className="divide-y divide-border">
          {filtered.map((c) => {
            const trips = bookings.filter((b) => b.customer_id === c.id);
            const active = trips.filter(
              (b) =>
                b.status === "accepted" || b.status === "in_progress" || b.status === "pending",
            ).length;
            const spend = trips
              .filter((b) => b.status === "completed")
              .reduce((s, b) => s + Number(b.fare), 0);
            return (
              <div
                key={c.id}
                className="grid gap-1 px-4 py-3 sm:grid-cols-[1fr_auto] sm:items-center"
              >
                <div>
                  <p className="text-sm font-semibold text-secondary">
                    {c.name}
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      {c.phone}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Total bookings: <strong className="text-secondary">{trips.length}</strong> ·
                    Active: <strong className="text-secondary">{active}</strong> · Spend:{" "}
                    <strong className="text-secondary">₹{spend.toFixed(0)}</strong>
                  </p>
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">No customers.</p>
          )}
        </div>
      )}
    </section>
  );
}

/* ============================== Live Trips ============================== */
function LiveTripsTab({
  bookings,
  profileMap,
  drivers,
  onChanged,
}: {
  bookings: Booking[];
  profileMap: Map<string, Profile>;
  drivers: Profile[];
  onChanged: () => void;
}) {
  const [statusFilter, setStatusFilter] = useState<
    "all" | "searching" | "accepted" | "in_transit" | "completed" | "cancelled"
  >("all");
  const [assignFor, setAssignFor] = useState<Booking | null>(null);
  const [driverId, setDriverId] = useState<string>("");
  const [cancelFor, setCancelFor] = useState<Booking | null>(null);
  const [detailsFor, setDetailsFor] = useState<Booking | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [busy, setBusy] = useState(false);

  const doCancel = async () => {
    if (!cancelFor || cancelReason.trim().length < 4) return;
    setBusy(true);
    // Cancellation runs in the database: it refuses closed trips and records who cancelled.
    const { error } = await supabase.rpc("admin_cancel_booking", {
      _booking_id: cancelFor.id,
      _reason: cancelReason.trim(),
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Trip cancelled");
    setCancelFor(null);
    setCancelReason("");
    onChanged();
  };

  const assign = async () => {
    if (!assignFor || !driverId) return;
    setBusy(true);
    // Eligibility (approved, free driver) is checked in the database, not here.
    const { error } = await supabase.rpc("admin_assign_driver", {
      _booking_id: assignFor.id,
      _driver_id: driverId,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Driver assigned");
    setAssignFor(null);
    setDriverId("");
    onChanged();
  };

  const availableDrivers = drivers.filter(
    (d) =>
      d.is_online &&
      !bookings.some(
        (b) => b.driver_id === d.id && (b.status === "accepted" || b.status === "in_progress"),
      ),
  );
  const filteredTrips = bookings.filter((b) => {
    if (statusFilter === "all") return true;
    if (statusFilter === "searching") return b.status === "pending";
    if (statusFilter === "in_transit") return b.status === "in_progress";
    return b.status === statusFilter;
  });

  return (
    <section className="surface-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div>
          <h3 className="font-display text-xl tracking-wide text-secondary">
            Trip monitor ({filteredTrips.length})
          </h3>
          <p className="text-xs text-muted-foreground">
            Live booking status and manual driver assignment.
          </p>
        </div>
        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}
        >
          <SelectTrigger className="h-9 w-36 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="searching">Searching</SelectItem>
            <SelectItem value="accepted">Accepted</SelectItem>
            <SelectItem value="in_transit">In transit</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="divide-y divide-border">
        {filteredTrips.length === 0 && (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">No live trips.</p>
        )}
        {filteredTrips.map((b) => {
          const meta = STATUS_META[b.status] ?? STATUS_META.pending;
          const customer = b.customer_id ? profileMap.get(b.customer_id) : null;
          const driver = b.driver_id ? profileMap.get(b.driver_id) : null;
          return (
            <div key={b.id} className="grid gap-2 px-4 py-3 sm:grid-cols-[1fr_auto] sm:items-start">
              <div className="min-w-0">
                <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Badge className={tone(meta.tone)}>{meta.label}</Badge>
                  {b.is_multi_stop && (
                    <Badge className="bg-primary text-primary-foreground hover:bg-primary">
                      Multi-Stop
                    </Badge>
                  )}
                  <span>
                    {vehicleLabel(b.vehicle_type)} · {b.distance_km} km · ₹
                    {Number(b.fare).toFixed(0)}
                  </span>
                </div>
                <p className="flex items-start gap-1.5 text-sm text-secondary">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 text-primary" />
                  {b.pickup_address}
                </p>
                <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
                  <ArrowRight className="mt-0.5 h-3.5 w-3.5" />
                  {b.drop_address}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Customer: <span className="text-secondary">{customer?.name ?? "—"}</span>
                  {driver ? (
                    <>
                      {" "}
                      · Driver: <span className="text-secondary">{driver.name}</span>
                    </>
                  ) : (
                    <>
                      {" "}
                      · <span className="text-warning">Unassigned</span>
                    </>
                  )}
                </p>
                {b.is_multi_stop && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(b.stops ?? []).map((stop) => (
                      <Badge key={stop.sequence} variant="outline" className="text-[10px]">
                        Stop {stop.sequence}: {stop.address}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex flex-col gap-1.5">
                <Button size="sm" variant="outline" onClick={() => setDetailsFor(b)}>
                  Route details
                </Button>
                {b.status === "pending" && (
                  <Button size="sm" variant="outline" onClick={() => setAssignFor(b)}>
                    {driver ? "Reassign driver" : "Assign driver"}
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => setCancelFor(b)}>
                  Cancel
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={!!assignFor} onOpenChange={(o) => !o && setAssignFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign driver</DialogTitle>
          </DialogHeader>
          <Select value={driverId} onValueChange={setDriverId}>
            <SelectTrigger>
              <SelectValue placeholder="Choose an online driver" />
            </SelectTrigger>
            <SelectContent>
              {availableDrivers.length === 0 && (
                <div className="px-2 py-4 text-center text-xs text-muted-foreground">
                  No drivers online
                </div>
              )}
              {availableDrivers.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.name} · {d.phone}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignFor(null)}>
              Cancel
            </Button>
            <Button onClick={assign} disabled={!driverId || busy}>
              {busy ? "Assigning..." : "Assign"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!detailsFor} onOpenChange={(o) => !o && setDetailsFor(null)}>
        <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Trip route details</DialogTitle>
          </DialogHeader>
          {detailsFor && (
            <div className="space-y-3">
              <div className="rounded-lg border p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    className={tone((STATUS_META[detailsFor.status] ?? STATUS_META.pending).tone)}
                  >
                    {(STATUS_META[detailsFor.status] ?? STATUS_META.pending).label}
                  </Badge>
                  {detailsFor.is_multi_stop && (
                    <Badge className="bg-primary text-primary-foreground hover:bg-primary">
                      Multi-Stop
                    </Badge>
                  )}
                </div>
                <div className="mt-3 space-y-2">
                  <p className="text-sm font-medium text-secondary">
                    Pickup: {detailsFor.pickup_address}
                  </p>
                  {(detailsFor.stops ?? []).map((stop) => (
                    <p key={stop.sequence} className="text-sm text-warning-foreground">
                      Stop {stop.sequence}: {stop.address}
                    </p>
                  ))}
                  <p className="text-sm font-medium text-secondary">
                    Final Drop: {detailsFor.drop_address}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-md border p-2">
                  Stops: <strong>{detailsFor.total_stops ?? 1}</strong>
                </div>
                <div className="rounded-md border p-2">
                  Fare: <strong>₹{Number(detailsFor.fare).toFixed(0)}</strong>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!cancelFor}
        onOpenChange={(o) => {
          if (!o) {
            setCancelFor(null);
            setCancelReason("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel this trip?</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              {cancelFor?.pickup_address} → {cancelFor?.drop_address}
            </p>
            <Label>Reason (shared with the customer and recorded)</Label>
            <Input
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="e.g. No driver available in the area"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelFor(null)}>
              Keep trip
            </Button>
            <Button
              variant="destructive"
              onClick={doCancel}
              disabled={busy || cancelReason.trim().length < 4}
            >
              {busy ? "Cancelling..." : "Cancel trip"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/* ============================== Incentives ============================== */
function IncentivesTab({ tiers, onChanged }: { tiers: AnyRow[]; onChanged: () => void }) {
  const [rides, setRides] = useState("");
  const [bonus, setBonus] = useState("");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [editTier, setEditTier] = useState<AnyRow | null>(null);
  const [editRides, setEditRides] = useState("");
  const [editBonus, setEditBonus] = useState("");
  const [editLabel, setEditLabel] = useState("");
  const [editBusy, setEditBusy] = useState(false);

  const add = async () => {
    const r = Number(rides),
      b = Number(bonus);
    if (!r || !b || !label) return toast.error("Fill all fields");
    setBusy(true);
    const { error } = await supabase
      .from("driver_incentive_config")
      .upsert(
        { rides_required: r, bonus_amount: b, label, active: true },
        { onConflict: "rides_required" },
      );
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Incentive tier saved");
    setRides("");
    setBonus("");
    setLabel("");
    onChanged();
  };

  const toggle = async (t: AnyRow) => {
    const { error } = await supabase
      .from("driver_incentive_config")
      .update({ active: !t.active })
      .eq("id", t.id);
    if (error) return toast.error(error.message);
    toast.success(t.active ? "Tier paused" : "Tier activated");
    onChanged();
  };

  const openEdit = (t: AnyRow) => {
    setEditTier(t);
    setEditRides(String(t.rides_required));
    setEditBonus(String(t.bonus_amount));
    setEditLabel(t.label);
  };

  const saveEdit = async () => {
    if (!editTier) return;
    const r = Number(editRides),
      b = Number(editBonus);
    if (!r || !b || !editLabel) return toast.error("Fill all fields");
    setEditBusy(true);
    const { error } = await supabase
      .from("driver_incentive_config")
      .update({ rides_required: r, bonus_amount: b, label: editLabel })
      .eq("id", editTier.id);
    setEditBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Tier updated");
    setEditTier(null);
    onChanged();
  };

  return (
    <div className="space-y-4">
      <section className="surface-card p-4">
        <h3 className="font-display text-xl tracking-wide text-secondary">Add tier</h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-[100px_120px_1fr_auto] sm:items-end">
          <div>
            <Label className="text-xs">Rides</Label>
            <Input type="number" value={rides} onChange={(e) => setRides(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">Bonus (₹)</Label>
            <Input type="number" value={bonus} onChange={(e) => setBonus(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">Label</Label>
            <Input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. 10 rides = ₹200"
            />
          </div>
          <Button onClick={add} disabled={busy}>
            {busy ? "Saving..." : "Save tier"}
          </Button>
        </div>
      </section>

      <section className="surface-card">
        <div className="border-b border-border px-4 py-3">
          <h3 className="font-display text-xl tracking-wide text-secondary">Incentive tiers</h3>
        </div>
        <div className="divide-y divide-border">
          {tiers.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">
              No incentive tiers yet.
            </p>
          )}
          {tiers.map((t) => (
            <div key={t.id} className="flex items-center justify-between px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-secondary">{t.label}</p>
                <p className="text-xs text-muted-foreground">
                  {t.rides_required} rides → ₹{Number(t.bonus_amount).toFixed(0)}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Button size="sm" variant="outline" onClick={() => openEdit(t)}>
                  Edit
                </Button>
                <span className="text-xs text-muted-foreground">
                  {t.active ? "Active" : "Paused"}
                </span>
                <Switch checked={t.active} onCheckedChange={() => toggle(t)} />
              </div>
            </div>
          ))}
        </div>
      </section>

      <Dialog open={!!editTier} onOpenChange={(o) => !o && setEditTier(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit tier</DialogTitle>
          </DialogHeader>
          <div className="grid gap-2">
            <div>
              <Label className="text-xs">Rides required</Label>
              <Input
                type="number"
                value={editRides}
                onChange={(e) => setEditRides(e.target.value)}
              />
            </div>
            <div>
              <Label className="text-xs">Bonus (₹)</Label>
              <Input
                type="number"
                value={editBonus}
                onChange={(e) => setEditBonus(e.target.value)}
              />
            </div>
            <div>
              <Label className="text-xs">Label</Label>
              <Input value={editLabel} onChange={(e) => setEditLabel(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTier(null)}>
              Cancel
            </Button>
            <Button onClick={saveEdit} disabled={editBusy}>
              {editBusy ? "Saving..." : "Save changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ============================== Coupons ============================== */
type CouponForm = {
  code: string;
  kind: "flat" | "percent";
  value: string;
  minFare: string;
  maxDiscount: string;
  maxUses: string;
  maxUsesPerUser: string;
  expiresAt: string;
};
const emptyCouponForm: CouponForm = {
  code: "",
  kind: "flat",
  value: "",
  minFare: "0",
  maxDiscount: "",
  maxUses: "",
  maxUsesPerUser: "1",
  expiresAt: "",
};

function CouponsTab({ coupons, onChanged }: { coupons: AnyRow[]; onChanged: () => void }) {
  const [form, setForm] = useState<CouponForm>(emptyCouponForm);
  const [busy, setBusy] = useState(false);
  const [editCoupon, setEditCoupon] = useState<AnyRow | null>(null);
  const [editForm, setEditForm] = useState<CouponForm>(emptyCouponForm);
  const [editBusy, setEditBusy] = useState(false);

  const buildPayload = (f: CouponForm) => ({
    code: f.code.trim().toUpperCase(),
    kind: f.kind,
    value: Number(f.value),
    min_fare: Number(f.minFare || 0),
    max_discount: f.maxDiscount ? Number(f.maxDiscount) : null,
    max_uses: f.maxUses ? Number(f.maxUses) : null,
    max_uses_per_user: Math.max(1, Number(f.maxUsesPerUser || 1)),
    expires_at: f.expiresAt ? new Date(f.expiresAt).toISOString() : null,
  });

  const add = async () => {
    if (!form.code || !form.value) return toast.error("Fill code and value");
    setBusy(true);
    const { error } = await supabase
      .from("coupons")
      .insert({ ...buildPayload(form), active: true });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Coupon created");
    setForm(emptyCouponForm);
    onChanged();
  };

  const toggle = async (c: AnyRow) => {
    const { error } = await supabase.from("coupons").update({ active: !c.active }).eq("id", c.id);
    if (error) return toast.error(error.message);
    toast.success(c.active ? "Coupon deactivated" : "Coupon activated");
    onChanged();
  };

  const openEdit = (c: AnyRow) => {
    setEditCoupon(c);
    setEditForm({
      code: c.code,
      kind: c.kind,
      value: String(c.value),
      minFare: String(c.min_fare ?? 0),
      maxDiscount: c.max_discount != null ? String(c.max_discount) : "",
      maxUses: c.max_uses != null ? String(c.max_uses) : "",
      maxUsesPerUser: String(c.max_uses_per_user ?? 1),
      expiresAt: c.expires_at ? new Date(c.expires_at).toISOString().slice(0, 10) : "",
    });
  };

  const saveEdit = async () => {
    if (!editCoupon) return;
    if (!editForm.code || !editForm.value) return toast.error("Fill code and value");
    setEditBusy(true);
    const { error } = await supabase
      .from("coupons")
      .update(buildPayload(editForm))
      .eq("id", editCoupon.id);
    setEditBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Coupon updated");
    setEditCoupon(null);
    onChanged();
  };

  return (
    <div className="space-y-4">
      <section className="surface-card p-4">
        <h3 className="font-display text-xl tracking-wide text-secondary">Create coupon</h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <div>
            <Label className="text-xs">Code</Label>
            <Input
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              placeholder="SAVE20"
            />
          </div>
          <div>
            <Label className="text-xs">Kind</Label>
            <Select
              value={form.kind}
              onValueChange={(v) => setForm({ ...form, kind: v as "flat" | "percent" })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="flat">Flat ₹</SelectItem>
                <SelectItem value="percent">Percent %</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Value</Label>
            <Input
              type="number"
              value={form.value}
              onChange={(e) => setForm({ ...form, value: e.target.value })}
            />
          </div>
          <div>
            <Label className="text-xs">Min fare</Label>
            <Input
              type="number"
              value={form.minFare}
              onChange={(e) => setForm({ ...form, minFare: e.target.value })}
            />
          </div>
          <div>
            <Label className="text-xs">Max discount (₹, optional)</Label>
            <Input
              type="number"
              value={form.maxDiscount}
              onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })}
            />
          </div>
          <div>
            <Label className="text-xs">Max uses (optional)</Label>
            <Input
              type="number"
              value={form.maxUses}
              onChange={(e) => setForm({ ...form, maxUses: e.target.value })}
            />
          </div>
          <div>
            <Label className="text-xs">Uses per customer</Label>
            <Input
              type="number"
              min={1}
              value={form.maxUsesPerUser}
              onChange={(e) => setForm({ ...form, maxUsesPerUser: e.target.value })}
            />
          </div>
          <div>
            <Label className="text-xs">Expires on (optional)</Label>
            <Input
              type="date"
              value={form.expiresAt}
              onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
            />
          </div>
          <div className="flex items-end">
            <Button onClick={add} disabled={busy} className="w-full">
              {busy ? "Creating..." : "Create coupon"}
            </Button>
          </div>
        </div>
      </section>

      <section className="surface-card">
        <div className="border-b border-border px-4 py-3">
          <h3 className="font-display text-xl tracking-wide text-secondary">Coupons</h3>
        </div>
        <div className="divide-y divide-border">
          {coupons.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">No coupons yet.</p>
          )}
          {coupons.map((c) => (
            <div key={c.id} className="flex items-center justify-between gap-2 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-secondary">
                  {c.code}
                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                    {c.kind === "flat" ? `₹${c.value} off` : `${c.value}% off`} · min ₹{c.min_fare}{" "}
                    · used {c.uses}
                    {c.max_uses ? `/${c.max_uses}` : ""}
                    {c.max_discount ? ` · cap ₹${c.max_discount}` : ""}
                    {` · ${String(c.max_uses_per_user ?? 1)}x per customer`}
                    {c.expires_at
                      ? ` · expires ${new Date(c.expires_at).toLocaleDateString("en-IN")}`
                      : ""}
                  </span>
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <Button size="sm" variant="outline" onClick={() => openEdit(c)}>
                  Edit
                </Button>
                <Switch checked={c.active} onCheckedChange={() => toggle(c)} />
              </div>
            </div>
          ))}
        </div>
      </section>

      <Dialog open={!!editCoupon} onOpenChange={(o) => !o && setEditCoupon(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit coupon — {editCoupon?.code}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <Label className="text-xs">Code</Label>
              <Input
                value={editForm.code}
                onChange={(e) => setEditForm({ ...editForm, code: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-xs">Kind</Label>
              <Select
                value={editForm.kind}
                onValueChange={(v) => setEditForm({ ...editForm, kind: v as "flat" | "percent" })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="flat">Flat ₹</SelectItem>
                  <SelectItem value="percent">Percent %</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Value</Label>
              <Input
                type="number"
                value={editForm.value}
                onChange={(e) => setEditForm({ ...editForm, value: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-xs">Min fare</Label>
              <Input
                type="number"
                value={editForm.minFare}
                onChange={(e) => setEditForm({ ...editForm, minFare: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-xs">Max discount</Label>
              <Input
                type="number"
                value={editForm.maxDiscount}
                onChange={(e) => setEditForm({ ...editForm, maxDiscount: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-xs">Max uses</Label>
              <Input
                type="number"
                value={editForm.maxUses}
                onChange={(e) => setEditForm({ ...editForm, maxUses: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-xs">Uses per customer</Label>
              <Input
                type="number"
                min={1}
                value={editForm.maxUsesPerUser}
                onChange={(e) => setEditForm({ ...editForm, maxUsesPerUser: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <Label className="text-xs">Expires on</Label>
              <Input
                type="date"
                value={editForm.expiresAt}
                onChange={(e) => setEditForm({ ...editForm, expiresAt: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditCoupon(null)}>
              Cancel
            </Button>
            <Button onClick={saveEdit} disabled={editBusy}>
              {editBusy ? "Saving..." : "Save changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ============================== Shared ============================== */
function BookingsList({
  bookings,
  profileMap,
  loading,
  error,
  onRetry,
}: {
  bookings: Booking[];
  profileMap: Map<string, Profile>;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
}) {
  if (loading) {
    return (
      <div className="divide-y divide-border">
        {[0, 1, 2].map((i) => (
          <div key={i} className="animate-pulse space-y-2 px-4 py-4">
            <div className="h-3 w-40 rounded bg-muted" />
            <div className="h-4 w-2/3 rounded bg-muted" />
          </div>
        ))}
      </div>
    );
  }
  if (error) {
    return (
      <div className="px-4 py-8 text-center text-sm">
        <p className="text-muted-foreground">
          Could not load bookings. Check the connection and try again.
        </p>
        {onRetry && (
          <Button size="sm" variant="outline" className="mt-3" onClick={onRetry}>
            Retry
          </Button>
        )}
      </div>
    );
  }
  return (
    <div className="divide-y divide-border">
      {bookings.length === 0 && (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">No bookings yet.</p>
      )}
      {bookings.map((b) => {
        const meta = STATUS_META[b.status] ?? STATUS_META.pending;
        const customer = b.customer_id ? profileMap.get(b.customer_id) : null;
        const driver = b.driver_id ? profileMap.get(b.driver_id) : null;
        return (
          <div key={b.id} className="grid gap-2 px-4 py-3 sm:grid-cols-[1fr_auto] sm:items-center">
            <div className="min-w-0">
              <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>{vehicleLabel(b.vehicle_type)}</span>
                <span>·</span>
                <span>{b.distance_km} km</span>
                <span>·</span>
                <span>
                  {new Date(b.created_at).toLocaleString("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </span>
              </div>
              <p className="flex items-start gap-1.5 truncate text-sm font-medium text-secondary">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                {b.pickup_address}
              </p>
              <p className="flex items-start gap-1.5 truncate text-sm text-muted-foreground">
                <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {b.drop_address}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {customer?.name ?? "—"}
                {driver && <> → {driver.name}</>}
              </p>
            </div>
            <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
              <p className="font-display text-xl text-secondary">₹{Number(b.fare).toFixed(0)}</p>
              <Badge className={tone(meta.tone)}>{meta.label}</Badge>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function SmsLogsSection({ logs }: { logs: AnyRow[] }) {
  const qc = useQueryClient();
  const drain = useServerFn(processSmsQueue);
  const [running, setRunning] = useState(false);

  const runQueue = async () => {
    setRunning(true);
    try {
      const r = await drain({ data: { limit: 20 } });
      if (!r.providerConfigured) {
        toast.error("SMS provider is not configured — queued messages stay pending");
      } else {
        toast.success(`Sent ${r.sent} · retrying ${r.retrying} · failed ${r.failed}`);
      }
      await qc.invalidateQueries({ queryKey: ["admin-sms-logs"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not process the queue");
    } finally {
      setRunning(false);
    }
  };

  return (
    <section className="surface-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h3 className="flex items-center gap-2 font-display text-xl tracking-wide text-secondary">
          <MessageSquare className="h-4 w-4 text-primary" /> SMS delivery log
        </h3>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <SmsCount logs={logs as { status: string }[]} status="queued" label="queued" />
          <SmsCount logs={logs as { status: string }[]} status="sending" label="sending" />
          <SmsCount logs={logs as { status: string }[]} status="sent" label="sent" />
          <SmsCount logs={logs as { status: string }[]} status="failed" label="failed" />
          <SmsCount
            logs={logs as { status: string }[]}
            status="not_configured"
            label="not configured"
          />
          <Button size="sm" variant="outline" onClick={runQueue} disabled={running}>
            {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Send queued"}
          </Button>
        </div>
      </div>
      <div className="divide-y divide-border">
        {logs.length === 0 && (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">No SMS events yet.</p>
        )}
        {logs.map((s) => (
          <div key={s.id} className="grid gap-1 px-4 py-3 sm:grid-cols-[1fr_auto] sm:items-center">
            <div className="min-w-0">
              <div className="mb-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <Badge variant="outline" className="uppercase">
                  {s.event}
                </Badge>
                <span className="capitalize">to {s.recipient}</span>
                <span>·</span>
                <span className="font-mono">{s.phone}</span>
                <span>·</span>
                <span>
                  {new Date(s.created_at).toLocaleString("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </span>
              </div>
              <p className="truncate text-sm text-secondary">{s.body}</p>
              <p className="text-xs text-muted-foreground">
                attempt {String(s.attempts ?? 0)} of {String(s.max_attempts ?? 5)}
                {s.last_attempt_at
                  ? ` · last tried ${new Date(String(s.last_attempt_at)).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}`
                  : ""}
              </p>
              {s.error && <p className="text-xs text-destructive">{String(s.error)}</p>}
            </div>
            <Badge className={smsTone(s.status)}>{s.status}</Badge>
          </div>
        ))}
      </div>
    </section>
  );
}

function SmsCount({
  logs,
  status,
  label,
}: {
  logs: Array<{ status: string }>;
  status: string;
  label: string;
}) {
  const n = logs.filter((l) => l.status === status).length;
  return (
    <span>
      <strong className="text-secondary">{n}</strong> {label}
    </span>
  );
}
function smsTone(s: string) {
  switch (s) {
    case "sent":
      return "bg-success text-success-foreground hover:bg-success";
    case "failed":
    case "not_configured":
      return "bg-destructive text-destructive-foreground hover:bg-destructive";
    default:
      return "bg-warning text-warning-foreground hover:bg-warning";
  }
}
function statusTone(s: string) {
  switch (s) {
    case "Online":
      return "bg-success text-success-foreground hover:bg-success";
    case "On trip":
      return "bg-primary text-primary-foreground hover:bg-primary";
    case "Offline":
      return "bg-muted text-muted-foreground hover:bg-muted";
    default:
      return "bg-destructive text-destructive-foreground hover:bg-destructive";
  }
}
function Stat({
  icon,
  label,
  value,
  tone,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  tone: "warning" | "primary" | "success" | "ink";
  onClick?: () => void;
}) {
  const map = {
    warning: "bg-warning text-warning-foreground",
    primary: "bg-primary text-primary-foreground",
    success: "bg-success text-success-foreground",
    ink: "bg-secondary text-secondary-foreground",
  } as const;
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`rounded-lg p-4 text-left ${map[tone]} ${onClick ? "cursor-pointer transition-transform hover:scale-[1.02] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" : ""}`}
    >
      <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider opacity-90">
        {icon}
        {label}
      </div>
      <p className="font-display text-3xl">{value}</p>
    </Comp>
  );
}

/* ============================== Drill-down column helpers ============================== */
const profileDrillColumns: DrillDownColumn<Profile>[] = [
  {
    key: "name",
    header: "Name",
    render: (p) => (
      <span className="font-semibold text-secondary">
        {p.name} <span className="ml-1 font-normal text-muted-foreground">{p.phone}</span>
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    render: (p) => (
      <span className="text-xs text-muted-foreground">
        {p.is_online ? "Online" : "Offline"} · {p.active_mode}
      </span>
    ),
  },
];

function bookingDrillColumns(showCommission?: boolean): DrillDownColumn<Booking>[] {
  return [
    {
      key: "route",
      header: "Route",
      render: (b) => (
        <div>
          <p className="truncate text-sm font-medium text-secondary">
            {b.pickup_address} → {b.drop_address}
          </p>
          <p className="text-xs text-muted-foreground">
            {vehicleLabel(b.vehicle_type)} · {b.distance_km} km · {b.status} ·{" "}
            {new Date(b.created_at).toLocaleString("en-IN", {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>
        </div>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      render: (b) => (
        <div className="text-right">
          <p className="font-display text-lg text-secondary">₹{Number(b.fare).toFixed(0)}</p>
          {showCommission && (
            <p className="text-xs text-muted-foreground">
              comm. ₹{Number(b.commission_amount ?? 0).toFixed(0)}
            </p>
          )}
        </div>
      ),
    },
  ];
}
function tone(t: "warning" | "primary" | "success" | "muted" | "destructive") {
  switch (t) {
    case "warning":
      return "bg-warning text-warning-foreground hover:bg-warning";
    case "primary":
      return "bg-primary text-primary-foreground hover:bg-primary";
    case "success":
      return "bg-success text-success-foreground hover:bg-success";
    case "destructive":
      return "bg-destructive text-destructive-foreground hover:bg-destructive";
    default:
      return "";
  }
}
function Center({ children }: { children: React.ReactNode }) {
  return <div className="flex justify-center py-10">{children}</div>;
}
