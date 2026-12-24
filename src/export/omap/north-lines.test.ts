import { describe, expect, it } from "vitest";
import {
  computeOmapMagnetic,
  mapperGridConvergenceDeg,
  ensureZoneProj4ForEpsg,
  roundMapperAngleDeg,
} from "./magnetic";
import { projectedMagneticNorthLinesFromExtent } from "./north-lines";
import { projectedToNative } from "./coords";
import proj4 from "proj4";

function angleFromVertical(
  x0: number,
  y0: number,
  x1: number,
  y1: number
): number {
  let angle = (Math.atan2(x1 - x0, -(y1 - y0)) * 180) / Math.PI;
  if (angle > 90) angle -= 180;
  if (angle < -90) angle += 180;
  return angle;
}

describe("projectedMagneticNorthLinesFromExtent", () => {
  it("exports north lines parallel to map north after grivation rotation", () => {
    const lat = 35;
    const lon = 135;
    const epsg = 6674;
    const magnetic = computeOmapMagnetic(lat, lon, epsg);
    const convergenceDeg = mapperGridConvergenceDeg(
      lat,
      lon,
      ensureZoneProj4ForEpsg(epsg)
    );
    const grivationDeg = roundMapperAngleDeg(magnetic.grivationDeg);
    const extent = {
      center: { lng: lon, lat },
      widthM: 800,
      heightM: 1200,
      rotationDeg: magnetic.grivationDeg,
      convergenceDeg,
    };
    const lines = projectedMagneticNorthLinesFromExtent(
      extent,
      epsg,
      grivationDeg,
      120
    );
    expect(lines.length).toBeGreaterThan(2);

    const [easting, northing] = proj4("EPSG:4326", `EPSG:${epsg}`, [
      lon,
      lat,
    ]) as [number, number];
    const ref = {
      easting,
      northing,
      grivationDeg,
      scale: 4000,
    };

    for (const line of lines) {
      const [start, end] = line.geometry.coordinates;
      const [x0, y0] = projectedToNative(start[0]!, start[1]!, ref);
      const [x1, y1] = projectedToNative(end[0]!, end[1]!, ref);
      expect(Math.abs(angleFromVertical(x0, y0, x1, y1))).toBeLessThan(0.01);
    }
  });
});
