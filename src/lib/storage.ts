import { z } from "zod";
import type { SavedRoute } from "./types";

const STORAGE_KEY = "laufrunde.savedRoutes";
const CURRENT_VERSION = 1;

const coordinateSchema = z.tuple([z.number(), z.number(), z.number()]);

const savedRouteSchema = z.object({
  id: z.string(),
  name: z.string(),
  createdAt: z.string(),
  start: z.object({ lat: z.number(), lng: z.number() }),
  requestedDistanceKm: z.number(),
  requestedProfile: z.enum(["flat", "rolling"]),
  route: z.object({
    id: z.string(),
    shape: z.enum(["loop", "outAndBack"]),
    coordinates: z.array(coordinateSchema),
    stats: z.object({
      distanceKm: z.number(),
      ascentM: z.number(),
      descentM: z.number(),
      minElevationM: z.number(),
      maxElevationM: z.number(),
    }),
    elevationProfile: z.array(
      z.object({ distanceKm: z.number(), elevationM: z.number() })
    ),
    score: z.number(),
    distanceDeviationKm: z.number(),
    matchLabel: z.enum(["Sehr guter Treffer", "Guter Treffer", "Beste Annäherung"]),
    elevationStatus: z.object({
      withinProfile: z.boolean(),
      message: z.string(),
    }),
  }),
});

const storageSchema = z.object({
  version: z.number(),
  routes: z.array(z.unknown()),
});

export interface LoadResult {
  routes: SavedRoute[];
  /** Anzahl beschädigter Einträge, die verworfen wurden */
  corruptedCount: number;
}

/**
 * Parst und migriert den rohen localStorage-Inhalt.
 * Beschädigte Einzeleinträge werden verworfen, gültige bleiben erhalten.
 * Als Funktion über dem Rohstring gehalten, damit sie ohne Browser testbar ist.
 */
export function parseStoredRoutes(raw: string | null): LoadResult {
  if (raw === null || raw === "") return { routes: [], corruptedCount: 0 };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { routes: [], corruptedCount: 1 };
  }

  const container = storageSchema.safeParse(parsed);
  if (!container.success) return { routes: [], corruptedCount: 1 };

  const migrated = migrate(container.data);

  const routes: SavedRoute[] = [];
  let corruptedCount = 0;
  for (const entry of migrated.routes) {
    const result = savedRouteSchema.safeParse(entry);
    if (result.success) {
      routes.push(result.data);
    } else {
      corruptedCount++;
    }
  }
  return { routes, corruptedCount };
}

/**
 * Migrationskette: Ältere Versionen werden schrittweise auf die aktuelle
 * Struktur gehoben. Version 1 ist die Ausgangsversion, daher aktuell
 * keine Transformationen; unbekannte (neuere) Versionen werden
 * unverändert durchgereicht und Einträge einzeln validiert.
 */
function migrate(data: { version: number; routes: unknown[] }): {
  version: number;
  routes: unknown[];
} {
  return { ...data, version: CURRENT_VERSION };
}

export function serializeRoutes(routes: SavedRoute[]): string {
  return JSON.stringify({ version: CURRENT_VERSION, routes });
}

export function loadSavedRoutes(): LoadResult {
  if (typeof window === "undefined") return { routes: [], corruptedCount: 0 };
  return parseStoredRoutes(window.localStorage.getItem(STORAGE_KEY));
}

export function persistRoutes(routes: SavedRoute[]): void {
  window.localStorage.setItem(STORAGE_KEY, serializeRoutes(routes));
}

export function buildDefaultName(
  distanceKm: number,
  profile: "flat" | "rolling",
  date = new Date()
): string {
  const km = distanceKm.toLocaleString("de-CH", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  });
  const label = profile === "flat" ? "flach" : "wellig";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return `${km} km ${label} – ${day}.${month}.${year}`;
}
