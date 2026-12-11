import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Phone, Send, RefreshCw, Save, Headphones } from "lucide-react";
import { supportSupabase } from "@/lib/support-client";
import { supabase } from "@/integrations/supabase/client";
import { isBackendFeatureMissing } from "@/lib/backend-availability";
import { toastError } from "@/lib/errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

type ContactDraft = {
  customer_support_name: string;
  customer_support_email: string;
  customer_support_phone: string;
  grievance_officer_name: string;
  grievance_officer_designation: string;
  grievance_officer_email: string;
  grievance_officer_phone: string;
  is_published: boolean;
};
type Conversation = {
  id: string;
  user_id: string;
  user_role: string;
  subject: string;
  status: string;
  last_message_at: string;
};
type SupportMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_role: string;
  body: string;
  created_at: string;
};
const emptyContact: ContactDraft = {
  customer_support_name: "",
  customer_support_email: "",
  customer_support_phone: "",
  grievance_officer_name: "",
  grievance_officer_designation: "",
  grievance_officer_email: "",
  grievance_officer_phone: "",
  is_published: false,
};
const statusLabel: Record<string, string> = {
  new: "New",
  in_progress: "In progress",
  called_back: "Called back",
  resolved: "Resolved",
};

// Do not keep retrying while the support inbox is not installed.
const retryUnlessMissing = (count: number, error: unknown) =>
  !isBackendFeatureMissing(error) && count < 2;

export function SupportGrievanceTab() {
  const qc = useQueryClient();
  const [contact, setContact] = useState<ContactDraft>(emptyContact);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const contacts = useQuery({
    queryKey: ["admin-support-contact"],
    queryFn: async () => {
      const { data, error } = await supportSupabase
        .from("support_contact_settings")
        .select("*")
        .eq("id", true)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    retry: retryUnlessMissing,
  });
  useEffect(() => {
    if (contacts.data)
      setContact({
        customer_support_name: contacts.data.customer_support_name ?? "",
        customer_support_email: contacts.data.customer_support_email ?? "",
        customer_support_phone: contacts.data.customer_support_phone ?? "",
        grievance_officer_name: contacts.data.grievance_officer_name ?? "",
        grievance_officer_designation: contacts.data.grievance_officer_designation ?? "",
        grievance_officer_email: contacts.data.grievance_officer_email ?? "",
        grievance_officer_phone: contacts.data.grievance_officer_phone ?? "",
        is_published: contacts.data.is_published,
      });
  }, [contacts.data]);
  const conversations = useQuery({
    queryKey: ["admin-support-conversations"],
    queryFn: async () => {
      const { data, error } = await supportSupabase
        .from("support_conversations")
        .select("id,user_id,user_role,subject,status,last_message_at")
        .order("last_message_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as Conversation[];
    },
    retry: retryUnlessMissing,
  });
  const callbacks = useQuery({
    queryKey: ["admin-support-callbacks"],
    queryFn: async () => {
      const { data, error } = await supportSupabase
        .from("support_callback_requests")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data ?? [];
    },
    retry: retryUnlessMissing,
  });
  // The inbox stores account ids only; look up each person's name and account mobile.
  const personIds = useMemo(
    () =>
      [
        ...new Set([
          ...(conversations.data ?? []).map((c) => c.user_id),
          ...(callbacks.data ?? []).map((c) => c.requester_id),
        ]),
      ].sort(),
    [conversations.data, callbacks.data],
  );
  const people = useQuery({
    queryKey: ["admin-support-people", personIds],
    enabled: personIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id,name,phone")
        .in("id", personIds);
      if (error) throw error;
      return new Map((data ?? []).map((p) => [p.id, { name: p.name, phone: p.phone }]));
    },
  });
  const personName = (id: string) => people.data?.get(id)?.name?.trim() || "Name not on file";
  const personPhone = (id: string) => people.data?.get(id)?.phone?.trim() || "";
  const unavailable =
    (conversations.isError && isBackendFeatureMissing(conversations.error)) ||
    (callbacks.isError && isBackendFeatureMissing(callbacks.error)) ||
    (contacts.isError && isBackendFeatureMissing(contacts.error));
  const loadFailed =
    !unavailable && (conversations.isError || callbacks.isError || contacts.isError);
  const messages = useQuery({
    queryKey: ["admin-support-messages", selectedId],
    enabled: !!selectedId,
    queryFn: async () => {
      const { data, error } = await supportSupabase
        .from("support_messages")
        .select("*")
        .eq("conversation_id", selectedId!)
        .order("created_at");
      if (error) throw error;
      return (data ?? []) as SupportMessage[];
    },
  });
  useEffect(() => {
    const channel = supportSupabase
      .channel("admin-human-support-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "support_conversations" },
        () => void qc.invalidateQueries({ queryKey: ["admin-support-conversations"] }),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "support_messages" }, () => {
        void qc.invalidateQueries({ queryKey: ["admin-support-conversations"] });
        void qc.invalidateQueries({ queryKey: ["admin-support-messages"] });
      })
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "support_callback_requests" },
        () => void qc.invalidateQueries({ queryKey: ["admin-support-callbacks"] }),
      )
      .subscribe();
    return () => {
      void supportSupabase.removeChannel(channel);
    };
  }, [qc]);
  const saveContact = async () => {
    setBusy(true);
    const { data: auth } = await supportSupabase.auth.getUser();
    if (!auth.user) {
      toast.error("Admin session expired");
      setBusy(false);
      return;
    }
    const payload = { ...contact, updated_by: auth.user.id, updated_at: new Date().toISOString() };
    const { error } = await supportSupabase
      .from("support_contact_settings")
      .upsert({ id: true, ...payload }, { onConflict: "id" });
    setBusy(false);
    if (error) {
      toastError(error, "Could not save. Please try again.");
      return;
    }
    toast.success("Support and grievance contacts saved");
    await qc.invalidateQueries({ queryKey: ["admin-support-contact"] });
  };
  const sendReply = async () => {
    const body = reply.trim();
    if (!body || !selectedId || busy) return;
    setBusy(true);
    const { data: auth } = await supportSupabase.auth.getUser();
    if (!auth.user) {
      toast.error("Admin session expired");
      setBusy(false);
      return;
    }
    const { error } = await supportSupabase.from("support_messages").insert({
      conversation_id: selectedId,
      sender_id: auth.user.id,
      sender_role: "admin",
      body,
    });
    setBusy(false);
    if (error) {
      toastError(error, "Could not save. Please try again.");
      return;
    }
    setReply("");
    await qc.invalidateQueries({ queryKey: ["admin-support-messages", selectedId] });
  };
  const updateStatus = async (id: string, status: string) => {
    const { error } = await supportSupabase
      .from("support_conversations")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) {
      toastError(error, "Could not save. Please try again.");
      return;
    }
    await qc.invalidateQueries({ queryKey: ["admin-support-conversations"] });
  };
  const updateCallback = async (id: string, status: string) => {
    const { error } = await supportSupabase
      .from("support_callback_requests")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) {
      toastError(error, "Could not save. Please try again.");
      return;
    }
    await qc.invalidateQueries({ queryKey: ["admin-support-callbacks"] });
  };
  const active = conversations.data?.find((c) => c.id === selectedId);
  return (
    <div className="space-y-5">
      {unavailable && (
        <p role="status" className="rounded-lg border border-border bg-muted/40 p-4 text-sm">
          The support inbox is not switched on yet. Customer messages and callback requests cannot
          be received, and contact details cannot be saved for now.
        </p>
      )}
      {loadFailed && (
        <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-4">
          <p className="text-sm font-medium text-destructive">
            Support messages could not be loaded.
          </p>
          <Button
            size="sm"
            variant="outline"
            className="mt-2"
            onClick={() => {
              void contacts.refetch();
              void conversations.refetch();
              void callbacks.refetch();
            }}
          >
            <RefreshCw className="mr-1 h-3.5 w-3.5" />
            Try again
          </Button>
        </div>
      )}
      <section className="surface-card space-y-4 p-4">
        <div>
          <h3 className="font-display text-xl text-secondary">
            Official support & grievance contacts
          </h3>
          <p className="text-sm text-muted-foreground">
            Only publish details after the owner verifies the names, email addresses and phone
            numbers.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              ["customer_support_name", "Customer support person name"],
              ["customer_support_email", "Customer support email"],
              ["customer_support_phone", "Customer support phone"],
              ["grievance_officer_name", "Grievance officer name"],
              ["grievance_officer_designation", "Grievance officer designation"],
              ["grievance_officer_email", "Grievance officer email"],
              ["grievance_officer_phone", "Grievance officer phone"],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="space-y-1">
              <Label>{label}</Label>
              <Input
                value={contact[key]}
                onChange={(e) => setContact((v) => ({ ...v, [key]: e.target.value }))}
                disabled={unavailable}
                maxLength={key.includes("email") ? 254 : 120}
              />
            </div>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={contact.is_published}
            onChange={(e) => setContact((v) => ({ ...v, is_published: e.target.checked }))}
          />{" "}
          Publish these details for customers and drivers
        </label>
        <Button onClick={() => void saveContact()} disabled={busy || unavailable}>
          <Save className="mr-2 h-4 w-4" />
          Save contacts
        </Button>
      </section>
      <section className="surface-card space-y-3 p-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-xl text-secondary">Human support inbox</h3>
            <p className="text-sm text-muted-foreground">
              Customer and driver messages appear here. Replies are saved to the conversation.
            </p>
          </div>
          <Button size="sm" variant="outline" onClick={() => void conversations.refetch()}>
            <RefreshCw className="mr-1 h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
        <div className="grid gap-3 lg:grid-cols-[minmax(220px,0.8fr)_minmax(0,1.2fr)]">
          <div className="max-h-[420px] space-y-2 overflow-y-auto">
            {(conversations.data ?? []).map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedId(c.id)}
                className={`w-full rounded-lg border p-3 text-left ${selectedId === c.id ? "border-primary bg-primary/5" : "border-border"}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">
                    {c.user_role === "driver" ? "Driver" : "Customer"} · {c.subject}
                  </span>
                  <Badge>{statusLabel[c.status] ?? c.status}</Badge>
                </div>
                <p className="mt-1 truncate text-sm">{personName(c.user_id)}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {personPhone(c.user_id) || "Mobile not on file"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {new Date(c.last_message_at).toLocaleString("en-IN")}
                </p>
              </button>
            ))}
            {!conversations.data?.length && (
              <p className="text-sm text-muted-foreground">No human support conversations yet.</p>
            )}
          </div>
          <div className="min-h-64 rounded-lg border p-3">
            {active ? (
              <>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">
                      {active.user_role === "driver" ? "Driver" : "Customer"} conversation
                    </p>
                    <p className="text-sm">{personName(active.user_id)}</p>
                    {personPhone(active.user_id) ? (
                      <a
                        className="text-sm text-primary underline"
                        href={`tel:${personPhone(active.user_id)}`}
                      >
                        {personPhone(active.user_id)}
                      </a>
                    ) : (
                      <p className="text-xs text-muted-foreground">Mobile not on file</p>
                    )}
                  </div>
                  <select
                    className="rounded-md border bg-background p-2 text-sm"
                    value={active.status}
                    onChange={(e) => void updateStatus(active.id, e.target.value)}
                  >
                    {Object.entries(statusLabel).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="max-h-64 space-y-2 overflow-y-auto">
                  {(messages.data ?? []).map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-lg p-2 text-sm ${m.sender_role === "admin" ? "ml-6 bg-primary/10" : "mr-6 bg-muted"}`}
                    >
                      <p className="mb-1 text-[10px] uppercase text-muted-foreground">
                        {m.sender_role} · {new Date(m.created_at).toLocaleString("en-IN")}
                      </p>
                      {m.body}
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex gap-2">
                  <Textarea
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder="Reply to customer or driver…"
                    maxLength={2000}
                  />
                  <Button onClick={() => void sendReply()} disabled={busy || !reply.trim()}>
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </>
            ) : (
              <div className="grid min-h-56 place-items-center text-sm text-muted-foreground">
                <Headphones className="mb-2 h-6 w-6" />
                Select a conversation to reply
              </div>
            )}
          </div>
        </div>
      </section>
      <section className="surface-card space-y-3 p-4">
        <h3 className="font-display text-xl text-secondary">Callback requests</h3>
        {(callbacks.data ?? []).map((c) => (
          <div
            key={c.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
          >
            <div>
              <p className="font-medium">
                Call back on {c.phone_number} · {statusLabel[c.status] ?? c.status}
              </p>
              <p className="text-sm">{c.issue_summary}</p>
              <p className="text-xs text-muted-foreground">
                Requested by {personName(c.requester_id)} · account mobile{" "}
                {personPhone(c.requester_id) || "not on file"}
              </p>
              <p className="text-xs text-muted-foreground">
                {new Date(c.created_at).toLocaleString("en-IN")}
              </p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" asChild>
                <a href={`tel:${c.phone_number}`}>
                  <Phone className="mr-1 h-3.5 w-3.5" />
                  Call
                </a>
              </Button>
              <select
                className="rounded-md border bg-background p-2 text-sm"
                value={c.status}
                onChange={(e) => void updateCallback(c.id, e.target.value)}
              >
                {Object.entries(statusLabel).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ))}
        {!callbacks.data?.length && (
          <p className="text-sm text-muted-foreground">No callback requests yet.</p>
        )}
      </section>
    </div>
  );
}
