import { useMemo, useState } from "react";
import { MailPlus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

type Permission = { key: string; label: string; group: string };

const permissionOptions: Permission[] = [
  { key: "dashboard.view", label: "View business dashboard", group: "Overview" },
  { key: "bookings.view", label: "View bookings", group: "Bookings" },
  { key: "bookings.manage", label: "Manage bookings and assignments", group: "Bookings" },
  { key: "drivers.view", label: "View drivers", group: "People" },
  { key: "drivers.manage", label: "Manage drivers", group: "People" },
  { key: "customers.view", label: "View customers", group: "People" },
  {
    key: "customers.manage",
    label: "Customer account actions (restricted pending safe workflow)",
    group: "People",
  },
  { key: "kyc.review", label: "Review KYC", group: "Compliance" },
  { key: "legal.manage", label: "Manage legal documents", group: "Compliance" },
  { key: "business.manage", label: "Manage business and tax settings", group: "Compliance" },
  { key: "finance.view", label: "View finance reports", group: "Finance" },
  { key: "payouts.manage", label: "Manage payouts", group: "Finance" },
  { key: "fares.manage", label: "Manage vehicle fare rates", group: "Growth" },
  { key: "incentives.manage", label: "Enable or disable incentive tiers", group: "Growth" },
  { key: "coupons.manage", label: "Enable or disable coupon codes", group: "Growth" },
  { key: "broadcast.send", label: "Send broadcasts", group: "Communications" },
  { key: "support.manage", label: "Manage support cases", group: "Communications" },
  { key: "sms.view", label: "View SMS logs", group: "Communications" },
  { key: "disputes.manage", label: "Manage disputes", group: "Operations" },
  {
    key: "audit.view",
    label: "View employee access and configuration audit trail",
    group: "Security",
  },
  { key: "hr.view", label: "View employee records", group: "People & HR" },
  { key: "hr.manage", label: "Manage shifts, attendance and leave", group: "People & HR" },
];

const rolePresets: Record<string, string[]> = {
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

const roleTitles: Record<string, string> = {
  operations: "Operations Manager",
  support: "Customer Support Executive",
  finance: "Finance Manager",
  compliance: "Compliance Manager",
  business: "Business & Tax Administrator",
  marketing: "Marketing Manager",
  viewer: "Read-only Viewer",
  hr: "HR Manager",
  custom: "Custom Role",
};

type Props = { onInvited?: () => void };

export function EmployeeInvitePanel({ onInvited }: Props) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [jobTitle, setJobTitle] = useState("Customer Support Executive");
  const [department, setDepartment] = useState("Customer Support");
  const [role, setRole] = useState("support");
  const [permissions, setPermissions] = useState<string[]>(rolePresets.support);
  const [expiresAt, setExpiresAt] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const grouped = useMemo(
    () =>
      permissionOptions.reduce<Record<string, Permission[]>>((acc, item) => {
        (acc[item.group] ??= []).push(item);
        return acc;
      }, {}),
    [],
  );

  const chooseRole = (value: string) => {
    setRole(value);
    if (value !== "custom") {
      setPermissions(rolePresets[value] ?? []);
      setJobTitle(roleTitles[value] ?? "Employee");
      setDepartment(
        value === "hr"
          ? "Human Resources"
          : value === "business"
            ? "Business & Compliance"
            : value === "viewer"
              ? "Administration"
              : (roleTitles[value] ?? "Operations"),
      );
    }
  };

  const togglePermission = (key: string, checked: boolean) => {
    setRole("custom");
    setJobTitle("Custom Role");
    setPermissions((current) =>
      checked ? [...new Set([...current, key])] : current.filter((item) => item !== key),
    );
  };

  const sendInvite = async () => {
    if (!/^[\p{L}][\p{L}\p{M} .'-]{1,119}$/u.test(fullName.trim())) {
      toast.error("Enter a valid employee name using letters only");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast.error("Enter a valid work email address");
      return;
    }
    if (jobTitle.trim().length < 2 || department.trim().length < 2) {
      toast.error("Enter the employee's job title and department");
      return;
    }
    if (permissions.length === 0) {
      toast.error("Select at least one permission");
      return;
    }
    if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
      toast.error("Access expiry must be in the future");
      return;
    }

    setBusy(true);
    const { data, error } = await supabase.functions.invoke("invite-staff-member", {
      body: {
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        job_title: jobTitle.trim(),
        department: department.trim(),
        role_key: role,
        permission_keys: permissions,
        expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
        notes: notes.trim(),
      },
    });
    setBusy(false);
    if (error) {
      toast.error(error.message || "Could not send employee invitation");
      return;
    }
    if (!data?.success) {
      toast.error(
        typeof data?.error === "string" ? data.error : "Invitation could not be completed",
      );
      return;
    }
    toast.success("Employee invitation sent and permissions assigned");
    setFullName("");
    setEmail("");
    setNotes("");
    onInvited?.();
  };

  return (
    <section className="surface-card space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-xl tracking-wide text-secondary">
            Invite a new employee
          </h3>
          <p className="text-sm text-muted-foreground">
            Send a secure sign-in invitation and assign least-privilege access. No shared owner
            login.
          </p>
        </div>
        <Badge variant="outline">
          <MailPlus className="mr-1 h-3.5 w-3.5" /> Owner-only invite
        </Badge>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="invite-employee-name">Employee full name</Label>
          <Input
            id="invite-employee-name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            maxLength={120}
            placeholder="Employee full name"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="invite-employee-email">Work email</Label>
          <Input
            id="invite-employee-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={254}
            placeholder="employee@company.com"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="invite-employee-role">Company role</Label>
          <select
            id="invite-employee-role"
            value={role}
            onChange={(e) => chooseRole(e.target.value)}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="operations">Operations Manager</option>
            <option value="support">Customer Support Executive</option>
            <option value="finance">Finance Manager</option>
            <option value="compliance">Compliance Manager</option>
            <option value="business">Business & Tax Administrator</option>
            <option value="marketing">Marketing Manager</option>
            <option value="hr">HR Manager</option>
            <option value="viewer">Read-only Viewer</option>
            <option value="custom">Custom Role</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="invite-employee-title">Job title</Label>
          <Input
            id="invite-employee-title"
            value={jobTitle}
            onChange={(e) => setJobTitle(e.target.value)}
            maxLength={100}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="invite-employee-department">Department</Label>
          <Input
            id="invite-employee-department"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            maxLength={80}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="invite-employee-expiry">Access expiry (optional)</Label>
          <Input
            id="invite-employee-expiry"
            type="datetime-local"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="invite-employee-notes">Internal note (optional)</Label>
          <Input
            id="invite-employee-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={200}
            placeholder="Location, shift or other internal note"
          />
        </div>
      </div>
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <Label>Permissions</Label>
          <Badge variant="secondary">{permissions.length} selected</Badge>
        </div>
        {Object.entries(grouped).map(([group, items]) => (
          <div key={group} className="rounded-lg border p-3">
            <p className="mb-2 text-sm font-semibold">{group}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {items.map((item) => (
                <label key={item.key} className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={permissions.includes(item.key)}
                    onChange={(e) => togglePermission(item.key, e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-primary"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
      <Button onClick={() => void sendInvite()} disabled={busy}>
        {busy ? "Sending invitation…" : "Send employee invitation"}
      </Button>
    </section>
  );
}
