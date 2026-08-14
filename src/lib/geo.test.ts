import { describe, expect, it } from "vitest";
import {
  buildElevationProfile,
  buildOutAndBackCoordinates,
  computeAscentDescent,
  cumulativeDistancesM,
  haversineDistanceM,
  minMaxElevation,
  routeOverlap,
} from "./geo";
import type { Coordinate3D } from "./types";

describe("cumulativeDistancesM", () => {
  it("beginnt bei 0 und wächst monoton", () => {
    const coords: Coordinate3D[] = [
      [7.4474, 46.948, 540],
      [7.4574, 46.948, 540],
      [7.4674, 46.948, 540],
    ];
    const distances = cumulativeDistancesM(coords);
    expect(distances).toHaveLength(3);
    expect(distances[0]).toBe(0);
    expect(distances[1]).toBeGreaterThan(0);
    expect(distances[2]).toBeGreaterThan(distances[1] ?? 0);
  });

  it("misst ~1° Länge auf Berns Breite korrekt", () => {
    // 0.01° Länge auf 46.95° Breite ≈ 760 m
    const coords: Coordinate3D[] = [
      [7.44, 46.95, 500],
      [7.45, 46.95, 500],
    ];
    const distances = cumulativeDistancesM(coords);
    expect(distances[1]).toBeGreaterThan(700);
    expect(distances[1]).toBeLessThan(820);
  });

  it("liefert [0] für einen einzelnen Punkt", () => {
    expect(cumulativeDistancesM([[7.44, 46.95, 500]])).toEqual([0]);
  });
});

describe("haversineDistanceM", () => {
  it("gibt 0 für identische Punkte", () => {
    const p = { lat: 46.948, lng: 7.4474 };
    expect(haversineDistanceM(p, p)).toBe(0);
  });
});

describe("buildElevationProfile", () => {
  it("liefert Distanz in km und geglättete Höhen", () => {
    const coords: Coordinate3D[] = [
      [7.44, 46.95, 500],
      [7.45, 46.95, 520],
      [7.46, 46.95, 500],
      [7.47, 46.95, 520],
    ];
    const profile = buildElevationProfile(coords);
    expect(profile).toHaveLength(4);
    expect(profile[0]?.distanceKm).toBe(0);
    expect(profile[3]?.distanceKm).toBeGreaterThan(2);
    // Glättung: Mittelpunkte liegen zwischen den Extremen
    expect(profile[1]?.elevationM).toBeLessThan(520);
    expect(profile[1]?.elevationM).toBeGreaterThan(500);
  });

  it("liefert leeres Profil für leere Eingabe", () => {
    expect(buildElevationProfile([])).toEqual([]);
  });
});

describe("computeAscentDescent", () => {
  it("summiert Anstiege und Abstiege", () => {
    const profile = [
      { distanceKm: 0, elevationM: 500 },
      { distanceKm: 1, elevationM: 520 },
      { distanceKm: 2, elevationM: 510 },
      { distanceKm: 3, elevationM: 530 },
    ];
    const { ascentM, descentM } = computeAscentDescent(profile);
    expect(ascentM).toBe(40);
    expect(descentM).toBe(10);
  });

  it("ignoriert Rauschen unter dem Schwellenwert", () => {
    const profile = [
      { distanceKm: 0, elevationM: 500 },
      { distanceKm: 0.1, elevationM: 500.4 },
      { distanceKm: 0.2, elevationM: 500 },
      { distanceKm: 0.3, elevationM: 500.4 },
      { distanceKm: 0.4, elevationM: 500 },
    ];
    const { ascentM, descentM } = computeAscentDescent(profile);
    expect(ascentM).toBe(0);
    expect(descentM).toBe(0);
  });
});

describe("minMaxElevation", () => {
  it("findet Minimum und Maximum", () => {
    const profile = [
      { distanceKm: 0, elevationM: 540 },
      { distanceKm: 1, elevationM: 610 },
      { distanceKm: 2, elevationM: 505 },
    ];
    expect(minMaxElevation(profile)).toEqual({
      minElevationM: 505,
      maxElevationM: 610,
    });
  });
});

describe("buildOutAndBackCoordinates", () => {
  it("spiegelt den Hinweg ohne doppelten Wendepunkt", () => {
    const outbound: Coordinate3D[] = [
      [7.44, 46.94, 500],
      [7.45, 46.95, 510],
      [7.46, 46.96, 520],
    ];
    const full = buildOutAndBackCoordinates(outbound);
    expect(full).toHaveLength(5);
    expect(full[0]).toEqual([7.44, 46.94, 500]);
    expect(full[2]).toEqual([7.46, 46.96, 520]);
    expect(full[4]).toEqual([7.44, 46.94, 500]);
    // Wendepunkt erscheint nur einmal
    expect(full[3]).toEqual([7.45, 46.95, 510]);
  });
});

describe("routeOverlap", () => {
  const line = (offset: number): Coordinate3D[] =>
    Array.from(
      { length: 20 },
      (_, i) => [7.4 + i * 0.001 + offset, 46.94, 500] as Coordinate3D
    );

  it("erkennt identische Routen als 100 % überlappend", () => {
    expect(routeOverlap(line(0), line(0))).toBe(1);
  });

  it("erkennt disjunkte Routen als 0 % überlappend", () => {
    expect(routeOverlap(line(0), line(1))).toBe(0);
  });

  it("erkennt teilweise Überlappung", () => {
    const a = line(0);
    const b: Coordinate3D[] = [...a.slice(0, 10), ...line(1).slice(0, 10)];
    const overlap = routeOverlap(a, b);
    expect(overlap).toBeGreaterThan(0.3);
    expect(overlap).toBeLessThan(0.7);
  });
});
