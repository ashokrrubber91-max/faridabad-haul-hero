/**
 * Pure mirror of the database `accept_booking` rules, used by offline tests
 * and simulations. The database stays authoritative.
 */
export type OfferStatus = "offered" | "accepted" | "declined" | "expired" | "skipped";

export type DispatchOffer = {
  driverId: string;
  sequenceNo: number;
  status: OfferStatus;
  expiresAtMs: number;
};

export type AcceptanceInput = {
  nowMs: number;
  driverId: string;
  driverVehicleType: string | null;
  bookingVehicleType: string;
  bookingOpen: boolean;
  passedByDriver: boolean;
  inDistanceWindow: boolean;
  offers: ReadonlyArray<DispatchOffer>;
};

export type AcceptanceResult =
  | { ok: true; offers: DispatchOffer[] }
  | { ok: false; reason: "closed" | "vehicle" | "passed" | "offered_to_other" | "not_open_yet" };

/** Marks offers whose 20-second turn has passed as expired. */
export function expireOffers(offers: ReadonlyArray<DispatchOffer>, nowMs: number): DispatchOffer[] {
  return offers.map((o) =>
    o.status === "offered" && o.expiresAtMs <= nowMs ? { ...o, status: "expired" } : { ...o },
  );
}

export function evaluateAcceptance(input: AcceptanceInput): AcceptanceResult {
  if (!input.bookingOpen) return { ok: false, reason: "closed" };
  if (input.driverVehicleType !== input.bookingVehicleType) return { ok: false, reason: "vehicle" };
  if (input.passedByDriver) return { ok: false, reason: "passed" };
  const offers = expireOffers(input.offers, input.nowMs);
  const live = offers.find((o) => o.status === "offered");
  if (live && live.driverId !== input.driverId) return { ok: false, reason: "offered_to_other" };
  if (!live && !input.inDistanceWindow) return { ok: false, reason: "not_open_yet" };
  return {
    ok: true,
    offers: offers.map((o) =>
      o.status === "offered"
        ? { ...o, status: o.driverId === input.driverId ? "accepted" : "skipped" }
        : o,
    ),
  };
}
