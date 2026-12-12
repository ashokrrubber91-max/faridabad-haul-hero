export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15";
  };
  public: {
    Tables: {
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
        Relationships: [];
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
        Relationships: [];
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
          score: number;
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
          score?: number;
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
          score?: number;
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
      booking_documents: {
        Row: {
          booking_id: string;
          created_at: string;
          created_by: string | null;
          document_type: string;
          id: string;
          storage_path: string;
        };
        ComputedFields: never;
        Insert: {
          booking_id: string;
          created_at?: string;
          created_by?: string | null;
          document_type: string;
          id?: string;
          storage_path: string;
        };
        Update: {
          booking_id?: string;
          created_at?: string;
          created_by?: string | null;
          document_type?: string;
          id?: string;
          storage_path?: string;
        };
        Relationships: [
          {
            foreignKeyName: "booking_documents_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "booking_documents_created_by_fkey";
            columns: ["created_by"];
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
          kind: string;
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
          kind: string;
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
          kind?: string;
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
          business_account_id: string | null;
          cancellation_category: Database["public"]["Enums"]["cancellation_category"] | null;
          cancellation_reason: string | null;
          cancelled_at: string | null;
          cancelled_by: Database["public"]["Enums"]["cancel_actor"] | null;
          cargo_value: number;
          cargo_weight: number | null;
          cargo_weight_kg: number | null;
          coins_redeemed: number;
          commission_amount: number;
          commission_rate: number;
          coupon_code: string | null;
          coupon_discount: number;
          created_at: string;
          customer_id: string;
          customer_phone: string | null;
          distance_km: number;
          driver_id: string | null;
          driver_net_earning: number;
          drop_address: string;
          drop_lat: number | null;
          drop_lng: number | null;
          drop_otp: string | null;
          drop_verified_at: string | null;
          eway_bill_number: string | null;
          expires_at: string | null;
          fare: number;
          fare_boost: number;
          final_fare: number | null;
          final_payable_amount: number | null;
          gstin_id: string | null;
          helper_charge: number | null;
          helper_count: number;
          helper_fee: number;
          id: string;
          insurance_fee: number;
          insurance_limit: number;
          insurance_opted: boolean;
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
          pickup_otp: string | null;
          pickup_verified_at: string | null;
          pod_photo_url: string | null;
          pod_receipt_url: string | null;
          pod_signature_url: string | null;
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
          vehicle_type: Database["public"]["Enums"]["vehicle_type"];
          wallet_deducted_amount: number;
          whatsapp_message_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          booking_source?: string;
          business_account_id?: string | null;
          cancellation_category?: Database["public"]["Enums"]["cancellation_category"] | null;
          cancellation_reason?: string | null;
          cancelled_at?: string | null;
          cancelled_by?: Database["public"]["Enums"]["cancel_actor"] | null;
          cargo_value?: number;
          cargo_weight?: number | null;
          cargo_weight_kg?: number | null;
          coins_redeemed?: number;
          commission_amount?: number;
          commission_rate?: number;
          coupon_code?: string | null;
          coupon_discount?: number;
          created_at?: string;
          customer_id: string;
          customer_phone?: string | null;
          distance_km: number;
          driver_id?: string | null;
          driver_net_earning?: number;
          drop_address: string;
          drop_lat?: number | null;
          drop_lng?: number | null;
          drop_otp?: string | null;
          drop_verified_at?: string | null;
          eway_bill_number?: string | null;
          expires_at?: string | null;
          fare: number;
          fare_boost?: number;
          final_fare?: number | null;
          final_payable_amount?: number | null;
          gstin_id?: string | null;
          helper_charge?: number | null;
          helper_count?: number;
          helper_fee?: number;
          id?: string;
          insurance_fee?: number;
          insurance_limit?: number;
          insurance_opted?: boolean;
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
          pickup_otp?: string | null;
          pickup_verified_at?: string | null;
          pod_photo_url?: string | null;
          pod_receipt_url?: string | null;
          pod_signature_url?: string | null;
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
          vehicle_type: Database["public"]["Enums"]["vehicle_type"];
          wallet_deducted_amount?: number;
          whatsapp_message_id?: string | null;
        };
        Update: {
          booking_source?: string;
          business_account_id?: string | null;
          cancellation_category?: Database["public"]["Enums"]["cancellation_category"] | null;
          cancellation_reason?: string | null;
          cancelled_at?: string | null;
          cancelled_by?: Database["public"]["Enums"]["cancel_actor"] | null;
          cargo_value?: number;
          cargo_weight?: number | null;
          cargo_weight_kg?: number | null;
          coins_redeemed?: number;
          commission_amount?: number;
          commission_rate?: number;
          coupon_code?: string | null;
          coupon_discount?: number;
          created_at?: string;
          customer_id?: string;
          customer_phone?: string | null;
          distance_km?: number;
          driver_id?: string | null;
          driver_net_earning?: number;
          drop_address?: string;
          drop_lat?: number | null;
          drop_lng?: number | null;
          drop_otp?: string | null;
          drop_verified_at?: string | null;
          eway_bill_number?: string | null;
          expires_at?: string | null;
          fare?: number;
          fare_boost?: number;
          final_fare?: number | null;
          final_payable_amount?: number | null;
          gstin_id?: string | null;
          helper_charge?: number | null;
          helper_count?: number;
          helper_fee?: number;
          id?: string;
          insurance_fee?: number;
          insurance_limit?: number;
          insurance_opted?: boolean;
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
          pickup_otp?: string | null;
          pickup_verified_at?: string | null;
          pod_photo_url?: string | null;
          pod_receipt_url?: string | null;
          pod_signature_url?: string | null;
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
          vehicle_type?: Database["public"]["Enums"]["vehicle_type"];
          wallet_deducted_amount?: number;
          whatsapp_message_id?: string | null;
        };
        Relationships: [];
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
          amount: number;
          created_at: string;
          driver_id: string;
          ends_at: string;
          id: string;
          provider_payment_id: string | null;
          starts_at: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          amount?: number;
          created_at?: string;
          driver_id: string;
          ends_at: string;
          id?: string;
          provider_payment_id?: string | null;
          starts_at?: string;
          status?: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          driver_id?: string;
          ends_at?: string;
          id?: string;
          provider_payment_id?: string | null;
          starts_at?: string;
          status?: string;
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
          full_name: string;
          id_proof_url: string | null;
          insurance_url: string | null;
          number_plate_url: string | null;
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
          full_name: string;
          id_proof_url?: string | null;
          insurance_url?: string | null;
          number_plate_url?: string | null;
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
          full_name?: string;
          id_proof_url?: string | null;
          insurance_url?: string | null;
          number_plate_url?: string | null;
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
          location_geog: unknown;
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
          location_geog?: never;
          longitude: number;
          speed_mps?: number | null;
          updated_at?: string;
        };
        Update: {
          accuracy_m?: number | null;
          driver_id?: string;
          heading_deg?: number | null;
          latitude?: number;
          location_geog?: never;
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
      driver_payouts: {
        Row: {
          amount: number;
          bank_account_id: string | null;
          created_at: string;
          driver_id: string;
          error: string | null;
          id: string;
          method: string;
          provider: string;
          provider_payout_id: string | null;
          status: string;
          updated_at: string;
          upi_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          bank_account_id?: string | null;
          created_at?: string;
          driver_id: string;
          error?: string | null;
          id?: string;
          method?: string;
          provider?: string;
          provider_payout_id?: string | null;
          status?: string;
          updated_at?: string;
          upi_id?: string | null;
        };
        Update: {
          amount?: number;
          bank_account_id?: string | null;
          created_at?: string;
          driver_id?: string;
          error?: string | null;
          id?: string;
          method?: string;
          provider?: string;
          provider_payout_id?: string | null;
          status?: string;
          updated_at?: string;
          upi_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "driver_payouts_driver_id_fkey";
            columns: ["driver_id"];
            isOneToOne: false;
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
          {
            foreignKeyName: "driver_profiles_vehicle_type_fkey";
            columns: ["vehicle_type"];
            isOneToOne: false;
            referencedRelation: "vehicle_types";
            referencedColumns: ["id"];
          },
        ];
      };
      driver_wallets: {
        Row: {
          balance: number;
          driver_id: string;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          balance?: number;
          driver_id: string;
          updated_at?: string | null;
        };
        Update: {
          balance?: number;
          driver_id?: string;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      legal_documents: {
        Row: {
          content: string;
          created_at: string;
          id: string;
          published_at: string | null;
          slug: string;
          status: string;
          title: string;
          updated_at: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          content?: string;
          created_at?: string;
          id?: string;
          published_at?: string | null;
          slug: string;
          status?: string;
          title: string;
          updated_at?: string;
          version?: number;
        };
        Update: {
          content?: string;
          created_at?: string;
          id?: string;
          published_at?: string | null;
          slug?: string;
          status?: string;
          title?: string;
          updated_at?: string;
          version?: number;
        };
        Relationships: [];
      };
      merchant_accounts: {
        Row: {
          billing_cycle: string;
          billing_email: string | null;
          business_address: string | null;
          business_name: string;
          created_at: string;
          credit_limit: number;
          gstin: string | null;
          id: string;
          postpaid_enabled: boolean;
          updated_at: string;
          user_id: string;
          verified: boolean;
        };
        ComputedFields: never;
        Insert: {
          billing_cycle?: string;
          billing_email?: string | null;
          business_address?: string | null;
          business_name: string;
          created_at?: string;
          credit_limit?: number;
          gstin?: string | null;
          id?: string;
          postpaid_enabled?: boolean;
          updated_at?: string;
          user_id: string;
          verified?: boolean;
        };
        Update: {
          billing_cycle?: string;
          billing_email?: string | null;
          business_address?: string | null;
          business_name?: string;
          created_at?: string;
          credit_limit?: number;
          gstin?: string | null;
          id?: string;
          postpaid_enabled?: boolean;
          updated_at?: string;
          user_id?: string;
          verified?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "merchant_accounts_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      merchant_billing_cycles: {
        Row: {
          created_at: string;
          id: string;
          invoice_url: string | null;
          merchant_id: string;
          period_end: string;
          period_start: string;
          status: string;
          subtotal: number;
          tax: number;
          total: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          invoice_url?: string | null;
          merchant_id: string;
          period_end: string;
          period_start: string;
          status?: string;
          subtotal?: number;
          tax?: number;
          total?: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          invoice_url?: string | null;
          merchant_id?: string;
          period_end?: string;
          period_start?: string;
          status?: string;
          subtotal?: number;
          tax?: number;
          total?: number;
        };
        Relationships: [
          {
            foreignKeyName: "merchant_billing_cycles_merchant_id_fkey";
            columns: ["merchant_id"];
            isOneToOne: false;
            referencedRelation: "merchant_accounts";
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
      profiles: {
        Row: {
          active_mode: string;
          created_at: string;
          id: string;
          is_online: boolean;
          kyc_status: Database["public"]["Enums"]["kyc_status"];
          name: string;
          onboarding_completed: boolean;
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
          onboarding_completed?: boolean;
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
          onboarding_completed?: boolean;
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
      scheduled_booking_reminders: {
        Row: {
          booking_id: string;
          created_at: string;
          customer_id: string;
          id: string;
          reminder_at: string;
          scheduled_for: string;
          sent_at: string | null;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          booking_id: string;
          created_at?: string;
          customer_id: string;
          id?: string;
          reminder_at: string;
          scheduled_for: string;
          sent_at?: string | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          booking_id?: string;
          created_at?: string;
          customer_id?: string;
          id?: string;
          reminder_at?: string;
          scheduled_for?: string;
          sent_at?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "scheduled_booking_reminders_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: true;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
        ];
      };
      scheduled_dispatch_jobs: {
        Row: {
          booking_id: string;
          created_at: string;
          dispatch_at: string;
          id: string;
          last_error: string | null;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          booking_id: string;
          created_at?: string;
          dispatch_at: string;
          id?: string;
          last_error?: string | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          booking_id?: string;
          created_at?: string;
          dispatch_at?: string;
          id?: string;
          last_error?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "scheduled_dispatch_jobs_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: true;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
        ];
      };
      sms_logs: {
        Row: {
          body: string;
          booking_id: string;
          created_at: string;
          error: string | null;
          event: Database["public"]["Enums"]["sms_event"];
          id: string;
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
          body: string;
          booking_id: string;
          created_at?: string;
          error?: string | null;
          event: Database["public"]["Enums"]["sms_event"];
          id?: string;
          phone: string;
          provider_sid?: string | null;
          recipient: Database["public"]["Enums"]["sms_recipient"];
          recipient_user_id?: string | null;
          sent_at?: string | null;
          status?: Database["public"]["Enums"]["sms_status"];
          updated_at?: string;
        };
        Update: {
          body?: string;
          booking_id?: string;
          created_at?: string;
          error?: string | null;
          event?: Database["public"]["Enums"]["sms_event"];
          id?: string;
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
        Relationships: [];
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
        Relationships: [];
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
        Relationships: [];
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
        Relationships: [];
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
      voice_booking_drafts: {
        Row: {
          created_at: string;
          expires_at: string;
          id: string;
          media_url: string | null;
          parsed_data: NonNullable<Json>;
          public_token: string;
          requester_phone: string | null;
          source: string;
          status: string;
          transcript: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          expires_at?: string;
          id?: string;
          media_url?: string | null;
          parsed_data?: NonNullable<Json>;
          public_token?: string;
          requester_phone?: string | null;
          source?: string;
          status?: string;
          transcript?: string | null;
        };
        Update: {
          created_at?: string;
          expires_at?: string;
          id?: string;
          media_url?: string | null;
          parsed_data?: NonNullable<Json>;
          public_token?: string;
          requester_phone?: string | null;
          source?: string;
          status?: string;
          transcript?: string | null;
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
          business_account_id: string | null;
          cancellation_category: Database["public"]["Enums"]["cancellation_category"] | null;
          cancellation_reason: string | null;
          cancelled_at: string | null;
          cancelled_by: Database["public"]["Enums"]["cancel_actor"] | null;
          cargo_value: number;
          cargo_weight: number | null;
          cargo_weight_kg: number | null;
          coins_redeemed: number;
          commission_amount: number;
          commission_rate: number;
          coupon_code: string | null;
          coupon_discount: number;
          created_at: string;
          customer_id: string;
          customer_phone: string | null;
          distance_km: number;
          driver_id: string | null;
          driver_net_earning: number;
          drop_address: string;
          drop_lat: number | null;
          drop_lng: number | null;
          drop_otp: string | null;
          drop_verified_at: string | null;
          eway_bill_number: string | null;
          expires_at: string | null;
          fare: number;
          fare_boost: number;
          final_fare: number | null;
          final_payable_amount: number | null;
          gstin_id: string | null;
          helper_charge: number | null;
          helper_count: number;
          helper_fee: number;
          id: string;
          insurance_fee: number;
          insurance_limit: number;
          insurance_opted: boolean;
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
          pickup_otp: string | null;
          pickup_verified_at: string | null;
          pod_photo_url: string | null;
          pod_receipt_url: string | null;
          pod_signature_url: string | null;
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
          vehicle_type: Database["public"]["Enums"]["vehicle_type"];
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
          amount: number;
          created_at: string;
          driver_id: string;
          ends_at: string;
          id: string;
          provider_payment_id: string | null;
          starts_at: string;
          status: string;
        };
        SetofOptions: {
          from: "*";
          to: "driver_daily_passes";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      admin_assign_driver: {
        Args: { _booking_id: string; _driver_id: string };
        Returns: {
          booking_source: string;
          business_account_id: string | null;
          cancellation_category: Database["public"]["Enums"]["cancellation_category"] | null;
          cancellation_reason: string | null;
          cancelled_at: string | null;
          cancelled_by: Database["public"]["Enums"]["cancel_actor"] | null;
          cargo_value: number;
          cargo_weight: number | null;
          cargo_weight_kg: number | null;
          coins_redeemed: number;
          commission_amount: number;
          commission_rate: number;
          coupon_code: string | null;
          coupon_discount: number;
          created_at: string;
          customer_id: string;
          customer_phone: string | null;
          distance_km: number;
          driver_id: string | null;
          driver_net_earning: number;
          drop_address: string;
          drop_lat: number | null;
          drop_lng: number | null;
          drop_otp: string | null;
          drop_verified_at: string | null;
          eway_bill_number: string | null;
          expires_at: string | null;
          fare: number;
          fare_boost: number;
          final_fare: number | null;
          final_payable_amount: number | null;
          gstin_id: string | null;
          helper_charge: number | null;
          helper_count: number;
          helper_fee: number;
          id: string;
          insurance_fee: number;
          insurance_limit: number;
          insurance_opted: boolean;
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
          pickup_otp: string | null;
          pickup_verified_at: string | null;
          pod_photo_url: string | null;
          pod_receipt_url: string | null;
          pod_signature_url: string | null;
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
          vehicle_type: Database["public"]["Enums"]["vehicle_type"];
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
      admin_set_driver_online: {
        Args: { _driver_id: string; _is_online: boolean };
        Returns: {
          active_mode: string;
          created_at: string;
          id: string;
          is_online: boolean;
          kyc_status: Database["public"]["Enums"]["kyc_status"];
          name: string;
          onboarding_completed: boolean;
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
      attach_delivery_signature: {
        Args: { _booking_id: string; _signature_path: string };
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
      cancel_booking: {
        Args: { _booking_id: string; _note?: string; _reason: string };
        Returns: {
          booking_source: string;
          business_account_id: string | null;
          cancellation_category: Database["public"]["Enums"]["cancellation_category"] | null;
          cancellation_reason: string | null;
          cancelled_at: string | null;
          cancelled_by: Database["public"]["Enums"]["cancel_actor"] | null;
          cargo_value: number;
          cargo_weight: number | null;
          cargo_weight_kg: number | null;
          coins_redeemed: number;
          commission_amount: number;
          commission_rate: number;
          coupon_code: string | null;
          coupon_discount: number;
          created_at: string;
          customer_id: string;
          customer_phone: string | null;
          distance_km: number;
          driver_id: string | null;
          driver_net_earning: number;
          drop_address: string;
          drop_lat: number | null;
          drop_lng: number | null;
          drop_otp: string | null;
          drop_verified_at: string | null;
          eway_bill_number: string | null;
          expires_at: string | null;
          fare: number;
          fare_boost: number;
          final_fare: number | null;
          final_payable_amount: number | null;
          gstin_id: string | null;
          helper_charge: number | null;
          helper_count: number;
          helper_fee: number;
          id: string;
          insurance_fee: number;
          insurance_limit: number;
          insurance_opted: boolean;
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
          pickup_otp: string | null;
          pickup_verified_at: string | null;
          pod_photo_url: string | null;
          pod_receipt_url: string | null;
          pod_signature_url: string | null;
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
          vehicle_type: Database["public"]["Enums"]["vehicle_type"];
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
      create_booking_secure:
        | {
            Args: { _booking: Json };
            Returns: {
              booking_source: string;
              business_account_id: string | null;
              cancellation_category: Database["public"]["Enums"]["cancellation_category"] | null;
              cancellation_reason: string | null;
              cancelled_at: string | null;
              cancelled_by: Database["public"]["Enums"]["cancel_actor"] | null;
              cargo_value: number;
              cargo_weight: number | null;
              cargo_weight_kg: number | null;
              coins_redeemed: number;
              commission_amount: number;
              commission_rate: number;
              coupon_code: string | null;
              coupon_discount: number;
              created_at: string;
              customer_id: string;
              customer_phone: string | null;
              distance_km: number;
              driver_id: string | null;
              driver_net_earning: number;
              drop_address: string;
              drop_lat: number | null;
              drop_lng: number | null;
              drop_otp: string | null;
              drop_verified_at: string | null;
              eway_bill_number: string | null;
              expires_at: string | null;
              fare: number;
              fare_boost: number;
              final_fare: number | null;
              final_payable_amount: number | null;
              gstin_id: string | null;
              helper_charge: number | null;
              helper_count: number;
              helper_fee: number;
              id: string;
              insurance_fee: number;
              insurance_limit: number;
              insurance_opted: boolean;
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
              pickup_otp: string | null;
              pickup_verified_at: string | null;
              pod_photo_url: string | null;
              pod_receipt_url: string | null;
              pod_signature_url: string | null;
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
              vehicle_type: Database["public"]["Enums"]["vehicle_type"];
              wallet_deducted_amount: number;
              whatsapp_message_id: string | null;
            };
            SetofOptions: {
              from: "*";
              to: "bookings";
              isOneToOne: true;
              isSetofReturn: false;
            };
          }
        | {
            Args: {
              p_drop_address: string;
              p_fare: number;
              p_pickup_address: string;
              p_vehicle_type: string;
            };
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
      create_secure_booking: {
        Args: {
          p_drop: string;
          p_fare: number;
          p_pickup: string;
          p_vehicle_type: string;
        };
        Returns: Json;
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
      dispatch_next_driver: { Args: { _booking_id: string }; Returns: string };
      driver_daily_pass_active: {
        Args: { _driver_id: string };
        Returns: boolean;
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
      is_kyc_approved: { Args: { _user_id: string }; Returns: boolean };
      mark_booking_stop_arrived: {
        Args: { _booking_id: string; _sequence: number };
        Returns: Json;
      };
      merchant_monthly_statement: {
        Args: { _end: string; _merchant_id: string; _start: string };
        Returns: {
          bookings: number;
          subtotal: number;
          tax: number;
          total: number;
        }[];
      };
      process_driver_dispatch_queue: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      process_scheduled_booking_automation: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      process_scheduled_dispatch_jobs: {
        Args: Record<PropertyKey, never>;
        Returns: number;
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
      purchase_daily_pass: {
        Args: { p_driver_id: string; p_pass_price?: number };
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
      reserve_driver_payout: {
        Args: {
          _amount: number;
          _bank_account_id?: string;
          _method: string;
          _upi_id?: string;
        };
        Returns: {
          amount: number;
          bank_account_id: string | null;
          created_at: string;
          driver_id: string;
          error: string | null;
          id: string;
          method: string;
          provider: string;
          provider_payout_id: string | null;
          status: string;
          updated_at: string;
          upi_id: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "driver_payouts";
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
      schedule_booking_dispatch: {
        Args: { _booking_id: string; _scheduled_for: string };
        Returns: {
          booking_id: string;
          created_at: string;
          dispatch_at: string;
          id: string;
          last_error: string | null;
          status: string;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "scheduled_dispatch_jobs";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      set_booking_fare_boost: {
        Args: { _booking_id: string; _boost: number };
        Returns: {
          booking_source: string;
          business_account_id: string | null;
          cancellation_category: Database["public"]["Enums"]["cancellation_category"] | null;
          cancellation_reason: string | null;
          cancelled_at: string | null;
          cancelled_by: Database["public"]["Enums"]["cancel_actor"] | null;
          cargo_value: number;
          cargo_weight: number | null;
          cargo_weight_kg: number | null;
          coins_redeemed: number;
          commission_amount: number;
          commission_rate: number;
          coupon_code: string | null;
          coupon_discount: number;
          created_at: string;
          customer_id: string;
          customer_phone: string | null;
          distance_km: number;
          driver_id: string | null;
          driver_net_earning: number;
          drop_address: string;
          drop_lat: number | null;
          drop_lng: number | null;
          drop_otp: string | null;
          drop_verified_at: string | null;
          eway_bill_number: string | null;
          expires_at: string | null;
          fare: number;
          fare_boost: number;
          final_fare: number | null;
          final_payable_amount: number | null;
          gstin_id: string | null;
          helper_charge: number | null;
          helper_count: number;
          helper_fee: number;
          id: string;
          insurance_fee: number;
          insurance_limit: number;
          insurance_opted: boolean;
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
          pickup_otp: string | null;
          pickup_verified_at: string | null;
          pod_photo_url: string | null;
          pod_receipt_url: string | null;
          pod_signature_url: string | null;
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
          vehicle_type: Database["public"]["Enums"]["vehicle_type"];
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
          onboarding_completed: boolean;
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
          onboarding_completed: boolean;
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
      settle_daily_incentives: {
        Args: { _day?: string };
        Returns: {
          bonus: number;
          driver_id: string;
          rides: number;
        }[];
      };
      settle_driver_payout: {
        Args: {
          _error?: string;
          _payout_id: string;
          _provider_payout_id?: string;
          _status: string;
        };
        Returns: {
          amount: number;
          bank_account_id: string | null;
          created_at: string;
          driver_id: string;
          error: string | null;
          id: string;
          method: string;
          provider: string;
          provider_payout_id: string | null;
          status: string;
          updated_at: string;
          upi_id: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "driver_payouts";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      shared_trip_view: { Args: { _token: string }; Returns: Json };
      staff_clock_in: { Args: Record<PropertyKey, never>; Returns: string };
      staff_clock_out: { Args: Record<PropertyKey, never>; Returns: boolean };
      test_recharge_driver_wallet: {
        Args: { p_amount?: number };
        Returns: number;
      };
      validate_coupon: {
        Args: { _code: string; _fare: number };
        Returns: {
          code: string;
          discount: number;
          message: string;
        }[];
      };
      verify_booking_stop: {
        Args: { _booking_id: string; _otp: string; _sequence: number };
        Returns: Json;
      };
    };
    Enums: {
      address_kind: "home" | "shop" | "other";
      app_role: "customer" | "driver" | "admin";
      booking_status:
        | "pending"
        | "accepted"
        | "in_progress"
        | "completed"
        | "cancelled"
        | "expired"
        | "scheduled";
      cancel_actor: "customer" | "driver" | "admin" | "system";
      cancellation_category:
        "customer_cancelled" | "driver_cancelled" | "admin_cancelled" | "expired";
      coupon_kind: "flat" | "percent";
      kyc_status: "not_submitted" | "pending" | "approved" | "rejected";
      payment_method: "cod" | "wallet" | "upi" | "card" | "netbanking";
      payment_state: "created" | "paid" | "failed" | "refunded";
      payment_status: "pending" | "paid" | "failed" | "refunded";
      sms_event: "accepted" | "started" | "completed" | "booked";
      sms_recipient: "customer" | "driver" | "receiver";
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
      app_role: ["customer", "driver", "admin"],
      booking_status: [
        "pending",
        "accepted",
        "in_progress",
        "completed",
        "cancelled",
        "expired",
        "scheduled",
      ],
      cancel_actor: ["customer", "driver", "admin", "system"],
      cancellation_category: [
        "customer_cancelled",
        "driver_cancelled",
        "admin_cancelled",
        "expired",
      ],
      coupon_kind: ["flat", "percent"],
      kyc_status: ["not_submitted", "pending", "approved", "rejected"],
      payment_method: ["cod", "wallet", "upi", "card", "netbanking"],
      payment_state: ["created", "paid", "failed", "refunded"],
      payment_status: ["pending", "paid", "failed", "refunded"],
      sms_event: ["accepted", "started", "completed", "booked"],
      sms_recipient: ["customer", "driver", "receiver"],
      sms_status: ["queued", "sent", "failed", "sending", "not_configured"],
      vehicle_type: ["tata_ace", "pickup_8ft", "tata_407"],
      withdrawal_status: ["requested", "paid", "rejected"],
    },
  },
} as const;
