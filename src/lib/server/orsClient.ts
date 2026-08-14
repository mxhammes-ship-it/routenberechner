import { ROUTING_CONFIG } from "../config";
import type { Coordinate3D } from "../types";

const ORS_BASE_URL = "https://api.openrouteservice.org/v2/directions";

export class OrsError extends Error {
  constructor(
    message: string,
    public readonly kind:
      | "missing_key"
      | "invalid_key"
      | "rate_limited"
      | "unreachable"
      | "bad_request"
      | "no_route"
  ) {
    super(message);
    this.name = "OrsError";
  }
}

interface OrsExtraInfo {
  /** [fromIndex, toIndex, value] */
  values: [number, number, number][];
}

interface OrsGeoJsonFeature {
  geometry: { coordinates: Coordinate3D[] };
  properties: {
    summary?: { distance?: number; duration?: number };
    ascent?: number;
    descent?: number;
    extras?: Record<string, OrsExtraInfo>;
  };
}

export interface OrsRouteResult {
  coordinates: Coordinate3D[];
  distanceM: number;
  ascentM: number;
  descentM: number;
  extras: Record<string, OrsExtraInfo>;
}

interface RoutingProvider {
  roundTrip(
    start: { lat: number; lng: number },
    lengthM: number,
    seed: number,
    signal?: AbortSignal
  ): Promise<OrsRouteResult>;
  pointToPoint(
    start: { lat: number; lng: number },
    end: { lat: number; lng: number },
    signal?: AbortSignal
  ): Promise<OrsRouteResult>;
}

/**
 * Gekapselter OpenRouteService-Client. Der API-Key wird ausschliesslich
 * serverseitig aus der Umgebung gelesen und verlässt den Server nie.
 */
export class OrsClient implements RoutingProvider {
  private readonly apiKey: string;

  constructor(apiKey = process.env.OPENROUTESERVICE_API_KEY) {
    if (!apiKey) {
      throw new OrsError(
        "OPENROUTESERVICE_API_KEY ist nicht gesetzt.",
        "missing_key"
      );
    }
    this.apiKey = apiKey;
  }

  async roundTrip(
    start: { lat: number; lng: number },
    lengthM: number,
    seed: number,
    signal?: AbortSignal
  ): Promise<OrsRouteResult> {
    return this.request(
      {
        coordinates: [[start.lng, start.lat]],
        options: {
          ...this.commonOptions(),
          round_trip: {
            length: Math.round(lengthM),
            points: ROUTING_CONFIG.roundTripPoints,
            seed,
          },
        },
      },
      signal
    );
  }

  async pointToPoint(
    start: { lat: number; lng: number },
    end: { lat: number; lng: number },
    signal?: AbortSignal
  ): Promise<OrsRouteResult> {
    return this.request(
      {
        coordinates: [
          [start.lng, start.lat],
          [end.lng, end.lat],
        ],
        options: this.commonOptions(),
      },
      signal
    );
  }

  private commonOptions() {
    return {
      avoid_features: [...ROUTING_CONFIG.avoidFeatures],
      profile_params: {
        weightings: {
          quiet: ROUTING_CONFIG.weightings.quiet,
          green: ROUTING_CONFIG.weightings.green,
        },
      },
    };
  }

  private async request(
    body: Record<string, unknown>,
    signal?: AbortSignal
  ): Promise<OrsRouteResult> {
    const url = `${ORS_BASE_URL}/${ROUTING_CONFIG.profile}/geojson`;
    const payload = {
      ...body,
      elevation: true,
      instructions: false,
      preference: ROUTING_CONFIG.preference,
      extra_info: [...ROUTING_CONFIG.extraInfo],
    };

    let lastError: OrsError | null = null;
    for (let attempt = 0; attempt <= ROUTING_CONFIG.maxRetries; attempt++) {
      if (attempt > 0) {
        await delay(500 * 2 ** (attempt - 1), signal);
      }
      try {
        return await this.performRequest(url, payload, signal);
      } catch (err) {
        if (signal?.aborted) throw err;
        if (err instanceof OrsError) {
          lastError = err;
          // Nur temporäre Fehler erneut versuchen
          if (err.kind !== "rate_limited" && err.kind !== "unreachable") {
            throw err;
          }
        } else {
          throw err;
        }
      }
    }
    throw lastError ?? new OrsError("Routing fehlgeschlagen.", "unreachable");
  }

  private async performRequest(
    url: string,
    payload: Record<string, unknown>,
    signal?: AbortSignal
  ): Promise<OrsRouteResult> {
    const timeoutSignal = AbortSignal.timeout(ROUTING_CONFIG.requestTimeoutMs);
    const combined = signal
      ? AbortSignal.any([signal, timeoutSignal])
      : timeoutSignal;

    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: this.apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
        signal: combined,
      });
    } catch (err) {
      if (signal?.aborted) throw err;
      throw new OrsError("Routing-Dienst nicht erreichbar.", "unreachable");
    }

    if (response.status === 401 || response.status === 403) {
      throw new OrsError("API-Key ungültig oder abgelaufen.", "invalid_key");
    }
    if (response.status === 429) {
      throw new OrsError("Rate Limit erreicht.", "rate_limited");
    }
    if (response.status === 404 || response.status === 400) {
      throw new OrsError("Keine Route für diese Anfrage gefunden.", "no_route");
    }
    if (!response.ok) {
      throw new OrsError(
        `Routing-Dienst antwortete mit Status ${response.status}.`,
        "unreachable"
      );
    }

    const data = (await response.json()) as {
      features?: OrsGeoJsonFeature[];
    };
    const feature = data.features?.[0];
    if (!feature || feature.geometry.coordinates.length < 2) {
      throw new OrsError("Antwort enthält keine Route.", "no_route");
    }

    return {
      coordinates: feature.geometry.coordinates,
      distanceM: feature.properties.summary?.distance ?? 0,
      ascentM: feature.properties.ascent ?? 0,
      descentM: feature.properties.descent ?? 0,
      extras: feature.properties.extras ?? {},
    };
  }
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true }
    );
  });
}

export type { RoutingProvider, OrsExtraInfo };
