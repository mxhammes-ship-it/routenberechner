import { z } from "zod";
import { DISTANCE_LIMITS } from "./config";

export const latLngSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const distanceSchema = z
  .number({ error: "Bitte eine Distanz in Kilometern angeben." })
  .min(DISTANCE_LIMITS.min, {
    error: `Die Distanz muss mindestens ${DISTANCE_LIMITS.min} km betragen.`,
  })
  .max(DISTANCE_LIMITS.max, {
    error: `Die Distanz darf höchstens ${DISTANCE_LIMITS.max} km betragen.`,
  });

export const searchRequestSchema = z.object({
  start: latLngSchema,
  distanceKm: distanceSchema,
  profile: z.enum(["flat", "rolling"]),
});

export type SearchRequestInput = z.infer<typeof searchRequestSchema>;

/**
 * Client-seitige Distanzprüfung mit deutscher Fehlermeldung.
 * Akzeptiert Komma als Dezimaltrennzeichen.
 */
export function validateDistanceInput(raw: string): {
  valid: boolean;
  value?: number;
  error?: string;
} {
  const normalized = raw.trim().replace(",", ".");
  if (normalized === "") {
    return { valid: false, error: "Bitte eine Distanz angeben." };
  }
  const value = Number(normalized);
  if (!Number.isFinite(value)) {
    return { valid: false, error: "Bitte eine gültige Zahl eingeben." };
  }
  const result = distanceSchema.safeParse(value);
  if (!result.success) {
    const message =
      result.error.issues[0]?.message ?? "Ungültige Distanz.";
    return { valid: false, error: message };
  }
  return { valid: true, value };
}
