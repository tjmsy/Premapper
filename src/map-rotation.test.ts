import { describe, expect, it } from "vitest";
import { formatMapRotationDeg, parseMapRotationDeg } from "./map-rotation";

describe("map rotation parsing", () => {
  it("parses decimal degrees and empty as zero", () => {
    expect(parseMapRotationDeg("")).toBe(0);
    expect(parseMapRotationDeg("-7.5")).toBe(-7.5);
    expect(parseMapRotationDeg("8°")).toBe(8);
  });

  it("rejects non-numeric input", () => {
    expect(parseMapRotationDeg("abc")).toBeNull();
  });

  it("formats rounded degrees", () => {
    expect(formatMapRotationDeg(-6.125)).toBe("-6.12");
  });
});
