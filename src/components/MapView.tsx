"use client";

import { useEffect, useMemo } from "react";
import {
  MapContainer,
  Marker,
  Polyline,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import { BERN_CENTER, INITIAL_ZOOM, TILE_CONFIG } from "@/lib/config";
import { ROUTE_COLORS } from "@/lib/routeColors";
import type { LatLng, SerializedRoute } from "@/lib/types";

const startIcon = L.divIcon({
  className: "",
  html: `<div style="width:18px;height:18px;border-radius:9999px;background:#0f766e;border:3px solid white;box-shadow:0 1px 4px rgba(0,0,0,0.4)"></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

interface MapViewProps {
  start: LatLng | null;
  routes: SerializedRoute[];
  selectedRouteId: string | null;
  onMapClick: (point: LatLng) => void;
  onRouteClick: (routeId: string) => void;
  /** ändert sich, wenn der Kartenausschnitt neu gesetzt werden soll */
  fitKey: number;
}

function ClickHandler({ onClick }: { onClick: (p: LatLng) => void }) {
  useMapEvents({
    click: (e) => onClick({ lat: e.latlng.lat, lng: e.latlng.lng }),
  });
  return null;
}

function FitBounds({
  routes,
  fitKey,
}: {
  routes: SerializedRoute[];
  fitKey: number;
}) {
  const map = useMap();
  useEffect(() => {
    if (routes.length === 0) return;
    const bounds = L.latLngBounds(
      routes.flatMap((r) =>
        r.coordinates.map((c) => [c[1], c[0]] as [number, number])
      )
    );
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [40, 40] });
    }
    // fitKey steuert bewusst, wann neu gezoomt wird
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, map]);
  return null;
}

function RouteLines({
  routes,
  selectedRouteId,
  onRouteClick,
}: {
  routes: SerializedRoute[];
  selectedRouteId: string | null;
  onRouteClick: (id: string) => void;
}) {
  const lines = useMemo(
    () =>
      routes.map((route, index) => ({
        route,
        color: ROUTE_COLORS[index % ROUTE_COLORS.length] ?? "#0d9488",
        positions: route.coordinates.map(
          (c) => [c[1], c[0]] as [number, number]
        ),
      })),
    [routes]
  );

  const unselected = lines.filter((l) => l.route.id !== selectedRouteId);
  const selected = lines.filter((l) => l.route.id === selectedRouteId);

  return (
    <>
      {[...unselected, ...selected].map(({ route, color, positions }) => {
        const isSelected = route.id === selectedRouteId;
        return (
          <Polyline
            key={route.id}
            positions={positions}
            pathOptions={{
              color,
              weight: isSelected ? 6 : 3,
              opacity: isSelected ? 0.95 : 0.45,
            }}
            eventHandlers={{ click: () => onRouteClick(route.id) }}
          />
        );
      })}
    </>
  );
}

export default function MapView({
  start,
  routes,
  selectedRouteId,
  onMapClick,
  onRouteClick,
  fitKey,
}: MapViewProps) {
  return (
    <MapContainer
      center={BERN_CENTER}
      zoom={INITIAL_ZOOM}
      className="h-full w-full"
      scrollWheelZoom
    >
      <TileLayer
        url={TILE_CONFIG.url}
        attribution={TILE_CONFIG.attribution}
        maxZoom={TILE_CONFIG.maxZoom}
      />
      <ClickHandler onClick={onMapClick} />
      <FitBounds routes={routes} fitKey={fitKey} />
      <RouteLines
        routes={routes}
        selectedRouteId={selectedRouteId}
        onRouteClick={onRouteClick}
      />
      {start && <Marker position={[start.lat, start.lng]} icon={startIcon} />}
    </MapContainer>
  );
}
