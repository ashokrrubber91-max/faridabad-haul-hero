/**
 * Keeps the two sign-in doors apart: team accounts (owner/admin and active
 * employees) use the admin sign-in only, everyone else uses the customer and
 * driver sign-in only. The decision is made on the server from stored roles.
 */
export type SignInAudience = "admin" | "staff" | "blocked" | "public";

export type StaffAccessRow = { active: boolean; expires_at: string | null } | null;

/** One neutral message for every refusal, so it never says why. */
export const CUSTOMER_LOGIN_REFUSED = "This account cannot be used to sign in here.";

export function classifySignInAudience(
  roles: readonly string[],
  staffAccess: StaffAccessRow,
  now: number = Date.now(),
): SignInAudience {
  if (roles.includes("admin")) return "admin";
  if (
    staffAccess?.active === true &&
    (staffAccess.expires_at === null || new Date(staffAccess.expires_at).getTime() > now)
  ) {
    return "staff";
  }
  // Expired/revoked employees must not turn into public accounts.
  if (staffAccess) return "blocked";
  return "public";
}

/** Where the admin sign-in sends an account, or null when it must be turned away. */
export function teamDestination(audience: SignInAudience): "/admin" | "/team" | null {
  return audience === "admin" ? "/admin" : audience === "staff" ? "/team" : null;
}
