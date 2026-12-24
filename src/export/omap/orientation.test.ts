import { describe, expect, it } from "vitest";
import {
  omapExportOrientationNote,
  omapGeorefMagneticFromGrivation,
} from "./orientation";

describe("omapGeorefMagneticFromGrivation", () => {
  it("derives declination from grivation and convergence", () => {
    const { grivationDeg, declinationDeg } = omapGeorefMagneticFromGrivation(
      -6,
      35.68,
      139.7,
      6677
    );
    expect(grivationDeg).toBe(-6);
    expect(declinationDeg).not.toBe(grivationDeg);
  });
});

describe("omapExportOrientationNote", () => {
  it("includes grivation and optional detail", () => {
    expect(omapExportOrientationNote(-6.5)).toContain("-6.5");
    expect(omapExportOrientationNote(-6.5, "テスト参照")).toContain(
      "テスト参照"
    );
  });
});
