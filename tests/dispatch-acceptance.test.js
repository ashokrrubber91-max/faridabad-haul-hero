import { describe, expect, test } from "bun:test";
import { evaluateAcceptance } from "../src/lib/dispatch-acceptance";

const base = {
  nowMs: 1_000_000,
  driverId: "d1",
  driverVehicleType: "tata_ace",
  bookingVehicleType: "tata_ace",
  bookingOpen: true,
  passedByDriver: false,
  inDistanceWindow: true,
  offers: [],
};
const live = (driverId, seq = 1) => ({
  driverId,
  sequenceNo: seq,
  status: "offered",
  expiresAtMs: 1_000_000 + 20_000,
});

describe("ride acceptance follows the 20-second offer turn", () => {
  test("offered driver accepts and the offer closes as accepted", () => {
    const r = evaluateAcceptance({ ...base, offers: [live("d1")] });
    expect(r.ok).toBe(true);
    expect(r.ok && r.offers[0].status).toBe("accepted");
  });
  test("another driver cannot take a ride during someone else's turn", () => {
    expect(evaluateAcceptance({ ...base, driverId: "d2", offers: [live("d1")] })).toEqual({
      ok: false,
      reason: "offered_to_other",
    });
  });
  test("wrong vehicle type is rejected even with an offer", () => {
    expect(
      evaluateAcceptance({ ...base, driverVehicleType: "pickup_8ft", offers: [live("d1")] }).ok,
    ).toBe(false);
  });
  test("missing vehicle type is rejected", () => {
    expect(evaluateAcceptance({ ...base, driverVehicleType: null }).ok).toBe(false);
  });
  test("an expired offer no longer grants exclusive acceptance", () => {
    const stale = { ...live("d1"), expiresAtMs: base.nowMs };
    expect(evaluateAcceptance({ ...base, inDistanceWindow: false, offers: [stale] })).toEqual({
      ok: false,
      reason: "not_open_yet",
    });
    const other = evaluateAcceptance({ ...base, driverId: "d2", offers: [stale] });
    expect(other.ok && other.offers[0].status).toBe("expired");
  });
  test("a driver who passed cannot accept later", () => {
    expect(evaluateAcceptance({ ...base, passedByDriver: true }).ok).toBe(false);
  });
  test("closed rides cannot be accepted twice", () => {
    expect(evaluateAcceptance({ ...base, bookingOpen: false })).toEqual({
      ok: false,
      reason: "closed",
    });
  });
  test("with no live offer, distance window decides", () => {
    expect(evaluateAcceptance({ ...base, inDistanceWindow: false })).toEqual({
      ok: false,
      reason: "not_open_yet",
    });
    expect(evaluateAcceptance(base).ok).toBe(true);
  });
});
