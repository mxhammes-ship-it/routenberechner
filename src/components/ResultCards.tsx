"use client";

import { formatDeviation, formatHm, formatKm } from "@/lib/format";
import { ROUTE_COLORS } from "@/lib/routeColors";
import type { SerializedRoute } from "@/lib/types";

interface ResultCardsProps {
  routes: SerializedRoute[];
  selectedRouteId: string | null;
  onSelect: (id: string) => void;
  onSave: (id: string) => void;
}

const SHAPE_LABELS = { loop: "Rundweg", outAndBack: "Hin & zurück" } as const;

export default function ResultCards({
  routes,
  selectedRouteId,
  onSelect,
  onSave,
}: ResultCardsProps) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {routes.map((route, index) => {
        const isSelected = route.id === selectedRouteId;
        const color = ROUTE_COLORS[index % ROUTE_COLORS.length];
        return (
          <div
            key={route.id}
            role="button"
            tabIndex={0}
            onClick={() => onSelect(route.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") onSelect(route.id);
            }}
            className={`cursor-pointer rounded-xl border bg-white p-4 text-left shadow-sm transition-all ${
              isSelected
                ? "border-teal-600 ring-2 ring-teal-600/25"
                : "border-stone-200 hover:border-stone-300"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className="inline-block h-3 w-3 rounded-full"
                  style={{ backgroundColor: color }}
                />
                <span className="font-semibold">Route {index + 1}</span>
              </div>
              <span className="text-xs text-stone-500">
                {SHAPE_LABELS[route.shape]}
              </span>
            </div>

            <p className="mt-1 text-sm font-medium text-teal-800">
              {route.matchLabel}
            </p>

            <dl className="mt-3 space-y-1 text-sm text-stone-700">
              <div className="flex justify-between">
                <dt>Distanz</dt>
                <dd className="font-medium">
                  {formatKm(route.stats.distanceKm)}{" "}
                  <span className="text-stone-400">
                    ({formatDeviation(route.distanceDeviationKm)})
                  </span>
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>Anstieg</dt>
                <dd className="font-medium">{formatHm(route.stats.ascentM)}</dd>
              </div>
            </dl>

            <p
              className={`mt-2 text-xs ${
                route.elevationStatus.withinProfile
                  ? "text-stone-500"
                  : "text-amber-700"
              }`}
            >
              {route.elevationStatus.message}
            </p>

            {isSelected && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSave(route.id);
                }}
                className="mt-3 w-full rounded-lg border border-teal-700 px-3 py-1.5 text-sm font-medium text-teal-800 transition-colors hover:bg-teal-50"
              >
                Route speichern
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
