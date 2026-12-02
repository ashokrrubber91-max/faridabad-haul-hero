import type { AnyRow } from "@/lib/rows";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Camera, Loader2, MessageCircle, Package } from "lucide-react";
import { memo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { friendlyError } from "@/lib/errors";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { STATUS_META, vehicleLabel, BOOKING_FIELDS } from "@/lib/booking";
import { cancellationSummary } from "@/lib/cancellation";
import { QuickChatModal } from "@/components/chat/QuickChatModal";

export const Route = createFileRoute("/_authenticated/driver-rides")({
  head: () => ({
    meta: [
      { title: "My Rides — MiniPort Driver" },
      {
        name: "description",
        content: "Review your MiniPort rides, delivery proof and net earnings.",
      },
      { property: "og:title", content: "My Rides — MiniPort Driver" },
      {
        property: "og:description",
        content: "View your MiniPort driver trip history and delivery records.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DriverRidesPage,
});

// Keep ride history usable if PostgREST's schema cache temporarily lags behind
// a newly-added optional booking column. The primary query still loads the full
// history; the fallback uses long-standing columns and never requests OTP fields.
const DRIVER_RIDE_FALLBACK_FIELDS =
  "id,customer_id,driver_id,pickup_address,drop_address,vehicle_type,distance_km,fare,status,notes,created_at,updated_at,payment_method,payment_status,commission_amount,driver_net_earning,cancellation_reason,pickup_lat,pickup_lng,drop_lat,drop_lng,pod_photo_url";

function errorMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return "Unknown error";
}

function DriverRidesPage() {
  const { user } = useAuth();
  const [shown, setShown] = useState(20);
  const rides = useQuery({
    queryKey: ["driver-rides", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const primary = await supabase
        .from("bookings")
        .select(BOOKING_FIELDS)
        .eq("driver_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(150);
      if (!primary.error) return primary.data ?? [];

      // A stale API schema cache can reject a select containing a recently-added
      // column even when the core ride rows are valid. Retry with stable columns.
      const fallback = await supabase
        .from("bookings")
        .select(DRIVER_RIDE_FALLBACK_FIELDS)
        .eq("driver_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(150);
      if (!fallback.error) {
        console.warn("[MiniPort] Driver ride history loaded with fallback fields", {
          primaryError: errorMessage(primary.error),
        });
        return fallback.data ?? [];
      }

      console.error("[MiniPort] Driver ride history query failed", {
        primaryError: errorMessage(primary.error),
        fallbackError: errorMessage(fallback.error),
      });
      throw new Error(
        `Ride history could not be loaded. ${errorMessage(fallback.error)} (full query: ${errorMessage(primary.error)})`,
      );
    },
    refetchOnReconnect: true,
    refetchOnWindowFocus: true,
  });
  const list = rides.data ?? [];
  const completed = list.filter((b) => b.status === "completed");
  const totalNet = completed.reduce((s, b) => s + Number(b.driver_net_earning || 0), 0);
  const visible = list.slice(0, shown);

  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-display text-3xl tracking-wide text-secondary">My rides</h1>
        <p className="text-sm text-muted-foreground">
          {completed.length} completed · ₹{totalNet.toFixed(0)} net earned
        </p>
      </header>
      {rides.isLoading ? (
        <div className="space-y-2 py-2" aria-busy="true">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : rides.isError ? (
        <div className="surface-card p-8 text-center text-sm">
          <Package className="mx-auto mb-2 h-5 w-5 text-destructive" />
          <p className="text-muted-foreground">
            We couldn&apos;t load your rides. Check your connection and try again.
          </p>
          <p className="mt-2 break-words text-xs text-muted-foreground">
            {friendlyError(rides.error)}
          </p>
          <Button size="sm" variant="outline" className="mt-3" onClick={() => rides.refetch()}>
            Retry
          </Button>
        </div>
      ) : list.length === 0 ? (
        <div className="surface-card p-8 text-center text-sm text-muted-foreground">
          <Package className="mx-auto mb-2 h-5 w-5" />
          <p className="font-medium text-secondary">No rides yet</p>
          <p className="mt-1">Go online from the Home tab to start receiving ride requests.</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {visible.map((b) => (
            <RideCard key={b.id} ride={b} />
          ))}
          {list.length > visible.length && (
            <Button variant="outline" onClick={() => setShown((n) => n + 20)}>
              Show more rides
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

const RideCard = memo(function RideCard({ ride }: { ride: AnyRow }) {
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const contact = useQuery({
    queryKey: ["driver-ride-contact", ride.id],
    enabled: ride.status === "accepted" || ride.status === "in_progress",
    queryFn: async () => {
      const { data, error } = await supabase.rpc("booking_contacts", { _booking_ids: [ride.id] });
      if (error) throw error;
      const row = (data ?? [])[0];
      return row?.name ?? "Customer";
    },
  });
  const meta = STATUS_META[ride.status] ?? { label: ride.status };
  const commission = Number(ride.commission_amount || 0);
  const net = Number(ride.driver_net_earning || 0);
  const closure = cancellationSummary(ride);

  const viewProof = async () => {
    setBusy(true);
    const { data, error } = await supabase.storage
      .from("delivery-proof")
      .createSignedUrl(ride.pod_photo_url, 300);
    setBusy(false);
    if (!error && data) setProofUrl(data.signedUrl);
  };

  return (
    <article className="surface-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">
            {new Date(ride.created_at).toLocaleString("en-IN", {
              dateStyle: "medium",
              timeStyle: "short",
            })}{" "}
            · {vehicleLabel(ride.vehicle_type)} · {ride.distance_km} km
          </p>
          <p className="truncate text-sm font-medium text-secondary">{ride.pickup_address}</p>
          <p className="flex items-center gap-1 text-sm text-muted-foreground">
            <ArrowRight className="h-3 w-3 shrink-0" />
            <span className="truncate">{ride.drop_address}</span>
          </p>
        </div>
        <Badge variant={ride.status === "cancelled" ? "destructive" : "default"}>
          {meta.label}
        </Badge>
      </div>

      {closure && (
        <div className="mt-3 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm">
          <p className="font-semibold text-destructive">{closure.title}</p>
          {closure.who && closure.who !== closure.title && (
            <p className="mt-0.5 text-xs text-muted-foreground">{closure.who}</p>
          )}
          {closure.reason && (
            <p className="mt-1 text-xs text-muted-foreground">
              <span className="font-medium text-secondary">Reason:</span> {closure.reason}
            </p>
          )}
          {closure.at && (
            <p className="mt-0.5 text-xs text-muted-foreground">Closed on {closure.at}</p>
          )}
        </div>
      )}

      {(ride.status === "accepted" || ride.status === "in_progress") && (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border bg-muted/30 p-3">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Active trip chat
            </p>
            <p className="truncate text-sm font-semibold text-secondary">
              {contact.data ?? "Customer"}
            </p>
          </div>
          <Button size="sm" onClick={() => setChatOpen(true)}>
            <MessageCircle className="mr-1.5 h-4 w-4" /> Chat
          </Button>
        </div>
      )}

      {ride.status === "completed" && (
        <div className="mt-3 rounded-md bg-muted/40 px-3 py-2 text-xs">
          <div className="flex justify-between">
            <span>Total ride fare</span>
            <span>₹{Number(ride.fare).toFixed(0)}</span>
          </div>
          <div className="flex justify-between text-destructive">
            <span>Miniport commission</span>
            <span>−₹{commission.toFixed(0)}</span>
          </div>
          <div className="mt-1 flex justify-between border-t border-border pt-1 font-semibold text-success">
            <span>Your net earning</span>
            <span>₹{net.toFixed(0)}</span>
          </div>
        </div>
      )}

      {ride.pod_photo_url && (
        <div className="mt-3">
          {proofUrl ? (
            <img
              src={proofUrl}
              alt="Proof of delivery photo"
              loading="lazy"
              className="max-h-56 rounded-md border border-border object-cover"
            />
          ) : (
            <Button size="sm" variant="outline" onClick={viewProof} disabled={busy}>
              <Camera className="h-3.5 w-3.5" /> {busy ? "Loading…" : "View proof of delivery"}
            </Button>
          )}
        </div>
      )}
      <QuickChatModal
        open={chatOpen}
        onOpenChange={setChatOpen}
        bookingId={ride.id}
        counterpartName={contact.data ?? "Customer"}
      />
    </article>
  );
});
