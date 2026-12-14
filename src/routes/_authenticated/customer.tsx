import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { toastError } from "@/lib/errors";
import {
  MapPin,
  ArrowRight,
  Package,
  Loader2,
  ChevronRight,
  Map as MapIcon,
  X,
  LocateFixed,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { vehicleLabel, STATUS_META, type VehicleId, BOOKING_FIELDS } from "@/lib/booking";
import { useVehicleTypes, fareFor, type VehicleType } from "@/lib/vehicles";

import { WaypointManager } from "@/components/booking/WaypointManager";
import { GstinSelect, type CustomerGstin } from "@/components/booking/GstinSelect";
import { ReviewBooking } from "@/components/booking/ReviewBooking";
import { LocationSearchOverlay, type PlacePick } from "@/components/booking/LocationSearchOverlay";
import { MapPinConfirm } from "@/components/booking/MapPinConfirm";
import { LiveTripMap } from "@/components/booking/LiveTripMap";
import { ActiveTripCard } from "@/components/booking/ActiveTripCard";
import { VoiceBookingAssistant, type VoiceRide } from "@/components/booking/VoiceBookingAssistant";
import { DriverMatchingCard } from "@/components/booking/DriverMatchingCard";
import { VehicleSelector } from "@/components/booking/VehicleSelector";

import { CheckoutExtras, type PaymentMethod } from "@/components/booking/CheckoutExtras";
import { SupportChat } from "@/components/support/SupportChat";
import { FARIDABAD_CENTER } from "@/lib/google-maps";
import { getCurrentFix, geoMessage, readPermissionState } from "@/lib/geolocation";
import { lookupAddress } from "@/lib/address-lookup";
import { pinnedAddress } from "@/lib/address";

import { WaitingChargesCard } from "@/components/booking/WaitingChargesCard";
import { canCancel, cancellationQuote } from "@/lib/cancellation";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { createTripOrder, confirmTripPayment } from "@/lib/payments.functions";
import { notifyDriversOfNewBooking } from "@/lib/push.functions";
import { openRazorpayCheckout } from "@/lib/razorpay-checkout";
import { computeRoadRoute, createBooking } from "@/lib/routing.functions";
import { notifyPickupContact } from "@/lib/share.functions";
import { MINIPORT_TEST_MODE } from "@/lib/testing";
import { repeatBookingLocation } from "@/lib/rebooking";
import { DriverNotes } from "@/components/booking/DriverNotes";
import { PartLoadOption } from "@/components/booking/PartLoadOption";
import { useWalletBalances } from "@/hooks/useWalletBalances";
import { bookingDiscount, coinsToRedeem } from "@/lib/booking-discounts";
import { type NoteAttachment } from "@/lib/driver-notes";
import {
  BOOKING_NOTES_MAX,
  bookingAddressError,
  customerBookingNotes,
  pickupContactError,
} from "@/lib/booking-input";

const ONLINE_METHODS: PaymentMethod[] = ["upi", "card", "netbanking"];

export const Route = createFileRoute("/_authenticated/customer")({
  validateSearch: (search: Record<string, unknown>): { again?: string } => ({
    again: typeof search.again === "string" ? search.again : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Book a truck — MiniPort" },
      {
        name: "description",
        content: "Book a MiniPort mini-truck in Faridabad with pickup, vehicle and fare details.",
      },
      { property: "og:title", content: "Book a truck — MiniPort" },
      {
        property: "og:description",
        content: "Book your MiniPort pickup and delivery in Faridabad.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CustomerPage,
});

type Stage = { type: "search" | "confirm"; mode: "pickup" | "drop" } | null;

function CustomerPage() {
  const { user, role, roles, activeMode, loading, profile } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { again } = Route.useSearch();
  const [vehicle, setVehicle] = useState<VehicleId>("tata_ace");
  // Vehicles, their fares and their free loading time are managed by the team.
  const catalogue = useVehicleTypes(true);
  const [pickup, setPickup] = useState<PlacePick | null>(null);
  const [drop, setDrop] = useState<PlacePick | null>(null);
  const [notes, setNotes] = useState("");
  const [attachments, setAttachments] = useState<NoteAttachment[]>([]);
  const attachmentRef = useRef(attachments);
  attachmentRef.current = attachments;
  useEffect(
    () => () => {
      attachmentRef.current.forEach((attachment) => URL.revokeObjectURL(attachment.url));
    },
    [],
  );
  const [stage, setStage] = useState<Stage>(null);
  const [pending, setPending] = useState<PlacePick | null>(null);
  const [locatingMode, setLocatingMode] = useState<"pickup" | "drop" | null>(null);

  const [promo, setPromo] = useState<{ code: string; discount: number } | null>(null);
  const [coins, setCoins] = useState(0);
  const [method, setMethod] = useState<PaymentMethod>("cod");
  const [walletEnabled, setWalletEnabled] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<{
    id: string;
    addr: string;
    status: string;
    fare: number;
    since: string;
  } | null>(null);
  const [cancelReason, setCancelReason] = useState("Driver taking too long");
  const [cancelNote, setCancelNote] = useState("");
  const [stops, setStops] = useState<PlacePick[]>([]);
  const [stopStage, setStopStage] = useState<null | { type: "search" | "confirm" }>(null);
  const [pendingStop, setPendingStop] = useState<PlacePick | null>(null);
  const [step, setStep] = useState<"form" | "review">("form");
  const [reviewAfterPickup, setReviewAfterPickup] = useState(false);

  const requirePickupContact = useCallback((place: PlacePick, reviewAfter = false) => {
    if (!pickupContactError(place)) return false;
    setPending(place);
    setReviewAfterPickup(reviewAfter);
    setStage({ type: "confirm", mode: "pickup" });
    toast.info("Confirm the sender's mobile number before booking.");
    return true;
  }, []);
  const [scheduledAt, setScheduledAt] = useState("");
  const [cargoWeightKg, setCargoWeightKg] = useState("");
  const [gstinEnabled, setGstinEnabled] = useState(false);
  const [gstinId, setGstinId] = useState<string | null>(null);
  const [helperCount, setHelperCount] = useState(0);
  const [mockWhatsAppOpen, setMockWhatsAppOpen] = useState(false);
  const [mockWhatsAppBusy, setMockWhatsAppBusy] = useState(false);
  const seenTripEvents = useRef(new Map<string, string>());
  const bookAgainLoaded = useRef("");
  const [prefilling, setPrefilling] = useState(false);

  useEffect(() => {
    if (!user || !again || bookAgainLoaded.current === again) return;
    let disposed = false;
    setPrefilling(true);
    void (async () => {
      try {
        const cached = qc.getQueryData<Array<Record<string, unknown>>>(["orders", user.id]);
        const cachedRide = cached?.find((ride) => ride.id === again);
        const { data, error } = cachedRide
          ? { data: cachedRide, error: null }
          : await supabase
              .from("bookings")
              .select(
                "pickup_address,drop_address,pickup_lat,pickup_lng,drop_lat,drop_lng,vehicle_type",
              )
              .eq("id", again)
              .eq("customer_id", user.id)
              .maybeSingle();
        if (error) throw error;
        if (!data)
          throw new Error("Could not load that previous ride. Please choose locations again.");
        const [previousPickup, previousDrop] = await Promise.all([
          repeatBookingLocation({
            address: String(data.pickup_address),
            latitude: data.pickup_lat == null ? null : Number(data.pickup_lat),
            longitude: data.pickup_lng == null ? null : Number(data.pickup_lng),
          }),
          repeatBookingLocation({
            address: String(data.drop_address),
            latitude: data.drop_lat == null ? null : Number(data.drop_lat),
            longitude: data.drop_lng == null ? null : Number(data.drop_lng),
          }),
        ]);
        if (disposed) return;
        setPickup(previousPickup);
        setDrop(previousDrop);
        setVehicle(String(data.vehicle_type));
        setStops([]);
        setScheduledAt("");
        setPromo(null);
        setCoins(0);
        setHelperCount(0);
        setNotes("");
        setStep("form");
        bookAgainLoaded.current = again;
        toast.success("Previous ride details filled in. Review and book when ready.");
      } catch (error) {
        if (!disposed)
          toast.error(
            error instanceof Error ? error.message : "Could not load your previous ride.",
          );
      } finally {
        if (!disposed) setPrefilling(false);
      }
    })();
    return () => {
      disposed = true;
    };
  }, [user, again, qc]);

  // Distance always comes from the Routes API on the server — never a
  // straight-line estimate — because the fare is derived from it.
  const routePoints = useMemo(
    () =>
      pickup && drop ? [pickup, ...stops, drop].map((p) => ({ lat: p.lat, lng: p.lng })) : null,
    [pickup, drop, stops],
  );
  const routeQuote = useQuery({
    queryKey: ["route-quote", routePoints],
    enabled: !!routePoints,
    staleTime: 60_000,
    retry: 1,
    queryFn: () => {
      if (!routePoints) throw new Error("Choose pickup and drop locations");
      return computeRoadRoute({ data: { points: routePoints } });
    },
  });
  const distanceKm = routeQuote.data?.distanceKm ?? 0;
  const allVehicles = catalogue.data ?? [];
  const vehicles = useMemo(() => (catalogue.data ?? []).filter((v) => v.active), [catalogue.data]);
  const vehicleFor = (id: string): VehicleType | undefined => allVehicles.find((v) => v.id === id);
  const selectedVehicle = vehicles.find((v) => v.id === vehicle);
  const baseFare = selectedVehicle ? fareFor(selectedVehicle, distanceKm) : 0;
  // Every vehicle in the customer catalogue is a cargo/goods vehicle, so helper
  // selection must stay visible for every selectable vehicle.
  const helperEligible = !!selectedVehicle;
  const helperFee = helperEligible ? helperCount * 250 : 0;
  const extraStopFee = stops.length * 50;
  const grossFare = baseFare + helperFee + extraStopFee;

  // If the currently picked vehicle is switched off by the team, move to the
  // first one that is actually bookable instead of quoting an unavailable truck.
  useEffect(() => {
    if (vehicles.length > 0 && !vehicles.some((v) => v.id === vehicle)) {
      setVehicle(vehicles[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalogue.data]);
  const walletBalanceQuery = useWalletBalances();
  const redeemedCoins = coinsToRedeem(
    coins,
    walletBalanceQuery.data?.coins ?? 0,
    grossFare,
    promo?.discount ?? 0,
  );
  const discount = bookingDiscount(grossFare, promo?.discount ?? 0, redeemedCoins);
  const fare = Math.max(0, grossFare - discount);

  const gstins = useQuery({
    queryKey: ["customer-gstins", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("customer_gstins")
        .select("*")
        .order("is_default", { ascending: false });
      if (error) throw error;
      return (data ?? []) as CustomerGstin[];
    },
  });
  const selectedGstin = gstinEnabled
    ? ((gstins.data ?? []).find((g) => g.id === gstinId) ?? null)
    : null;

  const walletBalance = walletBalanceQuery.data?.cash ?? 0;
  const walletDeduction = walletEnabled ? Math.min(walletBalance, fare) : 0;
  const remainingPayable = Math.max(0, fare - walletDeduction);

  const bookings = useQuery({
    queryKey: ["my-bookings", user?.id],
    enabled: !!user,
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("bookings")
        .select(BOOKING_FIELDS)
        .eq("customer_id", user.id)
        .order("created_at", { ascending: false })
        // This screen only shows recent trips; full history lives on My rides.
        .limit(15);
      if (error) {
        console.error("[MiniPort] Customer booking history query failed", {
          code: error.code,
          message: error.message,
          hint: error.hint,
        });
        throw error;
      }
      return data ?? [];
    },
    staleTime: 10_000,
    refetchInterval: MINIPORT_TEST_MODE ? 3000 : 30_000,
  });

  useEffect(() => {
    if (!bookings.data) return;

    const rank: Record<string, number> = { assigned: 1, arrived: 2, completed: 3 };
    for (const booking of bookings.data as Array<Record<string, unknown>>) {
      const id = String(booking.id ?? "");
      if (!id) continue;
      const status = String(booking.status ?? "");
      const eventKey =
        status === "completed"
          ? "completed"
          : booking.loading_started_at != null
            ? "arrived"
            : status === "accepted"
              ? "assigned"
              : "";

      if (!eventKey) continue;
      const previous = seenTripEvents.current.get(id);
      if (!previous) {
        seenTripEvents.current.set(id, eventKey);
        continue;
      }
      if (rank[eventKey] <= (rank[previous] ?? 0)) continue;

      seenTripEvents.current.set(id, eventKey);
      if (eventKey === "assigned") {
        toast.success("Driver Assigned", {
          description: "A MiniPort driver has accepted your booking.",
        });
      } else if (eventKey === "arrived") {
        toast.info("Driver Arrived", {
          description: "The driver has reached the pickup and loading can begin.",
        });
      } else if (eventKey === "completed") {
        toast.success("Trip Completed", {
          description: "Your MiniPort trip has been completed successfully.",
        });
      }
    }
  }, [bookings.data]);

  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel("cust-bookings")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bookings", filter: `customer_id=eq.${user.id}` },
        () => {
          void qc.invalidateQueries({ queryKey: ["my-bookings", user.id] });
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user, qc]);

  const create = useMutation({
    mutationFn: async () => {
      if (!pickup) throw new Error("Choose pickup location");
      if (!drop) throw new Error("Choose drop location");
      const contactError = pickupContactError(pickup);
      if (contactError) {
        requirePickupContact(pickup, true);
        throw new Error(contactError);
      }
      const addressError = bookingAddressError([
        { label: "Pickup", address: pickup.address },
        ...stops.map((stop, index) => ({ label: `Stop ${index + 1}`, address: stop.address })),
        { label: "Drop", address: drop.address },
      ]);
      if (addressError) throw new Error(addressError);
      const bookingNotes = customerBookingNotes(notes, selectedGstin);
      if (bookingNotes && bookingNotes.length > BOOKING_NOTES_MAX)
        throw new Error("Notes and GST billing details must be 500 characters or fewer.");
      const selectedCapacity = Number(selectedVehicle?.weight_limit_kg ?? 0);
      if (cargoWeightKg.trim()) {
        const weight = Number(cargoWeightKg);
        if (!Number.isFinite(weight) || weight <= 0)
          throw new Error("Cargo weight must be greater than 0 kg.");
        if (selectedCapacity > 0 && weight > selectedCapacity)
          throw new Error("Cargo weight exceeds the selected vehicle capacity.");
      }
      if (notes.length > 500) throw new Error("Notes must be 500 characters or fewer.");
      if (attachments.length > 0)
        throw new Error(
          "Private attachment uploads are not available in this testing setup. Remove the drafts before booking; your text notes will still be included.",
        );
      if (distanceKm <= 0) throw new Error("Road distance is still being calculated");
      if (scheduledAt) {
        const pickupMs = new Date(scheduledAt).getTime();
        if (pickupMs < Date.now() + 31 * 60_000)
          throw new Error("Scheduled pickup must be at least 31 minutes from now.");
        if (pickupMs > Date.now() + 30 * 24 * 60 * 60_000)
          throw new Error("Advance booking is available up to 30 days ahead.");
      }
      const booking = await createBooking({
        data: {
          pickup: {
            address: pickup.address,
            lat: pickup.lat,
            lng: pickup.lng,
            placeId: pickup.placeId ?? null,
            contactName: pickup.contactName ?? null,
            contactPhone: pickup.contactPhone ?? null,
          },
          drop: {
            address: drop.address,
            lat: drop.lat,
            lng: drop.lng,
            placeId: drop.placeId ?? null,
            contactName: drop.contactName ?? null,
            contactPhone: drop.contactPhone ?? null,
          },
          stops: stops.map((s) => ({
            address: s.address,
            lat: s.lat,
            lng: s.lng,
            placeId: s.placeId ?? null,
            contactName: s.contactName ?? null,
            contactPhone: s.contactPhone ?? null,
          })),

          vehicle,
          helperCount,
          couponCode: promo?.code ?? null,
          coins: redeemedCoins,
          paymentMethod: walletEnabled && remainingPayable === 0 ? "wallet" : method,
          walletDeductedAmount: walletDeduction,
          scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
          cargoWeightKg: cargoWeightKg.trim() ? Number(cargoWeightKg) : null,
          notes: bookingNotes,
        },
      });

      // Online methods must be paid before the trip goes out to drivers.
      if (ONLINE_METHODS.includes(method) && remainingPayable > 0) {
        try {
          const order = await createTripOrder({ data: { bookingId: booking.id } });
          const result = await openRazorpayCheckout({
            keyId: order.keyId,
            orderId: order.orderId,
            amountRupees: order.amount,
            currency: order.currency,
            customerName: profile?.name,
            customerPhone: profile?.phone,
            description: `${pickup.address.slice(0, 40)} → ${drop.address.slice(0, 40)}`,
          });
          if (!result) {
            await supabase.rpc("cancel_booking", {
              _booking_id: booking.id,
              _reason: "Payment not completed",
            });
            throw new Error("Payment cancelled — the trip was not booked");
          }
          await confirmTripPayment({
            data: {
              orderId: result.razorpay_order_id,
              paymentId: result.razorpay_payment_id,
              signature: result.razorpay_signature,
            },
          });
        } catch (paymentError) {
          await supabase.rpc("cancel_booking", {
            _booking_id: booking.id,
            _reason:
              paymentError instanceof Error ? paymentError.message.slice(0, 180) : "Payment failed",
          });
          throw paymentError;
        }
      }

      // Notify the pickup contact after payment has succeeded (or COD is selected).
      // SMS failure never cancels or blocks the customer's booking.
      try {
        const recipientNotice = await notifyPickupContact({ data: { bookingId: booking.id } });
        if (recipientNotice.status === "sent") {
          toast.success("Pickup contact notified", {
            description: "The pickup contact received the booking and live-tracking link.",
          });
        } else if (recipientNotice.status === "not_configured") {
          toast.warning("Pickup-contact SMS is not configured", {
            description:
              recipientNotice.reason ?? "Set APP_URL and Twilio SMS credentials on the server.",
          });
        } else if (recipientNotice.status === "queued") {
          toast.info("Pickup contact notification queued", {
            description: "The tracking link is ready; SMS delivery will be retried.",
          });
        } else if (recipientNotice.status === "failed") {
          toast.warning("Pickup contact SMS could not be sent", {
            description: "Your booking is safe. The team can review the SMS delivery log.",
          });
        }
      } catch (noticeError) {
        console.error("[MiniPort] Pickup-contact notification failed", noticeError);
        toast.warning("Pickup contact notification could not be sent", {
          description:
            "Your booking is safe. Please contact support if the pickup contact needs the link.",
        });
      }

      // Ring every online, verified driver. Never let a push failure break booking.
      if (!scheduledAt) {
        void notifyDriversOfNewBooking({ data: { bookingId: booking.id } }).catch(() => {
          /* alerts are best-effort and never delay the ride screen */
        });
      }

      return {
        paid: ONLINE_METHODS.includes(method) && remainingPayable > 0,
        fare: Number(booking.fare),
        bookingId: booking.id,
      };
    },
    onSuccess: (result) => {
      void qc.invalidateQueries({ queryKey: ["my-bookings", user?.id] });
      void qc.invalidateQueries({ queryKey: ["orders", user?.id] });
      void qc.invalidateQueries({ queryKey: ["wallet", user?.id] });
      void navigate({ to: "/searching", search: { bookingId: result.bookingId } });
    },
    onError: (e: Error) => {
      console.error("[MiniPort] Booking submission failed", e);
      toastError(e);
      qc.invalidateQueries({ queryKey: ["my-bookings", user?.id] });
    },
  });

  const simulateWhatsAppBooking = async (source: "voice" | "image") => {
    if (!user || !MINIPORT_TEST_MODE) return;
    setMockWhatsAppBusy(true);
    try {
      const booking = await createBooking({
        data: {
          pickup: {
            address: "MiniPort Test Pickup, Sector 15, Faridabad",
            lat: 28.4089,
            lng: 77.3178,
            placeId: null,
            contactName: "WhatsApp Test Sender",
            contactPhone: "9999999999",
          },
          drop: {
            address: "MiniPort Test Drop, Sector 24, Faridabad",
            lat: 28.4295,
            lng: 77.3141,
            placeId: null,
            contactName: "WhatsApp Test Receiver",
            contactPhone: "9888888888",
          },
          stops: [],
          vehicle: "tata_ace",
          helperCount: 0,
          couponCode: null,
          coins: 0,
          paymentMethod: "cod",
          notes: `TEST WhatsApp AI ${source} booking — simulated incoming booking`,
        },
      });
      try {
        await notifyDriversOfNewBooking({ data: { bookingId: booking.id } });
      } catch {
        /* Dispatch notification is best-effort in test mode. */
      }
      await qc.invalidateQueries({ queryKey: ["my-bookings", user.id] });
      toast.success("WhatsApp AI test booking created", {
        description: `${source === "voice" ? "Voice" : "Image"} booking dispatched to the normal driver-matching flow.`,
      });
      setMockWhatsAppOpen(false);
    } catch (error) {
      console.error("[MiniPort] WhatsApp simulation booking failed", {
        userId: user?.id ?? null,
        code: (error as { code?: string })?.code ?? null,
        message: error instanceof Error ? error.message : String(error),
        details: (error as { details?: string })?.details ?? null,
        hint: (error as { hint?: string })?.hint ?? null,
      });
      toast.error(error instanceof Error ? error.message : "Could not create test booking");
    } finally {
      setMockWhatsAppBusy(false);
    }
  };

  const cancel = useMutation({
    mutationFn: async ({
      id,
      reason,
      fee,
    }: {
      id: string;
      reason: string;
      existingNotes: string | null;
      fee: number;
    }) => {
      const noteLine =
        `Cancelled by customer: ${reason}` +
        (fee > 0 ? ` · Cancellation charge ₹${fee}` : " · No charge");
      // Cancellation is applied by a server routine that checks who may cancel and when.
      const { error } = await supabase.rpc("cancel_booking", {
        _booking_id: id,
        _reason: reason.slice(0, 300),
        _note: noteLine,
      });
      if (error) throw error;
      return fee;
    },
    onSuccess: (fee) => {
      toast.success(
        fee > 0
          ? `Booking cancelled — ₹${fee} cancellation charge applied`
          : "Booking cancelled — no charge",
      );
      setCancelTarget(null);
      setCancelNote("");
      qc.invalidateQueries({ queryKey: ["wallet", user?.id] });
    },
    onError: (e: Error) => toastError(e),
  });

  const applyVoiceRide = useCallback(
    (ride: VoiceRide) => {
      setPickup(ride.pickup);
      setDrop(ride.drop);
      setStops([]);
      setVehicle(ride.vehicle);
      setCargoWeightKg(ride.weightKg ? String(ride.weightKg) : "");
      setScheduledAt("");
      // Pause voice auto-booking until the sender is confirmed. Do not silently
      // substitute the account phone for a potentially different pickup contact.
      if (requirePickupContact(ride.pickup, true)) {
        setStep("form");
        return false;
      }
      setStep("review");
      return true;
    },
    [requirePickupContact],
  );
  const { mutate: submitBooking } = create;
  const confirmVoiceRide = useCallback(() => submitBooking(), [submitBooking]);

  if (loading) return <CenterLoader />;
  if (role && role !== "customer" && role !== "admin") {
    return <Navigate to={role === "driver" ? "/driver" : "/admin"} />;
  }
  // Dual-role only: user has BOTH customer and driver roles and switched into driver mode.
  if (
    role !== "admin" &&
    roles.includes("driver") &&
    roles.includes("customer") &&
    activeMode === "driver"
  ) {
    return <Navigate to="/driver" />;
  }

  const openSearch = (mode: "pickup" | "drop") => setStage({ type: "search", mode });

  /**
   * Real device location, asked for from the plain page (never while a sheet is
   * open — mobile browsers refuse the prompt then). The pin always opens on the
   * map afterwards so the person can check and correct the exact point, and any
   * failure falls back to that same manual map instead of a dead end.
   */
  const locateFor = async (mode: "pickup" | "drop") => {
    const existing = mode === "pickup" ? pickup : drop;
    setStage(null);
    setLocatingMode(mode);
    try {
      if ((await readPermissionState()) === "denied") throw { code: "denied" as const };
      const fix = await getCurrentFix();
      const address = await lookupAddress(fix.lat, fix.lng);

      setPending({
        address: address ?? pinnedAddress(fix.lat, fix.lng),
        lat: fix.lat,
        lng: fix.lng,
        contactName: existing?.contactName,
        contactPhone: existing?.contactPhone,
      });
      setStage({ type: "confirm", mode });
      if (!address) {
        toast.warning(
          "We found your exact spot but no street address. Please adjust the pin or type the address.",
        );
      }
    } catch (err) {
      toast.error(geoMessage(err));
      // Manual fallback: the map pin selector, pre-centred on whatever we know.
      setPending(existing ?? { address: "", ...FARIDABAD_CENTER });
      setStage({ type: "confirm", mode });
    } finally {
      setLocatingMode(null);
    }
  };

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[1.1fr_1fr] [&>*]:min-w-0">
      <div className="lg:col-span-2">
        <ActiveOrdersCarousel bookings={(bookings.data ?? []) as Array<Record<string, unknown>>} />
      </div>
      {prefilling ? (
        <div
          className="lg:col-span-2 flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground"
          aria-live="polite"
        >
          <Loader2 className="h-5 w-5 animate-spin" /> Filling in your previous ride…
        </div>
      ) : step === "form" ? (
        <section className="surface-card p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl tracking-wide text-secondary">New booking</h2>
              <p className="text-sm text-muted-foreground">
                Faridabad only · transparent flat fare
              </p>
            </div>
            {MINIPORT_TEST_MODE && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setMockWhatsAppOpen(true)}
                className="shrink-0 border-amber-300 text-amber-800"
              >
                Test WhatsApp AI
              </Button>
            )}
          </div>

          <div className="mt-5 space-y-4">
            <LocationRow
              label="Pickup"
              dotClass="text-primary"
              place={pickup}
              placeholder="Search pickup location"
              onSearch={() => openSearch("pickup")}
              onPickOnMap={() => {
                setPending(pickup ?? { address: "", ...FARIDABAD_CENTER });
                setStage({ type: "confirm", mode: "pickup" });
              }}
              onUseMyLocation={() => void locateFor("pickup")}
              locating={locatingMode === "pickup"}
            />

            <WaypointManager
              stops={stops}
              onAdd={() => setStopStage({ type: "search" })}
              onRemove={(i) => setStops((prev) => prev.filter((_, idx) => idx !== i))}
              onMoveUp={(i) =>
                setStops((prev) => {
                  if (i === 0) return prev;
                  const next = [...prev];
                  [next[i - 1], next[i]] = [next[i], next[i - 1]];
                  return next;
                })
              }
              onMoveDown={(i) =>
                setStops((prev) => {
                  if (i === prev.length - 1) return prev;
                  const next = [...prev];
                  [next[i + 1], next[i]] = [next[i], next[i + 1]];
                  return next;
                })
              }
            />

            <LocationRow
              label="Drop"
              dotClass="text-success"
              place={drop}
              placeholder="Search drop location"
              onSearch={() => openSearch("drop")}
              onPickOnMap={() => {
                setPending(drop ?? { address: "", ...FARIDABAD_CENTER });
                setStage({ type: "confirm", mode: "drop" });
              }}
              onUseMyLocation={() => void locateFor("drop")}
              locating={locatingMode === "drop"}
            />

            {catalogue.isLoading ? (
              <div className="mt-2 space-y-2">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-24 animate-pulse rounded-lg bg-muted" />
                ))}
              </div>
            ) : catalogue.isError ? (
              <div className="mt-2 rounded-lg border p-4 text-center text-sm">
                <p className="text-muted-foreground">We couldn&apos;t load the vehicle list.</p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-2"
                  onClick={() => catalogue.refetch()}
                >
                  Retry
                </Button>
              </div>
            ) : vehicles.length === 0 ? (
              <p className="mt-2 rounded-lg border p-4 text-center text-sm text-muted-foreground">
                No vehicles are available for booking right now.
              </p>
            ) : (
              <VehicleSelector
                vehicles={vehicles}
                selectedId={vehicle}
                onSelect={(id) => {
                  setVehicle(id);
                  const v = vehicles.find((row) => row.id === id);
                  if (Number(v?.payload_kg ?? v?.weight_limit_kg ?? 0) <= 20) setHelperCount(0);
                }}
                helperCount={helperCount}
                onHelperCountChange={setHelperCount}
                coins={walletBalanceQuery.data?.coins ?? 0}
                maxCoins={coinsToRedeem(
                  Number.MAX_SAFE_INTEGER,
                  walletBalanceQuery.data?.coins ?? 0,
                  grossFare,
                  promo?.discount ?? 0,
                )}
                coinValue={walletBalanceQuery.data?.coins ?? 0}
                useCoins={redeemedCoins > 0}
                onUseCoinsChange={(enabled) => {
                  setCoins(
                    enabled
                      ? coinsToRedeem(
                          Number.MAX_SAFE_INTEGER,
                          walletBalanceQuery.data?.coins ?? 0,
                          grossFare,
                          promo?.discount ?? 0,
                        )
                      : 0,
                  );
                }}
              />
            )}

            <PartLoadOption
              weight={cargoWeightKg}
              onWeightChange={setCargoWeightKg}
              capacity={Number(
                selectedVehicle?.payload_kg ?? selectedVehicle?.weight_limit_kg ?? 0,
              )}
              standardFare={baseFare}
            />
            <DriverNotes
              value={notes}
              onChange={setNotes}
              attachments={attachments}
              onAttachmentsChange={setAttachments}
            />
            {attachments.length > 0 && (
              <p role="status" className="text-xs text-warning">
                Photos and recordings are draft previews only; private uploads are not yet available
                for this testing setup.
              </p>
            )}

            <GstinSelect
              enabled={gstinEnabled}
              setEnabled={setGstinEnabled}
              selectedId={gstinId}
              setSelectedId={setGstinId}
            />

            <CheckoutExtras
              fare={grossFare}
              promo={promo}
              setPromo={setPromo}
              coins={coins}
              setCoins={setCoins}
              method={method}
              setMethod={setMethod}
            />

            <div className="rounded-md bg-secondary/95 px-4 py-3 text-secondary-foreground">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs uppercase tracking-wider opacity-80">
                    {distanceKm > 0
                      ? `${distanceKm} km by road · total`
                      : routeQuote.isFetching
                        ? "Calculating road distance…"
                        : routeQuote.isError
                          ? "Road distance unavailable"
                          : "Estimated total"}
                  </p>
                  <p className="font-display text-3xl">₹ {fare || "—"}</p>
                  {selectedVehicle && distanceKm > 0 && (
                    <p className="text-xs opacity-80">
                      ₹{selectedVehicle.base_fare} base + ₹{selectedVehicle.per_km_fare}/km ×{" "}
                      {distanceKm} km = ₹{baseFare}
                      {helperFee > 0 ? ` + ₹${helperFee} helper` : ""}
                      {discount > 0 ? ` − ₹${discount} off` : ""}
                    </p>
                  )}
                  {selectedVehicle && (
                    <p className="mt-1 text-[11px] opacity-70">
                      Quote locked at booking. {selectedVehicle.free_loading_minutes} min free
                      loading + {selectedVehicle.free_unloading_minutes} min free unloading; extra
                      waiting is ₹{selectedVehicle.overtime_rate_per_min}/min and is added to the
                      final fare after delivery.
                    </p>
                  )}
                  {routeQuote.isError && (
                    <button
                      type="button"
                      onClick={() => void routeQuote.refetch()}
                      className="mt-1 text-xs underline opacity-90"
                    >
                      We couldn&apos;t measure this route. Tap to retry.
                    </button>
                  )}
                </div>
                <Button
                  onClick={() => {
                    if (pickup && !requirePickupContact(pickup, true)) setStep("review");
                  }}
                  disabled={!pickup || !drop || distanceKm <= 0 || routeQuote.isFetching}
                  className="h-11"
                >
                  Review booking
                </Button>
              </div>
            </div>
          </div>
        </section>
      ) : (
        pickup &&
        drop && (
          <ReviewBooking
            pickup={pickup}
            drop={drop}
            stops={stops}
            vehicle={vehicle}
            distanceKm={distanceKm}
            baseFare={baseFare}
            helperCount={helperCount}
            helperFee={helperFee}
            discount={discount}
            fare={fare}
            notes={notes}
            attachments={attachments}
            offers={{ fare: grossFare, promo, setPromo, coins: redeemedCoins, setCoins }}
            gstin={selectedGstin}
            scheduledAt={scheduledAt}
            onScheduledAtChange={setScheduledAt}
            cargoWeightKg={cargoWeightKg}
            onCargoWeightKgChange={setCargoWeightKg}
            maxWeightKg={Number(selectedVehicle?.weight_limit_kg ?? 0) || null}
            onBack={() => setStep("form")}
            onEditPickup={() => {
              setPending(pickup);
              setStage({ type: "confirm", mode: "pickup" });
            }}
            onEditDrop={() => {
              setPending(drop);
              setStage({ type: "confirm", mode: "drop" });
            }}
            paymentMode={method === "cod" ? "cash" : method}
            onPaymentModeChange={(next) => setMethod(next === "cash" ? "cod" : next)}
            onConfirm={() => create.mutate()}
            submitting={create.isPending}
            walletBalance={walletBalance}
            walletEnabled={walletEnabled}
            onWalletEnabledChange={setWalletEnabled}
          />
        )
      )}

      <Dialog
        open={!!cancelTarget}
        onOpenChange={(v) => {
          if (!v) {
            setCancelTarget(null);
            setCancelNote("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel this booking?</DialogTitle>
            <DialogDescription className="truncate">{cancelTarget?.addr}</DialogDescription>
          </DialogHeader>
          {cancelTarget &&
            (() => {
              const q = cancellationQuote(
                cancelTarget.status,
                cancelTarget.fare,
                cancelTarget.since,
              );
              return (
                <div
                  className={`rounded-md border p-3 text-sm ${
                    q.fee > 0
                      ? "border-destructive/40 bg-destructive/5"
                      : "border-success/40 bg-success/5"
                  }`}
                >
                  <p className={`font-semibold ${q.fee > 0 ? "text-destructive" : "text-success"}`}>
                    {q.label}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{q.detail}</p>
                  {q.fee > 0 && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      The charge is settled from your wallet and may show a negative balance (e.g.
                      −₹{q.fee}) until your next booking.
                    </p>
                  )}
                </div>
              );
            })()}
          <RadioGroup value={cancelReason} onValueChange={setCancelReason} className="space-y-2">
            {[
              "Driver taking too long",
              "Booked by mistake",
              "Changed my plan",
              "Wrong pickup or drop",
              "Other",
            ].map((r) => (
              <label
                key={r}
                className="flex cursor-pointer items-center gap-2 rounded-md border p-2 text-sm"
              >
                <RadioGroupItem value={r} /> {r}
              </label>
            ))}
          </RadioGroup>
          {cancelReason === "Other" && (
            <Textarea
              placeholder="Tell us more (optional)"
              value={cancelNote}
              onChange={(e) => setCancelNote(e.target.value)}
              rows={2}
              maxLength={200}
            />
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCancelTarget(null)}>
              Keep booking
            </Button>
            <Button
              variant="destructive"
              loading={cancel.isPending}
              disabled={cancel.isPending}
              onClick={() => {
                if (!cancelTarget) return;
                const reason =
                  cancelReason === "Other" && cancelNote.trim() ? cancelNote.trim() : cancelReason;
                const existing =
                  (bookings.data ?? []).find((x) => x.id === cancelTarget.id)?.notes ?? null;
                const { fee } = cancellationQuote(
                  cancelTarget.status,
                  cancelTarget.fare,
                  cancelTarget.since,
                );
                cancel.mutate({ id: cancelTarget.id, reason, existingNotes: existing, fee });
              }}
            >
              Confirm cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={mockWhatsAppOpen} onOpenChange={setMockWhatsAppOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>WhatsApp AI booking test</DialogTitle>
            <DialogDescription>
              Simulate an incoming WhatsApp AI voice/image booking without SMS, WhatsApp or AI APIs.
              The booking goes through the normal dispatch flow.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <Button
              type="button"
              variant="outline"
              disabled={mockWhatsAppBusy}
              onClick={() => void simulateWhatsAppBooking("voice")}
            >
              Simulate voice booking
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={mockWhatsAppBusy}
              onClick={() => void simulateWhatsAppBooking("image")}
            >
              Simulate image booking
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Test-only: no real WhatsApp message is sent.
          </p>
        </DialogContent>
      </Dialog>

      <LocationSearchOverlay
        open={stage?.type === "search"}
        onOpenChange={(v) => !v && setStage(null)}
        mode={stage?.mode ?? "pickup"}
        onUseDeviceLocation={() => void locateFor(stage?.mode ?? "pickup")}
        onSavedPick={(p) => {
          const mode = stage?.mode ?? "pickup";
          if (mode === "pickup") {
            setPickup(p);
            if (requirePickupContact(p)) return;
          } else setDrop(p);
          setPending(null);
          setStage(null);
        }}
        onPick={(p) => {
          setPending(p);
          setStage({ type: "confirm", mode: stage?.mode ?? "pickup" });
        }}
      />

      <MapPinConfirm
        open={stage?.type === "confirm"}
        onOpenChange={(v) => {
          if (!v) {
            setStage(null);
            setReviewAfterPickup(false);
          }
        }}
        mode={stage?.mode ?? "pickup"}
        initial={pending}
        onConfirm={(p) => {
          if (stage?.mode === "pickup") {
            setPickup(p);
            if (reviewAfterPickup) setStep("review");
          } else setDrop(p);
          setReviewAfterPickup(false);
          setPending(null);
          setStage(null);
        }}
      />
      <LocationSearchOverlay
        open={stopStage?.type === "search"}
        onOpenChange={(v) => !v && setStopStage(null)}
        mode="drop"
        onSavedPick={(p) => {
          setStops((prev) => [...prev, p]);
          setPendingStop(null);
          setStopStage(null);
        }}
        onPick={(p) => {
          setPendingStop(p);
          setStopStage({ type: "confirm" });
        }}
      />
      <MapPinConfirm
        open={stopStage?.type === "confirm"}
        onOpenChange={(v) => !v && setStopStage(null)}
        mode="drop"
        initial={pendingStop}
        onConfirm={(p) => {
          setStops((prev) => [...prev, p]);
          setPendingStop(null);
          setStopStage(null);
        }}
      />
      <VoiceBookingAssistant
        vehicles={vehicles}
        currentVehicle={vehicle}
        quoteReady={!!pickup && !!drop && distanceKm > 0 && !routeQuote.isFetching}
        quoteFailed={routeQuote.isError}
        fareLabel={grossFare > 0 ? `₹${Math.round(grossFare)}` : null}
        submitting={create.isPending}
        onApply={applyVoiceRide}
        onConfirm={confirmVoiceRide}
      />
      <SupportChat role="customer" />
    </div>
  );
}

function CustomerStopOtps({ bookingId }: { bookingId: string }) {
  const query = useQuery({
    queryKey: ["booking-stop-otps", bookingId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_booking_stop_otps", {
        _booking_id: bookingId,
      });
      if (error) throw error;
      return (data ?? []) as Array<{ sequence: number; otp: string; verified_at: string | null }>;
    },
    refetchInterval: MINIPORT_TEST_MODE ? 3000 : 10000,
  });

  if (query.isLoading || query.isError || !query.data?.length) return null;

  return (
    <div className="mt-3 rounded-xl border border-primary/20 bg-primary/5 p-3">
      <p className="text-xs font-semibold uppercase tracking-wider text-primary">
        Extra stop verification codes
      </p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {query.data.map((stop) => (
          <div
            key={stop.sequence}
            className="flex items-center justify-between rounded-md bg-background px-3 py-2"
          >
            <span className="text-xs text-muted-foreground">Stop {stop.sequence}</span>
            <span className="font-mono text-lg font-bold tracking-[0.25em] text-secondary">
              {stop.verified_at ? "Verified" : stop.otp}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">
        Give the code to the person receiving the goods at that stop.
      </p>
    </div>
  );
}

function ActiveOrdersCarousel({ bookings }: { bookings: Array<Record<string, unknown>> }) {
  const navigate = useNavigate();
  const active = bookings.filter((b) =>
    ["pending", "accepted", "in_progress"].includes(String(b.status)),
  );

  if (active.length === 0) return null;

  const statusLabel = (status: string) =>
    status === "pending" ? "Searching" : status === "accepted" ? "Assigned" : "In transit";

  return (
    <section className="surface-card overflow-hidden p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl tracking-wide text-secondary">Active Orders</h2>
          <p className="text-xs text-muted-foreground">
            {active.length} ongoing {active.length === 1 ? "trip" : "trips"} · You can place another
            booking anytime.
          </p>
        </div>
        <Badge variant="secondary">{active.length}</Badge>
      </div>
      <div className="flex snap-x gap-3 overflow-x-auto pb-1">
        {active.map((b) => {
          const status = String(b.status);
          const stops = Array.isArray(b.stops) ? b.stops : [];
          return (
            <button
              key={String(b.id)}
              type="button"
              onClick={() => void navigate({ to: "/orders" })}
              aria-label={"Open active trip " + String(b.id)}
              className="min-w-[250px] max-w-[300px] shrink-0 snap-start rounded-xl border bg-background p-3 text-left transition-colors hover:border-primary/50 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  {String(b.vehicle_type ?? "Vehicle")}
                </span>
                <Badge className="bg-primary text-primary-foreground hover:bg-primary">
                  {statusLabel(status)}
                </Badge>
              </div>
              <p className="mt-2 truncate text-sm font-semibold text-secondary">
                {String(b.pickup_address ?? "")}
              </p>
              <p className="mt-1 truncate text-xs text-muted-foreground">
                → {String(b.drop_address ?? "")}
              </p>
              {stops.length > 0 && (
                <p className="mt-2 text-[11px] font-medium text-warning">
                  {stops.length} extra {stops.length === 1 ? "stop" : "stops"} · +₹
                  {stops.length * 50}
                </p>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function LocationRow({
  label,
  dotClass,
  place,
  placeholder,
  onSearch,
  onPickOnMap,
  onUseMyLocation,
  locating,
}: {
  label: string;
  dotClass: string;
  place: PlacePick | null;
  placeholder: string;
  onSearch: () => void;
  onPickOnMap: () => void;
  onUseMyLocation?: () => void;
  locating?: boolean;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-stretch gap-2">
        <button
          type="button"
          onClick={onSearch}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-md border bg-background p-3 text-left transition-colors hover:bg-muted"
        >
          <MapPin className={`h-4 w-4 shrink-0 ${dotClass}`} />
          <div className="min-w-0 flex-1">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
            {place ? (
              <>
                <p className="truncate text-sm font-medium text-secondary">
                  {place.alias || place.address}
                </p>
                {place.alias && (
                  <p className="truncate text-xs text-muted-foreground">{place.address}</p>
                )}
              </>
            ) : (
              <p className="truncate text-sm text-muted-foreground">{placeholder}</p>
            )}
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </button>
        <Button
          type="button"
          variant="outline"
          onClick={onPickOnMap}
          className="h-auto shrink-0 px-3"
          title="Select pin on map"
        >
          <MapIcon className="h-4 w-4" />
        </Button>
      </div>
      {onUseMyLocation && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onUseMyLocation}
          disabled={locating}
          className="h-8 gap-2 px-2 text-primary"
        >
          {locating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <LocateFixed className="h-4 w-4" />
          )}
          {locating ? "Getting your location…" : "Use my location"}
        </Button>
      )}
    </div>
  );
}

function tone(t: "warning" | "primary" | "success" | "muted" | "destructive") {
  switch (t) {
    case "warning":
      return "bg-warning text-warning-foreground hover:bg-warning";
    case "primary":
      return "bg-primary text-primary-foreground hover:bg-primary";
    case "success":
      return "bg-success text-success-foreground hover:bg-success";
    case "destructive":
      return "";
    default:
      return "";
  }
}

function CenterLoader() {
  return (
    <div className="flex justify-center py-10">
      <Loader2 className="h-5 w-5 animate-spin text-primary" />
    </div>
  );
}

/**
 * Trip codes are fetched on demand for the customer only. They are never part of
 * the booking rows the app loads, so a driver's app can never read them.
 */
function TripCodes({ bookingId, status }: { bookingId: string; status: string }) {
  const codes = useQuery({
    queryKey: ["trip-codes", bookingId, status],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_booking_otps", { _booking_id: bookingId });
      if (error) throw error;
      const row = (data ?? [])[0];
      return { pickup: row?.pickup_otp ?? null, drop: row?.drop_otp ?? null };
    },
    staleTime: 30_000,
  });

  if (codes.isLoading) {
    return <p className="mt-3 text-xs text-muted-foreground">Loading your trip codes…</p>;
  }
  if (codes.isError) {
    return (
      <div className="mt-3 flex items-center justify-between gap-2 rounded-md bg-muted/50 p-3">
        <p className="text-xs text-muted-foreground">Couldn’t load your trip codes.</p>
        <Button size="sm" variant="outline" onClick={() => void codes.refetch()}>
          Retry
        </Button>
      </div>
    );
  }
  if (!codes.data?.pickup && !codes.data?.drop) return null;

  return (
    <div className="mt-3 grid gap-2 rounded-md bg-primary/5 p-3 sm:grid-cols-2">
      {codes.data.pickup && (
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Pickup OTP</p>
          <p className="font-display text-2xl tracking-widest text-primary">{codes.data.pickup}</p>
          <p className="text-[10px] text-muted-foreground">Share with driver at pickup</p>
        </div>
      )}
      {codes.data.drop && (
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Drop OTP</p>
          <p className="font-display text-2xl tracking-widest text-primary">{codes.data.drop}</p>
          <p className="text-[10px] text-muted-foreground">Share only after delivery</p>
        </div>
      )}
    </div>
  );
}
