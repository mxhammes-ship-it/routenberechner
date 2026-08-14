export function formatKm(km: number): string {
  return `${km.toLocaleString("de-CH", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} km`;
}

export function formatDeviation(deviationKm: number): string {
  const sign = deviationKm >= 0 ? "+" : "−";
  const abs = Math.abs(deviationKm).toLocaleString("de-CH", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  return `${sign}${abs} km`;
}

export function formatMeters(m: number): string {
  return `${Math.round(m).toLocaleString("de-CH")} m`;
}

export function formatHm(m: number): string {
  return `${Math.round(m).toLocaleString("de-CH")} hm`;
}
