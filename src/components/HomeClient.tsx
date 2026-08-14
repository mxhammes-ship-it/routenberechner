"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { APP_NAME, type ElevationProfileId } from "@/lib/config";
import { validateDistanceInput } from "@/lib/validation";
import {
  buildDefaultName,
  loadSavedRoutes,
  persistRoutes,
} from "@/lib/storage";
import type {
  ApiError,
  LatLng,
  SavedRoute,
  SearchResponse,
  SerializedRoute,
} from "@/lib/types";
import SearchBar from "./SearchBar";
import ResultCards from "./ResultCards";
import ElevationChart from "./ElevationChart";
import SavedRoutesPanel from "./SavedRoutesPanel";

const MapView = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-stone-100 text-stone-500">
      Karte wird geladen …
    </div>
  ),
});

type SearchState = "idle" | "searching" | "success" | "error";

export default function HomeClient() {
  const [start, setStart] = useState<LatLng | null>(null);
  const [distanceInput, setDistanceInput] = useState("");
  const [profile, setProfile] = useState<ElevationProfileId | null>(null);
  const [searchState, setSearchState] = useState<SearchState>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [results, setResults] = useState<SerializedRoute[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [fitKey, setFitKey] = useState(0);

  const [savedRoutes, setSavedRoutes] = useState<SavedRoute[]>([]);
  const [corruptedCount, setCorruptedCount] = useState(0);
  const [showSaved, setShowSaved] = useState(false);
  const [saveDialogRoute, setSaveDialogRoute] = useState<SerializedRoute | null>(
    null
  );
  const [saveName, setSaveName] = useState("");

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    // localStorage ist erst nach dem Mount verfügbar (SSR-Hydration),
    // daher muss der initiale Ladevorgang in einem Effect erfolgen.
    const { routes, corruptedCount } = loadSavedRoutes();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSavedRoutes(routes);
    setCorruptedCount(corruptedCount);
  }, []);

  const distanceValidation =
    distanceInput === "" ? null : validateDistanceInput(distanceInput);
  const distanceError =
    distanceValidation && !distanceValidation.valid
      ? (distanceValidation.error ?? null)
      : null;
  const distanceValue = distanceValidation?.valid
    ? distanceValidation.value
    : undefined;

  const canSearch =
    start !== null && distanceValue !== undefined && profile !== null;

  const missingHint = (() => {
    if (searchState === "searching") return null;
    const missing: string[] = [];
    if (!start) missing.push("Startpunkt auf der Karte wählen");
    if (distanceInput === "") missing.push("Distanz angeben");
    if (!profile) missing.push("Streckenprofil wählen");
    if (missing.length === 0) return null;
    return `Noch offen: ${missing.join(", ")}.`;
  })();

  const handleMapClick = useCallback(
    (point: LatLng) => {
      if (searchState === "searching") return;
      setStart(point);
    },
    [searchState]
  );

  const handleSearch = useCallback(async () => {
    if (!canSearch || !start || distanceValue === undefined || !profile) return;
    if (searchState === "searching") return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setSearchState("searching");
    setErrorMessage(null);
    setNotice(null);
    setResults([]);
    setSelectedRouteId(null);

    try {
      const response = await fetch("/api/routes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          start,
          distanceKm: distanceValue,
          profile,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as
          | ApiError
          | null;
        setErrorMessage(
          data?.message ??
            "Bei der Routensuche ist ein Fehler aufgetreten. Bitte erneut versuchen."
        );
        setSearchState("error");
        return;
      }

      const data = (await response.json()) as SearchResponse;
      if (data.routes.length === 0) {
        setErrorMessage(
          "Es konnte keine passende Laufstrecke gefunden werden. Bitte Startpunkt oder Distanz anpassen."
        );
        setSearchState("error");
        return;
      }

      setResults(data.routes);
      setSelectedRouteId(data.routes[0]?.id ?? null);
      setNotice(data.notice ?? null);
      setFitKey((k) => k + 1);
      setSearchState("success");
    } catch (err) {
      if (controller.signal.aborted) return;
      void err;
      setErrorMessage(
        "Der Routing-Dienst ist zurzeit nicht erreichbar. Bitte später erneut versuchen."
      );
      setSearchState("error");
    }
  }, [canSearch, start, distanceValue, profile, searchState]);

  const selectedRoute =
    results.find((r) => r.id === selectedRouteId) ?? null;

  const openSaveDialog = useCallback(
    (routeId: string) => {
      const route = results.find((r) => r.id === routeId);
      if (!route || distanceValue === undefined || !profile) return;
      setSaveName(buildDefaultName(distanceValue, profile));
      setSaveDialogRoute(route);
    },
    [results, distanceValue, profile]
  );

  const handleSaveConfirm = useCallback(() => {
    if (!saveDialogRoute || !start || distanceValue === undefined || !profile)
      return;
    const name = saveName.trim();
    if (!name) return;
    const saved: SavedRoute = {
      id: `saved-${Date.now()}`,
      name,
      createdAt: new Date().toISOString(),
      start,
      requestedDistanceKm: distanceValue,
      requestedProfile: profile,
      route: saveDialogRoute,
    };
    const next = [saved, ...savedRoutes];
    setSavedRoutes(next);
    persistRoutes(next);
    setSaveDialogRoute(null);
  }, [saveDialogRoute, start, distanceValue, profile, saveName, savedRoutes]);

  const handleOpenSaved = useCallback((saved: SavedRoute) => {
    abortRef.current?.abort();
    setStart(saved.start);
    setDistanceInput(String(saved.requestedDistanceKm).replace(".", ","));
    setProfile(saved.requestedProfile);
    setResults([saved.route]);
    setSelectedRouteId(saved.route.id);
    setNotice(`Gespeicherte Route «${saved.name}» geöffnet.`);
    setErrorMessage(null);
    setSearchState("success");
    setFitKey((k) => k + 1);
    setShowSaved(false);
  }, []);

  const handleRename = useCallback(
    (id: string, newName: string) => {
      const next = savedRoutes.map((r) =>
        r.id === id ? { ...r, name: newName } : r
      );
      setSavedRoutes(next);
      persistRoutes(next);
    },
    [savedRoutes]
  );

  const handleDelete = useCallback(
    (id: string) => {
      const next = savedRoutes.filter((r) => r.id !== id);
      setSavedRoutes(next);
      persistRoutes(next);
    },
    [savedRoutes]
  );

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-6 px-6 py-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-teal-900">
          {APP_NAME}
        </h1>
        <button
          type="button"
          onClick={() => setShowSaved(true)}
          className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 shadow-sm transition-colors hover:bg-stone-50"
        >
          Gespeicherte Routen ({savedRoutes.length})
        </button>
      </header>

      <SearchBar
        distanceInput={distanceInput}
        onDistanceChange={setDistanceInput}
        distanceError={distanceError}
        profile={profile}
        onProfileChange={setProfile}
        canSearch={canSearch}
        isSearching={searchState === "searching"}
        onSearch={handleSearch}
        hint={missingHint}
      />

      <div className="relative h-[520px] overflow-hidden rounded-xl border border-stone-200 shadow-sm">
        <MapView
          start={start}
          routes={results}
          selectedRouteId={selectedRouteId}
          onMapClick={handleMapClick}
          onRouteClick={setSelectedRouteId}
          fitKey={fitKey}
        />
        {!start && searchState === "idle" && (
          <div className="pointer-events-none absolute inset-x-0 top-3 z-[500] flex justify-center">
            <p className="rounded-full bg-white/95 px-4 py-2 text-sm text-stone-700 shadow">
              Klicke auf die Karte, um den Startpunkt zu setzen.
            </p>
          </div>
        )}
        {searchState === "searching" && (
          <div className="absolute inset-0 z-[600] flex items-center justify-center bg-white/60">
            <p className="rounded-full bg-white px-5 py-2.5 text-base font-medium text-teal-900 shadow-lg">
              Wir suchen passende Laufstrecken …
            </p>
          </div>
        )}
      </div>

      {errorMessage && (
        <p className="rounded-lg bg-red-50 p-4 text-sm text-red-800">
          {errorMessage}
        </p>
      )}
      {notice && searchState === "success" && (
        <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">
          {notice}
        </p>
      )}

      {searchState === "success" && results.length > 0 && (
        <>
          <section aria-label="Gefundene Routen">
            <h2 className="mb-3 text-lg font-semibold">Gefundene Routen</h2>
            <ResultCards
              routes={results}
              selectedRouteId={selectedRouteId}
              onSelect={setSelectedRouteId}
              onSave={openSaveDialog}
            />
          </section>
          {selectedRoute && <ElevationChart route={selectedRoute} />}
        </>
      )}

      {showSaved && (
        <SavedRoutesPanel
          routes={savedRoutes}
          corruptedCount={corruptedCount}
          onOpen={handleOpenSaved}
          onRename={handleRename}
          onDelete={handleDelete}
          onClose={() => setShowSaved(false)}
        />
      )}

      {saveDialogRoute && (
        <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/30">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveConfirm();
            }}
            className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl"
          >
            <h2 className="text-lg font-semibold">Route speichern</h2>
            <label className="mt-3 block">
              <span className="text-sm text-stone-600">Name</span>
              <input
                autoFocus
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
              />
            </label>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSaveDialogRoute(null)}
                className="rounded-lg px-4 py-2 text-sm text-stone-600 hover:bg-stone-100"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                disabled={saveName.trim() === ""}
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:bg-stone-300"
              >
                Speichern
              </button>
            </div>
          </form>
        </div>
      )}

      <footer className="pb-4 text-center text-xs text-stone-400">
        Kartendaten © OpenStreetMap-Mitwirkende · Routing von OpenRouteService
      </footer>
    </div>
  );
}
