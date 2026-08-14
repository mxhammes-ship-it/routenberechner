import type { Coordinate3D, ElevationPoint, LatLng } from "./types";

const EARTH_RADIUS_M = 6371000;

export function haversineDistanceM(a: LatLng, b: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

/**
 * Zielpunkt aus Startpunkt, Peilung (Grad) und Distanz (m)
 * über die sphärische Direktaufgabe.
 */
export function destinationPoint(
  start: LatLng,
  bearingDeg: number,
  distanceM: number
): LatLng {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const δ = distanceM / EARTH_RADIUS_M;
  const θ = toRad(bearingDeg);
  const φ1 = toRad(start.lat);
  const λ1 = toRad(start.lng);
  const φ2 = Math.asin(
    Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ)
  );
  const λ2 =
    λ1 +
    Math.atan2(
      Math.sin(θ) * Math.sin(δ) * Math.cos(φ1),
      Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2)
    );
  return { lat: toDeg(φ2), lng: ((toDeg(λ2) + 540) % 360) - 180 };
}

/** Kumulierte Distanzen (m) entlang einer Koordinatenfolge; Index 0 = 0. */
export function cumulativeDistancesM(coordinates: Coordinate3D[]): number[] {
  const result: number[] = [0];
  for (let i = 1; i < coordinates.length; i++) {
    const prev = coordinates[i - 1];
    const curr = coordinates[i];
    if (!prev || !curr) break;
    const d = haversineDistanceM(
      { lat: prev[1], lng: prev[0] },
      { lat: curr[1], lng: curr[0] }
    );
    result.push((result[i - 1] ?? 0) + d);
  }
  return result;
}

/**
 * Höhenprofil aus 3D-Koordinaten.
 * Die Höhen werden mit einem gleitenden Mittel (Fenster 3) geglättet,
 * um GPS-/DEM-Rauschen zu reduzieren, bevor Anstiege berechnet werden.
 */
export function buildElevationProfile(
  coordinates: Coordinate3D[]
): ElevationPoint[] {
  if (coordinates.length === 0) return [];
  const distances = cumulativeDistancesM(coordinates);
  const smoothed = smoothElevations(coordinates.map((c) => c[2]));
  return coordinates.map((_, i) => ({
    distanceKm: (distances[i] ?? 0) / 1000,
    elevationM: smoothed[i] ?? 0,
  }));
}

function smoothElevations(elevations: number[], window = 3): number[] {
  if (elevations.length <= window) return [...elevations];
  const half = Math.floor(window / 2);
  return elevations.map((_, i) => {
    const from = Math.max(0, i - half);
    const to = Math.min(elevations.length - 1, i + half);
    let sum = 0;
    for (let j = from; j <= to; j++) sum += elevations[j] ?? 0;
    return sum / (to - from + 1);
  });
}

/**
 * Positiver Anstieg / Abstieg aus einem Höhenprofil.
 * Ein Schwellenwert von 1 m unterdrückt Restrauschen: Höhenänderungen
 * werden erst gezählt, wenn sie kumuliert den Schwellenwert überschreiten.
 */
export function computeAscentDescent(
  profile: ElevationPoint[],
  thresholdM = 1
): { ascentM: number; descentM: number } {
  let ascent = 0;
  let descent = 0;
  let reference = profile[0]?.elevationM ?? 0;
  for (let i = 1; i < profile.length; i++) {
    const ele = profile[i]?.elevationM ?? reference;
    const diff = ele - reference;
    if (diff >= thresholdM) {
      ascent += diff;
      reference = ele;
    } else if (diff <= -thresholdM) {
      descent += -diff;
      reference = ele;
    }
  }
  return { ascentM: ascent, descentM: descent };
}

export function minMaxElevation(profile: ElevationPoint[]): {
  minElevationM: number;
  maxElevationM: number;
} {
  if (profile.length === 0) return { minElevationM: 0, maxElevationM: 0 };
  let min = Infinity;
  let max = -Infinity;
  for (const p of profile) {
    if (p.elevationM < min) min = p.elevationM;
    if (p.elevationM > max) max = p.elevationM;
  }
  return { minElevationM: min, maxElevationM: max };
}

/**
 * Hin-und-zurück: Hinweg-Koordinaten werden gespiegelt angehängt
 * (ohne den Wendepunkt zu doppeln).
 */
export function buildOutAndBackCoordinates(
  outbound: Coordinate3D[]
): Coordinate3D[] {
  const back = [...outbound].reverse().slice(1);
  return [...outbound, ...back];
}

/**
 * Räumliche Überlappung zweier Routen (0..1) über gerasterte Koordinaten.
 * Vergleicht den Anteil gemeinsamer Rasterzellen relativ zur kleineren Route.
 * ~55 m Rasterweite reicht für die Duplikaterkennung im Ranking.
 */
export function routeOverlap(
  a: Coordinate3D[],
  b: Coordinate3D[],
  precision = 4
): number {
  const cells = (coords: Coordinate3D[]) =>
    new Set(
      coords.map(
        (c) => `${c[0].toFixed(precision)},${c[1].toFixed(precision)}`
      )
    );
  const cellsA = cells(a);
  const cellsB = cells(b);
  if (cellsA.size === 0 || cellsB.size === 0) return 0;
  let shared = 0;
  const [smaller, larger] =
    cellsA.size <= cellsB.size ? [cellsA, cellsB] : [cellsB, cellsA];
  for (const cell of smaller) {
    if (larger.has(cell)) shared++;
  }
  return shared / smaller.size;
}
