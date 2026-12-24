import { describe, expect, it } from "vitest";
import { wmmDeclinationEastDeg } from "./wmm";

describe("wmmDeclinationEastDeg", () => {
  it("returns finite declination for Tokyo", () => {
    const decl = wmmDeclinationEastDeg(
      35.68,
      139.7,
      new Date("2026-01-15T00:00:00Z")
    );
    expect(Number.isFinite(decl)).toBe(true);
    expect(decl).toBeLessThan(0);
    expect(decl).toBeGreaterThan(-12);
  });
});
