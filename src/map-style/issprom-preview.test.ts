import { describe, expect, it } from "vitest";
import {
  OPTBV_TEMPLATE_SYMBOL,
  symbolIdForOptbvFeature,
} from "../export/omap/optbv-symbol";
import { OPTBV_BLDA_UNDERZOOM_SOURCE_ID } from "../export/omap/collect-optbv-basemap";
import {
  OPTBV_BLDA_UNDERZOOM_PROTOCOL,
  OPTBV_VECTOR_TILE_URL,
  optbvBldAUnderzoomVectorSource,
  contourLineLayer,
  indexContourLineLayer,
  optbvFillLayers,
  optbvLineLayers,
  highwayPreviewLayers,
  isomRoadLayers,
  optbvPreviewSymbolId,
  optbvVectorSource,
} from "./issprom-preview";

const samples: {
  properties: Record<string, unknown>;
  symbolId: number | null;
}[] = [
  {
    properties: { optbv_layer: "BldA", vt_code: 3101 },
    symbolId: OPTBV_TEMPLATE_SYMBOL.buildingFill,
  },
  {
    properties: { optbv_layer: "BldA", vt_code: "3111" },
    symbolId: OPTBV_TEMPLATE_SYMBOL.canopyFill,
  },
  {
    properties: { optbv_layer: "WA", vt_code: 5100 },
    symbolId: OPTBV_TEMPLATE_SYMBOL.uncrossableWaterFill,
  },
  {
    properties: { optbv_layer: "WA", vt_code: 5201 },
    symbolId: OPTBV_TEMPLATE_SYMBOL.uncrossableWaterFill,
  },
  {
    properties: { optbv_layer: "WL", vt_code: 5302 },
    symbolId: OPTBV_TEMPLATE_SYMBOL.uncrossableWaterBank,
  },
  {
    properties: { optbv_layer: "WL", vt_code: 5233 },
    symbolId: OPTBV_TEMPLATE_SYMBOL.uncrossableWaterBank,
  },
  {
    properties: { optbv_layer: "Cstline", vt_code: 5101 },
    symbolId: OPTBV_TEMPLATE_SYMBOL.uncrossableWaterBank,
  },
  {
    properties: { optbv_layer: "RvrCL", vt_code: 5301 },
    symbolId: OPTBV_TEMPLATE_SYMBOL.smallWatercourse,
  },
  {
    properties: { optbv_layer: "RvrCL", vt_code: 5321 },
    symbolId: OPTBV_TEMPLATE_SYMBOL.minorWatercourse,
  },
  {
    properties: { optbv_layer: "RvrCL", vt_code: 5322 },
    symbolId: null,
  },
  {
    properties: { optbv_layer: "WStrL", vt_code: 5511 },
    symbolId: OPTBV_TEMPLATE_SYMBOL.bridge,
  },
  {
    properties: { optbv_layer: "WStrA", vt_code: 5411 },
    symbolId: null,
  },
  {
    properties: { optbv_layer: "WStrL", vt_code: 5521 },
    symbolId: null,
  },
  {
    properties: { optbv_layer: "WStrA", vt_code: 5401 },
    symbolId: null,
  },
  {
    properties: { optbv_layer: "WStrL", vt_code: 5501 },
    symbolId: null,
  },
  {
    properties: { optbv_layer: "RdCL", vt_code: 2722 },
    symbolId: OPTBV_TEMPLATE_SYMBOL.footpath,
  },
  {
    properties: {
      optbv_layer: "RdCL",
      vt_code: 2701,
      vt_rnkwidth: "3m未満",
      vt_motorway: 1,
    },
    symbolId: 191,
  },
  {
    properties: {
      optbv_layer: "RdCL",
      vt_code: 2701,
      vt_rnkwidth: "5.5m-13m未満",
    },
    symbolId: null,
  },
  {
    properties: { optbv_layer: "RdCL", vt_code: 2731 },
    symbolId: OPTBV_TEMPLATE_SYMBOL.stairway,
  },
  {
    properties: { optbv_layer: "TpgphArea", vt_code: 7401 },
    symbolId: OPTBV_TEMPLATE_SYMBOL.uncrossableMarshFill,
  },
  {
    properties: { optbv_layer: "TpgphArea", vt_code: 7403 },
    symbolId: OPTBV_TEMPLATE_SYMBOL.openSandyGround,
  },
  {
    properties: { optbv_layer: "TpgphLine", vt_code: 7511 },
    symbolId: OPTBV_TEMPLATE_SYMBOL.impassableCliffTagLine,
  },
  {
    properties: { optbv_layer: "RailTrCL", vt_code: 2801 },
    symbolId: OPTBV_TEMPLATE_SYMBOL.railway,
  },
  {
    properties: { optbv_layer: "RailTrCL", vt_code: 2831 },
    symbolId: OPTBV_TEMPLATE_SYMBOL.tramway,
  },
  {
    properties: {
      optbv_layer: "RailCL",
      vt_code: 8201,
      vt_rtcode: "JR",
    },
    symbolId: OPTBV_TEMPLATE_SYMBOL.railway,
  },
  {
    properties: {
      optbv_layer: "RailCL",
      vt_code: 8201,
      vt_rtcode: "路面",
    },
    symbolId: OPTBV_TEMPLATE_SYMBOL.tramway,
  },
  {
    properties: {
      optbv_layer: "RailCL",
      vt_code: 8201,
      vt_rtcode: "索道",
    },
    symbolId: OPTBV_TEMPLATE_SYMBOL.powerLine,
  },
  {
    properties: {
      optbv_layer: "RailCL",
      vt_code: 8201,
      vt_rtcode: "路面",
      vt_railstate: "地下",
    },
    symbolId: null,
  },
  {
    properties: {
      optbv_layer: "RailCL",
      vt_code: 8201,
      vt_rtcode: "索道",
      vt_railstate: "トンネル",
    },
    symbolId: null,
  },
  {
    properties: { optbv_layer: "PwrTrnsmL", vt_code: 8202 },
    symbolId: OPTBV_TEMPLATE_SYMBOL.powerLine,
  },
  {
    properties: { optbv_layer: "StrctLine", vt_code: 4201 },
    symbolId: null,
  },
  {
    properties: { optbv_layer: "StrctArea", vt_code: 4301 },
    symbolId: null,
  },
  {
    properties: { optbv_layer: "BldA", vt_code: 9999 },
    symbolId: null,
  },
  {
    properties: { optbv_layer: "Anno", vt_code: 6331 },
    symbolId: null,
  },
];

describe("optbvPreviewSymbolId", () => {
  it("matches export assignment for representative OPTBV features", () => {
    for (const sample of samples) {
      expect(
        optbvPreviewSymbolId(sample.properties),
        JSON.stringify(sample.properties)
      ).toBe(sample.symbolId);
      expect(symbolIdForOptbvFeature(sample.properties)).toBe(sample.symbolId);
    }
  });

  it("styles OPTBV as vector tile layers with source-layer", () => {
    const layers = [...optbvFillLayers(), ...optbvLineLayers()];
    expect(layers.length).toBeGreaterThan(0);
    expect(
      layers
        .map((layer) => layer.id)
        .filter((id) =>
          [
            "optbv-crossable-water-fill",
            "optbv-crossable-water-border",
            "optbv-high-tower-line",
            "optbv-high-tower-point",
            "optbv-prominent-water-line",
            "optbv-prominent-water-point",
          ].includes(id)
        )
    ).toEqual([]);
    for (const layer of layers) {
      const sourceLayer = "source-layer" in layer ? layer["source-layer"] : "";
      const expectedSource =
        sourceLayer === "BldA"
          ? OPTBV_BLDA_UNDERZOOM_SOURCE_ID
          : "optbv-basemap";
      expect("source" in layer && layer.source).toBe(expectedSource);
      expect(sourceLayer).toBeTruthy();
      expect(JSON.stringify(layer)).not.toContain("optbv_layer");
    }
  });

  it("loads GSI OPTBV tiles per map zoom and underzooms BldA only at z15", () => {
    expect(optbvVectorSource().tiles).toEqual([OPTBV_VECTOR_TILE_URL]);
    expect(optbvVectorSource().minzoom).toBe(15);
    expect(optbvVectorSource().maxzoom).toBe(16);
    expect(optbvBldAUnderzoomVectorSource().tiles).toEqual([
      `${OPTBV_BLDA_UNDERZOOM_PROTOCOL}://{z}/{x}/{y}`,
    ]);
    expect(optbvBldAUnderzoomVectorSource().minzoom).toBe(15);
  });

  it("splits index contours onto a separate preview layer", () => {
    expect(contourLineLayer().filter).toEqual([
      "!",
      [">=", ["to-number", ["get", "level"]], 1],
    ]);
    expect(indexContourLineLayer().id).toBe("index-contour-lines");
    expect(indexContourLineLayer().filter).toEqual([
      ">=",
      ["to-number", ["get", "level"]],
      1,
    ]);
  });

  it("keeps highways off the ordinary ISOM road layers", () => {
    const ordinary = JSON.stringify(isomRoadLayers()[0]?.filter);
    const overlayLayer = highwayPreviewLayers().find(
      (layer) => layer.id === "isom-highway-overlay"
    );
    const highway = JSON.stringify(
      overlayLayer && "filter" in overlayLayer ? overlayLayer.filter : undefined
    );
    expect(ordinary).toContain("vt_motorway");
    expect(ordinary).toContain("高速自動車国道等");
    expect(ordinary).toContain("!=");
    expect(highway).toContain("vt_motorway");
    expect(highway).toContain("高速自動車国道等");
    expect(
      highwayPreviewLayers().some(
        (layer) => layer.id === "issprom-highway-overlay"
      )
    ).toBe(true);
    const overlay = highwayPreviewLayers().find(
      (layer) => layer.id === "isom-highway-overlay"
    );
    expect(overlay?.type).toBe("symbol");
    if (overlay?.type === "symbol") {
      expect(overlay.layout?.["icon-image"]).toBe("highway-cross");
      expect(overlay.layout?.["symbol-placement"]).toBe("line");
      expect(overlay.layout?.["text-size"]).toBe(1);
      expect(overlay.layout?.["symbol-spacing"]).toEqual([
        "interpolate",
        ["linear"],
        ["zoom"],
        14,
        4.8,
        18,
        19.2,
      ]);
    }
  });

  it("uses OMAP footpath dash and gap dimensions in the preview", () => {
    const footpath = optbvLineLayers().find(
      (layer) => layer.id === "optbv-footpath"
    );
    expect(footpath?.type).toBe("line");
    if (footpath?.type === "line") {
      expect(footpath.paint?.["line-dasharray"]).toEqual([
        1500 / 270,
        375 / 270,
      ]);
    }
  });
});
