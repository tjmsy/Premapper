import { describe, expect, it } from "vitest";
import { planeRectangularZoneByEpsg } from "../zone";
import {
  computeOmapMagnetic,
  gsiDeclination2020WestDeg,
  mapperDeclinationEastDeg,
  mapperGridConvergenceDeg,
  roundMapperAngleDeg,
} from "./magnetic";
import { wmmDeclinationEastDeg } from "./wmm";

describe("gsiDeclination2020WestDeg", () => {
  it("matches GSI calculation example for Tokyo (≈7°36.5′ west)", () => {
    const west = gsiDeclination2020WestDeg(35.68, 139.7);
    const westDeg = Math.floor(west);
    const westMin = (west - westDeg) * 60;
    expect(westDeg).toBe(7);
    expect(westMin).toBeCloseTo(36.5, 0);
  });
});

describe("computeOmapMagnetic", () => {
  it("sets declination east-positive and grivation = declination − convergence", () => {
    const lat = 35.68;
    const lon = 139.7;
    const { declinationDeg, grivationDeg, source } = computeOmapMagnetic(
      lat,
      lon,
      6677
    );
    expect(source).toBe("gsi-2020");
    const zone = planeRectangularZoneByEpsg(6677)!;
    const gamma = mapperGridConvergenceDeg(lat, lon, zone.proj4);
    expect(declinationDeg).toBe(roundMapperAngleDeg(grivationDeg + gamma));
  });

  it("can use WMM instead of GSI", () => {
    const lat = 35.68;
    const lon = 139.7;
    const at = new Date("2026-01-15T00:00:00Z");
    const wmm = wmmDeclinationEastDeg(lat, lon, at);
    const fromMapper = mapperDeclinationEastDeg(lat, lon, {
      source: "wmm",
      at,
    });
    expect(fromMapper).toBe(wmm);
    const { source, declinationDeg, grivationDeg } = computeOmapMagnetic(
      lat,
      lon,
      6677,
      { source: "wmm", at }
    );
    expect(source).toBe("wmm");
    const zone = planeRectangularZoneByEpsg(6677)!;
    const gamma = mapperGridConvergenceDeg(lat, lon, zone.proj4);
    expect(declinationDeg).toBe(roundMapperAngleDeg(grivationDeg + gamma));
  });
});
