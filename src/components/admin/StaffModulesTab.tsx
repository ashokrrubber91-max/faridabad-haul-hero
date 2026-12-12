import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { staffSupabase } from "@/lib/staff-client";

type Props = { permissions: string[] };
type Dashboard = {
  booking_count: number;
  pending_bookings: number;
  active_bookings: number;
  driver_count: number;
  online_drivers: number;
};
type Booking = {
  id: string;
  customer_id: string | null;
  driver_id: string | null;
  status: string;
  pickup_address: string;
  drop_address: string;
  vehicle_type: string;
  distance_km: number;
  fare: number;
  service_zone: string;
  scheduled_for: string | null;
  created_at: string;
};
type Driver = {
  id: string;
  name: string;
  phone_last4: string;
  kyc_status: string;
  is_online: boolean;
  service_zone: string;
  vehicle_type: string | null;
  vehicle_number: string | null;
  created_at: string;
};
type Customer = {
  id: string;
  name: string;
  phone_last4: string;
  onboarding_completed: boolean;
  created_at: string;
};
type Kyc = {
  driver_id: string;
  full_name: string;
  city: string;
  vehicle_id: string;
  vehicle_number: string;
  status: string;
  rejection_reason: string | null;
  submitted_at: string;
  reviewed_at: string | null;
  has_dl_front: boolean;
  has_dl_back: boolean;
  has_rc: boolean;
  has_id_proof: boolean;
  has_vehicle_photo: boolean;
  has_insurance: boolean;
  has_puc: boolean;
  dl_front_url: string | null;
  dl_back_url: string | null;
  rc_url: string | null;
  id_proof_url: string | null;
  vehicle_photo_url: string | null;
  insurance_url: string | null;
  puc_url: string | null;
  number_plate_url: string | null;
};
type Dispute = {
  id: string;
  booking_id: string;
  reporter_id: string;
  issue_type: string;
  created_at: string;
  resolved_at: string | null;
  resolution_note: string | null;
};
type Sms = {
  id: string;
  booking_id: string | null;
  recipient: string;
  event: string;
  status: string;
  phone_last4: string;
  error: string;
  sent_at: string | null;
  created_at: string;
};
type Finance = {
  business_date: string;
  bookings: number;
  completed_bookings: number;
  paid_fare_total: number;
};
type Payout = {
  id: string;
  driver_id: string;
  amount: number;
  method: string;
  status: string;
  upi_last4: string;
  created_at: string;
  processed_at: string | null;
};
type Broadcast = {
  id: string;
  audience: string;
  title: string;
  recipient_count: number;
  channel: string;
  sms_status: string;
  created_at: string;
};
type Business = {
  id: boolean;
  document_mode: string;
  legal_name: string;
  gstin: string;
  registered_address: string;
  state_code: string;
  sac: string;
  rate_percent: number;
  invoice_prefix: string;
  tax_profile_verified: boolean;
  updated_at: string;
};
type VehicleFare = {
  id: string;
  label: string;
  capacity_label: string;
  weight_limit_kg: number;
  base_fare: number;
  per_km_fare: number;
  free_loading_minutes: number;
  free_unloading_minutes: number;
  overtime_rate_per_min: number;
  active: boolean;
  sort_order: number;
};
type Incentive = {
  id: string;
  rides_required: number;
  bonus_amount: number;
  label: string;
  active: boolean;
  created_at: string;
};
type Coupon = {
  id: string;
  code: string;
  kind: string;
  value: number;
  min_fare: number;
  max_discount: number;
  max_uses: number;
  uses: number;
  active: boolean;
  expires_at: string | null;
  created_at: string;
};
type Audit = {
  id: number;
  actor_id: string | null;
  staff_user_id: string | null;
  action: string;
  details: Record<string, unknown>;
  created_at: string;
};

const dateTime = (value: string) => new Date(value).toLocaleString("en-IN");
const shortId = (value: string) => value.slice(0, 8);

export function StaffModulesTab({ permissions }: Props) {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [kyc, setKyc] = useState<Kyc[]>([]);
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [sms, setSms] = useState<Sms[]>([]);
  const [finance, setFinance] = useState<Finance[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [business, setBusiness] = useState<Business | null>(null);
  const [fares, setFares] = useState<VehicleFare[]>([]);
  const [incentives, setIncentives] = useState<Incentive[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [audit, setAudit] = useState<Audit[]>([]);
  const [loading, setLoading] = useState(true);
  const [broadcastAudience, setBroadcastAudience] = useState("customer");
  const [broadcastTitle, setBroadcastTitle] = useState("");
  const [broadcastBody, setBroadcastBody] = useState("");
  const [broadcastBusy, setBroadcastBusy] = useState(false);
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewReasons, setReviewReasons] = useState<Record<string, string>>({});
  const [driverActionId, setDriverActionId] = useState<string | null>(null);
  const [driverSelections, setDriverSelections] = useState<Record<string, string>>({});

  const can = useCallback((key: string) => permissions.includes(key), [permissions]);
  const load = useCallback(async () => {
    setLoading(true);
    const errors: string[] = [];
    if (can("dashboard.view")) {
      const { data, error } = await staffSupabase
        .from("team_dashboard_metrics")
        .select("*")
        .maybeSingle();
      if (error) errors.push(error.message);
      setDashboard((data as Dashboard | null) ?? null);
    }
    if (can("bookings.view") || can("bookings.manage")) {
      const { data, error } = await staffSupabase
        .from("team_booking_overview")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) errors.push(error.message);
      setBookings((data ?? []) as Booking[]);
    }
    if (
      can("drivers.view") ||
      can("drivers.manage") ||
      can("kyc.review") ||
      can("bookings.manage")
    ) {
      const { data, error } = await staffSupabase
        .from("team_driver_directory")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) errors.push(error.message);
      setDrivers((data ?? []) as Driver[]);
    }
    if (can("customers.view") || can("customers.manage")) {
      const { data, error } = await staffSupabase
        .from("team_customer_directory")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) errors.push(error.message);
      setCustomers((data ?? []) as Customer[]);
    }
    if (can("kyc.review")) {
      const { data, error } = await staffSupabase
        .from("team_kyc_queue")
        .select("*")
        .order("submitted_at", { ascending: false })
        .limit(100);
      if (error) errors.push(error.message);
      setKyc((data ?? []) as Kyc[]);
    }
    if (can("disputes.manage")) {
      const { data, error } = await staffSupabase
        .from("team_dispute_queue")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) errors.push(error.message);
      setDisputes((data ?? []) as Dispute[]);
    }
    if (can("sms.view")) {
      const { data, error } = await staffSupabase
        .from("team_sms_delivery")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) errors.push(error.message);
      setSms((data ?? []) as Sms[]);
    }
    if (can("finance.view")) {
      const { data, error } = await staffSupabase
        .from("team_finance_daily")
        .select("*")
        .order("business_date", { ascending: false })
        .limit(60);
      if (error) errors.push(error.message);
      setFinance((data ?? []) as Finance[]);
    }
    if (can("payouts.manage") || can("finance.view")) {
      const { data, error } = await staffSupabase
        .from("team_payout_queue")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) errors.push(error.message);
      setPayouts((data ?? []) as Payout[]);
    }
    if (can("broadcast.send")) {
      const { data, error } = await staffSupabase
        .from("team_broadcast_history")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) errors.push(error.message);
      setBroadcasts((data ?? []) as Broadcast[]);
    }
    if (can("business.manage")) {
      const { data, error } = await staffSupabase
        .from("team_business_profile")
        .select("*")
        .maybeSingle();
      if (error) errors.push(error.message);
      setBusiness((data as Business | null) ?? null);
    }
    if (can("fares.manage")) {
      const { data, error } = await staffSupabase
        .from("team_vehicle_fares")
        .select("*")
        .order("sort_order");
      if (error) errors.push(error.message);
      setFares((data ?? []) as VehicleFare[]);
    }
    if (can("incentives.manage")) {
      const { data, error } = await staffSupabase
        .from("team_incentive_tiers")
        .select("*")
        .order("rides_required");
      if (error) errors.push(error.message);
      setIncentives((data ?? []) as Incentive[]);
    }
    if (can("coupons.manage")) {
      const { data, error } = await staffSupabase
        .from("team_coupon_list")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) errors.push(error.message);
      setCoupons((data ?? []) as Coupon[]);
    }
    if (can("audit.view")) {
      const { data, error } = await staffSupabase
        .from("team_staff_audit")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) errors.push(error.message);
      setAudit((data ?? []) as Audit[]);
    }
    if (errors.length) toast.error("Some assigned modules could not load: " + errors[0]);
    setLoading(false);
  }, [can]);

  useEffect(() => {
    void load();
  }, [load]);

  const sendBroadcast = async (event: React.FormEvent) => {
    event.preventDefault();
    if (broadcastTitle.trim().length < 3 || broadcastBody.trim().length < 3) {
      toast.error("Enter a clear title and message.");
      return;
    }
    setBroadcastBusy(true);
    const { error } = await staffSupabase.rpc("staff_send_broadcast", {
      _audience: broadcastAudience,
      _title: broadcastTitle.trim(),
      _body: broadcastBody.trim(),
      _idempotency_key: crypto.randomUUID(),
    });
    setBroadcastBusy(false);
    if (error) return toast.error("Broadcast was not sent: " + error.message);
    setBroadcastTitle("");
    setBroadcastBody("");
    toast.success("Broadcast sent to the selected audience.");
    await load();
  };

  const reviewKyc = async (item: Kyc, decision: "approved" | "rejected") => {
    const reason = (reviewReasons[item.driver_id] ?? "").trim();
    if (decision === "rejected" && reason.length < 4)
      return toast.error("Add a rejection reason the driver can act on.");
    setReviewingId(item.driver_id);
    const { error } = await staffSupabase.rpc("staff_review_driver_kyc", {
      _driver_id: item.driver_id,
      _decision: decision,
      _reason: reason || null,
    });
    setReviewingId(null);
    if (error) return toast.error("KYC decision was not saved: " + error.message);
    toast.success(decision === "approved" ? "Driver KYC approved." : "Driver KYC rejected.");
    await load();
  };

  const openKycDocument = async (path: string) => {
    const { data, error } = await staffSupabase.storage
      .from("driver-kyc")
      .createSignedUrl(path, 300);
    if (error || !data?.signedUrl) return toast.error("Could not open the private KYC document.");
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  };

  const toggleDriverAvailability = async (item: Driver) => {
    setDriverActionId(item.id);
    const { error } = await staffSupabase.rpc("staff_set_driver_online", {
      _driver_id: item.id,
      _is_online: !item.is_online,
    });
    setDriverActionId(null);
    if (error) return toast.error("Driver status was not changed: " + error.message);
    toast.success(item.is_online ? "Driver set offline." : "Driver set online.");
    await load();
  };

  const assignDriver = async (item: Booking) => {
    const driverId = driverSelections[item.id];
    if (!driverId) return toast.error("Choose an eligible driver first.");
    setDriverActionId(item.id);
    const { error } = await staffSupabase.rpc("staff_assign_driver", {
      _booking_id: item.id,
      _driver_id: driverId,
    });
    setDriverActionId(null);
    if (error) return toast.error("Driver was not assigned: " + error.message);
    toast.success("Driver assigned to booking.");
    setDriverSelections((current) => ({ ...current, [item.id]: "" }));
    await load();
  };

  const resolveDispute = async (item: Dispute) => {
    const note = (resolutionNotes[item.id] ?? "").trim();
    if (note.length < 2) return toast.error("Add a resolution note before closing this issue.");
    setResolvingId(item.id);
    const { error } = await staffSupabase.rpc("staff_resolve_trip_issue", {
      _issue_id: item.id,
      _resolution_note: note,
    });
    setResolvingId(null);
    if (error) return toast.error("Issue was not resolved: " + error.message);
    toast.success("Trip issue resolved.");
    setResolutionNotes((current) => ({ ...current, [item.id]: "" }));
    await load();
  };

  const section = (title: string, description: string, children: React.ReactNode) => (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">{children}</CardContent>
    </Card>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Assigned work modules</h2>
          <p className="text-sm text-muted-foreground">
            Each section is checked by the backend for your assigned role.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
          {loading ? "Loading…" : "Refresh"}
        </Button>
      </div>
      {loading && (
        <p className="text-sm text-muted-foreground">Loading authorised company records…</p>
      )}
      {dashboard &&
        section(
          "Business overview",
          "Live aggregate counts; no customer contact details or booking OTPs.",
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              ["Bookings", dashboard.booking_count],
              ["Pending", dashboard.pending_bookings],
              ["Active trips", dashboard.active_bookings],
              ["Drivers", dashboard.driver_count],
              ["Online drivers", dashboard.online_drivers],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-2xl font-semibold tabular-nums">{value}</p>
              </div>
            ))}
          </div>,
        )}
      {(can("bookings.view") || can("bookings.manage")) &&
        section(
          "Bookings",
          "Pickup/drop, trip status and fare overview. OTPs and private contact details are excluded.",
          bookings.length ? (
            bookings.map((item) => (
              <div key={item.id} className="rounded-lg border p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong>#{shortId(item.id)}</strong>
                  <Badge variant="secondary">{item.status}</Badge>
                </div>
                <p className="mt-1">
                  {item.pickup_address} → {item.drop_address}
                </p>
                <p className="text-xs text-muted-foreground">
                  {item.vehicle_type} · {item.distance_km} km · ₹{item.fare} · {item.service_zone}
                </p>
                <p className="text-xs text-muted-foreground">{dateTime(item.created_at)}</p>
                {can("bookings.manage") && item.status === "pending" && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <select
                      className="h-9 min-w-[190px] rounded-md border bg-background px-2 text-sm"
                      value={driverSelections[item.id] ?? ""}
                      onChange={(event) =>
                        setDriverSelections((current) => ({
                          ...current,
                          [item.id]: event.target.value,
                        }))
                      }
                    >
                      <option value="">Select eligible driver</option>
                      {drivers
                        .filter(
                          (driver) =>
                            driver.is_online &&
                            driver.kyc_status === "approved" &&
                            driver.service_zone === item.service_zone,
                        )
                        .map((driver) => (
                          <option key={driver.id} value={driver.id}>
                            {driver.name} ·{" "}
                            {driver.vehicle_number || driver.vehicle_type || "Driver"}
                          </option>
                        ))}
                    </select>
                    <Button
                      size="sm"
                      disabled={driverActionId === item.id || !driverSelections[item.id]}
                      onClick={() => void assignDriver(item)}
                    >
                      {driverActionId === item.id ? "Assigning…" : "Assign driver"}
                    </Button>
                  </div>
                )}
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">No bookings available.</p>
          ),
        )}
      {(can("drivers.view") || can("drivers.manage")) &&
        section(
          "Driver directory",
          "Masked phone numbers and operational status.",
          drivers.length ? (
            drivers.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b py-2 last:border-0 text-sm"
              >
                <div>
                  <p className="font-medium">{item.name || "Driver"}</p>
                  <p className="text-xs text-muted-foreground">
                    {item.vehicle_type || "Vehicle not set"} · {item.vehicle_number || "—"} · ••••{" "}
                    {item.phone_last4}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={item.is_online ? "default" : "secondary"}>
                    {item.is_online ? "Online" : "Offline"}
                  </Badge>
                  <Badge variant="outline">{item.kyc_status}</Badge>
                  {can("drivers.manage") && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={
                        driverActionId === item.id ||
                        (!item.is_online && item.kyc_status !== "approved")
                      }
                      onClick={() => void toggleDriverAvailability(item)}
                    >
                      {driverActionId === item.id
                        ? "Saving…"
                        : item.is_online
                          ? "Set offline"
                          : "Set online"}
                    </Button>
                  )}
                </div>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">No driver records available.</p>
          ),
        )}
      {(can("customers.view") || can("customers.manage")) &&
        section(
          "Customer directory",
          "Customer names and masked mobile numbers.",
          customers.length ? (
            customers.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 border-b py-2 last:border-0 text-sm"
              >
                <div>
                  <p className="font-medium">{item.name || "Customer"}</p>
                  <p className="text-xs text-muted-foreground">•••• {item.phone_last4}</p>
                </div>
                <Badge variant="outline">
                  {item.onboarding_completed ? "Onboarded" : "Incomplete"}
                </Badge>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">No customer records available.</p>
          ),
        )}
      {can("kyc.review") &&
        section(
          "KYC review queue",
          "Document presence and review status only. Document contents are not exposed in this summary.",
          kyc.length ? (
            kyc.map((item) => (
              <div key={item.driver_id} className="rounded-lg border p-3 text-sm">
                <div className="flex justify-between gap-2">
                  <strong>{item.full_name}</strong>
                  <Badge variant="secondary">{item.status}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {item.vehicle_number} · {item.city} · {dateTime(item.submitted_at)}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(
                    [
                      ["dl_front_url", "DL front"],
                      ["dl_back_url", "DL back"],
                      ["rc_url", "RC"],
                      ["id_proof_url", "ID proof"],
                      ["vehicle_photo_url", "Vehicle photo"],
                      ["number_plate_url", "Number plate"],
                      ["insurance_url", "Insurance"],
                      ["puc_url", "PUC"],
                    ] as const
                  )
                    .filter(([key]) => item[key])
                    .map(([key, label]) => (
                      <Button
                        key={key}
                        size="sm"
                        variant="outline"
                        onClick={() => void openKycDocument(item[key] ?? "")}
                      >
                        {label}
                      </Button>
                    ))}
                </div>
                {item.rejection_reason && (
                  <p className="text-xs text-destructive">{item.rejection_reason}</p>
                )}
                {item.status !== "approved" && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Input
                      className="min-w-[190px] flex-1"
                      placeholder="Rejection reason (required to reject)"
                      value={reviewReasons[item.driver_id] ?? ""}
                      onChange={(event) =>
                        setReviewReasons((current) => ({
                          ...current,
                          [item.driver_id]: event.target.value,
                        }))
                      }
                      maxLength={500}
                    />
                    <Button
                      size="sm"
                      disabled={reviewingId === item.driver_id}
                      onClick={() => void reviewKyc(item, "approved")}
                    >
                      {reviewingId === item.driver_id ? "Saving…" : "Approve"}
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={reviewingId === item.driver_id}
                      onClick={() => void reviewKyc(item, "rejected")}
                    >
                      Reject
                    </Button>
                  </div>
                )}
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">No KYC applications available.</p>
          ),
        )}
      {can("disputes.manage") &&
        section(
          "Trip disputes",
          "Resolve issues with a required audit note.",
          disputes.length ? (
            disputes.map((item) => (
              <div key={item.id} className="space-y-2 rounded-lg border p-3 text-sm">
                <div className="flex justify-between gap-2">
                  <strong>Issue #{shortId(item.id)}</strong>
                  <Badge variant={item.resolved_at ? "default" : "secondary"}>
                    {item.resolved_at ? "Resolved" : "Open"}
                  </Badge>
                </div>
                <p>
                  {item.issue_type} · Booking #{shortId(item.booking_id)}
                </p>
                {item.resolved_at ? (
                  <p className="text-xs text-muted-foreground">{item.resolution_note}</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <Input
                      className="min-w-[180px] flex-1"
                      placeholder="Resolution note"
                      value={resolutionNotes[item.id] ?? ""}
                      onChange={(event) =>
                        setResolutionNotes((current) => ({
                          ...current,
                          [item.id]: event.target.value,
                        }))
                      }
                      maxLength={500}
                    />
                    <Button
                      size="sm"
                      disabled={resolvingId === item.id}
                      onClick={() => void resolveDispute(item)}
                    >
                      {resolvingId === item.id ? "Saving…" : "Resolve issue"}
                    </Button>
                  </div>
                )}
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">No trip issues available.</p>
          ),
        )}
      {can("sms.view") &&
        section(
          "SMS delivery logs",
          "Phone numbers are masked; message bodies and OTP contents are not exposed.",
          sms.length ? (
            sms.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap justify-between gap-2 border-b py-2 last:border-0 text-sm"
              >
                <div>
                  <p className="font-medium">
                    {item.event} · {item.recipient}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Booking {item.booking_id ? shortId(item.booking_id) : "—"} · ••••{" "}
                    {item.phone_last4}
                  </p>
                  {item.error && <p className="text-xs text-destructive">{item.error}</p>}
                </div>
                <Badge variant={item.status === "sent" ? "default" : "secondary"}>
                  {item.status}
                </Badge>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">No SMS logs available.</p>
          ),
        )}
      {can("finance.view") &&
        section(
          "Finance summary",
          "Daily paid booking fares only; this is not a bank settlement statement.",
          finance.length ? (
            finance.map((item) => (
              <div
                key={item.business_date}
                className="flex justify-between gap-2 border-b py-2 last:border-0 text-sm"
              >
                <span>
                  {item.business_date} · {item.completed_bookings}/{item.bookings} completed
                </span>
                <strong>₹{Number(item.paid_fare_total).toLocaleString("en-IN")}</strong>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">No finance summary available.</p>
          ),
        )}
      {(can("finance.view") || can("payouts.manage")) &&
        section(
          "Payout queue",
          "UPI IDs are masked. Processing controls are kept separate from this overview.",
          payouts.length ? (
            payouts.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap justify-between gap-2 border-b py-2 last:border-0 text-sm"
              >
                <div>
                  <p className="font-medium">
                    ₹{item.amount.toLocaleString("en-IN")} · {item.method}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Driver #{shortId(item.driver_id)} · UPI •••• {item.upi_last4}
                  </p>
                </div>
                <Badge variant="secondary">{item.status}</Badge>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">No payout requests available.</p>
          ),
        )}
      {can("broadcast.send") &&
        section(
          "Send a broadcast",
          "This sends an in-app notification to the selected audience. Review the audience and copy before sending.",
          <form onSubmit={(event) => void sendBroadcast(event)} className="space-y-3">
            <div className="space-y-1">
              <Label>Audience</Label>
              <select
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                value={broadcastAudience}
                onChange={(event) => setBroadcastAudience(event.target.value)}
              >
                <option value="customer">Customers</option>
                <option value="driver">Drivers</option>
                <option value="all">All customers and drivers</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label>Title</Label>
              <Input
                value={broadcastTitle}
                onChange={(event) => setBroadcastTitle(event.target.value)}
                maxLength={120}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Message</Label>
              <Textarea
                value={broadcastBody}
                onChange={(event) => setBroadcastBody(event.target.value)}
                maxLength={1000}
                rows={3}
                required
              />
            </div>
            <Button type="submit" disabled={broadcastBusy}>
              {broadcastBusy ? "Sending…" : "Send broadcast"}
            </Button>
          </form>,
        )}
      {can("broadcast.send") &&
        section(
          "Broadcast history",
          "Previous in-app broadcasts and recipient counts.",
          broadcasts.length ? (
            broadcasts.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap justify-between gap-2 border-b py-2 last:border-0 text-sm"
              >
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {item.audience} · {item.recipient_count} recipients ·{" "}
                    {dateTime(item.created_at)}
                  </p>
                </div>
                <Badge variant="secondary">{item.sms_status || item.channel || "In-app"}</Badge>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">No broadcast history.</p>
          ),
        )}
      {business &&
        section(
          "Business and tax profile",
          "Read-only profile; verified tax fields cannot be changed from this employee workspace.",
          <div className="grid gap-2 text-sm sm:grid-cols-2">
            <p>
              <span className="text-muted-foreground">Legal name:</span> {business.legal_name}
            </p>
            <p>
              <span className="text-muted-foreground">GSTIN:</span> {business.gstin}
            </p>
            <p>
              <span className="text-muted-foreground">State code:</span> {business.state_code}
            </p>
            <p>
              <span className="text-muted-foreground">SAC:</span> {business.sac}
            </p>
            <p>
              <span className="text-muted-foreground">Tax rate:</span> {business.rate_percent}%
            </p>
            <p>
              <span className="text-muted-foreground">Invoice prefix:</span>{" "}
              {business.invoice_prefix}
            </p>
            <p className="sm:col-span-2">
              <span className="text-muted-foreground">Registered address:</span>{" "}
              {business.registered_address}
            </p>
            <Badge variant={business.tax_profile_verified ? "default" : "secondary"}>
              {business.tax_profile_verified ? "Tax profile verified" : "Tax profile not verified"}
            </Badge>
          </div>,
        )}
      {can("fares.manage") &&
        section(
          "Vehicle fares",
          "Current fare configuration. Editing is not exposed here until a guarded fare-change workflow is connected.",
          fares.length ? (
            fares.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap justify-between gap-2 border-b py-2 last:border-0 text-sm"
              >
                <div>
                  <p className="font-medium">{item.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {item.capacity_label} · {item.weight_limit_kg} kg · loading{" "}
                    {item.free_loading_minutes} min
                  </p>
                </div>
                <div className="text-right">
                  <p>₹{item.base_fare} base</p>
                  <p className="text-xs text-muted-foreground">
                    ₹{item.per_km_fare}/km · overtime ₹{item.overtime_rate_per_min}/min
                  </p>
                </div>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">No vehicle fare records available.</p>
          ),
        )}
      {can("incentives.manage") &&
        section(
          "Driver incentive tiers",
          "Current bonus thresholds; changes are not exposed until a guarded incentive-change workflow is connected.",
          incentives.length ? (
            incentives.map((item) => (
              <div
                key={item.id}
                className="flex justify-between gap-2 border-b py-2 last:border-0 text-sm"
              >
                <span>
                  {item.label} · {item.rides_required} rides
                </span>
                <strong>
                  ₹{item.bonus_amount} {item.active ? "" : "(inactive)"}
                </strong>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">No incentive tiers available.</p>
          ),
        )}
      {can("coupons.manage") &&
        section(
          "Coupons and promotions",
          "Current coupon settings. Create/edit actions are not exposed until validation and audit workflows are connected.",
          coupons.length ? (
            coupons.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap justify-between gap-2 border-b py-2 last:border-0 text-sm"
              >
                <div>
                  <p className="font-medium">
                    {item.code} · {item.kind} {item.value}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Used {item.uses}/{item.max_uses} · min ₹{item.min_fare} · max discount ₹
                    {item.max_discount}
                  </p>
                </div>
                <Badge variant={item.active ? "default" : "secondary"}>
                  {item.active ? "Active" : "Inactive"}
                </Badge>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">No coupons available.</p>
          ),
        )}
      {can("audit.view") &&
        section(
          "Access audit history",
          "This is the employee-access audit trail, not a complete application-wide security log.",
          audit.length ? (
            audit.map((item) => (
              <div key={item.id} className="border-b py-2 last:border-0 text-sm">
                <p className="font-medium">{item.action}</p>
                <p className="text-xs text-muted-foreground">
                  {dateTime(item.created_at)} · actor{" "}
                  {item.actor_id ? shortId(item.actor_id) : "system"}
                </p>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">No staff access audit events available.</p>
          ),
        )}
      {can("bookings.manage") && (
        <p className="text-xs text-muted-foreground">
          Driver assignment is protected by a backend RPC and will be enabled in the next operations
          action screen; this view does not expose booking updates directly.
        </p>
      )}
      {can("drivers.manage") && (
        <p className="text-xs text-muted-foreground">
          Driver status changes require the dedicated guarded action screen; this view does not
          expose profile writes.
        </p>
      )}
      {can("payouts.manage") && (
        <p className="text-xs text-muted-foreground">
          Payout settlement is not triggered from this queue; confirm an external bank transfer
          before marking any payout as paid.
        </p>
      )}
    </div>
  );
}
