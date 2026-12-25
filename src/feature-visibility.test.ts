import { describe, expect, it } from "vitest";
import {
  defaultFeatureVisibility,
  FEATURE_VISIBILITY_ITEMS,
  FEATURE_VISIBILITY_SOURCES,
  featureVisibilityClassificationsForSource,
  featureVisibilityItemsForSource,
  isOfmLandcoverFeatureVisible,
  isOptbvFeatureVisible,
  filterBasemapFeaturesByKind,
  ofmLandcoverFeatureVisibilityId,
  optbvFeatureVisibilityId,
} from "./feature-visibility";
import {
  contourLineLayer,
  formLineLayer,
  indexContourLineLayer,
  isomRoadLayers,
  optbvFillLayers,
  optbvLineAndPointLayers,
  pavedAreaFillLayer,
  roadEdgeLineLayer,
} from "./map-style/issprom-preview";
import { ofmLandcoverPreviewLayers } from "./map-style/ofm-landcover-preview";

const previewLayerIds = new Set(
  [
    contourLineLayer(),
    indexContourLineLayer(),
    formLineLayer(),
    pavedAreaFillLayer(),
    roadEdgeLineLayer(),
    ...isomRoadLayers(),
    ...optbvFillLayers(),
    ...optbvLineAndPointLayers(),
    ...ofmLandcoverPreviewLayers(),
  ].map((layer) => layer.id)
);

describe("feature visibility catalog", () => {
  it("defaults every feature to visible", () => {
    const visibility = defaultFeatureVisibility();
    expect(Object.keys(visibility)).toHaveLength(
      FEATURE_VISIBILITY_ITEMS.length
    );
    expect(Object.values(visibility).every(Boolean)).toBe(true);
  });

  it("orders each source by ISOM classification and code", () => {
    for (const source of FEATURE_VISIBILITY_SOURCES) {
      const items = featureVisibilityItemsForSource(source.id);
      const codes = items.map((item) => item.isomCode);
      expect(codes).toEqual([...codes].sort((a, b) => a - b));
      const groupedIds = featureVisibilityClassificationsForSource(
        source.id
      ).flatMap((group) => group.items.map((item) => item.id));
      expect(groupedIds).toEqual(items.map((item) => item.id));
    }
    expect(
      featureVisibilityClassificationsForSource("optbv").map(
        (group) => group.classification.label
      )
    ).toEqual(["地形", "岩と崖", "水と湿地", "人工特徴物"]);
    expect(
      featureVisibilityClassificationsForSource("ofm").map(
        (group) => group.classification.label
      )
    ).toEqual(["岩と崖", "水と湿地", "植生", "人工特徴物", "その他"]);
  });

  it("maps every catalog item to existing preview layers", () => {
    const catalogLayerIds = FEATURE_VISIBILITY_ITEMS.flatMap(
      (item) => item.previewLayerIds
    );
    expect(new Set(catalogLayerIds).size).toBe(catalogLayerIds.length);
    for (const layerId of catalogLayerIds) {
      expect(previewLayerIds.has(layerId), layerId).toBe(true);
    }
  });

  it("classifies OPTBV and OFM features into catalog ids", () => {
    expect(
      optbvFeatureVisibilityId(
        { optbv_layer: "BldA", vt_code: 3101 },
        "issprom"
      )
    ).toBe("building");
    expect(
      optbvFeatureVisibilityId(
        { optbv_layer: "RdCL", vt_code: 2701, vt_rnkWidth: "3m未満" },
        "isom"
      )
    ).toBe("road");
    expect(
      ofmLandcoverFeatureVisibilityId("landcover", { subclass: "vineyard" })
    ).toBe("orchard");
    expect(ofmLandcoverFeatureVisibilityId("landuse", { class: "pitch" })).toBe(
      "pitch"
    );
  });

  it("hides mapped features when their catalog item is off", () => {
    const visibility = defaultFeatureVisibility();
    visibility.building = false;
    visibility.forest = false;
    expect(
      isOptbvFeatureVisible(
        { optbv_layer: "BldA", vt_code: 3101 },
        "issprom",
        visibility
      )
    ).toBe(false);
    expect(
      isOptbvFeatureVisible(
        { optbv_layer: "BldA", vt_code: 3111 },
        "issprom",
        visibility
      )
    ).toBe(true);
    expect(
      isOfmLandcoverFeatureVisible("landcover", { class: "wood" }, visibility)
    ).toBe(false);
  });

  it("drops hidden contour and road kinds from export collections", () => {
    const line = {
      type: "Feature" as const,
      properties: {},
      geometry: { type: "LineString" as const, coordinates: [] },
    };
    const visibility = defaultFeatureVisibility();
    visibility.contours = false;
    visibility.road = false;
    const filtered = filterBasemapFeaturesByKind(
      {
        contours: [line],
        "index-contours": [line],
        formlines: [line],
        "paved-area": [line],
        "road-edges": [line],
      },
      visibility
    );
    expect(filtered.featuresByKind.contours).toBeUndefined();
    expect(filtered.featuresByKind["paved-area"]).toBeUndefined();
    expect(filtered.featuresByKind["index-contours"]).toHaveLength(1);
    expect(filtered.totalFeatures).toBe(2);
  });
});
