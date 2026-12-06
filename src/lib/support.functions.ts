import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SupportClient } from "@/lib/support-client";

/** Notify registered admin devices after an authenticated callback request is saved. */
export const notifySupportCallbackRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ callbackId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const supportAdmin = supabaseAdmin as unknown as SupportClient;
    const { data: callback, error: callbackError } = await supportAdmin
      .from("support_callback_requests")
      .select("id, requester_id")
      .eq("id", data.callbackId)
      .eq("requester_id", context.userId)
      .maybeSingle();

    if (callbackError) throw new Error(callbackError.message);
    if (!callback) throw new Error("Callback request not found");

    const { data: admins, error: adminsError } = await supabaseAdmin
      .from("user_roles")
      .select("user_id")
      .eq("role", "admin")
      .limit(100);
    if (adminsError) throw new Error(adminsError.message);

    const adminIds = [...new Set((admins ?? []).map((row) => row.user_id))];
    if (adminIds.length === 0) return { configured: false, sent: 0, failed: 0 };

    const { data: devices, error: devicesError } = await supabaseAdmin
      .from("device_tokens")
      .select("token")
      .in("user_id", adminIds);
    if (devicesError) throw new Error(devicesError.message);

    const { getServiceAccount, sendPushToTokens } = await import("@/lib/push.server");
    const configured = Boolean(getServiceAccount());
    if (!configured) return { configured: false, sent: 0, failed: 0 };

    const tokens = (devices ?? []).map((device) => device.token);
    const result = await sendPushToTokens(tokens, {
      title: "MiniPort callback requested",
      body: "A customer or driver requested a support callback. Open Support & Grievance in Admin.",
      link: "/admin",
      data: { kind: "support_callback", supportCallbackId: callback.id },
    });
    return { configured, sent: result.sent, failed: result.failed };
  });
