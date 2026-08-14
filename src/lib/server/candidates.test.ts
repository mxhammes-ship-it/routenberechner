import { describe, expect, it, vi } from "vitest";
import { generateCandidates, outAndBackCandidate } from "./candidates";
import type { OrsRouteResult, RoutingProvider } from "./orsClient";
import type { Coordinate3D } from "../types";

function fakeResult(overrides: Partial<OrsRouteResult> = {}): OrsRouteResult {
  const coordinates: Coordinate3D[] = [
    [7.44, 46.94, 500],
    [7.45, 46.95, 530],
    [7.46, 46.96, 510],
  ];
  return {
    coordinates,
    distanceM: 7500,
    ascentM: 30,
    descentM: 20,
    extras: {},
    ...overrides,
  };
}

describe("outAndBackCandidate", () => {
  it("verdoppelt die Distanz des Hinwegs", () => {
    const candidate = outAndBackCandidate(fakeResult(), "oab-test");
    expect(candidate.stats.distanceKm).toBeCloseTo(15, 5);
  });

  it("berechnet den Gesamtanstieg als Anstieg + Abstieg des Hinwegs", () => {
    const candidate = outAndBackCandidate(fakeResult(), "oab-test");
    expect(candidate.stats.ascentM).toBe(50);
  });

  it("markiert die Streckenform als outAndBack", () => {
    expect(outAndBackCandidate(fakeResult(), "x").shape).toBe("outAndBack");
  });

  it("spiegelt die Geometrie zurück zum Start", () => {
    const candidate = outAndBackCandidate(fakeResult(), "x");
    const first = candidate.coordinates[0];
    const last = candidate.coordinates[candidate.coordinates.length - 1];
    expect(first).toEqual(last);
  });
});

describe("generateCandidates", () => {
  it("erzeugt Rundweg- und Hin-und-zurück-Kandidaten über den Provider", async () => {
    const provider: RoutingProvider = {
      roundTrip: vi.fn().mockResolvedValue(fakeResult({ distanceM: 15000 })),
      pointToPoint: vi.fn().mockResolvedValue(fakeResult({ distanceM: 7500 })),
    };
    const outcome = await generateCandidates(
      provider,
      { lat: 46.948, lng: 7.4474 },
      15
    );
    expect(outcome.candidates.length).toBeGreaterThan(0);
    expect(provider.roundTrip).toHaveBeenCalled();
    expect(provider.pointToPoint).toHaveBeenCalled();
    const shapes = new Set(outcome.candidates.map((c) => c.shape));
    expect(shapes.has("loop")).toBe(true);
    expect(shapes.has("outAndBack")).toBe(true);
  });

  it("überlebt einzelne fehlgeschlagene Requests", async () => {
    let call = 0;
    const provider: RoutingProvider = {
      roundTrip: vi.fn().mockImplementation(() => {
        call++;
        if (call === 1) return Promise.reject(new Error("kaputt"));
        return Promise.resolve(fakeResult({ distanceM: 15000 }));
      }),
      pointToPoint: vi.fn().mockResolvedValue(fakeResult({ distanceM: 7500 })),
    };
    const outcome = await generateCandidates(
      provider,
      { lat: 46.948, lng: 7.4474 },
      15
    );
    expect(outcome.candidates.length).toBeGreaterThan(0);
  });

  it("korrigiert den Wendepunkt bei grosser Abweichung höchstens einmal", async () => {
    const shortResult = fakeResult({ distanceM: 4000 });
    const provider: RoutingProvider = {
      roundTrip: vi.fn().mockResolvedValue(fakeResult({ distanceM: 15000 })),
      pointToPoint: vi.fn().mockResolvedValue(shortResult),
    };
    await generateCandidates(provider, { lat: 46.948, lng: 7.4474 }, 15);
    // 6 Richtungen × 2 Versuche (erster + eine Korrektur) = 12
    expect(provider.pointToPoint).toHaveBeenCalledTimes(12);
  });
});
