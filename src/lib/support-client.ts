import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

/**
 * Reviewed in drizzle/migrations/0018_human_support_and_grievance.sql, but not
 * yet present in the generated backend types. Keep the optional schema bounded
 * here instead of weakening typing for unrelated tables.
 */
type SupportTables = {
  business_billing_settings: {
    Row: {
      id: boolean;
      document_mode: string;
      legal_name: string | null;
      gstin: string | null;
      registered_address: string | null;
      state_code: string | null;
      sac: string | null;
      rate_percent: number | null;
      invoice_prefix: string | null;
      bank_name: string | null;
      bank_account_number: string | null;
      bank_ifsc: string | null;
      tax_profile_verified: boolean;
      updated_by: string | null;
      updated_at: string;
    };
    Insert: {
      id?: boolean;
      document_mode?: string;
      legal_name?: string | null;
      gstin?: string | null;
      registered_address?: string | null;
      state_code?: string | null;
      sac?: string | null;
      rate_percent?: number | null;
      invoice_prefix?: string | null;
      bank_name?: string | null;
      bank_account_number?: string | null;
      bank_ifsc?: string | null;
      tax_profile_verified?: boolean;
      updated_by?: string | null;
      updated_at?: string;
    };
    Update: {
      document_mode?: string;
      legal_name?: string | null;
      gstin?: string | null;
      registered_address?: string | null;
      state_code?: string | null;
      sac?: string | null;
      rate_percent?: number | null;
      invoice_prefix?: string | null;
      bank_name?: string | null;
      bank_account_number?: string | null;
      bank_ifsc?: string | null;
      tax_profile_verified?: boolean;
      updated_by?: string | null;
      updated_at?: string;
    };
    Relationships: [];
  };
  support_contact_settings: {
    Row: {
      id: boolean;
      customer_support_name: string | null;
      customer_support_email: string | null;
      customer_support_phone: string | null;
      grievance_officer_name: string | null;
      grievance_officer_designation: string | null;
      grievance_officer_email: string | null;
      grievance_officer_phone: string | null;
      is_published: boolean;
      updated_by: string | null;
      updated_at: string;
    };
    Insert: {
      id?: boolean;
      customer_support_name?: string | null;
      customer_support_email?: string | null;
      customer_support_phone?: string | null;
      grievance_officer_name?: string | null;
      grievance_officer_designation?: string | null;
      grievance_officer_email?: string | null;
      grievance_officer_phone?: string | null;
      is_published?: boolean;
      updated_by?: string | null;
      updated_at?: string;
    };
    Update: {
      customer_support_name?: string | null;
      customer_support_email?: string | null;
      customer_support_phone?: string | null;
      grievance_officer_name?: string | null;
      grievance_officer_designation?: string | null;
      grievance_officer_email?: string | null;
      grievance_officer_phone?: string | null;
      is_published?: boolean;
      updated_by?: string | null;
      updated_at?: string;
    };
    Relationships: [];
  };
  support_conversations: {
    Row: {
      id: string;
      user_id: string;
      user_role: string;
      subject: string;
      status: string;
      assigned_admin_id: string | null;
      last_message_at: string;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      user_id: string;
      user_role: string;
      subject?: string;
      status?: string;
      assigned_admin_id?: string | null;
      last_message_at?: string;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      user_role?: string;
      subject?: string;
      status?: string;
      assigned_admin_id?: string | null;
      last_message_at?: string;
      updated_at?: string;
    };
    Relationships: [];
  };
  support_messages: {
    Row: {
      id: string;
      conversation_id: string;
      sender_id: string;
      sender_role: string;
      body: string;
      created_at: string;
    };
    Insert: {
      id?: string;
      conversation_id: string;
      sender_id: string;
      sender_role: string;
      body: string;
      created_at?: string;
    };
    Update: never;
    Relationships: [];
  };
  support_callback_requests: {
    Row: {
      id: string;
      conversation_id: string;
      requester_id: string;
      phone_number: string;
      issue_summary: string;
      status: string;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      conversation_id: string;
      requester_id: string;
      phone_number: string;
      issue_summary: string;
      status?: string;
      created_at?: string;
      updated_at?: string;
    };
    Update: { status?: string; updated_at?: string };
    Relationships: [];
  };
};

type SupportDatabase = Omit<Database, "public"> & {
  public: Omit<Database["public"], "Tables" | "Functions"> & {
    Tables: Database["public"]["Tables"] & SupportTables;
    Functions: Database["public"]["Functions"] & {
      get_public_tax_profile: {
        Args: Record<string, never>;
        Returns: Array<{
          document_mode: string;
          legal_name: string;
          gstin: string;
          registered_address: string;
          state_code: string;
          sac: string;
          rate_percent: number;
          invoice_prefix: string;
          tax_profile_verified: boolean;
        }>;
      };
    };
  };
};

export type SupportClient = SupabaseClient<SupportDatabase>;

export const supportSupabase = supabase as unknown as SupportClient;
