import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Headphones, Phone, Send, Loader2 } from "lucide-react";
import { supportSupabase } from "@/lib/support-client";
import { useAuth } from "@/hooks/useAuth";
import { normalizeIndianMobile } from "@/lib/validation";
import { notifySupportCallbackRequest } from "@/lib/support.functions";
import { isBackendFeatureMissing } from "@/lib/backend-availability";
import { toastError } from "@/lib/errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type SupportMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_role: string;
  body: string;
  created_at: string;
};
type Contact = {
  customer_support_name: string | null;
  customer_support_email: string | null;
  customer_support_phone: string | null;
  grievance_officer_name: string | null;
  grievance_officer_designation: string | null;
  grievance_officer_email: string | null;
  grievance_officer_phone: string | null;
};

export function HumanSupportPanel({ role }: { role: "customer" | "driver" }) {
  const { user, profile } = useAuth();
  const qc = useQueryClient();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [issue, setIssue] = useState("");
  const [busy, setBusy] = useState(false);
  // The account loads after this panel mounts; fill the callback number once it arrives.
  useEffect(() => {
    if (profile?.phone) setPhone((current) => current || profile.phone);
  }, [profile?.phone]);
  const contact = useQuery({
    queryKey: ["published-support-contact"],
    queryFn: async () => {
      const { data, error } = await supportSupabase
        .from("support_contact_settings")
        .select(
          "customer_support_name,customer_support_email,customer_support_phone,grievance_officer_name,grievance_officer_designation,grievance_officer_email,grievance_officer_phone",
        )
        .eq("id", true)
        .maybeSingle();
      if (error && isBackendFeatureMissing(error)) return null;
      if (error) throw error;
      return data as Contact | null;
    },
  });
  const existing = useQuery({
    queryKey: ["my-human-support-conversation", user?.id, role],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supportSupabase
        .from("support_conversations")
        .select("id,status")
        .eq("user_id", user!.id)
        .eq("user_role", role)
        .neq("status", "resolved")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    // Do not keep retrying while the support inbox is not installed.
    retry: (count, error) => !isBackendFeatureMissing(error) && count < 2,
  });
  // The support inbox waits for a reviewed migration; say so instead of failing on send.
  const unavailable = existing.isError && isBackendFeatureMissing(existing.error);
  useEffect(() => {
    if (existing.data?.id) setConversationId(existing.data.id);
  }, [existing.data]);
  const messages = useQuery({
    queryKey: ["my-human-support-messages", conversationId],
    enabled: !!conversationId,
    queryFn: async () => {
      const { data, error } = await supportSupabase
        .from("support_messages")
        .select("*")
        .eq("conversation_id", conversationId!)
        .order("created_at");
      if (error) throw error;
      return (data ?? []) as SupportMessage[];
    },
  });
  useEffect(() => {
    if (!conversationId) return;
    const channel = supportSupabase
      .channel("human-support-user-" + conversationId)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "support_messages",
          filter: "conversation_id=eq." + conversationId,
        },
        () =>
          void qc.invalidateQueries({ queryKey: ["my-human-support-messages", conversationId] }),
      )
      .subscribe();
    return () => {
      void supportSupabase.removeChannel(channel);
    };
  }, [conversationId, qc]);
  const getConversation = async () => {
    if (conversationId) return conversationId;
    if (!user) throw new Error("Please sign in again");
    const { data, error } = await supportSupabase
      .from("support_conversations")
      .insert({ user_id: user.id, user_role: role, subject: "Support request", status: "new" })
      .select("id")
      .single();
    if (error) throw error;
    setConversationId(data.id);
    await qc.invalidateQueries({ queryKey: ["my-human-support-conversation", user.id, role] });
    return data.id;
  };
  const sendMessage = async () => {
    const body = message.trim();
    if (!body || !user || busy) return;
    setBusy(true);
    try {
      const id = await getConversation();
      const { error } = await supportSupabase
        .from("support_messages")
        .insert({ conversation_id: id, sender_id: user.id, sender_role: role, body });
      if (error) throw error;
      setMessage("");
      await qc.invalidateQueries({ queryKey: ["my-human-support-messages", id] });
    } catch (e) {
      toastError(e, "Could not send your message. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  const requestCallback = async () => {
    if (!user || !phone.trim() || !issue.trim() || busy) return;
    const normalizedPhone = normalizeIndianMobile(phone);
    if (!normalizedPhone) {
      toast.error("Enter a valid 10-digit Indian mobile number");
      return;
    }
    setBusy(true);
    try {
      const id = await getConversation();
      const { data: callback, error } = await supportSupabase
        .from("support_callback_requests")
        .insert({
          conversation_id: id,
          requester_id: user.id,
          phone_number: normalizedPhone,
          issue_summary: issue.trim(),
          status: "new",
        })
        .select("id")
        .single();
      if (error) throw error;
      setIssue("");
      try {
        const notification = await notifySupportCallbackRequest({
          data: { callbackId: callback.id },
        });
        if (notification.configured && notification.sent > 0) {
          toast.success("Callback request submitted. MiniPort support has been notified.");
        } else {
          toast.success(
            "Callback request saved. The support team can see it in the Admin inbox; push delivery is not confirmed.",
          );
        }
      } catch {
        toast.success(
          "Callback request saved. The support team can see it in the Admin inbox; notification delivery could not be confirmed.",
        );
      }
      await qc.invalidateQueries({ queryKey: ["my-human-support-conversation", user.id, role] });
    } catch (e) {
      toastError(e, "Could not request a callback. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="surface-card space-y-4 p-5">
      <div className="flex items-center gap-2">
        <Headphones className="h-5 w-5 text-primary" />
        <div>
          <h3 className="font-display text-xl text-secondary">Talk to a human support person</h3>
          <p className="text-xs text-muted-foreground">
            This is a separate, persistent conversation with the MiniPort support team.
          </p>
        </div>
      </div>
      {contact.data && (
        <div className="grid gap-3 rounded-lg border p-3 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase text-muted-foreground">
              Customer support
            </p>
            <p className="font-medium">
              {contact.data.customer_support_name || "Contact details not published"}
            </p>
            {contact.data.customer_support_email && (
              <a
                className="text-sm text-primary underline"
                href={`mailto:${contact.data.customer_support_email}`}
              >
                {contact.data.customer_support_email}
              </a>
            )}
            {contact.data.customer_support_phone && (
              <a
                className="block text-sm text-primary underline"
                href={`tel:${contact.data.customer_support_phone}`}
              >
                {contact.data.customer_support_phone}
              </a>
            )}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase text-muted-foreground">
              Grievance officer
            </p>
            <p className="font-medium">
              {contact.data.grievance_officer_name || "Contact details not published"}
            </p>
            {contact.data.grievance_officer_designation && (
              <p className="text-sm">{contact.data.grievance_officer_designation}</p>
            )}
            {contact.data.grievance_officer_email && (
              <a
                className="text-sm text-primary underline"
                href={`mailto:${contact.data.grievance_officer_email}`}
              >
                {contact.data.grievance_officer_email}
              </a>
            )}
            {contact.data.grievance_officer_phone && (
              <a
                className="block text-sm text-primary underline"
                href={`tel:${contact.data.grievance_officer_phone}`}
              >
                {contact.data.grievance_officer_phone}
              </a>
            )}
          </div>
        </div>
      )}
      {unavailable && (
        <p role="status" className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
          Human support messages and callback requests are not switched on yet. Nothing you type
          here can be sent for now.
        </p>
      )}
      <div className="max-h-64 space-y-2 overflow-y-auto rounded-lg border p-3">
        {(messages.data ?? []).map((m) => (
          <div
            key={m.id}
            className={`max-w-[90%] rounded-lg p-2 text-sm ${m.sender_role === "admin" ? "bg-muted" : "ml-auto bg-primary/10"}`}
          >
            <p className="mb-1 text-[10px] uppercase text-muted-foreground">
              {m.sender_role === "admin" ? "MiniPort support" : "You"} ·{" "}
              {new Date(m.created_at).toLocaleString("en-IN")}
            </p>
            {m.body}
          </div>
        ))}
        {!messages.data?.length && (
          <p className="text-sm text-muted-foreground">
            No human-support messages yet. Send a message to open a support conversation.
          </p>
        )}
      </div>
      <div className="flex gap-2">
        <Input
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Write a message to support…"
          maxLength={2000}
        />
        <Button
          onClick={() => void sendMessage()}
          disabled={busy || unavailable || !message.trim()}
        >
          <Send className="h-4 w-4" />
        </Button>
      </div>
      <div className="space-y-2 rounded-lg border p-3">
        <div className="flex items-center gap-2 font-medium">
          <Phone className="h-4 w-4" />
          Request a phone callback
        </div>
        <Input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Your callback phone number"
          maxLength={30}
        />
        <Textarea
          value={issue}
          onChange={(e) => setIssue(e.target.value)}
          placeholder="Briefly describe why you need a callback…"
          maxLength={1000}
        />
        <Button
          variant="outline"
          onClick={() => void requestCallback()}
          disabled={busy || unavailable || !phone.trim() || !issue.trim()}
        >
          {busy ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Phone className="mr-2 h-4 w-4" />
          )}
          Request callback
        </Button>
        <p className="text-xs text-muted-foreground">
          A callback request is saved in the admin inbox. It does not place a call automatically.
        </p>
      </div>
    </section>
  );
}
