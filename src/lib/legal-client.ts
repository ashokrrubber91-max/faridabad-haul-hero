import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

/**
 * Reviewed in supabase/migrations/20261206170000_legal_document_cms.sql, but
 * optional in the shared backend and absent from its generated table types.
 */
type LegalTables = {
  legal_documents: {
    Row: {
      id: string;
      slug: string;
      title: string;
      content: string;
      status: "draft" | "published";
      version: number;
      created_at: string;
      updated_at: string;
      published_at: string | null;
    };
    Insert: {
      id?: string;
      slug: string;
      title: string;
      content?: string;
      status?: "draft" | "published";
      version?: number;
      created_at?: string;
      updated_at?: string;
      published_at?: string | null;
    };
    Update: {
      slug?: string;
      title?: string;
      content?: string;
      status?: "draft" | "published";
      version?: number;
      updated_at?: string;
      published_at?: string | null;
    };
    Relationships: [];
  };
};

type LegalDatabase = Omit<Database, "public"> & {
  public: Omit<Database["public"], "Tables"> & {
    Tables: Database["public"]["Tables"] & LegalTables;
  };
};

export type LegalDocument = LegalTables["legal_documents"]["Row"];
export const legalSupabase = supabase as unknown as SupabaseClient<LegalDatabase>;
