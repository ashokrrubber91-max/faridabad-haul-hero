import { useEffect, useMemo, useState } from "react";
import { ShieldCheck, Users, Save, Trash2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { staffSupabase } from "@/lib/staff-client";
import { isBackendFeatureMissing } from "@/lib/backend-availability";
import { toastError } from "@/lib/errors";
import { useAuth } from "@/hooks/useAuth";
import { EmployeeInvitePanel } from "@/components/admin/EmployeeInvitePanel";

type StaffAccess = {
  id: string;
  user_id: string;
  permission_keys: string[];
  active: boolean;
  expires_at: string | null;
  notes: string;
  created_at: string;
};
type ProfileOption = { id: string; name: string; phone: string };
type StaffDirectoryEntry = {
  user_id: string;
  full_name: string;
  work_email: string;
  job_title: string;
  department: string;
  role_key: string;
  invitation_status: "invited" | "accepted" | "active" | "revoked";
  invited_at: string;
  accepted_at: string | null;
};
type AccessAudit = {
  id: number;
  action: string;
  staff_user_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
};
type Permission = { key: string; label: string; group: string };

const permissions: Permission[] = [
  { key: "dashboard.view", label: "View business dashboard", group: "Overview" },
  { key: "bookings.view", label: "View bookings and trip details", group: "Bookings" },
  { key: "bookings.manage", label: "Manage bookings and trip assignment", group: "Bookings" },
  { key: "drivers.view", label: "View driver profiles", group: "People" },
  { key: "drivers.manage", label: "Manage driver status and profiles", group: "People" },
  { key: "customers.view", label: "View customer profiles", group: "People" },
  {
    key: "customers.manage",
    label: "Customer account actions (restricted pending safe workflow)",
    group: "People",
  },
  { key: "kyc.review", label: "Review driver KYC documents", group: "Compliance" },
  { key: "legal.manage", label: "Edit and publish legal documents", group: "Compliance" },
  { key: "business.manage", label: "Manage business and tax settings", group: "Compliance" },
  { key: "finance.view", label: "View financial reports", group: "Finance" },
  { key: "payouts.manage", label: "Review and process payouts", group: "Finance" },
  { key: "fares.manage", label: "Manage vehicle fare rates", group: "Growth" },
  { key: "incentives.manage", label: "Enable or disable incentive tiers", group: "Growth" },
  { key: "coupons.manage", label: "Enable or disable coupon codes", group: "Growth" },
  { key: "broadcast.send", label: "Send customer and driver broadcasts", group: "Communications" },
  { key: "support.manage", label: "Manage support and grievance cases", group: "Communications" },
  { key: "sms.view", label: "View SMS delivery logs", group: "Communications" },
  { key: "disputes.manage", label: "Manage disputes and trip issues", group: "Operations" },
  {
    key: "audit.view",
    label: "View employee access and configuration audit trail",
    group: "Security",
  },
  { key: "hr.view", label: "View employee operations records", group: "People & HR" },
  { key: "hr.manage", label: "Manage shifts, attendance, leave and reviews", group: "People & HR" },
];

const presets: Record<string, string[]> = {
  operations: [
    "dashboard.view",
    "bookings.view",
    "bookings.manage",
    "drivers.view",
    "drivers.manage",
    "disputes.manage",
  ],
  support: [
    "dashboard.view",
    "bookings.view",
    "customers.view",
    "drivers.view",
    "support.manage",
    "disputes.manage",
  ],
  finance: ["dashboard.view", "finance.view", "payouts.manage"],
  compliance: ["dashboard.view", "kyc.review", "legal.manage"],
  business: ["dashboard.view", "business.manage", "legal.manage"],
  marketing: [
    "dashboard.view",
    "fares.manage",
    "incentives.manage",
    "coupons.manage",
    "broadcast.send",
  ],
  viewer: ["dashboard.view", "bookings.view", "drivers.view", "customers.view", "finance.view"],
  hr: ["dashboard.view", "hr.view", "hr.manage"],
};

export function StaffAccessTab() {
  const { user } = useAuth();
  const [profiles, setProfiles] = useState<ProfileOption[]>([]);
  const [staff, setStaff] = useState<StaffAccess[]>([]);
  const [directory, setDirectory] = useState<StaffDirectoryEntry[]>([]);
  const [audit, setAudit] = useState<AccessAudit[]>([]);
  const [selectedUser, setSelectedUser] = useState("");
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>(presets.support);
  const [preset, setPreset] = useState("support");
  const [expiresAt, setExpiresAt] = useState("");
  const [notes, setNotes] = useState("");
  const [maxSeats, setMaxSeats] = useState("10");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const profileMap = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles]);
  const activeCount = staff.filter(
    (s) => s.active && (!s.expires_at || new Date(s.expires_at) > new Date()),
  ).length;
  const grouped = useMemo(
    () =>
      permissions.reduce<Record<string, Permission[]>>((acc, p) => {
        (acc[p.group] ??= []).push(p);
        return acc;
      }, {}),
    [],
  );

  const load = async () => {
    setLoading(true);
    setUnavailable(false);
    const [profileResult, staffResult, settingsResult, directoryResult] = await Promise.all([
      supabase.from("profiles").select("id,name,phone").order("name"),
      staffSupabase
        .from("admin_staff_access")
        .select("*")
        .order("created_at", { ascending: false }),
      staffSupabase
        .from("admin_workspace_settings")
        .select("max_active_staff")
        .eq("id", true)
        .maybeSingle(),
      staffSupabase
        .from("admin_staff_directory")
        .select(
          "user_id,full_name,work_email,job_title,department,role_key,invitation_status,invited_at,accepted_at",
        )
        .order("invited_at", { ascending: false }),
    ]);
    const auditResult = await staffSupabase
      .from("admin_staff_access_audit")
      .select("id,action,staff_user_id,details,created_at")
      .order("created_at", { ascending: false })
      .limit(30);
    const capabilityErrors = [
      staffResult.error,
      settingsResult.error,
      directoryResult.error,
      auditResult.error,
    ];
    if (capabilityErrors.some(isBackendFeatureMissing)) {
      setUnavailable(true);
      setStaff([]);
      setDirectory([]);
      setAudit([]);
      setLoading(false);
      return;
    }
    if (profileResult.error)
      toastError(profileResult.error, "Could not load the team directory. Please try again.");
    if (staffResult.error)
      toastError(staffResult.error, "Could not load staff permissions. Please try again.");
    if (directoryResult.error)
      toastError(directoryResult.error, "Could not load the employee directory. Please try again.");
    if (settingsResult.error)
      toastError(settingsResult.error, "Could not load team seat settings. Please try again.");
    if (auditResult.error)
      toastError(auditResult.error, "Could not load the employee access audit log.");
    setProfiles((profileResult.data ?? []) as ProfileOption[]);
    setStaff((staffResult.data ?? []) as StaffAccess[]);
    setDirectory((directoryResult.data ?? []) as StaffDirectoryEntry[]);
    if (settingsResult.data) setMaxSeats(String(settingsResult.data.max_active_staff));
    setAudit((auditResult.data ?? []) as AccessAudit[]);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const resetEditor = () => {
    setEditingId(null);
    setSelectedUser("");
    setSelectedPermissions(presets.support);
    setPreset("support");
    setExpiresAt("");
    setNotes("");
  };

  const choosePreset = (value: string) => {
    setPreset(value);
    if (value !== "custom") setSelectedPermissions(presets[value] ?? []);
  };

  const togglePermission = (key: string, checked: boolean) => {
    setPreset("custom");
    setSelectedPermissions((current) =>
      checked ? [...new Set([...current, key])] : current.filter((item) => item !== key),
    );
  };

  const editStaff = (item: StaffAccess) => {
    setEditingId(item.id);
    setSelectedUser(item.user_id);
    setSelectedPermissions(item.permission_keys ?? []);
    setPreset("custom");
    setExpiresAt(item.expires_at ? new Date(item.expires_at).toISOString().slice(0, 16) : "");
    setNotes(item.notes ?? "");
  };

  const handleWriteError = (error: unknown, fallback: string) => {
    if (isBackendFeatureMissing(error)) {
      setUnavailable(true);
      return;
    }
    toastError(error, fallback);
  };

  const saveStaff = async () => {
    if (!user?.id) return toast.error("Admin session not found");
    if (!selectedUser) return toast.error("Select an existing registered account");
    if (selectedPermissions.length === 0) return toast.error("Give at least one permission");
    if (expiresAt) {
      const expiry = new Date(expiresAt);
      if (Number.isNaN(expiry.getTime()) || expiry.getTime() <= Date.now()) {
        return toast.error("Access expiry must be a valid future date and time");
      }
    }
    if (!editingId && activeCount >= Number(maxSeats))
      return toast.error("Active employee seat limit reached");
    setBusy(true);
    const { error } = await staffSupabase.rpc("grant_admin_staff_access", {
      p_user_id: selectedUser,
      p_permission_keys: selectedPermissions,
      p_active: true,
      p_expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
      p_notes: notes.trim(),
    });
    setBusy(false);
    if (error) return handleWriteError(error, "Could not save staff access. Please try again.");
    toast.success(editingId ? "Employee access updated" : "Employee access granted");
    resetEditor();
    await load();
  };

  const setStaffActive = async (item: StaffAccess, active: boolean) => {
    const { error } = active
      ? await staffSupabase.rpc("grant_admin_staff_access", {
          p_user_id: item.user_id,
          p_permission_keys: item.permission_keys,
          p_active: true,
          p_expires_at: item.expires_at,
          p_notes: item.notes,
        })
      : await staffSupabase.rpc("revoke_admin_staff_access", {
          p_user_id: item.user_id,
          p_permanently: false,
        });
    if (error)
      return handleWriteError(error, "Could not change employee access. Please try again.");
    const directoryEntry = directory.find((entry) => entry.user_id === item.user_id);
    const nextStatus = active ? (directoryEntry?.accepted_at ? "accepted" : "invited") : "revoked";
    const { error: directoryError } = await staffSupabase
      .from("admin_staff_directory")
      .update({ invitation_status: nextStatus })
      .eq("user_id", item.user_id);
    if (directoryError) {
      if (isBackendFeatureMissing(directoryError)) {
        setUnavailable(true);
        return;
      }
      toastError(directoryError, "Access changed, but the directory status did not update.");
    }
    toast.success(active ? "Employee access restored" : "Employee access revoked");
    await load();
  };

  const removeStaff = async (item: StaffAccess) => {
    if (!window.confirm("Permanently remove this employee's admin access?")) return;
    const { error } = await staffSupabase.rpc("revoke_admin_staff_access", {
      p_user_id: item.user_id,
      p_permanently: true,
    });
    if (error)
      return handleWriteError(error, "Could not remove employee access. Please try again.");
    const { error: directoryError } = await staffSupabase
      .from("admin_staff_directory")
      .update({ invitation_status: "revoked" })
      .eq("user_id", item.user_id);
    if (directoryError) {
      if (isBackendFeatureMissing(directoryError)) {
        setUnavailable(true);
        return;
      }
      toastError(directoryError, "Access removed, but the directory status did not update.");
    }
    toast.success("Employee access removed");
    if (editingId === item.id) resetEditor();
    await load();
  };

  const saveSeatLimit = async () => {
    const count = Number(maxSeats);
    if (!Number.isInteger(count) || count < 1 || count > 500)
      return toast.error("Seat limit must be between 1 and 500");
    if (count < activeCount)
      return toast.error("Seat limit cannot be below the current active employee count");
    const { error } = await staffSupabase.from("admin_workspace_settings").upsert({
      id: true,
      max_active_staff: count,
      updated_by: user?.id ?? null,
    });
    if (error) return handleWriteError(error, "Could not save the seat limit. Please try again.");
    toast.success("Employee seat limit saved");
  };

  if (unavailable) {
    return (
      <section className="surface-card space-y-3 p-4">
        <h3 className="font-display text-xl tracking-wide text-secondary">
          Employee access & team seats
        </h3>
        <p className="text-sm text-muted-foreground">
          Team access is not switched on yet. Employee invitations, permissions and seat limits
          cannot be viewed or changed for now.
        </p>
        <Button size="sm" variant="outline" onClick={() => void load()}>
          <RefreshCw className="mr-2 h-4 w-4" /> Try again
        </Button>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <section className="surface-card space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-xl tracking-wide text-secondary">
              Employee access & team seats
            </h3>
            <p className="text-sm text-muted-foreground">
              Invite employees or grant registered accounts only the access needed for their job.
            </p>
          </div>
          <Badge variant="outline">
            <Users className="mr-1 h-3.5 w-3.5" /> {activeCount}/{maxSeats} active seats
          </Badge>
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <div className="space-y-1.5">
            <Label htmlFor="staff-seat-limit">Maximum active employee accounts</Label>
            <Input
              id="staff-seat-limit"
              type="number"
              min="1"
              max="500"
              value={maxSeats}
              onChange={(e) => setMaxSeats(e.target.value)}
            />
          </div>
          <Button variant="outline" onClick={() => void saveSeatLimit()}>
            <Save className="mr-2 h-4 w-4" /> Save seat limit
          </Button>
        </div>
      </section>

      <EmployeeInvitePanel onInvited={() => void load()} />

      <section className="surface-card space-y-4 p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-xl tracking-wide text-secondary">
              {editingId ? "Edit employee access" : "Grant employee access"}
            </h3>
            <p className="text-sm text-muted-foreground">
              Employees must first create an account in MiniPort. Never share the owner login.
            </p>
          </div>
          <ShieldCheck className="h-6 w-6 text-primary" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="staff-account">Registered employee account</Label>
            <select
              id="staff-account"
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.target.value)}
              disabled={!!editingId}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Select employee account</option>
              {profiles
                .filter((p) => !staff.some((s) => s.user_id === p.id && s.id !== editingId))
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name || "Unnamed account"} · {p.phone || p.id.slice(0, 8)}
                  </option>
                ))}
              {editingId && selectedUser && (
                <option value={selectedUser}>
                  {profileMap.get(selectedUser)?.name ?? selectedUser}
                </option>
              )}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="staff-preset">Permission template</Label>
            <select
              id="staff-preset"
              value={preset}
              onChange={(e) => choosePreset(e.target.value)}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="operations">Operations manager</option>
              <option value="support">Customer support</option>
              <option value="finance">Finance & payouts</option>
              <option value="compliance">KYC & compliance</option>
              <option value="business">Business & tax administrator</option>
              <option value="marketing">Marketing & growth</option>
              <option value="viewer">Read-only viewer</option>
              <option value="hr">HR & employee manager</option>
              <option value="custom">Custom permissions</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="staff-expiry">Access expiry (optional)</Label>
            <Input
              id="staff-expiry"
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="staff-notes">Internal note / job title</Label>
            <Input
              id="staff-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Faridabad support executive"
              maxLength={200}
            />
          </div>
        </div>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label>Individual permissions</Label>
            <Badge variant="secondary">{selectedPermissions.length} selected</Badge>
          </div>
          {Object.entries(grouped).map(([group, items]) => (
            <div key={group} className="rounded-lg border p-3">
              <p className="mb-2 text-sm font-semibold">{group}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {items.map((permission) => (
                  <label key={permission.key} className="flex items-start gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={selectedPermissions.includes(permission.key)}
                      onChange={(e) => togglePermission(permission.key, e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-primary"
                    />
                    <span>{permission.label}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void saveStaff()} disabled={busy || loading}>
            {busy ? "Saving…" : editingId ? "Save employee access" : "Grant access"}
          </Button>
          {(editingId || selectedUser || notes) && (
            <Button variant="outline" onClick={resetEditor}>
              Clear
            </Button>
          )}
        </div>
      </section>

      <section className="surface-card space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-xl tracking-wide text-secondary">
            Current employee access
          </h3>
          <Button size="sm" variant="ghost" onClick={() => void load()}>
            <RefreshCw className="mr-2 h-4 w-4" /> Refresh
          </Button>
        </div>
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading team access…</p>
        ) : staff.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No employee accounts have been granted access yet.
          </p>
        ) : (
          staff.map((item) => {
            const person = profileMap.get(item.user_id);
            const directoryPerson = directory.find((entry) => entry.user_id === item.user_id);
            const expired = !!item.expires_at && new Date(item.expires_at) <= new Date();
            return (
              <div
                key={item.id}
                className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">
                      {person?.name || directoryPerson?.full_name || "Employee account"}
                    </span>
                    <Badge variant={item.active && !expired ? "default" : "secondary"}>
                      {expired ? "Expired" : item.active ? "Active" : "Revoked"}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {directoryPerson?.work_email || person?.phone || item.user_id}
                  </p>
                  {directoryPerson && (
                    <p className="text-xs text-muted-foreground">
                      {directoryPerson.job_title} · {directoryPerson.department} · Invitation{" "}
                      {directoryPerson.invitation_status}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {item.permission_keys.length} permissions ·{" "}
                    {item.expires_at
                      ? "Expires " + new Date(item.expires_at).toLocaleString()
                      : "No expiry"}
                  </p>
                  {item.notes && <p className="text-xs text-muted-foreground">{item.notes}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => editStaff(item)}>
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void setStaffActive(item, !item.active)}
                  >
                    {item.active ? "Revoke" : "Restore"}
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => void removeStaff(item)}>
                    <Trash2 className="mr-1 h-3.5 w-3.5" /> Remove
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </section>

      <section className="surface-card space-y-3 p-4">
        <h3 className="font-display text-xl tracking-wide text-secondary">
          Employee access audit log
        </h3>
        <p className="text-sm text-muted-foreground">
          Recent grants, permission changes, revocations and removals.
        </p>
        {audit.length === 0 ? (
          <p className="text-sm text-muted-foreground">No employee access changes recorded yet.</p>
        ) : (
          audit.map((entry) => (
            <div
              key={entry.id}
              className="flex flex-wrap items-center justify-between gap-2 border-b py-2 last:border-0"
            >
              <div>
                <p className="text-sm font-medium">{entry.action.replaceAll("_", " ")}</p>
                <p className="text-xs text-muted-foreground">
                  {entry.staff_user_id
                    ? (profileMap.get(entry.staff_user_id)?.name ?? entry.staff_user_id)
                    : "Employee account removed"}
                </p>
              </div>
              <span className="text-xs text-muted-foreground">
                {new Date(entry.created_at).toLocaleString()}
              </span>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
