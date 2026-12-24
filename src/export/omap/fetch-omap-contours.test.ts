import { describe, expect, it } from "vitest";
import type { FeaturesByKind } from "./build";
import { replaceContourFeaturesInBasemap } from "./fetch-omap-contours";

describe("replaceContourFeaturesInBasemap", () => {
  it("replaces contour kinds and updates the feature count", () => {
    const before: FeaturesByKind = {
      contours: [
        {
          type: "Feature",
          properties: {},
          geometry: { type: "LineString", coordinates: [] },
        },
      ],
      "paved-area": [
        {
          type: "Feature",
          properties: {},
          geometry: { type: "Polygon", coordinates: [] },
        },
      ],
    };
    const replaced = replaceContourFeaturesInBasemap(before, 2, {
      formlines: [
        {
          type: "Feature",
          properties: {},
          geometry: { type: "LineString", coordinates: [[0, 0]] },
        },
        {
          type: "Feature",
          properties: {},
          geometry: { type: "LineString", coordinates: [[1, 1]] },
        },
      ],
    });
    expect(replaced.featuresByKind.contours).toBeUndefined();
    expect(replaced.featuresByKind.formlines).toHaveLength(2);
    expect(replaced.featuresByKind["paved-area"]).toHaveLength(1);
    expect(replaced.totalFeatures).toBe(3);
  });
});
