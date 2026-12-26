import { describe, expect, it } from "vitest";
import type { Feature } from "geojson";
import { mergeBasemapOmapFeatures } from "./basemap-omap-features";
import { backgroundFeatureFromBounds } from "./background-extent";
import { defaultFeatureVisibility } from "../../feature-visibility";

const park: Feature = {
  type: "Feature",
  properties: { class: "park", _ofmSourceLayer: "landcover" },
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

const forest: Feature = {
  type: "Feature",
  properties: { class: "wood", _ofmSourceLayer: "landcover" },
  geometry: park.geometry,
};

describe("mergeBasemapOmapFeatures", () => {
  it("sorts background, park and forest from back to front", () => {
    const merged = mergeBasemapOmapFeatures([], [forest], "issprom", {
      background: backgroundFeatureFromBounds({
        west: 0,
        south: 0,
        east: 1,
        north: 1,
      }),
      parks: [park],
    });
    expect(merged.map((item) => item.symbolId)).toEqual([185, 186, 81]);
  });

  it("omits parks when park visibility is off", () => {
    const visibility = defaultFeatureVisibility();
    visibility.groups.park = false;
    const merged = mergeBasemapOmapFeatures([], [forest], "issprom", {
      parks: [park],
      visibility,
    });
    expect(merged.map((item) => item.symbolId)).toEqual([81]);
  });

  it("omits only the unchecked park source condition", () => {
    const visibility = defaultFeatureVisibility();
    visibility.conditions["park:landcover:class:park"] = false;
    const garden: Feature = {
      ...park,
      properties: {
        class: "grass",
        subclass: "garden",
        _ofmSourceLayer: "landcover",
      },
    };
    const merged = mergeBasemapOmapFeatures([], [forest], "issprom", {
      parks: [park, garden],
      visibility,
    });
    expect(merged.map((item) => item.symbolId)).toEqual([186, 81]);
    expect(merged[0]?.feature.properties?.subclass).toBe("garden");
  });
});
