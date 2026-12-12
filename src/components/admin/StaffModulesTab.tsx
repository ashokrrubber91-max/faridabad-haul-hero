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
  const [businessSaving, setBusinessSaving] = useState(false);
  const [businessForm, setBusinessForm] = useState({
    legal_name: "",
    gstin: "",
    registered_address: "",
    state_code: "",
    sac: "",
    rate_percent: "",
    invoice_prefix: "",
  });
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
  const [payoutUtrs, setPayoutUtrs] = useState<Record<string, string>>({});
  const [payoutReasons, setPayoutReasons] = useState<Record<string, string>>({});
  const [payoutTransferConfirmed, setPayoutTransferConfirmed] = useState<Record<string, boolean>>(
    {},
  );
  const [payoutActionId, setPayoutActionId] = useState<string | null>(null);
  const [fareDrafts, setFareDrafts] = useState<
    Record<string, { base_fare: string; per_km_fare: string; overtime_rate_per_min: string }>
  >({});

  const can = useCallback((key: string) => permissions.includes(key), [permissions]);
  const load = useCallback(async () => {
    setLoading(true);
    const errors: string[] = [];
    const readModule = async <T,>(module: string): Promise<T | null> => {
      const { data, error } = await staffSupabase.rpc("get_team_module_data", { _module: module });
      if (error) {
        errors.push(error.message);
        return null;
      }
      return data as unknown as T;
    };
    if (can("dashboard.view")) setDashboard(await readModule<Dashboard>("dashboard"));
    if (can("bookings.view") || can("bookings.manage"))
      setBookings((await readModule<Booking[]>("bookings")) ?? []);
    if (can("drivers.view") || can("drivers.manage") || can("kyc.review") || can("bookings.manage"))
      setDrivers((await readModule<Driver[]>("drivers")) ?? []);
    if (can("customers.view") || can("customers.manage"))
      setCustomers((await readModule<Customer[]>("customers")) ?? []);
    if (can("kyc.review")) setKyc((await readModule<Kyc[]>("kyc")) ?? []);
    if (can("disputes.manage")) setDisputes((await readModule<Dispute[]>("disputes")) ?? []);
    if (can("sms.view")) setSms((await readModule<Sms[]>("sms")) ?? []);
    if (can("finance.view")) setFinance((await readModule<Finance[]>("finance")) ?? []);
    if (can("payouts.manage") || can("finance.view"))
      setPayouts((await readModule<Payout[]>("payouts")) ?? []);
    if (can("broadcast.send")) setBroadcasts((await readModule<Broadcast[]>("broadcasts")) ?? []);
    if (can("business.manage")) {
      const profile = await readModule<Business>("business");
      setBusiness(profile);
      if (profile)
        setBusinessForm({
          legal_name: profile.legal_name,
          gstin: profile.gstin ?? "",
          registered_address: profile.registered_address,
          state_code: profile.state_code,
          sac: profile.sac,
          rate_percent: String(profile.rate_percent),
          invoice_prefix: profile.invoice_prefix,
        });
    }
    if (can("fares.manage")) setFares((await readModule<VehicleFare[]>("fares")) ?? []);
    if (can("incentives.manage"))
      setIncentives((await readModule<Incentive[]>("incentives")) ?? []);
    if (can("coupons.manage")) setCoupons((await readModule<Coupon[]>("coupons")) ?? []);
    if (can("audit.view")) setAudit((await readModule<Audit[]>("audit")) ?? []);
    if (errors.length) toast.error("Some assigned modules could not load: " + errors[0]);
    setLoading(false);
  }, [can]);

  useEffect(() => {
    void load();
  }, [load]);

  const saveBusinessProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    const rate = Number(businessForm.rate_percent);
    if (!Number.isFinite(rate)) return toast.error("Enter a valid tax rate.");
    setBusinessSaving(true);
    const { error } = await staffSupabase.rpc("staff_update_business_profile", {
      _legal_name: businessForm.legal_name,
      _gstin: businessForm.gstin,
      _registered_address: businessForm.registered_address,
      _state_code: businessForm.state_code,
      _sac: businessForm.sac,
      _rate_percent: rate,
      _invoice_prefix: businessForm.invoice_prefix,
    });
    setBusinessSaving(false);
    if (error) return toast.error("Business profile was not saved: " + error.message);
    toast.success(
      "Business details saved. Tax invoices are paused until the owner re-verifies the tax profile.",
    );
    await load();
  };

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

  const processPayout = async (item: Payout, decision: "approved" | "rejected") => {
    const utr = (payoutUtrs[item.id] ?? "").trim();
    const reason = (payoutReasons[item.id] ?? "").trim();
    if (decision === "approved" && (!payoutTransferConfirmed[item.id] || utr.length < 6)) {
      return toast.error(
        "Confirm the bank transfer is complete and enter its UTR before marking paid.",
      );
    }
    if (decision === "rejected" && reason.length < 4)
      return toast.error("Enter a rejection reason of at least 4 characters.");
    setPayoutActionId(item.id);
    const { error } = await staffSupabase.rpc("staff_process_withdrawal", {
      p_request_id: item.id,
      p_status: decision,
      p_utr_number: decision === "approved" ? utr : null,
      p_reason: decision === "rejected" ? reason : null,
    });
    setPayoutActionId(null);
    if (error) return toast.error("Payout was not processed: " + error.message);
    toast.success(
      decision === "approved"
        ? "Payout marked paid with UTR."
        : "Payout rejected and reserved amount refunded.",
    );
    await load();
  };

  const updateVehicleFare = async (item: VehicleFare) => {
    const draft = fareDrafts[item.id] ?? {
      base_fare: String(item.base_fare),
      per_km_fare: String(item.per_km_fare),
      overtime_rate_per_min: String(item.overtime_rate_per_min),
    };
    const baseFare = Number(draft.base_fare);
    const perKmFare = Number(draft.per_km_fare);
    const overtimeRate = Number(draft.overtime_rate_per_min);
    if (
      ![baseFare, perKmFare, overtimeRate].every(Number.isFinite) ||
      baseFare < 0 ||
      baseFare > 100000 ||
      perKmFare < 0 ||
      perKmFare > 10000 ||
      overtimeRate < 0 ||
      overtimeRate > 100
    )
      return toast.error("Fare values are outside the permitted limits.");
    const { error } = await staffSupabase
      .from("vehicle_types")
      .update({ base_fare: baseFare, per_km_fare: perKmFare, overtime_rate_per_min: overtimeRate })
      .eq("id", item.id);
    if (error) return toast.error("Fare settings were not saved: " + error.message);
    toast.success("Vehicle fare updated and audit logged.");
    await load();
  };

  const toggleCoupon = async (item: Coupon) => {
    const { error } = await staffSupabase
      .from("coupons")
      .update({ active: !item.active })
      .eq("id", item.id);
    if (error) return toast.error("Coupon status was not changed: " + error.message);
    toast.success(item.active ? "Coupon disabled." : "Coupon enabled.");
    await load();
  };

  const toggleIncentive = async (item: Incentive) => {
    const { error } = await staffSupabase
      .from("driver_incentive_config")
      .update({ active: !item.active })
      .eq("id", item.id);
    if (error) return toast.error("Incentive status was not changed: " + error.message);
    toast.success(item.active ? "Incentive tier disabled." : "Incentive tier enabled.");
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
      {can("customers.manage") && (
        <p className="text-xs text-muted-foreground">
          Customer account suspension, deletion and personal-data corrections are not enabled in
          this employee portal. This permission currently exposes the customer directory only; use
          the owner workflow for account changes.
        </p>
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
                {can("payouts.manage") && item.status === "requested" && (
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-xs">Bank UTR (after transfer)</Label>
                      <Input
                        value={payoutUtrs[item.id] ?? ""}
                        onChange={(event) =>
                          setPayoutUtrs((current) => ({
                            ...current,
                            [item.id]: event.target.value.slice(0, 32),
                          }))
                        }
                        placeholder="Enter UTR"
                      />
                      <label className="flex items-center gap-2 text-xs text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={Boolean(payoutTransferConfirmed[item.id])}
                          onChange={(event) =>
                            setPayoutTransferConfirmed((current) => ({
                              ...current,
                              [item.id]: event.target.checked,
                            }))
                          }
                        />
                        Bank transfer is already completed
                      </label>
                      <Button
                        size="sm"
                        disabled={
                          payoutActionId === item.id ||
                          !payoutTransferConfirmed[item.id] ||
                          (payoutUtrs[item.id] ?? "").trim().length < 6
                        }
                        onClick={() => void processPayout(item, "approved")}
                      >
                        {payoutActionId === item.id ? "Saving…" : "Mark transferred"}
                      </Button>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Rejection reason</Label>
                      <Input
                        value={payoutReasons[item.id] ?? ""}
                        onChange={(event) =>
                          setPayoutReasons((current) => ({
                            ...current,
                            [item.id]: event.target.value,
                          }))
                        }
                        placeholder="Reason for rejection"
                        maxLength={500}
                      />
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={
                          payoutActionId === item.id ||
                          (payoutReasons[item.id] ?? "").trim().length < 4
                        }
                        onClick={() => void processPayout(item, "rejected")}
                      >
                        Reject and refund
                      </Button>
                    </div>
                  </div>
                )}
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
          "Editing any tax field resets verification. Tax invoices remain paused until the owner verifies the details again.",
          <form
            onSubmit={(event) => void saveBusinessProfile(event)}
            className="grid gap-3 sm:grid-cols-2"
          >
            <div className="space-y-1">
              <Label>Legal business name</Label>
              <Input
                value={businessForm.legal_name}
                onChange={(event) =>
                  setBusinessForm((current) => ({ ...current, legal_name: event.target.value }))
                }
                minLength={3}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>GSTIN</Label>
              <Input
                value={businessForm.gstin}
                onChange={(event) =>
                  setBusinessForm((current) => ({
                    ...current,
                    gstin: event.target.value.toUpperCase().slice(0, 15),
                  }))
                }
                maxLength={15}
                placeholder="15-character GSTIN"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Registered address</Label>
              <Textarea
                value={businessForm.registered_address}
                onChange={(event) =>
                  setBusinessForm((current) => ({
                    ...current,
                    registered_address: event.target.value,
                  }))
                }
                minLength={10}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>State code</Label>
              <Input
                value={businessForm.state_code}
                onChange={(event) =>
                  setBusinessForm((current) => ({
                    ...current,
                    state_code: event.target.value.replace(/\D/g, "").slice(0, 2),
                  }))
                }
                maxLength={2}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>SAC</Label>
              <Input
                value={businessForm.sac}
                onChange={(event) =>
                  setBusinessForm((current) => ({
                    ...current,
                    sac: event.target.value.replace(/\D/g, "").slice(0, 6),
                  }))
                }
                maxLength={6}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Tax rate (%)</Label>
              <Input
                type="number"
                min="0"
                max="28"
                step="0.01"
                value={businessForm.rate_percent}
                onChange={(event) =>
                  setBusinessForm((current) => ({ ...current, rate_percent: event.target.value }))
                }
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Invoice prefix</Label>
              <Input
                value={businessForm.invoice_prefix}
                onChange={(event) =>
                  setBusinessForm((current) => ({
                    ...current,
                    invoice_prefix: event.target.value.slice(0, 12),
                  }))
                }
                maxLength={12}
                required
              />
            </div>
            <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
              <Badge variant={business.tax_profile_verified ? "default" : "secondary"}>
                {business.tax_profile_verified
                  ? "Tax profile verified"
                  : "Tax profile not verified"}
              </Badge>
              <Button type="submit" disabled={businessSaving}>
                {businessSaving ? "Saving…" : "Save business details"}
              </Button>
            </div>
          </form>,
        )}
      {can("fares.manage") &&
        section(
          "Vehicle fares",
          "Edit base, per-kilometre and overtime rates. Changes are validated and written to the employee audit trail.",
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
                <div className="grid w-full gap-2 sm:max-w-md sm:grid-cols-3">
                  <div>
                    <Label className="text-xs">Base ₹</Label>
                    <Input
                      type="number"
                      min="0"
                      max="100000"
                      value={fareDrafts[item.id]?.base_fare ?? String(item.base_fare)}
                      onChange={(event) =>
                        setFareDrafts((current) => ({
                          ...current,
                          [item.id]: {
                            base_fare: event.target.value,
                            per_km_fare: current[item.id]?.per_km_fare ?? String(item.per_km_fare),
                            overtime_rate_per_min:
                              current[item.id]?.overtime_rate_per_min ??
                              String(item.overtime_rate_per_min),
                          },
                        }))
                      }
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Per km ₹</Label>
                    <Input
                      type="number"
                      min="0"
                      max="10000"
                      value={fareDrafts[item.id]?.per_km_fare ?? String(item.per_km_fare)}
                      onChange={(event) =>
                        setFareDrafts((current) => ({
                          ...current,
                          [item.id]: {
                            base_fare: current[item.id]?.base_fare ?? String(item.base_fare),
                            per_km_fare: event.target.value,
                            overtime_rate_per_min:
                              current[item.id]?.overtime_rate_per_min ??
                              String(item.overtime_rate_per_min),
                          },
                        }))
                      }
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Overtime ₹/min</Label>
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      value={
                        fareDrafts[item.id]?.overtime_rate_per_min ??
                        String(item.overtime_rate_per_min)
                      }
                      onChange={(event) =>
                        setFareDrafts((current) => ({
                          ...current,
                          [item.id]: {
                            base_fare: current[item.id]?.base_fare ?? String(item.base_fare),
                            per_km_fare: current[item.id]?.per_km_fare ?? String(item.per_km_fare),
                            overtime_rate_per_min: event.target.value,
                          },
                        }))
                      }
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Button size="sm" onClick={() => void updateVehicleFare(item)}>
                      Save fare
                    </Button>
                  </div>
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
          "Enable or disable an existing incentive tier. Every change is audit logged.",
          incentives.length ? (
            incentives.map((item) => (
              <div
                key={item.id}
                className="flex justify-between gap-2 border-b py-2 last:border-0 text-sm"
              >
                <span>
                  {item.label} · {item.rides_required} rides
                </span>
                <div className="flex items-center gap-2">
                  <strong>₹{item.bonus_amount}</strong>
                  <Badge variant={item.active ? "default" : "secondary"}>
                    {item.active ? "Active" : "Inactive"}
                  </Badge>
                  <Button size="sm" variant="outline" onClick={() => void toggleIncentive(item)}>
                    {item.active ? "Disable" : "Enable"}
                  </Button>
                </div>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">No incentive tiers available.</p>
          ),
        )}
      {can("coupons.manage") &&
        section(
          "Coupons and promotions",
          "Enable or disable existing coupon codes. Coupon creation and discount-value editing remain owner-admin tasks.",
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
                <div className="flex items-center gap-2">
                  <Badge variant={item.active ? "default" : "secondary"}>
                    {item.active ? "Active" : "Inactive"}
                  </Badge>
                  <Button size="sm" variant="outline" onClick={() => void toggleCoupon(item)}>
                    {item.active ? "Disable" : "Enable"}
                  </Button>
                </div>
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
