import { describe, expect, it } from "vitest";
import {
  distanceScore,
  elevationScore,
  elevationStatus,
  rankCandidates,
  totalScore,
} from "./scoring";
import type { Coordinate3D, RouteCandidate } from "./types";

function makeCandidate(
  overrides: Partial<RouteCandidate> & { id: string }
): RouteCandidate {
  return {
    shape: "loop",
    coordinates: [
      [7.44, 46.94, 500],
      [7.45, 46.95, 510],
      [7.46, 46.96, 505],
    ],
    stats: {
      distanceKm: 15,
      ascentM: 10,
      descentM: 10,
      minElevationM: 500,
      maxElevationM: 510,
    },
    elevationProfile: [],
    quietness: 0.5,
    greenness: 0.5,
    ...overrides,
  };
}

describe("distanceScore", () => {
  it("gibt 1 bei exakter Distanz", () => {
    expect(distanceScore(15, 15)).toBe(1);
  });

  it("fällt linear mit der Abweichung", () => {
    expect(distanceScore(16.5, 15)).toBeCloseTo(1 - 0.1 / 0.3, 5);
    expect(distanceScore(13.5, 15)).toBeCloseTo(1 - 0.1 / 0.3, 5);
  });

  it("gibt 0 ab 30 % Abweichung", () => {
    expect(distanceScore(19.5, 15)).toBe(0);
    expect(distanceScore(30, 15)).toBe(0);
  });
});

describe("elevationScore flach", () => {
  it("volle Punktzahl bis einschliesslich 20 hm", () => {
    expect(elevationScore(0, "flat")).toBe(1);
    expect(elevationScore(20, "flat")).toBe(1);
  });

  it("abnehmende Punktzahl über 20 hm", () => {
    expect(elevationScore(30, "flat")).toBeCloseTo(0.9, 5);
    expect(elevationScore(70, "flat")).toBeCloseTo(0.5, 5);
    expect(elevationScore(120, "flat")).toBe(0);
  });
});

describe("elevationScore wellig", () => {
  it("volle Punktzahl zwischen 21 und 100 hm", () => {
    expect(elevationScore(21, "rolling")).toBe(1);
    expect(elevationScore(60, "rolling")).toBe(1);
    expect(elevationScore(100, "rolling")).toBe(1);
  });

  it("abnehmende Punktzahl unter 21 hm", () => {
    expect(elevationScore(11, "rolling")).toBeCloseTo(0.9, 5);
    expect(elevationScore(0, "rolling")).toBeCloseTo(0.79, 2);
  });

  it("abnehmende Punktzahl über 100 hm", () => {
    expect(elevationScore(150, "rolling")).toBeCloseTo(0.5, 5);
    expect(elevationScore(200, "rolling")).toBe(0);
  });
});

describe("elevationStatus", () => {
  it("meldet Überschreitung transparent", () => {
    const status = elevationStatus(54, "flat");
    expect(status.withinProfile).toBe(false);
    expect(status.message).toBe(
      "Über dem gewünschten Profil: 54 statt maximal 20 hm"
    );
  });

  it("meldet Einhaltung", () => {
    expect(elevationStatus(15, "flat").withinProfile).toBe(true);
    expect(elevationStatus(50, "rolling").withinProfile).toBe(true);
  });

  it("meldet Unterschreitung bei wellig", () => {
    const status = elevationStatus(5, "rolling");
    expect(status.withinProfile).toBe(false);
    expect(status.message).toContain("mindestens 21 hm");
  });
});

describe("totalScore", () => {
  it("gewichtet Distanz und Höhe stärker als Ruhe und Grün", () => {
    const perfect = makeCandidate({ id: "a", quietness: 0, greenness: 0 });
    const noisy = makeCandidate({
      id: "b",
      quietness: 1,
      greenness: 1,
      stats: { ...perfect.stats, distanceKm: 19.4 },
    });
    expect(totalScore(perfect, 15, "flat")).toBeGreaterThan(
      totalScore(noisy, 15, "flat")
    );
  });
});

describe("rankCandidates", () => {
  it("sortiert nach Score absteigend und liefert höchstens drei", () => {
    const candidates = [
      makeCandidate({
        id: "weit",
        stats: {
          distanceKm: 19,
          ascentM: 10,
          descentM: 10,
          minElevationM: 500,
          maxElevationM: 510,
        },
        coordinates: [
          [7.5, 46.9, 500],
          [7.51, 46.91, 505],
        ],
      }),
      makeCandidate({
        id: "exakt",
        coordinates: [
          [7.4, 46.94, 500],
          [7.41, 46.95, 505],
        ],
      }),
      makeCandidate({
        id: "nah",
        stats: {
          distanceKm: 15.5,
          ascentM: 12,
          descentM: 12,
          minElevationM: 500,
          maxElevationM: 512,
        },
        coordinates: [
          [7.3, 46.9, 500],
          [7.31, 46.91, 505],
        ],
      }),
      makeCandidate({
        id: "vierter",
        stats: {
          distanceKm: 18,
          ascentM: 10,
          descentM: 10,
          minElevationM: 500,
          maxElevationM: 510,
        },
        coordinates: [
          [7.2, 46.9, 500],
          [7.21, 46.91, 505],
        ],
      }),
    ];
    const ranked = rankCandidates(candidates, 15, "flat");
    expect(ranked).toHaveLength(3);
    expect(ranked[0]?.id).toBe("exakt");
    expect(ranked[1]?.id).toBe("nah");
    expect(ranked[2]?.id).toBe("vierter");
  });

  it("berechnet die Distanzabweichung", () => {
    const ranked = rankCandidates(
      [
        makeCandidate({
          id: "a",
          stats: {
            distanceKm: 15.6,
            ascentM: 10,
            descentM: 10,
            minElevationM: 500,
            maxElevationM: 510,
          },
        }),
      ],
      15,
      "flat"
    );
    expect(ranked[0]?.distanceDeviationKm).toBeCloseTo(0.6, 5);
  });

  it("verwirft nahezu identische Routen", () => {
    const sharedCoords: Coordinate3D[] = Array.from(
      { length: 50 },
      (_, i) => [7.4 + i * 0.001, 46.94 + i * 0.001, 500] as Coordinate3D
    );
    const almostSame: Coordinate3D[] = [
      ...sharedCoords.slice(0, 48),
      [7.9, 46.99, 500],
      [7.91, 46.995, 500],
    ];
    const different: Coordinate3D[] = Array.from(
      { length: 50 },
      (_, i) => [7.3 - i * 0.001, 46.9 - i * 0.001, 500] as Coordinate3D
    );
    const third: Coordinate3D[] = Array.from(
      { length: 50 },
      (_, i) => [7.6, 47.0 + i * 0.001, 500] as Coordinate3D
    );
    const ranked = rankCandidates(
      [
        makeCandidate({ id: "original", coordinates: sharedCoords }),
        makeCandidate({ id: "kopie", coordinates: almostSame }),
        makeCandidate({ id: "anders", coordinates: different }),
        makeCandidate({ id: "dritte", coordinates: third }),
      ],
      15,
      "flat"
    );
    const ids = ranked.map((r) => r.id);
    expect(ids).toContain("original");
    expect(ids).toContain("anders");
    expect(ids).not.toContain("kopie");
  });

  it("lockert den Grenzwert, wenn sonst keine drei Ergebnisse möglich sind", () => {
    const base: Coordinate3D[] = Array.from(
      { length: 50 },
      (_, i) => [7.4 + i * 0.001, 46.94, 500] as Coordinate3D
    );
    // 94 % Überlappung: bei 0.85 verworfen, bei 0.98 akzeptiert
    const nearCopy: Coordinate3D[] = [
      ...base.slice(0, 47),
      [7.8, 46.99, 500],
      [7.81, 46.991, 500],
      [7.82, 46.992, 500],
    ];
    const different: Coordinate3D[] = Array.from(
      { length: 50 },
      (_, i) => [7.2, 46.9 + i * 0.001, 500] as Coordinate3D
    );
    const ranked = rankCandidates(
      [
        makeCandidate({ id: "a", coordinates: base }),
        makeCandidate({ id: "b", coordinates: nearCopy }),
        makeCandidate({ id: "c", coordinates: different }),
      ],
      15,
      "flat"
    );
    expect(ranked).toHaveLength(3);
  });
});
