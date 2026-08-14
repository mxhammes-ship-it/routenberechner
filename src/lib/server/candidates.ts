import { ROUTING_CONFIG } from "../config";
import {
  buildElevationProfile,
  buildOutAndBackCoordinates,
  computeAscentDescent,
  destinationPoint,
  minMaxElevation,
} from "../geo";
import type { LatLng, RouteCandidate } from "../types";
import { computeGreenness, computeQuietness } from "./extras";
import { OrsError, type OrsRouteResult, type RoutingProvider } from "./orsClient";

/**
 * Reale Strecken sind länger als die Luftlinie; der Wendepunkt wird
 * deshalb zunächst bei 80 % der halben Zieldistanz (Luftlinie) angesetzt.
 */
const OUT_AND_BACK_CROW_FACTOR = 0.8;
/** Ab dieser relativen Abweichung wird der Wendepunkt einmal korrigiert. */
const CORRECTION_THRESHOLD = 0.2;

export interface GenerationOutcome {
  candidates: RouteCandidate[];
  /** true, wenn mindestens ein Request an einem Rate Limit scheiterte */
  rateLimited: boolean;
}

export async function generateCandidates(
  provider: RoutingProvider,
  start: LatLng,
  targetKm: number,
  signal?: AbortSignal
): Promise<GenerationOutcome> {
  const targetM = targetKm * 1000;
  let rateLimited = false;

  const tasks: Array<() => Promise<RouteCandidate | null>> = [];

  for (const seed of ROUTING_CONFIG.roundTripSeeds) {
    tasks.push(async () => {
      const result = await provider.roundTrip(start, targetM, seed, signal);
      return toCandidate(result, "loop", `loop-${seed}`);
    });
  }

  for (const bearing of ROUTING_CONFIG.outAndBackBearings) {
    tasks.push(async () => {
      const halfCrowM = (targetM / 2) * OUT_AND_BACK_CROW_FACTOR;
      let turnaround = destinationPoint(start, bearing, halfCrowM);
      let outbound = await provider.pointToPoint(start, turnaround, signal);

      const deviation =
        Math.abs(outbound.distanceM * 2 - targetM) / targetM;
      if (deviation > CORRECTION_THRESHOLD && outbound.distanceM > 0) {
        const ratio = targetM / 2 / outbound.distanceM;
        turnaround = destinationPoint(start, bearing, halfCrowM * ratio);
        outbound = await provider.pointToPoint(start, turnaround, signal);
      }

      return outAndBackCandidate(outbound, `oab-${bearing}`);
    });
  }

  const results = await runLimited(
    tasks,
    ROUTING_CONFIG.maxConcurrentRequests,
    (err) => {
      if (err instanceof OrsError && err.kind === "rate_limited") {
        rateLimited = true;
      }
      if (
        err instanceof OrsError &&
        (err.kind === "missing_key" || err.kind === "invalid_key")
      ) {
        throw err;
      }
    },
    signal
  );

  return {
    candidates: results.filter((c): c is RouteCandidate => c !== null),
    rateLimited,
  };
}

function toCandidate(
  result: OrsRouteResult,
  shape: RouteCandidate["shape"],
  id: string
): RouteCandidate {
  const profile = buildElevationProfile(result.coordinates);
  const { ascentM, descentM } = computeAscentDescent(profile);
  const { minElevationM, maxElevationM } = minMaxElevation(profile);
  return {
    id,
    shape,
    coordinates: result.coordinates,
    stats: {
      distanceKm: result.distanceM / 1000,
      // ORS-Werte bevorzugen, eigene Berechnung als Fallback
      ascentM: result.ascentM > 0 ? result.ascentM : ascentM,
      descentM: result.descentM > 0 ? result.descentM : descentM,
      minElevationM,
      maxElevationM,
    },
    elevationProfile: profile,
    quietness: computeQuietness(result.extras, result.coordinates),
    greenness: computeGreenness(result.extras, result.coordinates),
  };
}

/**
 * Gesamtstrecke Hin-und-zurück: Distanz = 2 × Hinweg,
 * positiver Anstieg = Anstieg + Abstieg des Hinwegs.
 */
export function outAndBackCandidate(
  outbound: OrsRouteResult,
  id: string
): RouteCandidate {
  const coordinates = buildOutAndBackCoordinates(outbound.coordinates);
  const profile = buildElevationProfile(coordinates);
  const { ascentM: computedAscent, descentM: computedDescent } =
    computeAscentDescent(profile);
  const { minElevationM, maxElevationM } = minMaxElevation(profile);

  const orsTotalAscent = outbound.ascentM + outbound.descentM;
  return {
    id,
    shape: "outAndBack",
    coordinates,
    stats: {
      distanceKm: (outbound.distanceM * 2) / 1000,
      ascentM: orsTotalAscent > 0 ? orsTotalAscent : computedAscent,
      descentM: orsTotalAscent > 0 ? orsTotalAscent : computedDescent,
      minElevationM,
      maxElevationM,
    },
    elevationProfile: profile,
    quietness: computeQuietness(outbound.extras, outbound.coordinates),
    greenness: computeGreenness(outbound.extras, outbound.coordinates),
  };
}

/**
 * Führt Tasks mit begrenzter Parallelität aus. Einzelne Fehler brechen
 * die Generierung nicht ab, ausser onError wirft (z. B. bei Key-Fehlern).
 */
async function runLimited<T>(
  tasks: Array<() => Promise<T>>,
  concurrency: number,
  onError: (err: unknown) => void,
  signal?: AbortSignal
): Promise<Array<T | null>> {
  const results: Array<T | null> = new Array(tasks.length).fill(null);
  let index = 0;

  async function worker(): Promise<void> {
    while (index < tasks.length) {
      if (signal?.aborted) return;
      const current = index++;
      const task = tasks[current];
      if (!task) return;
      try {
        results[current] = await task();
      } catch (err) {
        if (signal?.aborted) return;
        onError(err);
      }
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, tasks.length) },
    () => worker()
  );
  await Promise.all(workers);
  return results;
}
