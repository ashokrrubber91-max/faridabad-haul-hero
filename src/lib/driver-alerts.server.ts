/** Server-only push delivery for new ride requests. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendPushToTokens } from "./push.server";

/** Local type for the optional sequential-dispatch schema. */
type DispatchDatabase = {
  public: {
    Tables: {
      booking_dispatch_offers: {
        Row: { booking_id: string; driver_id: string; status: string; expires_at: string };
        Insert: { booking_id: string; driver_id: string; status: string; expires_at: string };
        Update: { booking_id?: string; driver_id?: string; status?: string; expires_at?: string };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
};

type DispatchTarget =
  | { mode: "offer"; driverId: string }
  | { mode: "no_offer" }
  | { mode: "not_installed" };

/** Resolve only the driver holding the current, unexpired offer. */
async function getDispatchTarget(
  client: SupabaseClient<DispatchDatabase>,
  bookingId: string,
): Promise<DispatchTarget> {
  const { data, error } = await client
    .from("booking_dispatch_offers")
    .select("driver_id")
    .eq("booking_id", bookingId)
    .eq("status", "offered")
    .gt("expires_at", new Date().toISOString())
    .limit(1);

  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205") {
      return { mode: "not_installed" };
    }
    throw new Error(error.message);
  }

  const driverId = data?.[0]?.driver_id;
  return driverId ? { mode: "offer", driverId } : { mode: "no_offer" };
}

export async function alertDriversAboutBooking(
  bookingId: string,
): Promise<{ sent: number; failed: number }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { data: booking, error: bookingError } = await supabaseAdmin
    .from("bookings")
    .select("id, pickup_address, drop_address, fare, status, driver_id, cancelled_at")
    .eq("id", bookingId)
    .maybeSingle();

  if (bookingError) throw new Error(bookingError.message);
  if (!booking || booking.status !== "pending" || booking.driver_id || booking.cancelled_at) {
    return { sent: 0, failed: 0 };
  }

  // Sequential dispatch is authoritative. Never broadcast to all online drivers
  // if the offer table is absent or no active offer exists.
  const target = await getDispatchTarget(
    supabaseAdmin as unknown as SupabaseClient<DispatchDatabase>,
    bookingId,
  );
  if (target.mode !== "offer") return { sent: 0, failed: 0 };

  const { data: tokenRows, error: tokenError } = await supabaseAdmin
    .from("device_tokens")
    .select("token")
    .eq("user_id", target.driverId);
  if (tokenError) throw new Error(tokenError.message);

  const tokens = (tokenRows ?? []).map((row) => row.token);
  if (tokens.length === 0) return { sent: 0, failed: 0 };

  const result = await sendPushToTokens(tokens, {
    title: `New MiniPort ride · ₹${Number(booking.fare)}`,
    body: `${booking.pickup_address} → ${booking.drop_address} · Accept within 20 seconds.`,
    link: "/driver",
    data: { bookingId: booking.id, kind: "driver_ride_offer" },
  });

  if (result.invalidTokens.length > 0) {
    await supabaseAdmin.from("device_tokens").delete().in("token", result.invalidTokens);
  }

  return { sent: result.sent, failed: result.failed };
}

export async function alertCustomerAboutBooking(
  bookingId: string,
  title: string,
  body: string,
): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: booking } = await supabaseAdmin
    .from("bookings")
    .select("customer_id")
    .eq("id", bookingId)
    .maybeSingle();
  if (!booking?.customer_id) return;

  const { data: tokenRows } = await supabaseAdmin
    .from("device_tokens")
    .select("token")
    .eq("user_id", booking.customer_id);
  const tokens = (tokenRows ?? []).map((row) => row.token);
  if (tokens.length === 0) return;

  await sendPushToTokens(tokens, {
    title,
    body,
    link: "/orders",
    data: { bookingId, kind: "status" },
  });
}
