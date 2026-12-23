export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      account_admin_audit: {
        Row: {
          action: string;
          actor_id: string;
          created_at: string;
          id: string;
          metadata: NonNullable<Json>;
          role: string | null;
          target_user_id: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id: string;
          created_at?: string;
          id?: string;
          metadata?: NonNullable<Json>;
          role?: string | null;
          target_user_id: string;
        };
        Update: {
          action?: string;
          actor_id?: string;
          created_at?: string;
          id?: string;
          metadata?: NonNullable<Json>;
          role?: string | null;
          target_user_id?: string;
        };
        Relationships: [];
      };
      account_deletions: {
        Row: {
          deleted_at: string;
          had_bookings: boolean;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          deleted_at?: string;
          had_bookings?: boolean;
          id?: string;
          user_id: string;
        };
        Update: {
          deleted_at?: string;
          had_bookings?: boolean;
          id?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      admin_staff_access: {
        Row: {
          active: boolean;
          created_at: string;
          created_by: string;
          expires_at: string | null;
          id: string;
          notes: string;
          permission_keys: string[];
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          created_at?: string;
          created_by: string;
          expires_at?: string | null;
          id?: string;
          notes?: string;
          permission_keys?: string[];
          updated_at?: string;
          user_id: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          created_by?: string;
          expires_at?: string | null;
          id?: string;
          notes?: string;
          permission_keys?: string[];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "admin_staff_access_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "admin_staff_access_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      admin_staff_access_audit: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          details: NonNullable<Json>;
          id: number;
          staff_user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          details?: NonNullable<Json>;
          id?: never;
          staff_user_id?: string | null;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          details?: NonNullable<Json>;
          id?: never;
          staff_user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "admin_staff_access_audit_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "admin_staff_access_audit_staff_user_id_fkey";
            columns: ["staff_user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      admin_staff_directory: {
        Row: {
          accepted_at: string | null;
          created_at: string;
          department: string;
          full_name: string;
          invitation_status: string;
          invited_at: string;
          invited_by: string;
          job_title: string;
          role_key: string;
          updated_at: string;
          user_id: string;
          work_email: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          created_at?: string;
          department?: string;
          full_name: string;
          invitation_status?: string;
          invited_at?: string;
          invited_by: string;
          job_title?: string;
          role_key?: string;
          updated_at?: string;
          user_id: string;
          work_email: string;
        };
        Update: {
          accepted_at?: string | null;
          created_at?: string;
          department?: string;
          full_name?: string;
          invitation_status?: string;
          invited_at?: string;
          invited_by?: string;
          job_title?: string;
          role_key?: string;
          updated_at?: string;
          user_id?: string;
          work_email?: string;
        };
        Relationships: [
          {
            foreignKeyName: "admin_staff_directory_invited_by_fkey";
            columns: ["invited_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "admin_staff_directory_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      admin_workspace_settings: {
        Row: {
          id: boolean;
          max_active_staff: number;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          id?: boolean;
          max_active_staff?: number;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          id?: boolean;
          max_active_staff?: number;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "admin_workspace_settings_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_logs: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          id: string;
          new_data: Json | null;
          old_data: Json | null;
          row_id: string | null;
          table_name: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          id?: string;
          new_data?: Json | null;
          old_data?: Json | null;
          row_id?: string | null;
          table_name: string;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          id?: string;
          new_data?: Json | null;
          old_data?: Json | null;
          row_id?: string | null;
          table_name?: string;
        };
        Relationships: [];
      };
      booking_dispatch_offers: {
        Row: {
          booking_id: string;
          created_at: string;
          distance_km: number | null;
          driver_id: string;
          expires_at: string;
          id: string;
          offered_at: string;
          responded_at: string | null;
          sequence_no: number;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          booking_id: string;
          created_at?: string;
          distance_km?: number | null;
          driver_id: string;
          expires_at?: string;
          id?: string;
          offered_at?: string;
          responded_at?: string | null;
          sequence_no: number;
          status?: string;
        };
        Update: {
          booking_id?: string;
          created_at?: string;
          distance_km?: number | null;
          driver_id?: string;
          expires_at?: string;
          id?: string;
          offered_at?: string;
          responded_at?: string | null;
          sequence_no?: number;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "booking_dispatch_offers_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "booking_dispatch_offers_driver_id_fkey";
            columns: ["driver_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      booking_messages: {
        Row: {
          body: string;
          booking_id: string;
          created_at: string;
          id: string;
          message_type: string;
          sender_id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          booking_id: string;
          created_at?: string;
          id?: string;
          message_type?: string;
          sender_id: string;
        };
        Update: {
          body?: string;
          booking_id?: string;
          created_at?: string;
          id?: string;
          message_type?: string;
          sender_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "booking_messages_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
        ];
      };
      booking_otp_attempts: {
        Row: {
          attempts: number;
          booking_id: string;
          locked_until: string | null;
          stage: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          booking_id: string;
          locked_until?: string | null;
          stage: string;
          updated_at?: string;
        };
        Update: {
          attempts?: number;
          booking_id?: string;
          locked_until?: string | null;
          stage?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "booking_otp_attempts_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
        ];
      };
      booking_share_links: {
        Row: {
          booking_id: string;
          created_at: string;
          created_by: string;
          expires_at: string;
          id: string;
          revoked_at: string | null;
          token: string;
        };
        ComputedFields: never;
        Insert: {
          booking_id: string;
          created_at?: string;
          created_by: string;
          expires_at?: string;
          id?: string;
          revoked_at?: string | null;
          token: string;
        };
        Update: {
          booking_id?: string;
          created_at?: string;
          created_by?: string;
          expires_at?: string;
          id?: string;
          revoked_at?: string | null;
          token?: string;
        };
        Relationships: [
          {
            foreignKeyName: "booking_share_links_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
        ];
      };
      booking_stops: {
        Row: {
          address: string;
          arrived_at: string | null;
          booking_id: string;
          contact_name: string | null;
          contact_phone: string | null;
          created_at: string;
          id: string;
          kind: Database["public"]["Enums"]["booking_stop_kind"];
          latitude: number | null;
          longitude: number | null;
          place_id: string | null;
          sequence: number;
          status: string;
          verified_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          address: string;
          arrived_at?: string | null;
          booking_id: string;
          contact_name?: string | null;
          contact_phone?: string | null;
          created_at?: string;
          id?: string;
          kind: Database["public"]["Enums"]["booking_stop_kind"];
          latitude?: number | null;
          longitude?: number | null;
          place_id?: string | null;
          sequence: number;
          status?: string;
          verified_at?: string | null;
        };
        Update: {
          address?: string;
          arrived_at?: string | null;
          booking_id?: string;
          contact_name?: string | null;
          contact_phone?: string | null;
          created_at?: string;
          id?: string;
          kind?: Database["public"]["Enums"]["booking_stop_kind"];
          latitude?: number | null;
          longitude?: number | null;
          place_id?: string | null;
          sequence?: number;
          status?: string;
          verified_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "booking_stops_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
        ];
      };
      bookings: {
        Row: {
          booking_source: string;
          cancellation_category: Database["public"]["Enums"]["cancellation_category"] | null;
          cancellation_reason: string | null;
          cancelled_at: string | null;
          cancelled_by: Database["public"]["Enums"]["cancel_actor"] | null;
          cargo_weight_kg: number | null;
          coins_redeemed: number;
          commission_amount: number;
          commission_rate: number;
          coupon_code: string | null;
          coupon_discount: number;
          created_at: string;
          customer_id: string | null;
          customer_phone: string | null;
          distance_km: number;
          driver_id: string | null;
          driver_net_earning: number;
          drop_address: string;
          drop_lat: number | null;
          drop_lng: number | null;
          drop_verified_at: string | null;
          expires_at: string | null;
          fare: number;
          fare_boost: number;
          final_fare: number | null;
          final_payable_amount: number | null;
          helper_count: number;
          helper_fee: number;
          id: string;
          is_multi_stop: boolean;
          loading_overtime_minutes: number;
          loading_started_at: string | null;
          loading_stopped_at: string | null;
          notes: string | null;
          overtime_charge: number;
          payment_method: Database["public"]["Enums"]["payment_method"];
          payment_status: Database["public"]["Enums"]["payment_status"];
          pickup_address: string;
          pickup_lat: number | null;
          pickup_lng: number | null;
          pickup_verified_at: string | null;
          pod_photo_url: string | null;
          rating: number | null;
          review: string | null;
          scheduled_for: string | null;
          service_zone: string;
          status: Database["public"]["Enums"]["booking_status"];
          stops: NonNullable<Json>;
          total_stops: number;
          unloading_overtime_minutes: number;
          unloading_started_at: string | null;
          unloading_stopped_at: string | null;
          updated_at: string;
          vehicle_type: string;
          wallet_deducted_amount: number;
          whatsapp_message_id: string | null;
          booking_overtime: Json | null;
        };
        ComputedFields: "booking_overtime";
        Insert: {
          booking_source?: string;
          cancellation_category?: Database["public"]["Enums"]["cancellation_category"] | null;
          cancellation_reason?: string | null;
          cancelled_at?: string | null;
          cancelled_by?: Database["public"]["Enums"]["cancel_actor"] | null;
          cargo_weight_kg?: number | null;
          coins_redeemed?: number;
          commission_amount?: number;
          commission_rate?: number;
          coupon_code?: string | null;
          coupon_discount?: number;
          created_at?: string;
          customer_id?: string | null;
          customer_phone?: string | null;
          distance_km: number;
          driver_id?: string | null;
          driver_net_earning?: number;
          drop_address: string;
          drop_lat?: number | null;
          drop_lng?: number | null;
          drop_verified_at?: string | null;
          expires_at?: string | null;
          fare: number;
          fare_boost?: number;
          final_fare?: number | null;
          final_payable_amount?: number | null;
          helper_count?: number;
          helper_fee?: number;
          id?: string;
          is_multi_stop?: boolean;
          loading_overtime_minutes?: number;
          loading_started_at?: string | null;
          loading_stopped_at?: string | null;
          notes?: string | null;
          overtime_charge?: number;
          payment_method?: Database["public"]["Enums"]["payment_method"];
          payment_status?: Database["public"]["Enums"]["payment_status"];
          pickup_address: string;
          pickup_lat?: number | null;
          pickup_lng?: number | null;
          pickup_verified_at?: string | null;
          pod_photo_url?: string | null;
          rating?: number | null;
          review?: string | null;
          scheduled_for?: string | null;
          service_zone?: string;
          status?: Database["public"]["Enums"]["booking_status"];
          stops?: NonNullable<Json>;
          total_stops?: number;
          unloading_overtime_minutes?: number;
          unloading_started_at?: string | null;
          unloading_stopped_at?: string | null;
          updated_at?: string;
          vehicle_type: string;
          wallet_deducted_amount?: number;
          whatsapp_message_id?: string | null;
        };
        Update: {
          booking_source?: string;
          cancellation_category?: Database["public"]["Enums"]["cancellation_category"] | null;
          cancellation_reason?: string | null;
          cancelled_at?: string | null;
          cancelled_by?: Database["public"]["Enums"]["cancel_actor"] | null;
          cargo_weight_kg?: number | null;
          coins_redeemed?: number;
          commission_amount?: number;
          commission_rate?: number;
          coupon_code?: string | null;
          coupon_discount?: number;
          created_at?: string;
          customer_id?: string | null;
          customer_phone?: string | null;
          distance_km?: number;
          driver_id?: string | null;
          driver_net_earning?: number;
          drop_address?: string;
          drop_lat?: number | null;
          drop_lng?: number | null;
          drop_verified_at?: string | null;
          expires_at?: string | null;
          fare?: number;
          fare_boost?: number;
          final_fare?: number | null;
          final_payable_amount?: number | null;
          helper_count?: number;
          helper_fee?: number;
          id?: string;
          is_multi_stop?: boolean;
          loading_overtime_minutes?: number;
          loading_started_at?: string | null;
          loading_stopped_at?: string | null;
          notes?: string | null;
          overtime_charge?: number;
          payment_method?: Database["public"]["Enums"]["payment_method"];
          payment_status?: Database["public"]["Enums"]["payment_status"];
          pickup_address?: string;
          pickup_lat?: number | null;
          pickup_lng?: number | null;
          pickup_verified_at?: string | null;
          pod_photo_url?: string | null;
          rating?: number | null;
          review?: string | null;
          scheduled_for?: string | null;
          service_zone?: string;
          status?: Database["public"]["Enums"]["booking_status"];
          stops?: NonNullable<Json>;
          total_stops?: number;
          unloading_overtime_minutes?: number;
          unloading_started_at?: string | null;
          unloading_stopped_at?: string | null;
          updated_at?: string;
          vehicle_type?: string;
          wallet_deducted_amount?: number;
          whatsapp_message_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "bookings_vehicle_type_fkey";
            columns: ["vehicle_type"];
            isOneToOne: false;
            referencedRelation: "vehicle_types";
            referencedColumns: ["id"];
          },
        ];
      };
      broadcasts: {
        Row: {
          audience: string;
          body: string;
          channel: string;
          created_at: string;
          created_by: string | null;
          id: string;
          idempotency_key: string | null;
          recipient_count: number;
          sms_status: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          audience: string;
          body: string;
          channel?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          idempotency_key?: string | null;
          recipient_count?: number;
          sms_status?: string;
          title: string;
        };
        Update: {
          audience?: string;
          body?: string;
          channel?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          idempotency_key?: string | null;
          recipient_count?: number;
          sms_status?: string;
          title?: string;
        };
        Relationships: [];
      };
      business_billing_settings: {
        Row: {
          bank_account_number: string | null;
          bank_ifsc: string | null;
          bank_name: string | null;
          document_mode: string;
          gstin: string | null;
          id: boolean;
          invoice_prefix: string | null;
          legal_name: string | null;
          rate_percent: number | null;
          registered_address: string | null;
          sac: string | null;
          state_code: string | null;
          tax_profile_verified: boolean;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          bank_account_number?: string | null;
          bank_ifsc?: string | null;
          bank_name?: string | null;
          document_mode?: string;
          gstin?: string | null;
          id?: boolean;
          invoice_prefix?: string | null;
          legal_name?: string | null;
          rate_percent?: number | null;
          registered_address?: string | null;
          sac?: string | null;
          state_code?: string | null;
          tax_profile_verified?: boolean;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          bank_account_number?: string | null;
          bank_ifsc?: string | null;
          bank_name?: string | null;
          document_mode?: string;
          gstin?: string | null;
          id?: boolean;
          invoice_prefix?: string | null;
          legal_name?: string | null;
          rate_percent?: number | null;
          registered_address?: string | null;
          sac?: string | null;
          state_code?: string | null;
          tax_profile_verified?: boolean;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      coupon_redemptions: {
        Row: {
          booking_id: string;
          coupon_code: string;
          created_at: string;
          discount: number;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          booking_id: string;
          coupon_code: string;
          created_at?: string;
          discount?: number;
          id?: string;
          user_id: string;
        };
        Update: {
          booking_id?: string;
          coupon_code?: string;
          created_at?: string;
          discount?: number;
          id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "coupon_redemptions_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: true;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
        ];
      };
      coupons: {
        Row: {
          active: boolean;
          code: string;
          created_at: string;
          expires_at: string | null;
          id: string;
          kind: Database["public"]["Enums"]["coupon_kind"];
          max_discount: number | null;
          max_uses: number | null;
          max_uses_per_user: number;
          min_fare: number;
          uses: number;
          value: number;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          code: string;
          created_at?: string;
          expires_at?: string | null;
          id?: string;
          kind: Database["public"]["Enums"]["coupon_kind"];
          max_discount?: number | null;
          max_uses?: number | null;
          max_uses_per_user?: number;
          min_fare?: number;
          uses?: number;
          value: number;
        };
        Update: {
          active?: boolean;
          code?: string;
          created_at?: string;
          expires_at?: string | null;
          id?: string;
          kind?: Database["public"]["Enums"]["coupon_kind"];
          max_discount?: number | null;
          max_uses?: number | null;
          max_uses_per_user?: number;
          min_fare?: number;
          uses?: number;
          value?: number;
        };
        Relationships: [];
      };
      customer_gstins: {
        Row: {
          business_address: string | null;
          business_name: string;
          created_at: string;
          gstin: string;
          id: string;
          is_default: boolean;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          business_address?: string | null;
          business_name: string;
          created_at?: string;
          gstin: string;
          id?: string;
          is_default?: boolean;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          business_address?: string | null;
          business_name?: string;
          created_at?: string;
          gstin?: string;
          id?: string;
          is_default?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      customer_profiles: {
        Row: {
          created_at: string;
          default_gstin_id: string | null;
          marketing_opt_in: boolean;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          default_gstin_id?: string | null;
          marketing_opt_in?: boolean;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          default_gstin_id?: string | null;
          marketing_opt_in?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "customer_profiles_default_gstin_id_fkey";
            columns: ["default_gstin_id"];
            isOneToOne: false;
            referencedRelation: "customer_gstins";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "customer_profiles_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      device_tokens: {
        Row: {
          created_at: string;
          id: string;
          last_seen_at: string;
          platform: string;
          token: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          last_seen_at?: string;
          platform?: string;
          token: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          last_seen_at?: string;
          platform?: string;
          token?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      driver_applications: {
        Row: {
          applied_at: string;
          created_at: string;
          decision_note: string | null;
          id: string;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: Database["public"]["Enums"]["driver_application_status"];
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          applied_at?: string;
          created_at?: string;
          decision_note?: string | null;
          id?: string;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: Database["public"]["Enums"]["driver_application_status"];
          updated_at?: string;
          user_id: string;
        };
        Update: {
          applied_at?: string;
          created_at?: string;
          decision_note?: string | null;
          id?: string;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: Database["public"]["Enums"]["driver_application_status"];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "driver_applications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      driver_bank_accounts: {
        Row: {
          account_holder: string;
          account_number: string;
          bank_name: string;
          created_at: string;
          driver_id: string;
          id: string;
          ifsc: string;
          is_default: boolean;
          updated_at: string;
          upi_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          account_holder: string;
          account_number: string;
          bank_name: string;
          created_at?: string;
          driver_id: string;
          id?: string;
          ifsc: string;
          is_default?: boolean;
          updated_at?: string;
          upi_id?: string | null;
        };
        Update: {
          account_holder?: string;
          account_number?: string;
          bank_name?: string;
          created_at?: string;
          driver_id?: string;
          id?: string;
          ifsc?: string;
          is_default?: boolean;
          updated_at?: string;
          upi_id?: string | null;
        };
        Relationships: [];
      };
      driver_booking_passes: {
        Row: {
          booking_id: string;
          created_at: string;
          driver_id: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          booking_id: string;
          created_at?: string;
          driver_id: string;
          id?: string;
        };
        Update: {
          booking_id?: string;
          created_at?: string;
          driver_id?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "driver_booking_passes_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
        ];
      };
      driver_daily_passes: {
        Row: {
          amount: number | null;
          driver_id: string | null;
          ends_at: string;
          expires_at: string | null;
          id: string;
          purchased_at: string | null;
          starts_at: string;
          status: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount?: number | null;
          driver_id?: string | null;
          ends_at?: string;
          expires_at?: string | null;
          id?: string;
          purchased_at?: string | null;
          starts_at?: string;
          status?: string | null;
        };
        Update: {
          amount?: number | null;
          driver_id?: string | null;
          ends_at?: string;
          expires_at?: string | null;
          id?: string;
          purchased_at?: string | null;
          starts_at?: string;
          status?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "driver_daily_passes_driver_id_fkey";
            columns: ["driver_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      driver_incentive_config: {
        Row: {
          active: boolean;
          bonus_amount: number;
          created_at: string;
          id: string;
          label: string;
          rides_required: number;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          bonus_amount: number;
          created_at?: string;
          id?: string;
          label: string;
          rides_required: number;
        };
        Update: {
          active?: boolean;
          bonus_amount?: number;
          created_at?: string;
          id?: string;
          label?: string;
          rides_required?: number;
        };
        Relationships: [];
      };
      driver_incentive_earnings: {
        Row: {
          bonus_amount: number;
          created_at: string;
          credited_at: string | null;
          driver_id: string;
          earned_on: string;
          id: string;
          rides_completed: number;
        };
        ComputedFields: never;
        Insert: {
          bonus_amount: number;
          created_at?: string;
          credited_at?: string | null;
          driver_id: string;
          earned_on: string;
          id?: string;
          rides_completed: number;
        };
        Update: {
          bonus_amount?: number;
          created_at?: string;
          credited_at?: string | null;
          driver_id?: string;
          earned_on?: string;
          id?: string;
          rides_completed?: number;
        };
        Relationships: [];
      };
      driver_kyc: {
        Row: {
          city: string;
          dl_back_url: string | null;
          dl_front_url: string | null;
          driver_id: string;
          driver_photo_url: string | null;
          full_name: string;
          id_proof_url: string | null;
          insurance_url: string | null;
          number_plate_url: string | null;
          poc_name: string | null;
          poc_phone: string | null;
          poc_photo_url: string | null;
          puc_url: string | null;
          rc_url: string | null;
          rejection_reason: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: Database["public"]["Enums"]["kyc_status"];
          submitted_at: string;
          updated_at: string;
          vehicle_id: string;
          vehicle_number: string | null;
          vehicle_photo_url: string | null;
        };
        ComputedFields: never;
        Insert: {
          city?: string;
          dl_back_url?: string | null;
          dl_front_url?: string | null;
          driver_id: string;
          driver_photo_url?: string | null;
          full_name: string;
          id_proof_url?: string | null;
          insurance_url?: string | null;
          number_plate_url?: string | null;
          poc_name?: string | null;
          poc_phone?: string | null;
          poc_photo_url?: string | null;
          puc_url?: string | null;
          rc_url?: string | null;
          rejection_reason?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: Database["public"]["Enums"]["kyc_status"];
          submitted_at?: string;
          updated_at?: string;
          vehicle_id: string;
          vehicle_number?: string | null;
          vehicle_photo_url?: string | null;
        };
        Update: {
          city?: string;
          dl_back_url?: string | null;
          dl_front_url?: string | null;
          driver_id?: string;
          driver_photo_url?: string | null;
          full_name?: string;
          id_proof_url?: string | null;
          insurance_url?: string | null;
          number_plate_url?: string | null;
          poc_name?: string | null;
          poc_phone?: string | null;
          poc_photo_url?: string | null;
          puc_url?: string | null;
          rc_url?: string | null;
          rejection_reason?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: Database["public"]["Enums"]["kyc_status"];
          submitted_at?: string;
          updated_at?: string;
          vehicle_id?: string;
          vehicle_number?: string | null;
          vehicle_photo_url?: string | null;
        };
        Relationships: [];
      };
      driver_locations: {
        Row: {
          accuracy_m: number | null;
          driver_id: string;
          heading_deg: number | null;
          latitude: number;
          longitude: number;
          speed_mps: number | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          accuracy_m?: number | null;
          driver_id: string;
          heading_deg?: number | null;
          latitude: number;
          longitude: number;
          speed_mps?: number | null;
          updated_at?: string;
        };
        Update: {
          accuracy_m?: number | null;
          driver_id?: string;
          heading_deg?: number | null;
          latitude?: number;
          longitude?: number;
          speed_mps?: number | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "driver_locations_driver_id_fkey";
            columns: ["driver_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      driver_profiles: {
        Row: {
          created_at: string;
          payout_hold: boolean;
          updated_at: string;
          user_id: string;
          vehicle_number: string | null;
          vehicle_type: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          payout_hold?: boolean;
          updated_at?: string;
          user_id: string;
          vehicle_number?: string | null;
          vehicle_type?: string | null;
        };
        Update: {
          created_at?: string;
          payout_hold?: boolean;
          updated_at?: string;
          user_id?: string;
          vehicle_number?: string | null;
          vehicle_type?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "driver_profiles_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          body: string;
          broadcast_id: string | null;
          created_at: string;
          id: string;
          kind: string;
          read_at: string | null;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          broadcast_id?: string | null;
          created_at?: string;
          id?: string;
          kind?: string;
          read_at?: string | null;
          title: string;
          user_id: string;
        };
        Update: {
          body?: string;
          broadcast_id?: string | null;
          created_at?: string;
          id?: string;
          kind?: string;
          read_at?: string | null;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_broadcast_id_fkey";
            columns: ["broadcast_id"];
            isOneToOne: false;
            referencedRelation: "broadcasts";
            referencedColumns: ["id"];
          },
        ];
      };
      ops_tasks: {
        Row: {
          assigned_to: string | null;
          booking_id: string | null;
          completed_at: string | null;
          created_at: string;
          created_by: string | null;
          details: string | null;
          due_at: string | null;
          id: string;
          priority: string;
          scope: string;
          source: string;
          source_message_id: string | null;
          status: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          assigned_to?: string | null;
          booking_id?: string | null;
          completed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          details?: string | null;
          due_at?: string | null;
          id?: string;
          priority?: string;
          scope: string;
          source?: string;
          source_message_id?: string | null;
          status?: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          assigned_to?: string | null;
          booking_id?: string | null;
          completed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          details?: string | null;
          due_at?: string | null;
          id?: string;
          priority?: string;
          scope?: string;
          source?: string;
          source_message_id?: string | null;
          status?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ops_tasks_assigned_to_fkey";
            columns: ["assigned_to"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ops_tasks_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ops_tasks_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ops_tasks_source_message_id_fkey";
            columns: ["source_message_id"];
            isOneToOne: false;
            referencedRelation: "whatsapp_messages";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          amount: number;
          booking_id: string | null;
          created_at: string;
          currency: string;
          customer_id: string;
          error: string | null;
          id: string;
          method: string | null;
          provider: string;
          provider_order_id: string;
          provider_payment_id: string | null;
          provider_signature: string | null;
          state: Database["public"]["Enums"]["payment_state"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          booking_id?: string | null;
          created_at?: string;
          currency?: string;
          customer_id: string;
          error?: string | null;
          id?: string;
          method?: string | null;
          provider?: string;
          provider_order_id: string;
          provider_payment_id?: string | null;
          provider_signature?: string | null;
          state?: Database["public"]["Enums"]["payment_state"];
          updated_at?: string;
        };
        Update: {
          amount?: number;
          booking_id?: string | null;
          created_at?: string;
          currency?: string;
          customer_id?: string;
          error?: string | null;
          id?: string;
          method?: string | null;
          provider?: string;
          provider_order_id?: string;
          provider_payment_id?: string | null;
          provider_signature?: string | null;
          state?: Database["public"]["Enums"]["payment_state"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payments_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
        ];
      };
      phone_verification_attempts: {
        Row: {
          checks: number;
          created_at: string;
          last_sent_at: string | null;
          locked_until: string | null;
          phone: string;
          sends: number;
          updated_at: string;
          window_started_at: string;
        };
        ComputedFields: never;
        Insert: {
          checks?: number;
          created_at?: string;
          last_sent_at?: string | null;
          locked_until?: string | null;
          phone: string;
          sends?: number;
          updated_at?: string;
          window_started_at?: string;
        };
        Update: {
          checks?: number;
          created_at?: string;
          last_sent_at?: string | null;
          locked_until?: string | null;
          phone?: string;
          sends?: number;
          updated_at?: string;
          window_started_at?: string;
        };
        Relationships: [];
      };
      platform_settings: {
        Row: {
          commission_rate: number;
          created_at: string;
          id: boolean;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          commission_rate?: number;
          created_at?: string;
          id?: boolean;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          commission_rate?: number;
          created_at?: string;
          id?: boolean;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          active_mode: string;
          created_at: string;
          id: string;
          is_online: boolean;
          kyc_status: Database["public"]["Enums"]["kyc_status"];
          name: string;
          onboarding_completed: boolean | null;
          phone: string;
          referral_code: string | null;
          service_zone: string;
        };
        ComputedFields: never;
        Insert: {
          active_mode?: string;
          created_at?: string;
          id: string;
          is_online?: boolean;
          kyc_status?: Database["public"]["Enums"]["kyc_status"];
          name: string;
          onboarding_completed?: boolean | null;
          phone: string;
          referral_code?: string | null;
          service_zone?: string;
        };
        Update: {
          active_mode?: string;
          created_at?: string;
          id?: string;
          is_online?: boolean;
          kyc_status?: Database["public"]["Enums"]["kyc_status"];
          name?: string;
          onboarding_completed?: boolean | null;
          phone?: string;
          referral_code?: string | null;
          service_zone?: string;
        };
        Relationships: [];
      };
      referrals: {
        Row: {
          created_at: string;
          id: string;
          qualifying_booking_id: string | null;
          referral_code: string;
          referred_type: string;
          referred_user_id: string;
          referrer_id: string;
          reward_amount: number;
          rewarded_at: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          qualifying_booking_id?: string | null;
          referral_code: string;
          referred_type: string;
          referred_user_id: string;
          referrer_id: string;
          reward_amount?: number;
          rewarded_at?: string | null;
          status?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          qualifying_booking_id?: string | null;
          referral_code?: string;
          referred_type?: string;
          referred_user_id?: string;
          referrer_id?: string;
          reward_amount?: number;
          rewarded_at?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "referrals_qualifying_booking_id_fkey";
            columns: ["qualifying_booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "referrals_referred_user_id_fkey";
            columns: ["referred_user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "referrals_referrer_id_fkey";
            columns: ["referrer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      saved_addresses: {
        Row: {
          address: string;
          alias: string | null;
          contact_name: string | null;
          contact_phone: string | null;
          created_at: string;
          id: string;
          kind: Database["public"]["Enums"]["address_kind"];
          latitude: number | null;
          longitude: number | null;
          place_id: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          address: string;
          alias?: string | null;
          contact_name?: string | null;
          contact_phone?: string | null;
          created_at?: string;
          id?: string;
          kind?: Database["public"]["Enums"]["address_kind"];
          latitude?: number | null;
          longitude?: number | null;
          place_id?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          address?: string;
          alias?: string | null;
          contact_name?: string | null;
          contact_phone?: string | null;
          created_at?: string;
          id?: string;
          kind?: Database["public"]["Enums"]["address_kind"];
          latitude?: number | null;
          longitude?: number | null;
          place_id?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      sms_logs: {
        Row: {
          attempts: number;
          body: string;
          booking_id: string;
          created_at: string;
          error: string | null;
          event: Database["public"]["Enums"]["sms_event"];
          id: string;
          last_attempt_at: string | null;
          max_attempts: number;
          next_attempt_at: string;
          phone: string;
          provider_sid: string | null;
          recipient: Database["public"]["Enums"]["sms_recipient"];
          recipient_user_id: string | null;
          sent_at: string | null;
          status: Database["public"]["Enums"]["sms_status"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          body: string;
          booking_id: string;
          created_at?: string;
          error?: string | null;
          event: Database["public"]["Enums"]["sms_event"];
          id?: string;
          last_attempt_at?: string | null;
          max_attempts?: number;
          next_attempt_at?: string;
          phone: string;
          provider_sid?: string | null;
          recipient: Database["public"]["Enums"]["sms_recipient"];
          recipient_user_id?: string | null;
          sent_at?: string | null;
          status?: Database["public"]["Enums"]["sms_status"];
          updated_at?: string;
        };
        Update: {
          attempts?: number;
          body?: string;
          booking_id?: string;
          created_at?: string;
          error?: string | null;
          event?: Database["public"]["Enums"]["sms_event"];
          id?: string;
          last_attempt_at?: string | null;
          max_attempts?: number;
          next_attempt_at?: string;
          phone?: string;
          provider_sid?: string | null;
          recipient?: Database["public"]["Enums"]["sms_recipient"];
          recipient_user_id?: string | null;
          sent_at?: string | null;
          status?: Database["public"]["Enums"]["sms_status"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sms_logs_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
        ];
      };
      staff_attendance: {
        Row: {
          clock_in: string;
          clock_out: string | null;
          created_at: string;
          id: string;
          note: string;
          staff_user_id: string;
          status: string;
          work_date: string;
        };
        ComputedFields: never;
        Insert: {
          clock_in?: string;
          clock_out?: string | null;
          created_at?: string;
          id?: string;
          note?: string;
          staff_user_id: string;
          status?: string;
          work_date?: string;
        };
        Update: {
          clock_in?: string;
          clock_out?: string | null;
          created_at?: string;
          id?: string;
          note?: string;
          staff_user_id?: string;
          status?: string;
          work_date?: string;
        };
        Relationships: [
          {
            foreignKeyName: "staff_attendance_staff_user_id_fkey";
            columns: ["staff_user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      staff_leave_requests: {
        Row: {
          created_at: string;
          end_date: string;
          id: string;
          leave_type: string;
          reason: string;
          reviewed_at: string | null;
          reviewed_by: string | null;
          reviewer_note: string;
          staff_user_id: string;
          start_date: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          end_date: string;
          id?: string;
          leave_type: string;
          reason: string;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          reviewer_note?: string;
          staff_user_id: string;
          start_date: string;
          status?: string;
        };
        Update: {
          created_at?: string;
          end_date?: string;
          id?: string;
          leave_type?: string;
          reason?: string;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          reviewer_note?: string;
          staff_user_id?: string;
          start_date?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "staff_leave_requests_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "staff_leave_requests_staff_user_id_fkey";
            columns: ["staff_user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      staff_performance_reviews: {
        Row: {
          created_at: string;
          created_by: string;
          goals_met: string;
          id: string;
          notes: string;
          period_end: string;
          period_start: string;
          rating: number;
          staff_user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by: string;
          goals_met?: string;
          id?: string;
          notes?: string;
          period_end: string;
          period_start: string;
          rating: number;
          staff_user_id: string;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          goals_met?: string;
          id?: string;
          notes?: string;
          period_end?: string;
          period_start?: string;
          rating?: number;
          staff_user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "staff_performance_reviews_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "staff_performance_reviews_staff_user_id_fkey";
            columns: ["staff_user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      staff_shifts: {
        Row: {
          break_minutes: number;
          created_at: string;
          created_by: string;
          id: string;
          notes: string;
          shift_end: string;
          shift_start: string;
          staff_user_id: string;
          status: string;
          updated_at: string;
          work_location: string;
        };
        ComputedFields: never;
        Insert: {
          break_minutes?: number;
          created_at?: string;
          created_by: string;
          id?: string;
          notes?: string;
          shift_end: string;
          shift_start: string;
          staff_user_id: string;
          status?: string;
          updated_at?: string;
          work_location?: string;
        };
        Update: {
          break_minutes?: number;
          created_at?: string;
          created_by?: string;
          id?: string;
          notes?: string;
          shift_end?: string;
          shift_start?: string;
          staff_user_id?: string;
          status?: string;
          updated_at?: string;
          work_location?: string;
        };
        Relationships: [
          {
            foreignKeyName: "staff_shifts_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "staff_shifts_staff_user_id_fkey";
            columns: ["staff_user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      support_callback_requests: {
        Row: {
          conversation_id: string;
          created_at: string;
          id: string;
          issue_summary: string;
          phone_number: string;
          requester_id: string;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          conversation_id: string;
          created_at?: string;
          id?: string;
          issue_summary: string;
          phone_number: string;
          requester_id: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          conversation_id?: string;
          created_at?: string;
          id?: string;
          issue_summary?: string;
          phone_number?: string;
          requester_id?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "support_callback_requests_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "support_conversations";
            referencedColumns: ["id"];
          },
        ];
      };
      support_contact_settings: {
        Row: {
          customer_support_email: string | null;
          customer_support_name: string | null;
          customer_support_phone: string | null;
          grievance_officer_designation: string | null;
          grievance_officer_email: string | null;
          grievance_officer_name: string | null;
          grievance_officer_phone: string | null;
          id: boolean;
          is_published: boolean;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          customer_support_email?: string | null;
          customer_support_name?: string | null;
          customer_support_phone?: string | null;
          grievance_officer_designation?: string | null;
          grievance_officer_email?: string | null;
          grievance_officer_name?: string | null;
          grievance_officer_phone?: string | null;
          id?: boolean;
          is_published?: boolean;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          customer_support_email?: string | null;
          customer_support_name?: string | null;
          customer_support_phone?: string | null;
          grievance_officer_designation?: string | null;
          grievance_officer_email?: string | null;
          grievance_officer_name?: string | null;
          grievance_officer_phone?: string | null;
          id?: boolean;
          is_published?: boolean;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      support_conversations: {
        Row: {
          assigned_admin_id: string | null;
          created_at: string;
          id: string;
          last_message_at: string;
          status: string;
          subject: string;
          updated_at: string;
          user_id: string;
          user_role: string;
        };
        ComputedFields: never;
        Insert: {
          assigned_admin_id?: string | null;
          created_at?: string;
          id?: string;
          last_message_at?: string;
          status?: string;
          subject?: string;
          updated_at?: string;
          user_id: string;
          user_role: string;
        };
        Update: {
          assigned_admin_id?: string | null;
          created_at?: string;
          id?: string;
          last_message_at?: string;
          status?: string;
          subject?: string;
          updated_at?: string;
          user_id?: string;
          user_role?: string;
        };
        Relationships: [];
      };
      support_messages: {
        Row: {
          body: string;
          conversation_id: string;
          created_at: string;
          id: string;
          sender_id: string;
          sender_role: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          conversation_id: string;
          created_at?: string;
          id?: string;
          sender_id: string;
          sender_role: string;
        };
        Update: {
          body?: string;
          conversation_id?: string;
          created_at?: string;
          id?: string;
          sender_id?: string;
          sender_role?: string;
        };
        Relationships: [
          {
            foreignKeyName: "support_messages_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "support_conversations";
            referencedColumns: ["id"];
          },
        ];
      };
      trip_issues: {
        Row: {
          booking_id: string;
          created_at: string;
          id: string;
          issue_type: string;
          reporter_id: string;
          resolution_note: string | null;
          resolved_at: string | null;
          resolved_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          booking_id: string;
          created_at?: string;
          id?: string;
          issue_type: string;
          reporter_id: string;
          resolution_note?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
        };
        Update: {
          booking_id?: string;
          created_at?: string;
          id?: string;
          issue_type?: string;
          reporter_id?: string;
          resolution_note?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "trip_issues_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trip_issues_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      user_consents: {
        Row: {
          accepted_at: string;
          created_at: string;
          id: string;
          privacy_version: string;
          source: string;
          terms_version: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string;
          created_at?: string;
          id?: string;
          privacy_version: string;
          source?: string;
          terms_version: string;
          user_id: string;
        };
        Update: {
          accepted_at?: string;
          created_at?: string;
          id?: string;
          privacy_version?: string;
          source?: string;
          terms_version?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
      vehicle_types: {
        Row: {
          active: boolean;
          base_fare: number;
          capacity_label: string;
          created_at: string;
          free_loading_minutes: number;
          free_unloading_minutes: number;
          good_for: string[];
          height_ft: number | null;
          id: string;
          image_url: string | null;
          label: string;
          length_ft: number | null;
          load_area: string;
          overtime_rate_per_min: number;
          payload_kg: number | null;
          per_km_fare: number;
          sort_order: number;
          spec_notes: string | null;
          updated_at: string;
          weight_limit_kg: number | null;
          width_ft: number | null;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          base_fare?: number;
          capacity_label?: string;
          created_at?: string;
          free_loading_minutes?: number;
          free_unloading_minutes?: number;
          good_for?: string[];
          height_ft?: number | null;
          id: string;
          image_url?: string | null;
          label: string;
          length_ft?: number | null;
          load_area?: string;
          overtime_rate_per_min?: number;
          payload_kg?: number | null;
          per_km_fare?: number;
          sort_order?: number;
          spec_notes?: string | null;
          updated_at?: string;
          weight_limit_kg?: number | null;
          width_ft?: number | null;
        };
        Update: {
          active?: boolean;
          base_fare?: number;
          capacity_label?: string;
          created_at?: string;
          free_loading_minutes?: number;
          free_unloading_minutes?: number;
          good_for?: string[];
          height_ft?: number | null;
          id?: string;
          image_url?: string | null;
          label?: string;
          length_ft?: number | null;
          load_area?: string;
          overtime_rate_per_min?: number;
          payload_kg?: number | null;
          per_km_fare?: number;
          sort_order?: number;
          spec_notes?: string | null;
          updated_at?: string;
          weight_limit_kg?: number | null;
          width_ft?: number | null;
        };
        Relationships: [];
      };
      wallet_accounts: {
        Row: {
          cash_balance: number;
          coins_balance: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          cash_balance?: number;
          coins_balance?: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          cash_balance?: number;
          coins_balance?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      wallet_topup_requests: {
        Row: {
          amount: number;
          created_at: string;
          currency: string;
          driver_id: string;
          id: string;
          method: string;
          note: string | null;
          provider_order_id: string | null;
          provider_payment_id: string | null;
          provider_signature: string | null;
          reference: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          currency?: string;
          driver_id: string;
          id?: string;
          method: string;
          note?: string | null;
          provider_order_id?: string | null;
          provider_payment_id?: string | null;
          provider_signature?: string | null;
          reference?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          currency?: string;
          driver_id?: string;
          id?: string;
          method?: string;
          note?: string | null;
          provider_order_id?: string | null;
          provider_payment_id?: string | null;
          provider_signature?: string | null;
          reference?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
        };
        Relationships: [];
      };
      wallet_transactions: {
        Row: {
          booking_id: string | null;
          created_at: string;
          delta: number;
          id: string;
          reason: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          booking_id?: string | null;
          created_at?: string;
          delta: number;
          id?: string;
          reason: string;
          user_id: string;
        };
        Update: {
          booking_id?: string | null;
          created_at?: string;
          delta?: number;
          id?: string;
          reason?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "wallet_transactions_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
        ];
      };
      webhook_events: {
        Row: {
          event_id: string;
          event_type: string | null;
          id: string;
          processed_at: string;
          provider: string;
        };
        ComputedFields: never;
        Insert: {
          event_id: string;
          event_type?: string | null;
          id?: string;
          processed_at?: string;
          provider: string;
        };
        Update: {
          event_id?: string;
          event_type?: string | null;
          id?: string;
          processed_at?: string;
          provider?: string;
        };
        Relationships: [];
      };
      whatsapp_booking_drafts: {
        Row: {
          booking_id: string | null;
          cancelled_at: string | null;
          confirmed_at: string | null;
          created_at: string;
          customer_id: string;
          dimensions: string | null;
          distance_km: number | null;
          drop_address: string | null;
          drop_lat: number | null;
          drop_lng: number | null;
          id: string;
          instructions: string | null;
          material: string | null;
          missing_fields: string[];
          pickup_address: string | null;
          pickup_lat: number | null;
          pickup_lng: number | null;
          quantity: string | null;
          quoted_fare: number | null;
          schedule_text: string | null;
          scheduled_at: string | null;
          source_message_id: string | null;
          status: string;
          updated_at: string;
          vehicle_type: string | null;
          weight_kg: number | null;
        };
        ComputedFields: never;
        Insert: {
          booking_id?: string | null;
          cancelled_at?: string | null;
          confirmed_at?: string | null;
          created_at?: string;
          customer_id: string;
          dimensions?: string | null;
          distance_km?: number | null;
          drop_address?: string | null;
          drop_lat?: number | null;
          drop_lng?: number | null;
          id?: string;
          instructions?: string | null;
          material?: string | null;
          missing_fields?: string[];
          pickup_address?: string | null;
          pickup_lat?: number | null;
          pickup_lng?: number | null;
          quantity?: string | null;
          quoted_fare?: number | null;
          schedule_text?: string | null;
          scheduled_at?: string | null;
          source_message_id?: string | null;
          status?: string;
          updated_at?: string;
          vehicle_type?: string | null;
          weight_kg?: number | null;
        };
        Update: {
          booking_id?: string | null;
          cancelled_at?: string | null;
          confirmed_at?: string | null;
          created_at?: string;
          customer_id?: string;
          dimensions?: string | null;
          distance_km?: number | null;
          drop_address?: string | null;
          drop_lat?: number | null;
          drop_lng?: number | null;
          id?: string;
          instructions?: string | null;
          material?: string | null;
          missing_fields?: string[];
          pickup_address?: string | null;
          pickup_lat?: number | null;
          pickup_lng?: number | null;
          quantity?: string | null;
          quoted_fare?: number | null;
          schedule_text?: string | null;
          scheduled_at?: string | null;
          source_message_id?: string | null;
          status?: string;
          updated_at?: string;
          vehicle_type?: string | null;
          weight_kg?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "whatsapp_booking_drafts_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "whatsapp_booking_drafts_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "whatsapp_booking_drafts_source_message_id_fkey";
            columns: ["source_message_id"];
            isOneToOne: false;
            referencedRelation: "whatsapp_messages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "whatsapp_booking_drafts_vehicle_type_fkey";
            columns: ["vehicle_type"];
            isOneToOne: false;
            referencedRelation: "vehicle_types";
            referencedColumns: ["id"];
          },
        ];
      };
      whatsapp_messages: {
        Row: {
          body: string;
          created_at: string;
          direction: string;
          from_phone: string;
          id: string;
          intent: string | null;
          latitude: number | null;
          longitude: number | null;
          num_media: number;
          payload: NonNullable<Json>;
          processed_at: string | null;
          processing_error: string | null;
          provider_sid: string;
          received_at: string;
          sender_role: Database["public"]["Enums"]["app_role"] | null;
          to_phone: string;
          updated_at: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          body?: string;
          created_at?: string;
          direction?: string;
          from_phone: string;
          id?: string;
          intent?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          num_media?: number;
          payload?: NonNullable<Json>;
          processed_at?: string | null;
          processing_error?: string | null;
          provider_sid: string;
          received_at?: string;
          sender_role?: Database["public"]["Enums"]["app_role"] | null;
          to_phone: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          body?: string;
          created_at?: string;
          direction?: string;
          from_phone?: string;
          id?: string;
          intent?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          num_media?: number;
          payload?: NonNullable<Json>;
          processed_at?: string | null;
          processing_error?: string | null;
          provider_sid?: string;
          received_at?: string;
          sender_role?: Database["public"]["Enums"]["app_role"] | null;
          to_phone?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [];
      };
      whatsapp_outbound: {
        Row: {
          body: string;
          created_at: string;
          error: string | null;
          id: string;
          in_reply_to: string | null;
          provider_sid: string | null;
          status: string;
          to_phone: string;
          updated_at: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          error?: string | null;
          id?: string;
          in_reply_to?: string | null;
          provider_sid?: string | null;
          status?: string;
          to_phone: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          body?: string;
          created_at?: string;
          error?: string | null;
          id?: string;
          in_reply_to?: string | null;
          provider_sid?: string | null;
          status?: string;
          to_phone?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "whatsapp_outbound_in_reply_to_fkey";
            columns: ["in_reply_to"];
            isOneToOne: false;
            referencedRelation: "whatsapp_messages";
            referencedColumns: ["id"];
          },
        ];
      };
      withdrawal_requests: {
        Row: {
          amount: number;
          created_at: string;
          driver_id: string;
          id: string;
          method: string;
          note: string | null;
          processed_at: string | null;
          rejection_reason: string | null;
          status: Database["public"]["Enums"]["withdrawal_status"];
          updated_at: string;
          upi_id: string | null;
          utr_number: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          driver_id: string;
          id?: string;
          method?: string;
          note?: string | null;
          processed_at?: string | null;
          rejection_reason?: string | null;
          status?: Database["public"]["Enums"]["withdrawal_status"];
          updated_at?: string;
          upi_id?: string | null;
          utr_number?: string | null;
        };
        Update: {
          amount?: number;
          created_at?: string;
          driver_id?: string;
          id?: string;
          method?: string;
          note?: string | null;
          processed_at?: string | null;
          rejection_reason?: string | null;
          status?: Database["public"]["Enums"]["withdrawal_status"];
          updated_at?: string;
          upi_id?: string | null;
          utr_number?: string | null;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accept_booking: {
        Args: { _booking_id: string };
        Returns: {
          booking_source: string;
          cancellation_category: Database["public"]["Enums"]["cancellation_category"] | null;
          cancellation_reason: string | null;
          cancelled_at: string | null;
          cancelled_by: Database["public"]["Enums"]["cancel_actor"] | null;
          cargo_weight_kg: number | null;
          coins_redeemed: number;
          commission_amount: number;
          commission_rate: number;
          coupon_code: string | null;
          coupon_discount: number;
          created_at: string;
          customer_id: string | null;
          customer_phone: string | null;
          distance_km: number;
          driver_id: string | null;
          driver_net_earning: number;
          drop_address: string;
          drop_lat: number | null;
          drop_lng: number | null;
          drop_verified_at: string | null;
          expires_at: string | null;
          fare: number;
          fare_boost: number;
          final_fare: number | null;
          final_payable_amount: number | null;
          helper_count: number;
          helper_fee: number;
          id: string;
          is_multi_stop: boolean;
          loading_overtime_minutes: number;
          loading_started_at: string | null;
          loading_stopped_at: string | null;
          notes: string | null;
          overtime_charge: number;
          payment_method: Database["public"]["Enums"]["payment_method"];
          payment_status: Database["public"]["Enums"]["payment_status"];
          pickup_address: string;
          pickup_lat: number | null;
          pickup_lng: number | null;
          pickup_verified_at: string | null;
          pod_photo_url: string | null;
          rating: number | null;
          review: string | null;
          scheduled_for: string | null;
          service_zone: string;
          status: Database["public"]["Enums"]["booking_status"];
          stops: NonNullable<Json>;
          total_stops: number;
          unloading_overtime_minutes: number;
          unloading_started_at: string | null;
          unloading_stopped_at: string | null;
          updated_at: string;
          vehicle_type: string;
          wallet_deducted_amount: number;
          whatsapp_message_id: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "bookings";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      activate_driver_daily_pass: {
        Args: Record<PropertyKey, never>;
        Returns: {
          amount: number | null;
          driver_id: string | null;
          ends_at: string;
          expires_at: string | null;
          id: string;
          purchased_at: string | null;
          starts_at: string;
          status: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "driver_daily_passes";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      admin_adjust_wallet: {
        Args: { _delta: number; _reason: string; _user_id: string };
        Returns: number;
      };
      admin_assign_driver: {
        Args: { _booking_id: string; _driver_id: string };
        Returns: {
          booking_source: string;
          cancellation_category: Database["public"]["Enums"]["cancellation_category"] | null;
          cancellation_reason: string | null;
          cancelled_at: string | null;
          cancelled_by: Database["public"]["Enums"]["cancel_actor"] | null;
          cargo_weight_kg: number | null;
          coins_redeemed: number;
          commission_amount: number;
          commission_rate: number;
          coupon_code: string | null;
          coupon_discount: number;
          created_at: string;
          customer_id: string | null;
          customer_phone: string | null;
          distance_km: number;
          driver_id: string | null;
          driver_net_earning: number;
          drop_address: string;
          drop_lat: number | null;
          drop_lng: number | null;
          drop_verified_at: string | null;
          expires_at: string | null;
          fare: number;
          fare_boost: number;
          final_fare: number | null;
          final_payable_amount: number | null;
          helper_count: number;
          helper_fee: number;
          id: string;
          is_multi_stop: boolean;
          loading_overtime_minutes: number;
          loading_started_at: string | null;
          loading_stopped_at: string | null;
          notes: string | null;
          overtime_charge: number;
          payment_method: Database["public"]["Enums"]["payment_method"];
          payment_status: Database["public"]["Enums"]["payment_status"];
          pickup_address: string;
          pickup_lat: number | null;
          pickup_lng: number | null;
          pickup_verified_at: string | null;
          pod_photo_url: string | null;
          rating: number | null;
          review: string | null;
          scheduled_for: string | null;
          service_zone: string;
          status: Database["public"]["Enums"]["booking_status"];
          stops: NonNullable<Json>;
          total_stops: number;
          unloading_overtime_minutes: number;
          unloading_started_at: string | null;
          unloading_stopped_at: string | null;
          updated_at: string;
          vehicle_type: string;
          wallet_deducted_amount: number;
          whatsapp_message_id: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "bookings";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      admin_cancel_booking: {
        Args: { _booking_id: string; _reason: string };
        Returns: {
          booking_source: string;
          cancellation_category: Database["public"]["Enums"]["cancellation_category"] | null;
          cancellation_reason: string | null;
          cancelled_at: string | null;
          cancelled_by: Database["public"]["Enums"]["cancel_actor"] | null;
          cargo_weight_kg: number | null;
          coins_redeemed: number;
          commission_amount: number;
          commission_rate: number;
          coupon_code: string | null;
          coupon_discount: number;
          created_at: string;
          customer_id: string | null;
          customer_phone: string | null;
          distance_km: number;
          driver_id: string | null;
          driver_net_earning: number;
          drop_address: string;
          drop_lat: number | null;
          drop_lng: number | null;
          drop_verified_at: string | null;
          expires_at: string | null;
          fare: number;
          fare_boost: number;
          final_fare: number | null;
          final_payable_amount: number | null;
          helper_count: number;
          helper_fee: number;
          id: string;
          is_multi_stop: boolean;
          loading_overtime_minutes: number;
          loading_started_at: string | null;
          loading_stopped_at: string | null;
          notes: string | null;
          overtime_charge: number;
          payment_method: Database["public"]["Enums"]["payment_method"];
          payment_status: Database["public"]["Enums"]["payment_status"];
          pickup_address: string;
          pickup_lat: number | null;
          pickup_lng: number | null;
          pickup_verified_at: string | null;
          pod_photo_url: string | null;
          rating: number | null;
          review: string | null;
          scheduled_for: string | null;
          service_zone: string;
          status: Database["public"]["Enums"]["booking_status"];
          stops: NonNullable<Json>;
          total_stops: number;
          unloading_overtime_minutes: number;
          unloading_started_at: string | null;
          unloading_stopped_at: string | null;
          updated_at: string;
          vehicle_type: string;
          wallet_deducted_amount: number;
          whatsapp_message_id: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "bookings";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      admin_exists: { Args: Record<PropertyKey, never>; Returns: boolean };
      admin_mark_refunded: {
        Args: { _booking_id: string };
        Returns: {
          booking_source: string;
          cancellation_category: Database["public"]["Enums"]["cancellation_category"] | null;
          cancellation_reason: string | null;
          cancelled_at: string | null;
          cancelled_by: Database["public"]["Enums"]["cancel_actor"] | null;
          cargo_weight_kg: number | null;
          coins_redeemed: number;
          commission_amount: number;
          commission_rate: number;
          coupon_code: string | null;
          coupon_discount: number;
          created_at: string;
          customer_id: string | null;
          customer_phone: string | null;
          distance_km: number;
          driver_id: string | null;
          driver_net_earning: number;
          drop_address: string;
          drop_lat: number | null;
          drop_lng: number | null;
          drop_verified_at: string | null;
          expires_at: string | null;
          fare: number;
          fare_boost: number;
          final_fare: number | null;
          final_payable_amount: number | null;
          helper_count: number;
          helper_fee: number;
          id: string;
          is_multi_stop: boolean;
          loading_overtime_minutes: number;
          loading_started_at: string | null;
          loading_stopped_at: string | null;
          notes: string | null;
          overtime_charge: number;
          payment_method: Database["public"]["Enums"]["payment_method"];
          payment_status: Database["public"]["Enums"]["payment_status"];
          pickup_address: string;
          pickup_lat: number | null;
          pickup_lng: number | null;
          pickup_verified_at: string | null;
          pod_photo_url: string | null;
          rating: number | null;
          review: string | null;
          scheduled_for: string | null;
          service_zone: string;
          status: Database["public"]["Enums"]["booking_status"];
          stops: NonNullable<Json>;
          total_stops: number;
          unloading_overtime_minutes: number;
          unloading_started_at: string | null;
          unloading_stopped_at: string | null;
          updated_at: string;
          vehicle_type: string;
          wallet_deducted_amount: number;
          whatsapp_message_id: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "bookings";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      admin_resolve_trip_issue: {
        Args: { _issue_id: string; _resolution_note: string };
        Returns: {
          booking_id: string;
          created_at: string;
          id: string;
          issue_type: string;
          reporter_id: string;
          resolution_note: string | null;
          resolved_at: string | null;
          resolved_by: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "trip_issues";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      admin_review_wallet_topup: {
        Args: { _decision: string; _note?: string; _request_id: string };
        Returns: Json;
      };
      admin_send_broadcast: {
        Args: {
          _audience: string;
          _body: string;
          _idempotency_key?: string;
          _title: string;
        };
        Returns: {
          audience: string;
          body: string;
          channel: string;
          created_at: string;
          created_by: string | null;
          id: string;
          idempotency_key: string | null;
          recipient_count: number;
          sms_status: string;
          title: string;
        };
        SetofOptions: {
          from: "*";
          to: "broadcasts";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      admin_set_commission_rate: { Args: { _rate: number }; Returns: number };
      admin_set_driver_online: {
        Args: { _driver_id: string; _is_online: boolean };
        Returns: {
          active_mode: string;
          created_at: string;
          id: string;
          is_online: boolean;
          kyc_status: Database["public"]["Enums"]["kyc_status"];
          name: string;
          onboarding_completed: boolean | null;
          phone: string;
          referral_code: string | null;
          service_zone: string;
        };
        SetofOptions: {
          from: "*";
          to: "profiles";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      admin_set_vehicle_active: {
        Args: { _active: boolean; _id: string };
        Returns: {
          active: boolean;
          base_fare: number;
          capacity_label: string;
          created_at: string;
          free_loading_minutes: number;
          free_unloading_minutes: number;
          good_for: string[];
          height_ft: number | null;
          id: string;
          image_url: string | null;
          label: string;
          length_ft: number | null;
          load_area: string;
          overtime_rate_per_min: number;
          payload_kg: number | null;
          per_km_fare: number;
          sort_order: number;
          spec_notes: string | null;
          updated_at: string;
          weight_limit_kg: number | null;
          width_ft: number | null;
        };
        SetofOptions: {
          from: "*";
          to: "vehicle_types";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      admin_upsert_vehicle_type: {
        Args: {
          _active: boolean;
          _base_fare: number;
          _capacity_label: string;
          _free_loading_minutes: number;
          _free_unloading_minutes: number;
          _good_for: string[];
          _height_ft?: number;
          _id: string;
          _image_url: string;
          _label: string;
          _length_ft?: number;
          _load_area: string;
          _overtime_rate_per_min: number;
          _payload_kg?: number;
          _per_km_fare: number;
          _sort_order: number;
          _spec_notes?: string;
          _weight_limit_kg: number;
          _width_ft?: number;
        };
        Returns: {
          active: boolean;
          base_fare: number;
          capacity_label: string;
          created_at: string;
          free_loading_minutes: number;
          free_unloading_minutes: number;
          good_for: string[];
          height_ft: number | null;
          id: string;
          image_url: string | null;
          label: string;
          length_ft: number | null;
          load_area: string;
          overtime_rate_per_min: number;
          payload_kg: number | null;
          per_km_fare: number;
          sort_order: number;
          spec_notes: string | null;
          updated_at: string;
          weight_limit_kg: number | null;
          width_ft: number | null;
        };
        SetofOptions: {
          from: "*";
          to: "vehicle_types";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      apply_booking_wallet_deduction: {
        Args: {
          _booking_id: string;
          _customer_id: string;
          _requested_amount: number;
        };
        Returns: Json;
      };
      attach_delivery_photo: {
        Args: { _booking_id: string; _pod_path: string };
        Returns: boolean;
      };
      attach_referral_to_new_user: {
        Args: {
          _referral_code: string;
          _referred_type: string;
          _referred_user_id: string;
        };
        Returns: boolean;
      };
      award_referral_reward: {
        Args: {
          _booking_id: string;
          _referred_type: string;
          _referred_user_id: string;
        };
        Returns: boolean;
      };
      booking_contacts: {
        Args: { _booking_ids: string[] };
        Returns: {
          booking_id: string;
          counterpart_id: string;
          name: string;
          phone: string;
        }[];
      };
      booking_overtime: {
        Args: {
          _booking: Omit<
            Database["public"]["Tables"]["bookings"]["Row"],
            Database["public"]["Tables"]["bookings"]["ComputedFields"]
          >;
        };
        Returns: Json;
      };
      cancel_booking: {
        Args: { _booking_id: string; _note?: string; _reason: string };
        Returns: {
          booking_source: string;
          cancellation_category: Database["public"]["Enums"]["cancellation_category"] | null;
          cancellation_reason: string | null;
          cancelled_at: string | null;
          cancelled_by: Database["public"]["Enums"]["cancel_actor"] | null;
          cargo_weight_kg: number | null;
          coins_redeemed: number;
          commission_amount: number;
          commission_rate: number;
          coupon_code: string | null;
          coupon_discount: number;
          created_at: string;
          customer_id: string | null;
          customer_phone: string | null;
          distance_km: number;
          driver_id: string | null;
          driver_net_earning: number;
          drop_address: string;
          drop_lat: number | null;
          drop_lng: number | null;
          drop_verified_at: string | null;
          expires_at: string | null;
          fare: number;
          fare_boost: number;
          final_fare: number | null;
          final_payable_amount: number | null;
          helper_count: number;
          helper_fee: number;
          id: string;
          is_multi_stop: boolean;
          loading_overtime_minutes: number;
          loading_started_at: string | null;
          loading_stopped_at: string | null;
          notes: string | null;
          overtime_charge: number;
          payment_method: Database["public"]["Enums"]["payment_method"];
          payment_status: Database["public"]["Enums"]["payment_status"];
          pickup_address: string;
          pickup_lat: number | null;
          pickup_lng: number | null;
          pickup_verified_at: string | null;
          pod_photo_url: string | null;
          rating: number | null;
          review: string | null;
          scheduled_for: string | null;
          service_zone: string;
          status: Database["public"]["Enums"]["booking_status"];
          stops: NonNullable<Json>;
          total_stops: number;
          unloading_overtime_minutes: number;
          unloading_started_at: string | null;
          unloading_stopped_at: string | null;
          updated_at: string;
          vehicle_type: string;
          wallet_deducted_amount: number;
          whatsapp_message_id: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "bookings";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      change_searching_booking_vehicle: {
        Args: { _booking_id: string; _vehicle_type: string };
        Returns: Json;
      };
      claim_sms_jobs: {
        Args: { _limit?: number };
        Returns: {
          attempts: number;
          body: string;
          booking_id: string;
          created_at: string;
          error: string | null;
          event: Database["public"]["Enums"]["sms_event"];
          id: string;
          last_attempt_at: string | null;
          max_attempts: number;
          next_attempt_at: string;
          phone: string;
          provider_sid: string | null;
          recipient: Database["public"]["Enums"]["sms_recipient"];
          recipient_user_id: string | null;
          sent_at: string | null;
          status: Database["public"]["Enums"]["sms_status"];
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "sms_logs";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      complete_sms_job: {
        Args: {
          _error?: string;
          _id: string;
          _outcome: string;
          _provider_sid?: string;
        };
        Returns: {
          attempts: number;
          body: string;
          booking_id: string;
          created_at: string;
          error: string | null;
          event: Database["public"]["Enums"]["sms_event"];
          id: string;
          last_attempt_at: string | null;
          max_attempts: number;
          next_attempt_at: string;
          phone: string;
          provider_sid: string | null;
          recipient: Database["public"]["Enums"]["sms_recipient"];
          recipient_user_id: string | null;
          sent_at: string | null;
          status: Database["public"]["Enums"]["sms_status"];
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "sms_logs";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      confirm_driver_wallet_topup: {
        Args: { _payment_id: string; _request_id: string; _signature: string };
        Returns: Json;
      };
      create_booking_share_link: {
        Args: { _booking_id: string };
        Returns: {
          booking_id: string;
          created_at: string;
          created_by: string;
          expires_at: string;
          id: string;
          revoked_at: string | null;
          token: string;
        };
        SetofOptions: {
          from: "*";
          to: "booking_share_links";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      credit_driver_wallet_topup: {
        Args: {
          _amount: number;
          _driver_id: string;
          _payment_id: string;
          _provider_payment_id: string;
        };
        Returns: Json;
      };
      decline_booking: { Args: { _booking_id: string }; Returns: boolean };
      delete_my_account: { Args: Record<PropertyKey, never>; Returns: Json };
      dispatch_next_driver: { Args: { _booking_id: string }; Returns: string };
      dispatch_radius_km: { Args: { _age_seconds: number }; Returns: number };
      driver_in_dispatch_window: {
        Args: {
          _booking: Omit<
            Database["public"]["Tables"]["bookings"]["Row"],
            Database["public"]["Tables"]["bookings"]["ComputedFields"]
          >;
          _driver: string;
        };
        Returns: boolean;
      };
      driver_update_account_profile: {
        Args: {
          _driver_photo_url?: string;
          _insurance_url?: string;
          _number_plate_url?: string;
          _poc_name?: string;
          _poc_phone?: string;
          _poc_photo_url?: string;
          _puc_url?: string;
          _vehicle_number?: string;
          _vehicle_photo_url?: string;
        };
        Returns: {
          city: string;
          dl_back_url: string | null;
          dl_front_url: string | null;
          driver_id: string;
          driver_photo_url: string | null;
          full_name: string;
          id_proof_url: string | null;
          insurance_url: string | null;
          number_plate_url: string | null;
          poc_name: string | null;
          poc_phone: string | null;
          poc_photo_url: string | null;
          puc_url: string | null;
          rc_url: string | null;
          rejection_reason: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: Database["public"]["Enums"]["kyc_status"];
          submitted_at: string;
          updated_at: string;
          vehicle_id: string;
          vehicle_number: string | null;
          vehicle_photo_url: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "driver_kyc";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      driver_vehicle_type: { Args: { _driver: string }; Returns: string };
      ensure_my_referral_code: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      expire_stale_bookings: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      generate_unique_referral_code: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      get_booking_driver_search_stats: {
        Args: { _booking_id: string };
        Returns: {
          declined_captains: number;
          total_nearby: number;
        }[];
      };
      get_booking_otps: {
        Args: { _booking_id: string };
        Returns: {
          drop_otp: string;
          pickup_otp: string;
        }[];
      };
      get_booking_stop_otps: { Args: { _booking_id: string }; Returns: Json };
      get_open_driver_bookings: {
        Args: Record<PropertyKey, never>;
        Returns: Json[];
      };
      get_public_tax_profile: {
        Args: Record<PropertyKey, never>;
        Returns: {
          document_mode: string;
          gstin: string;
          invoice_prefix: string;
          legal_name: string;
          rate_percent: number;
          registered_address: string;
          sac: string;
          state_code: string;
          tax_profile_verified: boolean;
        }[];
      };
      grant_admin_staff_access: {
        Args: {
          p_active?: boolean;
          p_expires_at?: string;
          p_notes?: string;
          p_permission_keys: string[];
          p_user_id: string;
        };
        Returns: string;
      };
      has_admin_permission: { Args: { _permission: string }; Returns: boolean };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      haversine_km: {
        Args: { _lat1: number; _lat2: number; _lng1: number; _lng2: number };
        Returns: number;
      };
      is_active_staff: { Args: { _user_id: string }; Returns: boolean };
      is_kyc_approved: { Args: { _user_id: string }; Returns: boolean };
      is_trusted_booking_write: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      mark_booking_stop_arrived: {
        Args: { _booking_id: string; _sequence: number };
        Returns: Json;
      };
      nearest_dispatch_drivers: {
        Args: { _booking_id: string; _limit?: number };
        Returns: {
          distance_km: number;
          driver_id: string;
        }[];
      };
      ops_task_set_status: {
        Args: { _id: string; _status: string };
        Returns: {
          assigned_to: string | null;
          booking_id: string | null;
          completed_at: string | null;
          created_at: string;
          created_by: string | null;
          details: string | null;
          due_at: string | null;
          id: string;
          priority: string;
          scope: string;
          source: string;
          source_message_id: string | null;
          status: string;
          title: string;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "ops_tasks";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      process_withdrawal_admin: {
        Args: {
          p_reason?: string;
          p_request_id: string;
          p_status: string;
          p_utr_number?: string;
        };
        Returns: Json;
      };
      record_consent: {
        Args: {
          _privacy_version: string;
          _source?: string;
          _terms_version: string;
        };
        Returns: {
          accepted_at: string;
          created_at: string;
          id: string;
          privacy_version: string;
          source: string;
          terms_version: string;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "user_consents";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      request_wallet_withdrawal: {
        Args: { p_amount: number; p_upi_id: string };
        Returns: Json;
      };
      review_driver_kyc: {
        Args: {
          _decision: Database["public"]["Enums"]["kyc_status"];
          _driver_id: string;
          _reason?: string;
        };
        Returns: {
          city: string;
          dl_back_url: string | null;
          dl_front_url: string | null;
          driver_id: string;
          driver_photo_url: string | null;
          full_name: string;
          id_proof_url: string | null;
          insurance_url: string | null;
          number_plate_url: string | null;
          poc_name: string | null;
          poc_phone: string | null;
          poc_photo_url: string | null;
          puc_url: string | null;
          rc_url: string | null;
          rejection_reason: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: Database["public"]["Enums"]["kyc_status"];
          submitted_at: string;
          updated_at: string;
          vehicle_id: string;
          vehicle_number: string | null;
          vehicle_photo_url: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "driver_kyc";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      revoke_admin_staff_access: {
        Args: { p_permanently?: boolean; p_user_id: string };
        Returns: boolean;
      };
      revoke_booking_share_links: {
        Args: { _booking_id: string };
        Returns: number;
      };
      set_booking_fare_boost: {
        Args: { _booking_id: string; _boost: number };
        Returns: {
          booking_source: string;
          cancellation_category: Database["public"]["Enums"]["cancellation_category"] | null;
          cancellation_reason: string | null;
          cancelled_at: string | null;
          cancelled_by: Database["public"]["Enums"]["cancel_actor"] | null;
          cargo_weight_kg: number | null;
          coins_redeemed: number;
          commission_amount: number;
          commission_rate: number;
          coupon_code: string | null;
          coupon_discount: number;
          created_at: string;
          customer_id: string | null;
          customer_phone: string | null;
          distance_km: number;
          driver_id: string | null;
          driver_net_earning: number;
          drop_address: string;
          drop_lat: number | null;
          drop_lng: number | null;
          drop_verified_at: string | null;
          expires_at: string | null;
          fare: number;
          fare_boost: number;
          final_fare: number | null;
          final_payable_amount: number | null;
          helper_count: number;
          helper_fee: number;
          id: string;
          is_multi_stop: boolean;
          loading_overtime_minutes: number;
          loading_started_at: string | null;
          loading_stopped_at: string | null;
          notes: string | null;
          overtime_charge: number;
          payment_method: Database["public"]["Enums"]["payment_method"];
          payment_status: Database["public"]["Enums"]["payment_status"];
          pickup_address: string;
          pickup_lat: number | null;
          pickup_lng: number | null;
          pickup_verified_at: string | null;
          pod_photo_url: string | null;
          rating: number | null;
          review: string | null;
          scheduled_for: string | null;
          service_zone: string;
          status: Database["public"]["Enums"]["booking_status"];
          stops: NonNullable<Json>;
          total_stops: number;
          unloading_overtime_minutes: number;
          unloading_started_at: string | null;
          unloading_stopped_at: string | null;
          updated_at: string;
          vehicle_type: string;
          wallet_deducted_amount: number;
          whatsapp_message_id: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "bookings";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      set_booking_stage: {
        Args: { _action: string; _booking_id: string };
        Returns: {
          booking_source: string;
          cancellation_category: Database["public"]["Enums"]["cancellation_category"] | null;
          cancellation_reason: string | null;
          cancelled_at: string | null;
          cancelled_by: Database["public"]["Enums"]["cancel_actor"] | null;
          cargo_weight_kg: number | null;
          coins_redeemed: number;
          commission_amount: number;
          commission_rate: number;
          coupon_code: string | null;
          coupon_discount: number;
          created_at: string;
          customer_id: string | null;
          customer_phone: string | null;
          distance_km: number;
          driver_id: string | null;
          driver_net_earning: number;
          drop_address: string;
          drop_lat: number | null;
          drop_lng: number | null;
          drop_verified_at: string | null;
          expires_at: string | null;
          fare: number;
          fare_boost: number;
          final_fare: number | null;
          final_payable_amount: number | null;
          helper_count: number;
          helper_fee: number;
          id: string;
          is_multi_stop: boolean;
          loading_overtime_minutes: number;
          loading_started_at: string | null;
          loading_stopped_at: string | null;
          notes: string | null;
          overtime_charge: number;
          payment_method: Database["public"]["Enums"]["payment_method"];
          payment_status: Database["public"]["Enums"]["payment_status"];
          pickup_address: string;
          pickup_lat: number | null;
          pickup_lng: number | null;
          pickup_verified_at: string | null;
          pod_photo_url: string | null;
          rating: number | null;
          review: string | null;
          scheduled_for: string | null;
          service_zone: string;
          status: Database["public"]["Enums"]["booking_status"];
          stops: NonNullable<Json>;
          total_stops: number;
          unloading_overtime_minutes: number;
          unloading_started_at: string | null;
          unloading_stopped_at: string | null;
          updated_at: string;
          vehicle_type: string;
          wallet_deducted_amount: number;
          whatsapp_message_id: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "bookings";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      set_driver_online: { Args: { _is_online: boolean }; Returns: boolean };
      set_my_active_mode: {
        Args: { _mode: string };
        Returns: {
          active_mode: string;
          created_at: string;
          id: string;
          is_online: boolean;
          kyc_status: Database["public"]["Enums"]["kyc_status"];
          name: string;
          onboarding_completed: boolean | null;
          phone: string;
          referral_code: string | null;
          service_zone: string;
        };
        SetofOptions: {
          from: "*";
          to: "profiles";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      set_my_online: {
        Args: { _is_online: boolean };
        Returns: {
          active_mode: string;
          created_at: string;
          id: string;
          is_online: boolean;
          kyc_status: Database["public"]["Enums"]["kyc_status"];
          name: string;
          onboarding_completed: boolean | null;
          phone: string;
          referral_code: string | null;
          service_zone: string;
        };
        SetofOptions: {
          from: "*";
          to: "profiles";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      set_staff_seat_limit: { Args: { p_limit: number }; Returns: boolean };
      settle_daily_incentives: {
        Args: { _day?: string };
        Returns: {
          bonus: number;
          driver_id: string;
          rides: number;
        }[];
      };
      shared_trip_view: { Args: { _token: string }; Returns: Json };
      shares_booking_with: {
        Args: { _a: string; _b: string };
        Returns: boolean;
      };
      staff_clock_in: { Args: Record<PropertyKey, never>; Returns: string };
      staff_clock_out: { Args: Record<PropertyKey, never>; Returns: boolean };
      submit_driver_kyc: {
        Args: {
          _city: string;
          _dl_back_url: string;
          _dl_front_url: string;
          _full_name: string;
          _id_proof_url: string;
          _insurance_url?: string;
          _number_plate_url?: string;
          _puc_url?: string;
          _rc_url: string;
          _vehicle_id: string;
          _vehicle_number?: string;
          _vehicle_photo_url: string;
        };
        Returns: {
          city: string;
          dl_back_url: string | null;
          dl_front_url: string | null;
          driver_id: string;
          driver_photo_url: string | null;
          full_name: string;
          id_proof_url: string | null;
          insurance_url: string | null;
          number_plate_url: string | null;
          poc_name: string | null;
          poc_phone: string | null;
          poc_photo_url: string | null;
          puc_url: string | null;
          rc_url: string | null;
          rejection_reason: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: Database["public"]["Enums"]["kyc_status"];
          submitted_at: string;
          updated_at: string;
          vehicle_id: string;
          vehicle_number: string | null;
          vehicle_photo_url: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "driver_kyc";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      switch_failed_payment_to_cod: {
        Args: { _booking_id: string };
        Returns: {
          booking_source: string;
          cancellation_category: Database["public"]["Enums"]["cancellation_category"] | null;
          cancellation_reason: string | null;
          cancelled_at: string | null;
          cancelled_by: Database["public"]["Enums"]["cancel_actor"] | null;
          cargo_weight_kg: number | null;
          coins_redeemed: number;
          commission_amount: number;
          commission_rate: number;
          coupon_code: string | null;
          coupon_discount: number;
          created_at: string;
          customer_id: string | null;
          customer_phone: string | null;
          distance_km: number;
          driver_id: string | null;
          driver_net_earning: number;
          drop_address: string;
          drop_lat: number | null;
          drop_lng: number | null;
          drop_verified_at: string | null;
          expires_at: string | null;
          fare: number;
          fare_boost: number;
          final_fare: number | null;
          final_payable_amount: number | null;
          helper_count: number;
          helper_fee: number;
          id: string;
          is_multi_stop: boolean;
          loading_overtime_minutes: number;
          loading_started_at: string | null;
          loading_stopped_at: string | null;
          notes: string | null;
          overtime_charge: number;
          payment_method: Database["public"]["Enums"]["payment_method"];
          payment_status: Database["public"]["Enums"]["payment_status"];
          pickup_address: string;
          pickup_lat: number | null;
          pickup_lng: number | null;
          pickup_verified_at: string | null;
          pod_photo_url: string | null;
          rating: number | null;
          review: string | null;
          scheduled_for: string | null;
          service_zone: string;
          status: Database["public"]["Enums"]["booking_status"];
          stops: NonNullable<Json>;
          total_stops: number;
          unloading_overtime_minutes: number;
          unloading_started_at: string | null;
          unloading_stopped_at: string | null;
          updated_at: string;
          vehicle_type: string;
          wallet_deducted_amount: number;
          whatsapp_message_id: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "bookings";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      validate_coupon:
        | {
            Args: { _code: string; _fare: number };
            Returns: {
              code: string;
              discount: number;
              message: string;
            }[];
          }
        | {
            Args: { _code: string; _fare: number; _user_id: string };
            Returns: {
              code: string;
              discount: number;
              message: string;
            }[];
          };
      verify_booking_otp: {
        Args: { _booking_id: string; _otp: string; _stage: string };
        Returns: Json;
      };
      verify_booking_stop: {
        Args: { _booking_id: string; _otp: string; _sequence: number };
        Returns: Json;
      };
    };
    Enums: {
      address_kind: "home" | "shop" | "other";
      app_role: "customer" | "driver" | "admin" | "staff";
      booking_status:
        | "pending"
        | "accepted"
        | "in_progress"
        | "completed"
        | "cancelled"
        | "expired"
        | "scheduled";
      booking_stop_kind: "pickup" | "stop" | "drop";
      cancel_actor: "customer" | "driver" | "admin" | "system";
      cancellation_category:
        "customer_cancelled" | "driver_cancelled" | "admin_cancelled" | "expired";
      coupon_kind: "flat" | "percent";
      driver_application_status: "submitted" | "approved" | "rejected" | "withdrawn";
      kyc_status: "not_submitted" | "pending" | "approved" | "rejected";
      payment_method: "cod" | "wallet" | "upi" | "card" | "netbanking";
      payment_state: "created" | "paid" | "failed" | "refunded";
      payment_status: "pending" | "paid" | "failed" | "refunded";
      sms_event: "accepted" | "started" | "completed" | "cancelled" | "payment_received";
      sms_recipient: "customer" | "driver";
      sms_status: "queued" | "sent" | "failed" | "sending" | "not_configured";
      vehicle_type: "tata_ace" | "pickup_8ft" | "tata_407";
      withdrawal_status: "requested" | "paid" | "rejected";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      address_kind: ["home", "shop", "other"],
      app_role: ["customer", "driver", "admin", "staff"],
      booking_status: [
        "pending",
        "accepted",
        "in_progress",
        "completed",
        "cancelled",
        "expired",
        "scheduled",
      ],
      booking_stop_kind: ["pickup", "stop", "drop"],
      cancel_actor: ["customer", "driver", "admin", "system"],
      cancellation_category: [
        "customer_cancelled",
        "driver_cancelled",
        "admin_cancelled",
        "expired",
      ],
      coupon_kind: ["flat", "percent"],
      driver_application_status: ["submitted", "approved", "rejected", "withdrawn"],
      kyc_status: ["not_submitted", "pending", "approved", "rejected"],
      payment_method: ["cod", "wallet", "upi", "card", "netbanking"],
      payment_state: ["created", "paid", "failed", "refunded"],
      payment_status: ["pending", "paid", "failed", "refunded"],
      sms_event: ["accepted", "started", "completed", "cancelled", "payment_received"],
      sms_recipient: ["customer", "driver"],
      sms_status: ["queued", "sent", "failed", "sending", "not_configured"],
      vehicle_type: ["tata_ace", "pickup_8ft", "tata_407"],
      withdrawal_status: ["requested", "paid", "rejected"],
    },
  },
} as const;
