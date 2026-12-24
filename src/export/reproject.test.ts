import { describe, expect, it } from "vitest";
import type { Feature } from "geojson";
import { reprojectFeatures } from "./reproject";

function pointFeature(
  lon: number,
  lat: number,
  properties: Feature["properties"] = { name: "p" }
): Feature {
  return {
    type: "Feature",
    properties,
    geometry: { type: "Point", coordinates: [lon, lat] },
  };
}

describe("reprojectFeatures", () => {
  it("maps the zone IX origin to about [0, 0] in easting/northing order", () => {
    const [feature] = reprojectFeatures(
      [pointFeature(139.833333333333, 36)],
      6677
    );
    const [easting, northing] =
      feature.geometry?.type === "Point" ? feature.geometry.coordinates : [];
    expect(easting).toBeCloseTo(0, 3);
    expect(northing).toBeCloseTo(0, 3);
  });

  it("converts Tokyo Station to EPSG:6677 with GIS axis order", () => {
    const [feature] = reprojectFeatures(
      [pointFeature(139.76712, 35.68124)],
      6677
    );
    const coordinates =
      feature.geometry?.type === "Point" ? feature.geometry.coordinates : [];
    // Reference: easting ≈ -5993.372 m, northing ≈ -35362.794 m
    expect(coordinates[0]).toBeCloseTo(-5993.372, 2);
    expect(coordinates[1]).toBeCloseTo(-35362.794, 2);
  });

  it("keeps properties and reprojects every LineString vertex", () => {
    const source: Feature = {
      type: "Feature",
      properties: { ele: 120, level: 1 },
      geometry: {
        type: "LineString",
        coordinates: [
          [139.833333333333, 36],
          [139.76712, 35.68124],
        ],
      },
    };
    const [feature] = reprojectFeatures([source], 6677);
    expect(feature.properties).toEqual({ ele: 120, level: 1 });
    expect(feature.geometry?.type).toBe("LineString");
    if (feature.geometry?.type !== "LineString") return;
    expect(feature.geometry.coordinates[0][0]).toBeCloseTo(0, 3);
    expect(feature.geometry.coordinates[0][1]).toBeCloseTo(0, 3);
    expect(feature.geometry.coordinates[1][0]).toBeCloseTo(-5993.372, 2);
    expect(feature.geometry.coordinates[1][1]).toBeCloseTo(-35362.794, 2);
  });

  it("leaves coordinates unchanged when the target is EPSG:4326", () => {
    const source = pointFeature(139.76712, 35.68124);
    const [feature] = reprojectFeatures([source], 4326);
    expect(feature.geometry).toEqual(source.geometry);
  });
});
