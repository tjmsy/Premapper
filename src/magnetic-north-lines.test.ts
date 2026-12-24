import { describe, expect, it } from "vitest";
import {
  buildMagneticNorthLineFeatures,
  ISSPROM_4000_NORTH_LINE_GROUND_SPACING_M,
  magneticNorthLinesFromExtent,
} from "./magnetic-north-lines";

describe("buildMagneticNorthLineFeatures", () => {
  it("places parallel lines along screen vertical when bearing is 0", () => {
    const lng = 138.4;
    const lat = 35.88;
    const dLng = 0.012;
    const dLat = 0.008;

    const collection = buildMagneticNorthLineFeatures({
      top: { lng, lat: lat + dLat },
      bottom: { lng, lat: lat - dLat },
      left: { lng: lng - dLng, lat },
      right: { lng: lng + dLng, lat },
      bounds: {
        west: lng - dLng,
        south: lat - dLat,
        east: lng + dLng,
        north: lat + dLat,
      },
      groundSpacingM: ISSPROM_4000_NORTH_LINE_GROUND_SPACING_M,
      bufferRatio: 0,
    });

    expect(collection.features.length).toBeGreaterThan(2);

    for (const feature of collection.features) {
      const [start, end] = feature.geometry.coordinates;
      expect(start[0]).toBeCloseTo(end[0], 5);
    }

    const lngs = collection.features.map(
      (f) => f.geometry.coordinates[0][0] as number
    );
    lngs.sort((a, b) => a - b);
    const gaps: number[] = [];
    for (let i = 1; i < lngs.length; i++) {
      gaps.push(lngs[i] - lngs[i - 1]);
    }
    const avgGap =
      gaps.reduce((sum, gap) => sum + gap, 0) / Math.max(gaps.length, 1);
    const metersPerDegLng =
      Math.cos((lat * Math.PI) / 180) * ((2 * Math.PI * 6_378_137) / 360);
    const expectedGapDeg =
      ISSPROM_4000_NORTH_LINE_GROUND_SPACING_M / metersPerDegLng;
    expect(avgGap).toBeCloseTo(expectedGapDeg, 3);
  });

  it("returns empty when spacing direction is degenerate", () => {
    const p = { lng: 1, lat: 2 };
    const collection = buildMagneticNorthLineFeatures({
      top: p,
      bottom: p,
      left: p,
      right: p,
      bounds: { west: 0, south: 0, east: 1, north: 1 },
    });
    expect(collection.features).toHaveLength(0);
  });
});

describe("magneticNorthLinesFromExtent", () => {
  it("follows extent rotation rather than geographic north", () => {
    const collection = magneticNorthLinesFromExtent({
      center: { lng: 138.4, lat: 35.88 },
      widthM: 800,
      heightM: 600,
      rotationDeg: 90,
    });
    expect(collection.features.length).toBeGreaterThan(2);
    for (const feature of collection.features) {
      const [start, end] = feature.geometry.coordinates;
      expect(start[1]).toBeCloseTo(end[1] as number, 4);
    }
  });

  it("includes grid convergence in the preview orientation", () => {
    const collection = magneticNorthLinesFromExtent({
      center: { lng: 138.4, lat: 35.88 },
      widthM: 800,
      heightM: 600,
      rotationDeg: 90,
      convergenceDeg: -0.5,
    });
    expect(collection.features.length).toBeGreaterThan(2);
    for (const feature of collection.features) {
      const [start, end] = feature.geometry.coordinates;
      expect(start[1]).not.toBeCloseTo(end[1] as number, 4);
    }
  });
});
