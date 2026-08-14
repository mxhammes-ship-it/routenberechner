export const APP_NAME = "Laufrunde";

export const BERN_CENTER: [number, number] = [46.948, 7.4474];
export const INITIAL_ZOOM = 13;

export const TILE_CONFIG = {
  url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  attribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende',
  maxZoom: 19,
} as const;

export const DISTANCE_LIMITS = {
  min: 5,
  max: 35,
  step: 0.5,
} as const;

export const ELEVATION_PROFILES = {
  flat: { label: "Flach", minGain: 0, maxGain: 20 },
  rolling: { label: "Wellig", minGain: 21, maxGain: 100 },
} as const;

export type ElevationProfileId = keyof typeof ELEVATION_PROFILES;

export const ROUTING_CONFIG = {
  profile: "foot-walking",
  preference: "recommended",
  // Ruhige und grüne Wege bevorzugen (0..1)
  weightings: { quiet: 0.8, green: 0.6 },
  avoidFeatures: ["ferries", "fords"],
  extraInfo: ["green", "noise", "surface", "waytype", "steepness", "suitability"],
  roundTripSeeds: [1, 17, 42, 73],
  roundTripPoints: 4,
  // Himmelsrichtungen (Grad) für Hin-und-zurück-Wendepunkte
  outAndBackBearings: [0, 60, 120, 180, 240, 300],
  maxConcurrentRequests: 2,
  maxRetries: 2,
  requestTimeoutMs: 20000,
} as const;

export const SCORING_WEIGHTS = {
  distance: 0.45,
  elevation: 0.35,
  quietness: 0.12,
  greenness: 0.08,
} as const;

export const OVERLAP_THRESHOLD = 0.85;
export const RESULT_COUNT = 3;
