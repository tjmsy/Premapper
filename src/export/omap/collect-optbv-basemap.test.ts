import { describe, expect, it } from "vitest";
import type { Feature } from "geojson";
import {
  mapOptbvFeaturesForOmap,
  sortOptbvOmapFeatures,
  type OptbvOmapFeature,
} from "./collect-optbv-basemap";
import { defaultFeatureVisibility } from "../../feature-visibility";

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

describe("mapOptbvFeaturesForOmap", () => {
  it("drops buildings when the building visibility item is off", () => {
    const building: Feature = {
      ...area,
      properties: { optbv_layer: "BldA", vt_code: 3101 },
    };
    const canopy: Feature = {
      ...area,
      properties: { optbv_layer: "BldA", vt_code: 3111 },
    };
    const visibility = defaultFeatureVisibility();
    visibility.groups.building = false;
    expect(
      mapOptbvFeaturesForOmap([building, canopy], "issprom", visibility).map(
        (item) => item.feature.properties?.vt_code
      )
    ).toEqual([3111]);
  });
});
