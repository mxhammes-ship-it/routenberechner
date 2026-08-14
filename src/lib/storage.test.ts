import { describe, expect, it } from "vitest";
import {
  buildDefaultName,
  parseStoredRoutes,
  serializeRoutes,
} from "./storage";
import type { SavedRoute } from "./types";

function makeSavedRoute(overrides: Partial<SavedRoute> = {}): SavedRoute {
  return {
    id: "saved-1",
    name: "Aareschlaufe",
    createdAt: "2026-08-14T08:00:00.000Z",
    start: { lat: 46.948, lng: 7.4474 },
    requestedDistanceKm: 15,
    requestedProfile: "flat",
    route: {
      id: "loop-1",
      shape: "loop",
      coordinates: [
        [7.44, 46.94, 500],
        [7.45, 46.95, 510],
      ],
      stats: {
        distanceKm: 15.2,
        ascentM: 18,
        descentM: 18,
        minElevationM: 495,
        maxElevationM: 520,
      },
      elevationProfile: [
        { distanceKm: 0, elevationM: 500 },
        { distanceKm: 15.2, elevationM: 500 },
      ],
      score: 0.92,
      distanceDeviationKm: 0.2,
      matchLabel: "Sehr guter Treffer",
      elevationStatus: { withinProfile: true, message: "Im gewünschten Profil" },
    },
    ...overrides,
  };
}

describe("serializeRoutes / parseStoredRoutes", () => {
  it("überlebt einen Roundtrip", () => {
    const route = makeSavedRoute();
    const raw = serializeRoutes([route]);
    const result = parseStoredRoutes(raw);
    expect(result.corruptedCount).toBe(0);
    expect(result.routes).toHaveLength(1);
    expect(result.routes[0]).toEqual(route);
  });

  it("liefert leere Liste für fehlenden Speicher", () => {
    expect(parseStoredRoutes(null)).toEqual({ routes: [], corruptedCount: 0 });
    expect(parseStoredRoutes("")).toEqual({ routes: [], corruptedCount: 0 });
  });

  it("behandelt kaputtes JSON robust", () => {
    const result = parseStoredRoutes("{nicht-json");
    expect(result.routes).toEqual([]);
    expect(result.corruptedCount).toBe(1);
  });

  it("behandelt falsche Containerstruktur robust", () => {
    const result = parseStoredRoutes(JSON.stringify({ foo: "bar" }));
    expect(result.routes).toEqual([]);
    expect(result.corruptedCount).toBe(1);
  });

  it("verwirft beschädigte Einträge, behält gültige", () => {
    const valid = makeSavedRoute();
    const raw = JSON.stringify({
      version: 1,
      routes: [valid, { id: "kaputt", name: 42 }],
    });
    const result = parseStoredRoutes(raw);
    expect(result.routes).toHaveLength(1);
    expect(result.routes[0]?.id).toBe("saved-1");
    expect(result.corruptedCount).toBe(1);
  });

  it("migriert Einträge älterer Versionen mit gültiger Struktur", () => {
    const valid = makeSavedRoute();
    const raw = JSON.stringify({ version: 0, routes: [valid] });
    const result = parseStoredRoutes(raw);
    expect(result.routes).toHaveLength(1);
  });
});

describe("buildDefaultName", () => {
  it("erzeugt den Standardnamen mit Datum", () => {
    const date = new Date(2026, 7, 14);
    expect(buildDefaultName(18, "flat", date)).toBe("18 km flach – 14.08.2026");
  });

  it("verwendet wellig für das Wellig-Profil", () => {
    const date = new Date(2026, 0, 3);
    expect(buildDefaultName(12.5, "rolling", date)).toBe(
      "12.5 km wellig – 03.01.2026"
    );
  });
});
