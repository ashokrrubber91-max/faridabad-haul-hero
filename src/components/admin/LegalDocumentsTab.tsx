import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Eye, Save, Send, Undo2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ReactMarkdown from "react-markdown";
import type { Tables } from "@/integrations/supabase/types";

type LegalDocument = Tables<"legal_documents">;

export function LegalDocumentsTab() {
  const queryClient = useQueryClient();
  const [selectedSlug, setSelectedSlug] = useState("terms");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [loadedUpdatedAt, setLoadedUpdatedAt] = useState<string | null>(null);

  const documents = useQuery({
    queryKey: ["admin-legal-documents"],
    queryFn: async () => {
      const { data, error } = await supabase.from("legal_documents").select("*").order("title");
      if (error) throw error;
      return data as LegalDocument[];
    },
  });

  const selected = useMemo(
    () => (documents.data ?? []).find((doc) => doc.slug === selectedSlug) ?? null,
    [documents.data, selectedSlug],
  );

  const loadDocument = (doc: LegalDocument) => {
    setSelectedSlug(doc.slug);
    setTitle(doc.title);
    setContent(doc.content);
    setLoadedId(doc.id);
    setLoadedUpdatedAt(doc.updated_at);
  };

  useEffect(() => {
    if (documents.data && !loadedId) {
      const initial = documents.data.find((doc) => doc.slug === selectedSlug) ?? documents.data[0];
      if (initial) {
        setSelectedSlug(initial.slug);
        setTitle(initial.title);
        setContent(initial.content);
        setLoadedId(initial.id);
        setLoadedUpdatedAt(initial.updated_at);
      }
    }
  }, [documents.data, loadedId, selectedSlug]);

  const activeDocument = selected && loadedId === selected.id ? selected : null;
  const hasUnsavedChanges =
    !!activeDocument && (title !== activeDocument.title || content !== activeDocument.content);

  const save = async (nextStatus: "draft" | "published") => {
    if (!selected) return;
    if (!title.trim() || title.trim().length > 160)
      return toast.error("Enter a title (max 160 characters).");
    if (content.trim().length < 20)
      return toast.error("Add the complete policy text before saving.");
    if (
      nextStatus === "published" &&
      /\[(OWNER|LEGAL|LAWYER|CA|MONITORED|FULL NAME|FULL ADDRESS)/i.test(content)
    ) {
      return toast.error("Remove all owner/legal placeholders before publishing.");
    }
    if (
      nextStatus === "published" &&
      !window.confirm(
        "Publish this policy? It will become visible to customers and drivers immediately.",
      )
    )
      return;

    setBusy(true);
    try {
      const { error } = await supabase
        .from("legal_documents")
        .update({
          title: title.trim(),
          content,
          status: nextStatus,
        })
        .eq("id", selected.id)
        .eq("updated_at", loadedUpdatedAt ?? selected.updated_at);
      if (error) throw error;

      const refreshed = await queryClient.fetchQuery({
        queryKey: ["admin-legal-documents"],
        queryFn: async () => {
          const { data, error: fetchError } = await supabase
            .from("legal_documents")
            .select("*")
            .order("title");
          if (fetchError) throw fetchError;
          return data as LegalDocument[];
        },
      });
      const saved = refreshed.find((doc) => doc.id === selected.id);
      if (!saved || saved.updated_at === loadedUpdatedAt) {
        throw new Error(
          "This document changed elsewhere or could not be confirmed. Reload and try again.",
        );
      }
      loadDocument(saved);
      toast.success(
        nextStatus === "published" ? "Policy published to the public legal page." : "Draft saved.",
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save legal document.");
    } finally {
      setBusy(false);
    }
  };

  const unpublish = async () => {
    if (!selected || selected.status !== "published") return;
    if (
      !window.confirm(
        "Move this policy back to draft? The public legal page will no longer display it.",
      )
    )
      return;
    setBusy(true);
    try {
      const { error } = await supabase
        .from("legal_documents")
        .update({ status: "draft" })
        .eq("id", selected.id);
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ["admin-legal-documents"] });
      const refreshed = await queryClient.fetchQuery({
        queryKey: ["admin-legal-documents"],
        queryFn: async () => {
          const { data, error: fetchError } = await supabase
            .from("legal_documents")
            .select("*")
            .order("title");
          if (fetchError) throw fetchError;
          return data as LegalDocument[];
        },
      });
      const saved = refreshed.find((doc) => doc.id === selected.id);
      if (saved) loadDocument(saved);
      toast.success("Policy moved back to draft.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not unpublish policy.");
    } finally {
      setBusy(false);
    }
  };

  if (documents.isLoading)
    return (
      <div className="flex justify-center p-8">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  if (documents.isError)
    return (
      <div className="rounded-md border p-4 text-sm">
        <p>Could not load legal documents. Apply the legal CMS database migration, then retry.</p>
        <Button className="mt-3" variant="outline" onClick={() => void documents.refetch()}>
          Retry
        </Button>
      </div>
    );

  return (
    <div className="space-y-4">
      <section className="rounded-md border bg-muted/30 p-4">
        <div className="flex items-start gap-3">
          <FileText className="mt-0.5 h-5 w-5 text-primary" />
          <div>
            <h3 className="font-semibold text-secondary">Legal document manager</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Edit drafts here. Save draft keeps changes private. Publish makes the policy available
              on its public /legal page. Publishing is blocked while owner/legal placeholders
              remain. Get Indian lawyer and CA approval before publishing.
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <section className="rounded-md border">
          <div className="border-b p-3 font-semibold">Documents</div>
          <div className="divide-y">
            {(documents.data ?? []).map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => loadDocument(doc)}
                className={`flex w-full items-center justify-between gap-2 px-3 py-3 text-left hover:bg-muted/50 ${selectedSlug === doc.slug ? "bg-muted" : ""}`}
              >
                <span className="min-w-0 text-sm font-medium">{doc.title}</span>
                <Badge variant={doc.status === "published" ? "default" : "secondary"}>
                  {doc.status === "published" ? "Live" : "Draft"}
                </Badge>
              </button>
            ))}
          </div>
        </section>

        <section className="min-w-0 space-y-3 rounded-md border p-3 sm:p-4">
          {!selected ? (
            <p className="text-sm text-muted-foreground">Select a document.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg text-secondary">{selected.title}</h3>
                  <p className="text-xs text-muted-foreground">
                    URL: /legal/{selected.slug} · Version {selected.version}
                  </p>
                </div>
                <Badge variant={selected.status === "published" ? "default" : "secondary"}>
                  {selected.status === "published" ? "Published" : "Private draft"}
                </Badge>
              </div>
              <div className="space-y-2">
                <Label htmlFor="legal-title">Document title</Label>
                <Input
                  id="legal-title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  maxLength={160}
                />
                <Label htmlFor="legal-content">Document text (Markdown supported)</Label>
                <Textarea
                  id="legal-content"
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  className="min-h-[420px] font-mono text-sm"
                />
                <p className="text-xs text-muted-foreground">
                  Last updated: {new Date(selected.updated_at).toLocaleString("en-IN")} · Public
                  version: {selected.version}
                </p>
              </div>
              <Tabs defaultValue="preview">
                <TabsList>
                  <TabsTrigger value="preview">
                    <Eye className="mr-1 h-3.5 w-3.5" />
                    Preview
                  </TabsTrigger>
                  <TabsTrigger value="instructions">Publishing checklist</TabsTrigger>
                </TabsList>
                <TabsContent
                  value="preview"
                  className="prose prose-sm mt-3 max-w-none rounded-md border p-4 dark:prose-invert"
                >
                  <ReactMarkdown>{content}</ReactMarkdown>
                </TabsContent>
                <TabsContent value="instructions" className="mt-3 rounded-md border p-4 text-sm">
                  <ul className="list-disc space-y-1 pl-5">
                    <li>Confirm legal entity name and registered address.</li>
                    <li>
                      Verify every fee, refund rule and support contact against live operations.
                    </li>
                    <li>Obtain Indian lawyer review; obtain CA review for GST/tax statements.</li>
                    <li>Remove every bracketed owner/legal placeholder.</li>
                    <li>Save draft, review preview, then publish.</li>
                  </ul>
                </TabsContent>
              </Tabs>
              <div className="flex flex-wrap gap-2 border-t pt-3">
                <Button
                  variant="outline"
                  onClick={() => void save("draft")}
                  disabled={busy || !hasUnsavedChanges}
                >
                  <Save className="mr-1 h-4 w-4" />
                  {busy ? "Saving..." : "Save draft"}
                </Button>
                <Button
                  onClick={() => void save("published")}
                  disabled={busy || (!hasUnsavedChanges && selected.status === "published")}
                >
                  <Send className="mr-1 h-4 w-4" />
                  Publish
                </Button>
                {selected.status === "published" && (
                  <Button variant="destructive" onClick={() => void unpublish()} disabled={busy}>
                    <Undo2 className="mr-1 h-4 w-4" />
                    Unpublish
                  </Button>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
