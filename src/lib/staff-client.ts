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
  staff_review_driver_kyc: {
    Args: {
      _driver_id: string;
      _decision: Database["public"]["Enums"]["kyc_status"];
      _reason?: string | null;
    };
    Returns: import("@/integrations/supabase/types").Json;
  };
  staff_resolve_trip_issue: {
    Args: { _issue_id: string; _resolution_note: string };
    Returns: Database["public"]["Tables"]["trip_issues"]["Row"];
  };
  staff_assign_driver: {
    Args: { _booking_id: string; _driver_id: string };
    Returns: import("@/integrations/supabase/types").Json;
  };
  staff_set_driver_online: {
    Args: { _driver_id: string; _is_online: boolean };
    Returns: import("@/integrations/supabase/types").Json;
  };
  staff_send_broadcast: {
    Args: { _audience: string; _title: string; _body: string; _idempotency_key?: string | null };
    Returns: Database["public"]["Tables"]["broadcasts"]["Row"];
  };
  staff_update_business_profile: {
    Args: {
      _legal_name: string;
      _gstin: string;
      _registered_address: string;
      _state_code: string;
      _sac: string;
      _rate_percent: number;
      _invoice_prefix: string;
    };
    Returns: import("@/integrations/supabase/types").Json;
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

type StaffDatabase = Omit<Database, "public"> & {
  public: Omit<Database["public"], "Tables" | "Functions"> & {
    Tables: Database["public"]["Tables"] & StaffTables;
    Functions: Database["public"]["Functions"] & StaffFunctions;
  };
};

export const staffSupabase = supabase as unknown as SupabaseClient<StaffDatabase>;
