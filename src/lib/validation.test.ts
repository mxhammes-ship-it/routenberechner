import { describe, expect, it } from "vitest";
import { searchRequestSchema, validateDistanceInput } from "./validation";

describe("validateDistanceInput", () => {
  it("akzeptiert Werte zwischen 5 und 35 km", () => {
    expect(validateDistanceInput("5")).toEqual({ valid: true, value: 5 });
    expect(validateDistanceInput("35")).toEqual({ valid: true, value: 35 });
    expect(validateDistanceInput("18.5")).toEqual({ valid: true, value: 18.5 });
  });

  it("akzeptiert Komma als Dezimaltrennzeichen", () => {
    expect(validateDistanceInput("12,5")).toEqual({ valid: true, value: 12.5 });
  });

  it("lehnt Werte unter 5 km mit deutscher Meldung ab", () => {
    const result = validateDistanceInput("4.5");
    expect(result.valid).toBe(false);
    expect(result.error).toContain("mindestens 5 km");
  });

  it("lehnt Werte über 35 km mit deutscher Meldung ab", () => {
    const result = validateDistanceInput("36");
    expect(result.valid).toBe(false);
    expect(result.error).toContain("höchstens 35 km");
  });

  it("lehnt leere und nicht-numerische Eingaben ab", () => {
    expect(validateDistanceInput("").valid).toBe(false);
    expect(validateDistanceInput("abc").valid).toBe(false);
    expect(validateDistanceInput("1/2").valid).toBe(false);
  });
});

describe("searchRequestSchema", () => {
  const valid = {
    start: { lat: 46.948, lng: 7.4474 },
    distanceKm: 15,
    profile: "flat",
  };

  it("akzeptiert gültige Anfragen", () => {
    expect(searchRequestSchema.safeParse(valid).success).toBe(true);
  });

  it("lehnt Distanzen ausserhalb des Bereichs ab", () => {
    expect(
      searchRequestSchema.safeParse({ ...valid, distanceKm: 4 }).success
    ).toBe(false);
    expect(
      searchRequestSchema.safeParse({ ...valid, distanceKm: 40 }).success
    ).toBe(false);
  });

  it("lehnt unbekannte Profile ab", () => {
    expect(
      searchRequestSchema.safeParse({ ...valid, profile: "steil" }).success
    ).toBe(false);
  });

  it("lehnt ungültige Koordinaten ab", () => {
    expect(
      searchRequestSchema.safeParse({
        ...valid,
        start: { lat: 100, lng: 7 },
      }).success
    ).toBe(false);
  });
});
