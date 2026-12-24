import { describe, expect, it } from "vitest";
import type { Feature } from "geojson";
import {
  sortOptbvOmapFeatures,
  type OptbvOmapFeature,
} from "./collect-optbv-basemap";

const area: Feature = {
  type: "Feature",
  properties: {},
  geometry: {
    type: "Polygon",
    coordinates: [
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
      ],
    ],
  },
};

describe("sortOptbvOmapFeatures", () => {
  it("orders ISOM open land below paved area", () => {
    const mapped: OptbvOmapFeature[] = [
      { feature: area, symbolId: 112 },
      { feature: area, symbolId: 79 },
    ];
    const sorted = sortOptbvOmapFeatures(mapped, "isom").map((m) => m.symbolId);
    expect(sorted).toEqual([79, 112]);
  });
});
