import type { ElevationProfileId } from "./config";

export interface LatLng {
  lat: number;
  lng: number;
}

/** [lng, lat, ele] wie von GeoJSON geliefert */
export type Coordinate3D = [number, number, number];

export type RouteShape = "loop" | "outAndBack";

export interface ElevationPoint {
  /** kumulierte Distanz in km */
  distanceKm: number;
  /** Höhe über Meer in m */
  elevationM: number;
}

export interface RouteStats {
  distanceKm: number;
  ascentM: number;
  descentM: number;
  minElevationM: number;
  maxElevationM: number;
}

export interface RouteCandidate {
  id: string;
  shape: RouteShape;
  coordinates: Coordinate3D[];
  stats: RouteStats;
  elevationProfile: ElevationPoint[];
  /** 0..1, höher = ruhiger */
  quietness: number;
  /** 0..1, höher = grüner */
  greenness: number;
}

export interface ScoredRoute extends RouteCandidate {
  score: number;
  distanceDeviationKm: number;
  matchLabel: "Sehr guter Treffer" | "Guter Treffer" | "Beste Annäherung";
  elevationStatus: ElevationStatus;
}

export interface ElevationStatus {
  withinProfile: boolean;
  message: string;
}

export interface SearchRequest {
  start: LatLng;
  distanceKm: number;
  profile: ElevationProfileId;
}

export interface SearchResponse {
  routes: SerializedRoute[];
  notice?: string;
}

/** Über die API übertragene, UI-fertige Route */
export interface SerializedRoute {
  id: string;
  shape: RouteShape;
  coordinates: Coordinate3D[];
  stats: RouteStats;
  elevationProfile: ElevationPoint[];
  score: number;
  distanceDeviationKm: number;
  matchLabel: ScoredRoute["matchLabel"];
  elevationStatus: ElevationStatus;
}

export interface SavedRoute {
  id: string;
  name: string;
  createdAt: string;
  start: LatLng;
  requestedDistanceKm: number;
  requestedProfile: ElevationProfileId;
  route: SerializedRoute;
}

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "MISSING_API_KEY"
  | "INVALID_API_KEY"
  | "RATE_LIMITED"
  | "SERVICE_UNAVAILABLE"
  | "NO_ROUTES_FOUND"
  | "INTERNAL_ERROR";

export interface ApiError {
  error: ApiErrorCode;
  message: string;
}
