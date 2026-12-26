import { describe, expect, it } from "vitest";
import isomOms from "../public/assets/isom_10000.oms.omap?raw";
import isspromOms from "../public/assets/issprom_4000.oms.omap?raw";
import {
  defaultFeatureVisibility,
  FEATURE_VISIBILITY_ITEMS,
  FEATURE_VISIBILITY_SOURCES,
  featureVisibilityClassificationsForSource,
  featureVisibilityItemsForSource,
  isOfmLandcoverFeatureVisible,
  isOptbvFeatureVisible,
  filterBasemapFeaturesByKind,
  isFeatureVisibilityId,
  ofmLandcoverFeatureVisibilityId,
  omsSymbolsForFeatureVisibility,
  optbvFeatureVisibilityId,
} from "./feature-visibility";
import { omsSymbolCatalogFromTemplate } from "./export/omap/oms-symbols";
import {
  contourLineLayer,
  formLineLayer,
  indexContourLineLayer,
  highwayPreviewLayers,
  isomRoadLayers,
  optbvFillLayers,
  optbvLineLayers,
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
    ...highwayPreviewLayers(),
    ...optbvFillLayers(),
    ...optbvLineLayers(),
    ...ofmLandcoverPreviewLayers(),
  ].map((layer) => layer.id)
);

describe("feature visibility catalog", () => {
  it("defaults every feature to visible", () => {
    const visibility = defaultFeatureVisibility();
    expect(Object.keys(visibility.groups)).toHaveLength(
      FEATURE_VISIBILITY_ITEMS.length
    );
    expect(Object.values(visibility.groups).every(Boolean)).toBe(true);
    expect(Object.values(visibility.conditions).every(Boolean)).toBe(true);
    expect(
      FEATURE_VISIBILITY_ITEMS.find((item) => item.id === "building")
        ?.conditions
    ).toHaveLength(3);
    expect(
      FEATURE_VISIBILITY_ITEMS.find((item) => item.id === "forest")?.conditions
    ).toHaveLength(1);
    expect(isFeatureVisibilityId("building")).toBe(true);
    expect(isFeatureVisibilityId("not-a-feature")).toBe(false);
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

  it("shows the OMS symbols written for each source feature", () => {
    const catalogs = {
      isom: omsSymbolCatalogFromTemplate(isomOms),
      issprom: omsSymbolCatalogFromTemplate(isspromOms),
    };
    expect(
      omsSymbolsForFeatureVisibility("building", "isom", catalogs.isom).map(
        (symbol) => symbol.code
      )
    ).toEqual(["521"]);
    expect(
      omsSymbolsForFeatureVisibility(
        "building",
        "issprom",
        catalogs.issprom
      ).map((symbol) => symbol.code)
    ).toEqual(["521.900"]);
    expect(
      omsSymbolsForFeatureVisibility("road", "isom", catalogs.isom).map(
        (symbol) => symbol.code
      )
    ).toEqual(["503", "502.3", "502.4", "502.5", "502.6"]);
    expect(
      omsSymbolsForFeatureVisibility("highway", "isom", catalogs.isom).map(
        (symbol) => symbol.code
      )
    ).toEqual(["503.1", "502.7", "502.8", "502.9", "502.10"]);
    expect(
      omsSymbolsForFeatureVisibility(
        "highway",
        "issprom",
        catalogs.issprom
      ).map((symbol) => symbol.code)
    ).toEqual(["503.1", "502.7", "502.8", "502.9", "502.10"]);
    expect(
      omsSymbolsForFeatureVisibility("boulder", "isom", catalogs.isom)
    ).toEqual([{ code: "208", name: "岩石地" }]);
    expect(
      omsSymbolsForFeatureVisibility("orchard", "isom", catalogs.isom).map(
        (symbol) => symbol.code
      )
    ).toEqual(["413"]);
    for (const specification of ["isom", "issprom"] as const) {
      for (const item of FEATURE_VISIBILITY_ITEMS) {
        expect(
          omsSymbolsForFeatureVisibility(
            item.id,
            specification,
            catalogs[specification]
          ).length
        ).toBeGreaterThan(0);
      }
    }
  });

  it("labels OPTBV and OFM items with source schema expressions", () => {
    const labels = Object.fromEntries(
      FEATURE_VISIBILITY_ITEMS.map((item) => [item.id, item.label])
    );
    expect(labels.building).toBe(
      "BldA 3101 普通建物\nBldA 3102 堅ろう建物\nBldA 3103 高層建物"
    );
    expect(labels["prominent-line"]).toBeUndefined();
    expect(
      FEATURE_VISIBILITY_ITEMS.some((item) => item.label.includes("坑口"))
    ).toBe(false);
    expect(labels.road).toContain("RdCL 2701 ２条道路中心線 通常部");
    expect(labels.road).toContain("RdEdg 2201 道路縁 通常部 通常部");
    expect(labels.highway).toContain("RdCL 2701 ２条道路中心線 通常部");
    expect(labels.highway).toContain("vt_motorway=1");
    expect(labels.highway).toContain("vt_rdctg=高速自動車国道等");
    expect(labels["uncrossable-water"]).toContain("WL 5302");
    expect(labels.railway).toContain(
      "RailCL 8201 鉄道中心線（vt_rtcode=路面・索道以外）"
    );
    expect(labels.forest).toBe("landcover class=wood");
    expect(labels.pitch).toBe("landuse class=pitch");
    expect(labels["open-land"]).toContain(
      "subclass=golf_course, scrub, shrubbery, park"
    );
    expect(labels.park).toContain("landuse class=playground");
    expect(labels.contours).toBe("主曲線");
    for (const item of FEATURE_VISIBILITY_ITEMS) {
      expect(item.label.length, item.id).toBeGreaterThan(0);
    }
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
      optbvFeatureVisibilityId(
        {
          optbv_layer: "RdCL",
          vt_code: 2701,
          vt_rnkWidth: "3m未満",
          vt_motorway: 1,
        },
        "isom"
      )
    ).toBe("highway");
    expect(
      optbvFeatureVisibilityId(
        {
          optbv_layer: "RdCL",
          vt_code: 2701,
          vt_rdctg: "高速自動車国道等",
        },
        "issprom"
      )
    ).toBe("highway");
    expect(
      optbvFeatureVisibilityId(
        { optbv_layer: "RdCL", vt_code: 2701, vt_rnkWidth: "5.5m-13m未満" },
        "issprom"
      )
    ).toBeNull();
    expect(
      optbvFeatureVisibilityId(
        { optbv_layer: "StrctLine", vt_code: 4202 },
        "issprom"
      )
    ).toBeNull();
    expect(
      ofmLandcoverFeatureVisibilityId("landcover", { subclass: "vineyard" })
    ).toBe("orchard");
    expect(ofmLandcoverFeatureVisibilityId("landuse", { class: "pitch" })).toBe(
      "pitch"
    );
  });

  it("hides mapped features when their catalog item is off", () => {
    const visibility = defaultFeatureVisibility();
    visibility.groups.building = false;
    visibility.groups.forest = false;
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
    visibility.groups.contours = false;
    visibility.groups.road = false;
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

  it("keeps ISSprOM pavement when only highways are hidden", () => {
    const line = {
      type: "Feature" as const,
      properties: {},
      geometry: { type: "LineString" as const, coordinates: [] },
    };
    const visibility = defaultFeatureVisibility();
    visibility.groups.highway = false;
    const filtered = filterBasemapFeaturesByKind(
      {
        "paved-area": [line],
        "road-edges": [line],
      },
      visibility
    );
    expect(filtered.featuresByKind["paved-area"]).toHaveLength(1);
    expect(filtered.featuresByKind["road-edges"]).toHaveLength(1);
    expect(
      isOptbvFeatureVisible(
        {
          optbv_layer: "RdCL",
          vt_code: 2701,
          vt_motorway: "1",
        },
        "issprom",
        visibility
      )
    ).toBe(false);
  });

  it("hides only the unchecked source condition inside a symbol group", () => {
    const visibility = defaultFeatureVisibility();
    visibility.conditions["building:BldA:3101"] = false;
    expect(
      isOptbvFeatureVisible(
        { optbv_layer: "BldA", vt_code: 3101 },
        "issprom",
        visibility
      )
    ).toBe(false);
    expect(
      isOptbvFeatureVisible(
        { optbv_layer: "BldA", vt_code: 3102 },
        "issprom",
        visibility
      )
    ).toBe(true);
    visibility.conditions["cultivated:landcover:subclass:farm"] = false;
    expect(
      isOfmLandcoverFeatureVisible(
        "landcover",
        { subclass: "farm" },
        visibility
      )
    ).toBe(false);
    expect(
      isOfmLandcoverFeatureVisible(
        "landcover",
        { subclass: "farmland" },
        visibility
      )
    ).toBe(true);
  });

  it("drops only the hidden road-edge condition from export collections", () => {
    const edge = (vt_code: number) => ({
      type: "Feature" as const,
      properties: { vt_code },
      geometry: { type: "LineString" as const, coordinates: [] },
    });
    const visibility = defaultFeatureVisibility();
    visibility.conditions["road:RdEdg:2201"] = false;
    const filtered = filterBasemapFeaturesByKind(
      {
        "paved-area": [edge(2201)],
        "road-edges": [edge(2201), edge(2203)],
      },
      visibility
    );
    expect(filtered.featuresByKind["paved-area"]).toHaveLength(1);
    expect(
      filtered.featuresByKind["road-edges"]?.map(
        (feature) => feature.properties?.vt_code
      )
    ).toEqual([2203]);
  });
});
