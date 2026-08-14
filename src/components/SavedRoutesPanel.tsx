"use client";

import { useState } from "react";
import { formatHm, formatKm } from "@/lib/format";
import type { SavedRoute } from "@/lib/types";

interface SavedRoutesPanelProps {
  routes: SavedRoute[];
  corruptedCount: number;
  onOpen: (route: SavedRoute) => void;
  onRename: (id: string, newName: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export default function SavedRoutesPanel({
  routes,
  corruptedCount,
  onOpen,
  onRename,
  onDelete,
  onClose,
}: SavedRoutesPanelProps) {
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  return (
    <div className="fixed inset-0 z-[1000] flex items-start justify-end bg-black/30">
      <div className="h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Gespeicherte Routen</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-1 text-sm text-stone-600 hover:bg-stone-100"
          >
            Schliessen
          </button>
        </div>

        {corruptedCount > 0 && (
          <p className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            {corruptedCount === 1
              ? "Ein gespeicherter Eintrag war beschädigt und wurde übersprungen."
              : `${corruptedCount} gespeicherte Einträge waren beschädigt und wurden übersprungen.`}
          </p>
        )}

        {routes.length === 0 ? (
          <p className="text-sm text-stone-500">
            Noch keine Routen gespeichert. Wähle nach einer Suche eine Route aus
            und speichere sie.
          </p>
        ) : (
          <ul className="space-y-3">
            {routes.map((saved) => (
              <li
                key={saved.id}
                className="rounded-xl border border-stone-200 p-4"
              >
                {renamingId === saved.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const trimmed = renameValue.trim();
                      if (trimmed) onRename(saved.id, trimmed);
                      setRenamingId(null);
                    }}
                    className="flex gap-2"
                  >
                    <input
                      autoFocus
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      className="flex-1 rounded-lg border border-stone-300 px-2 py-1 text-sm"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-teal-700 px-3 py-1 text-sm text-white"
                    >
                      OK
                    </button>
                  </form>
                ) : (
                  <p className="font-medium">{saved.name}</p>
                )}
                <p className="mt-1 text-sm text-stone-600">
                  {formatKm(saved.route.stats.distanceKm)} ·{" "}
                  {formatHm(saved.route.stats.ascentM)} ·{" "}
                  {saved.route.shape === "loop" ? "Rundweg" : "Hin & zurück"}
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => onOpen(saved)}
                    className="rounded-lg bg-teal-700 px-3 py-1 text-sm font-medium text-white hover:bg-teal-800"
                  >
                    Öffnen
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingId(saved.id);
                      setRenameValue(saved.name);
                    }}
                    className="rounded-lg border border-stone-300 px-3 py-1 text-sm text-stone-700 hover:bg-stone-50"
                  >
                    Umbenennen
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(saved.id)}
                    className="rounded-lg border border-red-200 px-3 py-1 text-sm text-red-700 hover:bg-red-50"
                  >
                    Löschen
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
