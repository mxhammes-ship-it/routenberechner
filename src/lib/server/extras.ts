import type { Coordinate3D } from "../types";
import { cumulativeDistancesM } from "../geo";
import type { OrsExtraInfo } from "./orsClient";

/**
 * ORS liefert extra_info als Segmentwerte [vonIndex, bisIndex, Wert].
 * noise: 0..10 (10 = sehr laut), green: 0..10 (10 = sehr grün).
 * Die Werte werden distanzgewichtet gemittelt und auf 0..1 normiert.
 */
export function computeQuietness(
  extras: Record<string, OrsExtraInfo>,
  coordinates: Coordinate3D[]
): number {
  const noise = weightedAverage(extras.noise, coordinates);
  if (noise === null) return 0.5;
  return 1 - noise / 10;
}

export function computeGreenness(
  extras: Record<string, OrsExtraInfo>,
  coordinates: Coordinate3D[]
): number {
  const green = weightedAverage(extras.green, coordinates);
  if (green === null) return 0.5;
  return green / 10;
}

function weightedAverage(
  info: OrsExtraInfo | undefined,
  coordinates: Coordinate3D[]
): number | null {
  if (!info || info.values.length === 0 || coordinates.length < 2) return null;
  const distances = cumulativeDistancesM(coordinates);
  const total = distances[distances.length - 1] ?? 0;
  if (total <= 0) return null;
  let weightedSum = 0;
  let coveredDistance = 0;
  for (const [from, to, value] of info.values) {
    const start = distances[Math.min(from, distances.length - 1)] ?? 0;
    const end = distances[Math.min(to, distances.length - 1)] ?? 0;
    const segment = Math.max(0, end - start);
    weightedSum += value * segment;
    coveredDistance += segment;
  }
  if (coveredDistance <= 0) return null;
  return weightedSum / coveredDistance;
}
