import { toast } from "sonner";

/**
 * Turns a failed request into a short message a person can act on. Known
 * database and network failures map to plain text; messages we wrote ourselves
 * (short, no SQL wording) pass through.
 */
export function friendlyError(
  err: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === "object" && err && "message" in err
        ? String((err as { message: unknown }).message)
        : typeof err === "string"
          ? err
          : "";
  const code =
    typeof err === "object" && err && "code" in err ? String((err as { code: unknown }).code) : "";
  const m = raw.toLowerCase();
  if (!raw) return fallback;
  if (m.includes("failed to fetch") || m.includes("network") || m.includes("timeout"))
    return "You seem to be offline. Check your connection and try again.";
  if (code === "42501" || m.includes("permission denied") || m.includes("row-level security"))
    return "You don't have access to do that.";
  if (code === "23505" || m.includes("duplicate key")) return "That already exists.";
  if (code === "23514" || m.includes("violates check constraint"))
    return "Some details aren't valid. Please check and try again.";
  if (code === "PGRST116" || m.includes("jwt") || m.includes("not authenticated"))
    return "Your session ended. Please sign in again.";
  if (/(relation|column|function|schema cache|syntax|pgrst|sql)/.test(m) || raw.length > 160)
    return fallback;
  return raw;
}

export function toastError(err: unknown, fallback?: string): void {
  toast.error(friendlyError(err, fallback));
}
