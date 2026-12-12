import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const allowedPermissions = new Set([
  "dashboard.view",
  "bookings.view",
  "bookings.manage",
  "drivers.view",
  "drivers.manage",
  "customers.view",
  "customers.manage",
  "kyc.review",
  "legal.manage",
  "business.manage",
  "finance.view",
  "payouts.manage",
  "fares.manage",
  "incentives.manage",
  "coupons.manage",
  "broadcast.send",
  "support.manage",
  "sms.view",
  "disputes.manage",
  "audit.view",
  "hr.view",
  "hr.manage",
]);

function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authorization = req.headers.get("Authorization");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!authorization || !supabaseUrl || !anonKey || !serviceKey) {
    return json({ error: "Server authentication is not configured" }, 500);
  }

  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await callerClient.auth.getUser();
  const actor = authData.user;
  if (authError || !actor) return json({ error: "Sign in is required" }, 401);

  const { data: isAdmin, error: roleError } = await callerClient.rpc("has_role", {
    _user_id: actor.id,
    _role: "admin",
  });
  if (roleError || isAdmin !== true)
    return json({ error: "Only the company owner/admin can invite employees" }, 403);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid request body" }, 400);
  }

  const fullName = cleanText(body.full_name, 120);
  const email = cleanText(body.email, 254).toLowerCase();
  const jobTitle = cleanText(body.job_title, 100);
  const roleKey = cleanText(body.role_key, 20);
  const department = cleanText(body.department, 80);
  const notes = cleanText(body.notes, 200);
  const permissions = Array.isArray(body.permission_keys)
    ? body.permission_keys.filter((key): key is string => typeof key === "string")
    : [];
  const expiresAt =
    body.expires_at === null || body.expires_at === ""
      ? null
      : typeof body.expires_at === "string"
        ? body.expires_at
        : null;

  if (fullName.length < 2 || !/^[\p{L}][\p{L}\p{M} .'-]{1,119}$/u.test(fullName)) {
    return json({ error: "Enter a valid employee name using letters only" }, 400);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return json({ error: "Enter a valid work email" }, 400);
  if (jobTitle.length < 2 || department.length < 2)
    return json({ error: "Job title and department are required" }, 400);
  if (
    permissions.length < 1 ||
    permissions.length > 40 ||
    permissions.some((key) => !allowedPermissions.has(key)) ||
    new Set(permissions).size !== permissions.length
  ) {
    return json({ error: "Choose valid, non-duplicate employee permissions" }, 400);
  }
  if (
    expiresAt &&
    (!Number.isFinite(Date.parse(expiresAt)) || Date.parse(expiresAt) <= Date.now())
  ) {
    return json({ error: "Access expiry must be a future date and time" }, 400);
  }

  const adminClient = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: duplicate } = await adminClient
    .from("admin_staff_directory")
    .select("user_id,invitation_status")
    .eq("work_email", email)
    .maybeSingle();
  if (duplicate)
    return json(
      {
        error:
          "This employee already has a MiniPort invitation or directory record. Use the existing employee access screen.",
      },
      409,
    );

  const { data: workspace } = await adminClient
    .from("admin_workspace_settings")
    .select("max_active_staff")
    .eq("id", true)
    .maybeSingle();
  const { count: activeSeats } = await adminClient
    .from("admin_staff_access")
    .select("id", { count: "exact", head: true })
    .eq("active", true)
    .or("expires_at.is.null,expires_at.gt." + new Date().toISOString());
  if ((activeSeats ?? 0) >= (workspace?.max_active_staff ?? 10)) {
    return json({ error: "Maximum active employee seat limit reached" }, 409);
  }

  const { data: inviteData, error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(
    email,
    {
      data: {
        full_name: fullName,
        name: fullName,
        job_title: jobTitle,
        department,
        miniport_employee: true,
      },
    },
  );
  const invitedUser = inviteData.user;
  if (inviteError || !invitedUser) {
    return json({ error: inviteError?.message ?? "Could not send the employee invitation" }, 400);
  }

  const { error: directoryError } = await adminClient.from("admin_staff_directory").insert({
    user_id: invitedUser.id,
    full_name: fullName,
    work_email: email,
    job_title: jobTitle,
    department,
    role_key: roleKey,
    invitation_status: "invited",
    invited_by: actor.id,
  });
  if (directoryError) {
    console.error("Staff directory insert failed after invite", directoryError.message);
    return json(
      {
        error:
          "Invitation was created but employee directory setup failed. Contact support before resending.",
      },
      500,
    );
  }

  const { error: grantError } = await callerClient.rpc("grant_admin_staff_access", {
    p_user_id: invitedUser.id,
    p_permission_keys: permissions,
    p_active: true,
    p_expires_at: expiresAt,
    p_notes: notes,
  });
  if (grantError) {
    await adminClient
      .from("admin_staff_directory")
      .update({ invitation_status: "revoked" })
      .eq("user_id", invitedUser.id);
    console.error("Staff permission grant failed after invitation", grantError.message);
    return json(
      {
        error:
          "Invitation was sent, but permission assignment failed. The employee has no staff access; review the pending directory record.",
      },
      409,
    );
  }

  return json(
    {
      success: true,
      user_id: invitedUser.id,
      invitation_status: "invited",
      message: "Employee invitation sent and selected access permissions assigned.",
    },
    201,
  );
});
