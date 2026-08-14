"use client";

import { DISTANCE_LIMITS, ELEVATION_PROFILES, type ElevationProfileId } from "@/lib/config";

interface SearchBarProps {
  distanceInput: string;
  onDistanceChange: (value: string) => void;
  distanceError: string | null;
  profile: ElevationProfileId | null;
  onProfileChange: (profile: ElevationProfileId) => void;
  canSearch: boolean;
  isSearching: boolean;
  onSearch: () => void;
  hint: string | null;
}

export default function SearchBar({
  distanceInput,
  onDistanceChange,
  distanceError,
  profile,
  onProfileChange,
  canSearch,
  isSearching,
  onSearch,
  hint,
}: SearchBarProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-stone-700">
            Distanz (km)
          </span>
          <input
            type="number"
            inputMode="decimal"
            min={DISTANCE_LIMITS.min}
            max={DISTANCE_LIMITS.max}
            step={DISTANCE_LIMITS.step}
            value={distanceInput}
            onChange={(e) => onDistanceChange(e.target.value)}
            placeholder="z. B. 18"
            className="w-32 rounded-lg border border-stone-300 bg-white px-3 py-2 text-base shadow-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
          />
        </label>

        <fieldset className="flex flex-col gap-1">
          <legend className="text-sm font-medium text-stone-700">
            Streckenprofil
          </legend>
          <div className="flex overflow-hidden rounded-lg border border-stone-300 shadow-sm">
            {(
              Object.entries(ELEVATION_PROFILES) as [
                ElevationProfileId,
                (typeof ELEVATION_PROFILES)[ElevationProfileId],
              ][]
            ).map(([id, def]) => (
              <button
                key={id}
                type="button"
                onClick={() => onProfileChange(id)}
                aria-pressed={profile === id}
                className={`px-4 py-2 text-base transition-colors ${
                  profile === id
                    ? "bg-teal-700 text-white"
                    : "bg-white text-stone-700 hover:bg-stone-100"
                }`}
              >
                {def.label}
              </button>
            ))}
          </div>
        </fieldset>

        <button
          type="button"
          onClick={onSearch}
          disabled={!canSearch || isSearching}
          className="rounded-lg bg-teal-700 px-6 py-2 text-base font-medium text-white shadow-sm transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-stone-300"
        >
          {isSearching ? "Suche läuft …" : "Routen finden"}
        </button>
      </div>

      {distanceError && (
        <p className="text-sm text-red-700">{distanceError}</p>
      )}
      {!distanceError && hint && (
        <p className="text-sm text-stone-500">{hint}</p>
      )}
    </div>
  );
}
