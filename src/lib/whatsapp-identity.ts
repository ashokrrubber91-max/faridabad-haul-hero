/**
 * Resolves the account mobile for an inbound WhatsApp sender.
 *
 * Accounts are stored as 10-digit Indian mobiles, so only a full +91 number
 * may be matched to one. Matching on the trailing ten digits alone would let
 * a foreign number that happens to end in the same digits act as that
 * customer, driver or admin.
 */
export function indianMobileFromWhatsApp(waAddress: string): string | null {
  const raw = waAddress
    .replace(/^whatsapp:/i, "")
    .replace(/[\s()-]/g, "")
    .trim();
  const match = /^\+91([6-9][0-9]{9})$/.exec(raw);
  return match?.[1] ?? null;
}
