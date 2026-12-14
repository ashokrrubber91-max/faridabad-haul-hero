import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { PickupSmsClient } from "@/lib/pickup-sms-client";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Public read for a shared trip link. The token is resolved on the server so the
 * lookup is never callable by anonymous visitors directly, and the database
 * function returns only safe fields — no phone numbers, codes or fare details.
 */
export const getSharedTrip = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ token: z.string().min(16).max(128) }).parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: view, error } = await supabaseAdmin.rpc("shared_trip_view", {
      _token: data.token,
    });
    if (error) throw new Error(error.message);
    return (view ?? { ok: false, reason: "not_found" }) as SharedTrip;
  });

export type SharedTrip =
  | { ok: false; reason: "not_found" | "revoked" | "expired" }
  | {
      ok: true;
      status: string;
      pickup_address: string;
      drop_address: string;
      pickup: { lat: number | null; lng: number | null };
      drop: { lat: number | null; lng: number | null };
      distance_km: number | string;
      vehicle_label: string | null;
      driver_first_name: string | null;
      vehicle_number: string | null;
      driver_location: { lat: number; lng: number; updated_at: string } | null;
      created_at: string;
      expires_at: string;
    };

/**
 * Send the pickup contact a booking confirmation and a private, expiring live-trip link.
 * The customer identity is verified server-side; recipient phone numbers and tokens
 * are never accepted from an unauthenticated caller.
 */
export const notifyPickupContact = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ bookingId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: booking, error: bookingError } = await context.supabase
      .from("bookings")
      .select("id,status,drop_address")
      .eq("id", data.bookingId)
      .eq("customer_id", context.userId)
      .maybeSingle();
    if (bookingError) throw new Error(bookingError.message);
    if (!booking) throw new Error("Booking not found or access denied");
    if (["cancelled", "expired"].includes(String(booking.status))) {
      return { status: "skipped" as const };
    }

    const { data: share, error: shareError } = await context.supabase.rpc(
      "create_booking_share_link",
      { _booking_id: data.bookingId },
    );
    if (shareError || !share?.token) {
      throw new Error(shareError?.message ?? "Could not create a secure tracking link");
    }

    const appUrl = process.env["APP_URL"]?.trim();
    if (!appUrl) return { status: "not_configured" as const, reason: "APP_URL is not configured" };
    let origin: string;
    try {
      const parsed = new URL(appUrl);
      if (parsed.protocol !== "https:") throw new Error("APP_URL must use HTTPS");
      origin = parsed.origin;
    } catch {
      return { status: "not_configured" as const, reason: "APP_URL must be a valid HTTPS URL" };
    }
    const trackingUrl = `${origin}/trip/${share.token}`;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: pickupContact, error: stopError } = await supabaseAdmin
      .from("booking_stops")
      .select("contact_name,contact_phone,address")
      .eq("booking_id", data.bookingId)
      .eq("kind", "pickup")
      .maybeSingle();
    if (stopError) throw new Error(stopError.message);
    const phone = String(pickupContact?.contact_phone ?? "").trim();
    if (!phone) return { status: "skipped" as const };

    const pickupSmsAdmin = supabaseAdmin as unknown as PickupSmsClient;
    const { data: existing, error: existingError } = await pickupSmsAdmin
      .from("sms_logs")
      .select("id,status")
      .eq("booking_id", data.bookingId)
      .eq("recipient", "pickup_contact")
      .eq("event", "booked")
      .maybeSingle();
    if (existingError) throw new Error(existingError.message);
    if (existing?.status === "sent") {
      return { status: "sent" as const, trackingUrl };
    }
    if (existing) {
      return { status: "queued" as const, trackingUrl };
    }

    const pickupName = String(pickupContact?.contact_name ?? "").trim() || "Pickup contact";
    const message = [
      `MiniPort: Hi ${pickupName}, a delivery has been booked from your location.`,
      pickupContact?.address ? `Pickup: ${pickupContact.address}.` : "",
      booking.drop_address ? `Delivery to: ${booking.drop_address}.` : "",
      `Track the driver live: ${trackingUrl}`,
      "This private link expires in 24 hours. If unexpected, please ignore this message.",
    ]
      .filter(Boolean)
      .join(" ");

    const { data: log, error: logError } = await pickupSmsAdmin
      .from("sms_logs")
      .insert({
        booking_id: data.bookingId,
        recipient: "pickup_contact",
        recipient_user_id: null,
        phone,
        event: "booked",
        body: message,
        status: "queued",
      })
      .select("id")
      .single();
    if (logError || !log) {
      throw new Error(logError?.message ?? "Could not queue pickup-contact SMS");
    }

    const { sendSms } = await import("@/lib/sms.server");
    const outcome = await sendSms(phone, message);
    const status =
      outcome.outcome === "sent"
        ? "sent"
        : outcome.outcome === "not_configured"
          ? "not_configured"
          : outcome.outcome === "retry"
            ? "queued"
            : "failed";
    const { error: updateError } = await pickupSmsAdmin
      .from("sms_logs")
      .update({
        status,
        provider_sid: outcome.outcome === "sent" ? outcome.providerSid : null,
        error: outcome.outcome === "sent" ? null : outcome.error,
        sent_at: outcome.outcome === "sent" ? new Date().toISOString() : null,
        attempts: 1,
        last_attempt_at: new Date().toISOString(),
      })
      .eq("id", log.id);
    if (updateError) throw new Error(updateError.message);

    return {
      status: status as "sent" | "not_configured" | "queued" | "failed",
      trackingUrl,
    };
  });
