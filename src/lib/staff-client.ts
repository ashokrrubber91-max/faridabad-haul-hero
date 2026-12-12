import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

/**
 * Optional staff schema reviewed in the 20261206170000 and 20261206181000
 * migrations and their follow-ups. Keep it bounded until generated types catch up.
 */
type AdminWorkspaceSettings = {
  id: boolean;
  max_active_staff: number;
  updated_at: string;
  updated_by: string | null;
};

type AdminStaffAccess = {
  id: string;
  user_id: string;
  permission_keys: string[];
  active: boolean;
  expires_at: string | null;
  notes: string;
  created_by: string;
  created_at: string;
  updated_at: string;
};

type AdminStaffDirectory = {
  user_id: string;
  full_name: string;
  work_email: string;
  job_title: string;
  department: string;
  role_key:
    "operations" | "support" | "finance" | "compliance" | "marketing" | "hr" | "viewer" | "custom";
  invitation_status: "invited" | "accepted" | "active" | "revoked";
  invited_by: string;
  invited_at: string;
  accepted_at: string | null;
  created_at: string;
  updated_at: string;
};

type AdminStaffAccessAudit = {
  id: number;
  actor_id: string | null;
  staff_user_id: string | null;
  action: string;
  details: Record<string, unknown>;
  created_at: string;
};

type StaffShift = {
  id: string;
  staff_user_id: string;
  shift_start: string;
  shift_end: string;
  break_minutes: number;
  work_location: string;
  notes: string;
  status: string;
  created_by: string;
  created_at: string;
  updated_at: string;
};

type StaffAttendance = {
  id: string;
  staff_user_id: string;
  work_date: string;
  clock_in: string;
  clock_out: string | null;
  status: string;
  note: string;
  created_at: string;
};

type StaffLeaveRequest = {
  id: string;
  staff_user_id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  reason: string;
  status: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  reviewer_note: string;
  created_at: string;
};

type StaffPerformanceReview = {
  id: string;
  staff_user_id: string;
  period_start: string;
  period_end: string;
  rating: number;
  goals_met: string;
  notes: string;
  created_by: string;
  created_at: string;
};

type Table<Row, Insert = Partial<Row>, Update = Partial<Row>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

type StaffTables = {
  admin_workspace_settings: Table<AdminWorkspaceSettings>;
  admin_staff_access: Table<AdminStaffAccess>;
  admin_staff_directory: Table<AdminStaffDirectory>;
  admin_staff_access_audit: Table<AdminStaffAccessAudit>;
  staff_shifts: Table<
    StaffShift,
    Pick<StaffShift, "staff_user_id" | "shift_start" | "shift_end" | "created_by"> &
      Partial<
        Pick<
          StaffShift,
          | "id"
          | "break_minutes"
          | "work_location"
          | "notes"
          | "status"
          | "created_at"
          | "updated_at"
        >
      >
  >;
  staff_attendance: Table<StaffAttendance>;
  staff_leave_requests: Table<
    StaffLeaveRequest,
    Pick<StaffLeaveRequest, "staff_user_id" | "leave_type" | "start_date" | "end_date" | "reason"> &
      Partial<
        Pick<
          StaffLeaveRequest,
          "id" | "status" | "reviewed_by" | "reviewed_at" | "reviewer_note" | "created_at"
        >
      >
  >;
  staff_performance_reviews: Table<
    StaffPerformanceReview,
    Pick<
      StaffPerformanceReview,
      "staff_user_id" | "period_start" | "period_end" | "rating" | "created_by"
    > &
      Partial<Pick<StaffPerformanceReview, "id" | "goals_met" | "notes" | "created_at">>
  >;
};

type StaffFunctions = {
  has_admin_permission: { Args: { _permission: string }; Returns: boolean };
  get_team_module_data: {
    Args: { _module: string };
    Returns: import("@/integrations/supabase/types").Json;
  };
  grant_admin_staff_access: {
    Args: {
      p_user_id: string;
      p_permission_keys: string[];
      p_active: boolean;
      p_expires_at: string | null;
      p_notes: string;
    };
    Returns: string;
  };
  revoke_admin_staff_access: {
    Args: { p_user_id: string; p_permanently: boolean };
    Returns: boolean;
  };
  staff_clock_in: { Args: Record<string, never>; Returns: string };
  staff_clock_out: { Args: Record<string, never>; Returns: boolean };
  staff_resolve_trip_issue: {
    Args: { _issue_id: string; _resolution_note: string };
    Returns: Database["public"]["Tables"]["trip_issues"]["Row"];
  };
  staff_assign_driver: {
    Args: { _booking_id: string; _driver_id: string };
    Returns: Database["public"]["Tables"]["bookings"]["Row"];
  };
  staff_set_driver_online: {
    Args: { _driver_id: string; _is_online: boolean };
    Returns: Database["public"]["Tables"]["profiles"]["Row"];
  };
  staff_send_broadcast: {
    Args: { _audience: string; _title: string; _body: string; _idempotency_key?: string | null };
    Returns: Database["public"]["Tables"]["broadcasts"]["Row"];
  };
  staff_process_withdrawal: {
    Args: {
      p_request_id: string;
      p_status: string;
      p_utr_number?: string | null;
      p_reason?: string | null;
    };
    Returns: import("@/integrations/supabase/types").Json;
  };
};

type StaffView<Row> = { Row: Row; Relationships: [] };

type StaffViews = {
  team_dashboard_metrics: StaffView<{
    booking_count: number;
    pending_bookings: number;
    active_bookings: number;
    driver_count: number;
    online_drivers: number;
  }>;
  team_booking_overview: StaffView<{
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
  }>;
  team_driver_directory: StaffView<{
    id: string;
    name: string;
    phone_last4: string;
    kyc_status: string;
    is_online: boolean;
    service_zone: string;
    vehicle_type: string | null;
    vehicle_number: string | null;
    created_at: string;
  }>;
  team_customer_directory: StaffView<{
    id: string;
    name: string;
    phone_last4: string;
    onboarding_completed: boolean;
    created_at: string;
  }>;
  team_kyc_queue: StaffView<{
    driver_id: string;
    full_name: string;
    city: string;
    vehicle_id: string;
    vehicle_number: string;
    status: string;
    rejection_reason: string | null;
    submitted_at: string;
    reviewed_at: string | null;
    updated_at: string;
    has_dl_front: boolean;
    has_dl_back: boolean;
    has_rc: boolean;
    has_id_proof: boolean;
    has_vehicle_photo: boolean;
    has_insurance: boolean;
    has_puc: boolean;
  }>;
  team_dispute_queue: StaffView<{
    id: string;
    booking_id: string;
    reporter_id: string;
    issue_type: string;
    created_at: string;
    resolved_at: string | null;
    resolved_by: string | null;
    resolution_note: string | null;
  }>;
  team_sms_delivery: StaffView<{
    id: string;
    booking_id: string | null;
    recipient: string;
    event: string;
    status: string;
    phone_last4: string;
    error: string;
    sent_at: string | null;
    created_at: string;
  }>;
  team_finance_daily: StaffView<{
    business_date: string;
    bookings: number;
    completed_bookings: number;
    paid_fare_total: number;
  }>;
  team_payout_queue: StaffView<{
    id: string;
    driver_id: string;
    amount: number;
    method: string;
    status: string;
    upi_last4: string;
    created_at: string;
    processed_at: string | null;
  }>;
  team_broadcast_history: StaffView<{
    id: string;
    audience: string;
    title: string;
    recipient_count: number;
    channel: string;
    sms_status: string;
    created_at: string;
  }>;
  team_business_profile: StaffView<{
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
  }>;
  team_vehicle_fares: StaffView<{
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
    updated_at: string;
  }>;
  team_incentive_tiers: StaffView<{
    id: string;
    rides_required: number;
    bonus_amount: number;
    label: string;
    active: boolean;
    created_at: string;
  }>;
  team_coupon_list: StaffView<{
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
  }>;
  team_staff_audit: StaffView<{
    id: number;
    actor_id: string | null;
    staff_user_id: string | null;
    action: string;
    details: Record<string, unknown>;
    created_at: string;
  }>;
};

type StaffDatabase = Omit<Database, "public"> & {
  public: Omit<Database["public"], "Tables" | "Views" | "Functions"> & {
    Tables: Database["public"]["Tables"] & StaffTables;
    Views: Database["public"]["Views"] & StaffViews;
    Functions: Database["public"]["Functions"] & StaffFunctions;
  };
};

export const staffSupabase = supabase as unknown as SupabaseClient<StaffDatabase>;
