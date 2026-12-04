/**
 * Shared, client-safe input rules for every form that writes account, KYC,
 * vehicle, payout or wallet data. Server routines re-check these values; the
 * matching database rules are kept in .lovable/post-pilot/input-limits.sql.
 */
import { z } from "zod";

export const NAME_MAX = 80;
export const WALLET_MIN = 100;
export const WALLET_MAX = 100000;

/** Strips control characters and angle brackets and collapses whitespace. */
export function cleanText(value: string, max = 500): string {
  return Array.from(value, (ch) => {
    const c = ch.charCodeAt(0);
    return c < 32 || c === 127 || ch === "<" || ch === ">" ? " " : ch;
  })
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

/** Digits-only 10-digit Indian mobile, accepting +91 / 0 prefixes and spaces. */
export function normalizeIndianMobile(value: string): string | null {
  let d = value.replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

/**
 * Indian registration plate, e.g. HR51AB1234, DL1C1234 or Bharat series
 * 22BH1234AA; returns it uppercased without spaces or dashes.
 */
export function normalizeVehicleNumber(value: string): string | null {
  const v = value.toUpperCase().replace(/[\s-]/g, "");
  if (/^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}$/.test(v)) return v;
  if (/^\d{2}BH\d{4}[A-Z]{1,2}$/.test(v)) return v;
  return null;
}

export const vehicleNumberSchema = z.string().transform((v, ctx) => {
  const n = normalizeVehicleNumber(v);
  if (!n) {
    ctx.addIssue({ code: "custom", message: "Enter a valid vehicle number, e.g. HR51AB1234" });
    return z.NEVER;
  }
  return n;
});

/** GSTIN Luhn mod-36 check digit validation; format alone is not sufficient. */
export function gstinChecksumValid(value: string): boolean {
  const gstin = value.toUpperCase().replace(/\\s/g, "");
  if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)) return false;
  const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  let total = 0;
  for (let i = 0; i < 14; i += 1) {
    const charValue = alphabet.indexOf(gstin[i] ?? "");
    const product = charValue * (i % 2 === 0 ? 1 : 2);
    total += Math.floor(product / 36) + (product % 36);
  }
  const expected = alphabet[(36 - (total % 36)) % 36];
  return gstin[14] === expected;
}

export const gstinSchema = z.string().transform((value, ctx) => {
  const gstin = value.toUpperCase().replace(/\\s/g, "");
  if (!gstinChecksumValid(gstin)) {
    ctx.addIssue({ code: "custom", message: "Enter a valid GSTIN with the correct checksum" });
    return z.NEVER;
  }
  return gstin;
});

export const indianMobileSchema = z.string().transform((v, ctx) => {
  const n = normalizeIndianMobile(v);
  if (!n) {
    ctx.addIssue({ code: "custom", message: "Enter a valid 10-digit mobile number" });
    return z.NEVER;
  }
  return n;
});

export const personNameSchema = z
  .string()
  .transform((v) => v.replace(/\s+/g, " ").trim())
  .pipe(
    z
      .string()
      .min(2, "Enter at least 2 characters")
      .max(NAME_MAX, `Use ${NAME_MAX} characters or fewer`)
      .regex(/^[\p{L}\p{M} .'-]+$/u, "Use letters only"),
  );

export const ifscSchema = z
  .string()
  .transform((v) => v.trim().toUpperCase())
  .pipe(z.string().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Enter a valid IFSC code"));

export const upiSchema = z
  .string()
  .transform((v) => v.trim())
  .pipe(
    z
      .string()
      .max(60, "Enter a valid UPI ID")
      .regex(/^[A-Za-z0-9._-]{2,}@[A-Za-z][A-Za-z0-9.-]{1,}$/, "Enter a valid UPI ID"),
  );

export const accountNumberSchema = z
  .string()
  .transform((v) => v.replace(/\s/g, ""))
  .pipe(z.string().regex(/^\d{8,18}$/, "Enter a valid account number (8–18 digits)"));

/** Wallet amounts are whole rupees, at least ₹100 and at most ₹1,00,000. */
export function walletAmountError(raw: string | number, max = WALLET_MAX): string | null {
  const n = typeof raw === "number" ? raw : Number(String(raw).trim());
  if (!Number.isFinite(n) || n <= 0) return "Enter an amount greater than ₹0";
  if (!Number.isInteger(n)) return "Enter a whole rupee amount";
  if (n < WALLET_MIN) return `Minimum amount is ₹${WALLET_MIN}`;
  if (n > max) return `Maximum amount is ₹${max.toLocaleString("en-IN")}`;
  return null;
}

/** First validation message, for a toast or field hint. */
export function firstIssue(result: { success: false; error: z.ZodError }): string {
  return result.error.issues[0]?.message ?? "Check this field";
}
