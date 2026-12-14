import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type Logs = Database["public"]["Tables"]["sms_logs"];
type WithPickup<T> = Omit<T, "recipient" | "event"> & {
  recipient: Database["public"]["Enums"]["sms_recipient"] | "pickup_contact";
  event: Database["public"]["Enums"]["sms_event"] | "booked";
};
/** Optional pickup-SMS schema; missing live enum values must still surface as errors. */
type PickupSmsDatabase = Omit<Database, "public"> & {
  public: Omit<Database["public"], "Tables"> & {
    Tables: Omit<Database["public"]["Tables"], "sms_logs"> & {
      sms_logs: {
        Row: WithPickup<Logs["Row"]>;
        Insert: WithPickup<Logs["Insert"]>;
        Update: Omit<Logs["Update"], "recipient" | "event">;
        Relationships: Logs["Relationships"];
      };
    };
  };
};
export type PickupSmsClient = SupabaseClient<PickupSmsDatabase>;
