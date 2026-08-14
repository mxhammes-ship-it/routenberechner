import {
  ELEVATION_PROFILES,
  OVERLAP_THRESHOLD,
  RESULT_COUNT,
  SCORING_WEIGHTS,
  type ElevationProfileId,
} from "./config";
import { routeOverlap } from "./geo";
import type { ElevationStatus, RouteCandidate, ScoredRoute } from "./types";

/**
 * Distanz-Score (0..1): 1 bei exakter Länge, linear fallend;
 * 0 ab 30 % Abweichung.
 */
export function distanceScore(actualKm: number, targetKm: number): number {
  if (targetKm <= 0) return 0;
  const deviation = Math.abs(actualKm - targetKm) / targetKm;
  return Math.max(0, 1 - deviation / 0.3);
}

/**
 * Höhen-Score (0..1): 1 innerhalb des Profilbereichs,
 * ausserhalb linear fallend; 0 ab 100 hm Abstand zum Bereich.
 */
export function elevationScore(
  ascentM: number,
  profile: ElevationProfileId
): number {
  const { minGain, maxGain } = ELEVATION_PROFILES[profile];
  if (ascentM >= minGain && ascentM <= maxGain) return 1;
  const distanceToRange =
    ascentM < minGain ? minGain - ascentM : ascentM - maxGain;
  return Math.max(0, 1 - distanceToRange / 100);
}

export function totalScore(
  candidate: RouteCandidate,
  targetKm: number,
  profile: ElevationProfileId
): number {
  return (
    SCORING_WEIGHTS.distance * distanceScore(candidate.stats.distanceKm, targetKm) +
    SCORING_WEIGHTS.elevation * elevationScore(candidate.stats.ascentM, profile) +
    SCORING_WEIGHTS.quietness * candidate.quietness +
    SCORING_WEIGHTS.greenness * candidate.greenness
  );
}

export function elevationStatus(
  ascentM: number,
  profile: ElevationProfileId
): ElevationStatus {
  const { minGain, maxGain } = ELEVATION_PROFILES[profile];
  const rounded = Math.round(ascentM);
  if (ascentM >= minGain && ascentM <= maxGain) {
    return { withinProfile: true, message: "Im gewünschten Profil" };
  }
  if (ascentM > maxGain) {
    return {
      withinProfile: false,
      message: `Über dem gewünschten Profil: ${rounded} statt maximal ${maxGain} hm`,
    };
  }
  return {
    withinProfile: false,
    message: `Unter dem gewünschten Profil: ${rounded} statt mindestens ${minGain} hm`,
  };
}

export function matchLabel(score: number): ScoredRoute["matchLabel"] {
  if (score >= 0.85) return "Sehr guter Treffer";
  if (score >= 0.65) return "Guter Treffer";
  return "Beste Annäherung";
}

/**
 * Bewertet alle Kandidaten, entfernt nahezu identische Routen
 * (Überlappung > Grenzwert relativ zu bereits gewählten) und liefert
 * die besten drei. Reicht die Vielfalt nicht für drei Ergebnisse,
 * wird der Grenzwert kontrolliert gelockert.
 */
export function rankCandidates(
  candidates: RouteCandidate[],
  targetKm: number,
  profile: ElevationProfileId
): ScoredRoute[] {
  const scored = candidates
    .map((c) => ({
      ...c,
      score: totalScore(c, targetKm, profile),
      distanceDeviationKm: c.stats.distanceKm - targetKm,
      matchLabel: matchLabel(totalScore(c, targetKm, profile)),
      elevationStatus: elevationStatus(c.stats.ascentM, profile),
    }))
    .sort((a, b) => b.score - a.score);

  const thresholds = [OVERLAP_THRESHOLD, 0.92, 0.98];
  for (const threshold of thresholds) {
    const selected = selectDiverse(scored, threshold);
    if (selected.length >= RESULT_COUNT) return selected;
    if (threshold === thresholds[thresholds.length - 1]) return selected;
  }
  return [];
}

function selectDiverse(
  scored: ScoredRoute[],
  overlapThreshold: number
): ScoredRoute[] {
  const selected: ScoredRoute[] = [];
  for (const candidate of scored) {
    if (selected.length >= RESULT_COUNT) break;
    const isDuplicate = selected.some(
      (s) => routeOverlap(s.coordinates, candidate.coordinates) > overlapThreshold
    );
    if (!isDuplicate) selected.push(candidate);
  }
  return selected;
}
