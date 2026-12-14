import { z } from "zod";
import { sanitizeDriverNotes } from "@/lib/driver-notes";
import { normalizeIndianMobile, personNameSchema } from "@/lib/validation";

export const BOOKING_ADDRESS_MAX = 200;
export const BOOKING_NOTES_MAX = 500;

const point = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

/** Accept common visual formatting without relaxing the stored phone limit. */
export function normalizeContactPhone(value: string): string {
  return value.replace(/[\s()-]/g, "");
}

/** Sender/receiver name, checked with the same rule as every other name field. */
const contactNameSchema = z
  .string()
  .trim()
  .max(80)
  .transform((value, ctx) => {
    if (!value) return value;
    const result = personNameSchema.safeParse(value);
    if (!result.success) {
      ctx.addIssue({
        code: "custom",
        message: result.error.issues[0]?.message ?? "Enter a valid name",
      });
      return z.NEVER;
    }
    return result.data;
  });

/** Sender/receiver mobile, normalised to the same 10-digit form used everywhere. */
const contactPhoneSchema = z.string().transform((value, ctx) => {
  const cleaned = normalizeContactPhone(value).trim();
  if (!cleaned) return "";
  const mobile = normalizeIndianMobile(cleaned);
  if (!mobile) {
    ctx.addIssue({ code: "custom", message: "Enter a valid 10-digit Indian mobile number" });
    return z.NEVER;
  }
  return mobile;
});

export const bookingPlaceSchema = point.extend({
  address: z.string().trim().min(3).max(BOOKING_ADDRESS_MAX),
  placeId: z.string().trim().max(300).nullish(),
  contactName: contactNameSchema.nullish(),
  contactPhone: contactPhoneSchema.nullish(),
});

export function bookingAddressError(
  places: Array<{ label: string; address: string }>,
): string | null {
  const invalid = places.find(
    ({ address }) => address.trim().length < 3 || address.trim().length > BOOKING_ADDRESS_MAX,
  );
  return invalid
    ? `${invalid.label} address must be between 3 and ${BOOKING_ADDRESS_MAX} characters. Choose a shorter address.`
    : null;
}

/** Stops and contacts are stored in booking_stops; notes retain only instructions and GST billing. */
export function customerBookingNotes(
  notes: string,
  gstin: { gstin: string; business_name: string } | null,
): string | null {
  return (
    [
      sanitizeDriverNotes(notes).trim(),
      gstin && `Billed to GSTIN ${gstin.gstin} (${gstin.business_name})`,
    ]
      .filter(Boolean)
      .join(" · ") || null
  );
}

/** All shortcut booking paths must collect a real sender mobile before submission. */
export function pickupContactError(pickup: { contactPhone?: string | null }): string | null {
  return pickup.contactPhone && normalizeIndianMobile(pickup.contactPhone)
    ? null
    : "Enter the pickup contact's valid 10-digit mobile number";
}
