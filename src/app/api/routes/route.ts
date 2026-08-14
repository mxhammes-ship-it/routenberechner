import { NextResponse } from "next/server";
import { searchRequestSchema } from "@/lib/validation";
import { generateCandidates } from "@/lib/server/candidates";
import { OrsClient, OrsError } from "@/lib/server/orsClient";
import { rankCandidates } from "@/lib/scoring";
import { RESULT_COUNT } from "@/lib/config";
import type { ApiError, SearchResponse, SerializedRoute } from "@/lib/types";

export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "VALIDATION_ERROR", "Ungültige Anfrage.");
  }

  const parsed = searchRequestSchema.safeParse(body);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ?? "Ungültige Eingaben.";
    return errorResponse(400, "VALIDATION_ERROR", message);
  }

  let client: OrsClient;
  try {
    client = new OrsClient();
  } catch {
    return errorResponse(
      500,
      "MISSING_API_KEY",
      "Der OpenRouteService-API-Key ist nicht konfiguriert. Bitte OPENROUTESERVICE_API_KEY in .env.local setzen."
    );
  }

  const { start, distanceKm, profile } = parsed.data;

  try {
    const { candidates, rateLimited } = await generateCandidates(
      client,
      start,
      distanceKm,
      request.signal
    );

    if (candidates.length === 0) {
      if (rateLimited) {
        return errorResponse(
          429,
          "RATE_LIMITED",
          "Das Anfrage-Limit des Routing-Diensts ist erreicht. Bitte in einigen Minuten erneut versuchen."
        );
      }
      return errorResponse(
        404,
        "NO_ROUTES_FOUND",
        "Für diesen Startpunkt konnte keine passende Laufstrecke berechnet werden. Bitte einen anderen Startpunkt wählen."
      );
    }

    const ranked = rankCandidates(candidates, distanceKm, profile);
    const routes: SerializedRoute[] = ranked.map((r) => ({
      id: r.id,
      shape: r.shape,
      coordinates: r.coordinates,
      stats: r.stats,
      elevationProfile: r.elevationProfile,
      score: r.score,
      distanceDeviationKm: r.distanceDeviationKm,
      matchLabel: r.matchLabel,
      elevationStatus: r.elevationStatus,
    }));

    const response: SearchResponse = { routes };
    if (routes.length < RESULT_COUNT) {
      response.notice = rateLimited
        ? "Wegen des Anfrage-Limits konnten nicht alle Varianten berechnet werden. Es werden nur die gefundenen Routen angezeigt."
        : `Es konnten nur ${routes.length === 1 ? "eine sinnvolle Route" : `${routes.length} sinnvolle Routen`} berechnet werden. Weitere Varianten waren zu ähnlich oder nicht berechenbar.`;
    }

    return NextResponse.json(response);
  } catch (err) {
    if (err instanceof OrsError) {
      switch (err.kind) {
        case "missing_key":
          return errorResponse(
            500,
            "MISSING_API_KEY",
            "Der OpenRouteService-API-Key ist nicht konfiguriert."
          );
        case "invalid_key":
          return errorResponse(
            500,
            "INVALID_API_KEY",
            "Der OpenRouteService-API-Key ist ungültig. Bitte den Key in .env.local prüfen."
          );
        case "rate_limited":
          return errorResponse(
            429,
            "RATE_LIMITED",
            "Das Anfrage-Limit des Routing-Diensts ist erreicht. Bitte in einigen Minuten erneut versuchen."
          );
        default:
          return errorResponse(
            502,
            "SERVICE_UNAVAILABLE",
            "Der Routing-Dienst ist zurzeit nicht erreichbar. Bitte später erneut versuchen."
          );
      }
    }
    return errorResponse(
      500,
      "INTERNAL_ERROR",
      "Bei der Routensuche ist ein unerwarteter Fehler aufgetreten."
    );
  }
}

function errorResponse(
  status: number,
  error: ApiError["error"],
  message: string
): NextResponse {
  return NextResponse.json({ error, message } satisfies ApiError, { status });
}
