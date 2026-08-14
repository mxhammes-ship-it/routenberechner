"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import { formatHm, formatMeters } from "@/lib/format";
import type { SerializedRoute } from "@/lib/types";

export default function ElevationChart({ route }: { route: SerializedRoute }) {
  const { minElevationM, maxElevationM, ascentM } = route.stats;
  const domainMin = Math.floor((minElevationM - 10) / 10) * 10;
  const domainMax = Math.ceil((maxElevationM + 10) / 10) * 10;

  return (
    <section aria-label="Höhenprofil">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">Höhenprofil</h2>
        <p className="text-sm text-stone-600">
          Tiefster Punkt {formatMeters(minElevationM)} · Höchster Punkt{" "}
          {formatMeters(maxElevationM)} · Anstieg gesamt {formatHm(ascentM)}
        </p>
      </div>
      <div className="h-56 w-full rounded-xl border border-stone-200 bg-white p-2 shadow-sm">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={route.elevationProfile}
            margin={{ top: 8, right: 16, bottom: 4, left: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
            <XAxis
              dataKey="distanceKm"
              type="number"
              domain={[0, "dataMax"]}
              tickFormatter={(v: number) => v.toFixed(0)}
              label={{ value: "km", position: "insideBottomRight", offset: -2 }}
              stroke="#78716c"
              fontSize={12}
            />
            <YAxis
              domain={[domainMin, domainMax]}
              tickFormatter={(v: number) => v.toFixed(0)}
              label={{ value: "m ü. M.", angle: -90, position: "insideLeft" }}
              stroke="#78716c"
              fontSize={12}
              width={56}
            />
            <Area
              type="monotone"
              dataKey="elevationM"
              stroke="#0f766e"
              strokeWidth={2}
              fill="#0f766e"
              fillOpacity={0.15}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
