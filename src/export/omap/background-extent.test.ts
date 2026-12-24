import { describe, expect, it } from "vitest";
import { extentCorners, type ExportExtent } from "../../export-extent";
import {
  backgroundFeatureFromBounds,
  backgroundFeatureFromExtent,
} from "./background-extent";

const extent: ExportExtent = {
  center: { lng: 138.4, lat: 35.88 },
  widthM: 800,
  heightM: 600,
  rotationDeg: 25,
};

describe("backgroundFeatureFromExtent", () => {
  it("closes the rotated extent rectangle", () => {
    const feature = backgroundFeatureFromExtent(extent);
    const corners = extentCorners(extent);
    expect(feature.geometry.type).toBe("Polygon");
    if (feature.geometry.type !== "Polygon") return;
    const ring = feature.geometry.coordinates[0];
    expect(ring).toHaveLength(5);
    expect(ring?.[0]).toEqual([corners.bottomLeft.lng, corners.bottomLeft.lat]);
    expect(ring?.[1]).toEqual([
      corners.bottomRight.lng,
      corners.bottomRight.lat,
    ]);
    expect(ring?.[2]).toEqual([corners.topRight.lng, corners.topRight.lat]);
    expect(ring?.[3]).toEqual([corners.topLeft.lng, corners.topLeft.lat]);
    expect(ring?.[4]).toEqual(ring?.[0]);
  });
});

describe("backgroundFeatureFromBounds", () => {
  it("closes the view bounds rectangle", () => {
    const feature = backgroundFeatureFromBounds({
      west: 138.3,
      south: 35.8,
      east: 138.5,
      north: 35.9,
    });
    expect(feature.geometry).toEqual({
      type: "Polygon",
      coordinates: [
        [
          [138.3, 35.8],
          [138.5, 35.8],
          [138.5, 35.9],
          [138.3, 35.9],
          [138.3, 35.8],
        ],
      ],
    });
  });
});
