import { describe, expect, it } from "vitest";
import {
  MIN_OMAP_OPTBV_ZOOM,
  previewMinZoomForSpecification,
} from "../export/basemap-zoom";
import {
  OFM_OPEN_LAND_EXCLUDED_SUBCLASSES,
  OFM_ORCHARD_SUBCLASSES,
  OFM_PARK_LANDCOVER_SUBCLASSES,
  OFM_PARK_LANDUSE_CLASSES,
} from "../export/ofm/landcover-constants";
import {
  OPENFREEMAP_VECTOR_SOURCE_ID,
  ofmLandcoverPreviewLayers,
  ofmOliveBackgroundLayer,
} from "./ofm-landcover-preview";
import { ISSPROM_PREVIEW_COLOR } from "./issprom-preview";

describe("ofmLandcoverPreviewLayers", () => {
  const layers = ofmLandcoverPreviewLayers();

  it("defines 15 preview fill layers at export zoom", () => {
    expect(layers).toHaveLength(15);
    for (const layer of layers) {
      expect(layer.type).toBe("fill");
      expect(layer.source).toBe(OPENFREEMAP_VECTOR_SOURCE_ID);
      expect(layer.minzoom).toBe(MIN_OMAP_OPTBV_ZOOM);
    }
  });

  it("starts ISOM landcover preview at zoom 14", () => {
    expect(previewMinZoomForSpecification("isom")).toBe(14);
    for (const layer of ofmLandcoverPreviewLayers(14)) {
      expect(layer.minzoom).toBe(14);
    }
    expect(ofmOliveBackgroundLayer(14).minzoom).toBe(14);
  });

  it("styles forest and scrub like the reference OFM layers", () => {
    const forest = layers.find((layer) => layer.id === "ofm-405-forest");
    expect(forest?.["source-layer"]).toBe("landcover");
    expect(forest?.filter).toEqual(["==", ["get", "class"], "wood"]);
    expect(forest?.paint).toEqual({ "fill-color": "#FFFFFF" });

    const scrub = layers.find((layer) => layer.id === "ofm-scrub");
    expect(scrub?.paint?.["fill-color"]).toBe("#FFDD9A");
    expect(scrub?.paint?.["fill-pattern"]).toBeUndefined();
  });

  it("draws park white under other landcover fills", () => {
    expect(layers[0]?.id).toBe("ofm-801-park-landcover");
    expect(layers[1]?.id).toBe("ofm-801-park-landuse");
    expect(layers[0]?.paint?.["fill-color"]).toBe("#FFFFFF");
    expect(layers[1]?.["source-layer"]).toBe("landuse");
    expect(layers[0]?.filter).toEqual([
      "any",
      ["==", ["get", "class"], "park"],
      [
        "in",
        ["get", "subclass"],
        ["literal", [...OFM_PARK_LANDCOVER_SUBCLASSES]],
      ],
    ]);
    expect(layers[1]?.filter).toEqual([
      "in",
      ["get", "class"],
      ["literal", [...OFM_PARK_LANDUSE_CLASSES]],
    ]);
    expect(ofmOliveBackgroundLayer().paint?.["background-color"]).toBe(
      ISSPROM_PREVIEW_COLOR.outOfBounds
    );
    expect(ofmOliveBackgroundLayer().minzoom).toBe(MIN_OMAP_OPTBV_ZOOM);
  });

  it("builds open-land and orchard filters from shared class lists", () => {
    const openLand = layers.find((layer) => layer.id === "ofm-401-open-land");
    expect(openLand?.filter).toEqual([
      "all",
      ["==", ["get", "class"], "grass"],
      [
        "!",
        [
          "in",
          ["get", "subclass"],
          ["literal", [...OFM_OPEN_LAND_EXCLUDED_SUBCLASSES]],
        ],
      ],
    ]);
    const orchard = layers.find((layer) => layer.id === "ofm-413-orchard");
    expect(orchard?.filter).toEqual([
      "in",
      ["get", "subclass"],
      ["literal", [...OFM_ORCHARD_SUBCLASSES]],
    ]);
  });

  it("includes pitch and track landuse fills", () => {
    const pitch = layers.find((layer) => layer.id === "ofm-501-pitch");
    expect(pitch?.["source-layer"]).toBe("landuse");
    expect(pitch?.filter).toEqual(["==", ["get", "class"], "pitch"]);
    expect(pitch?.paint?.["fill-color"]).toBe("#F1CEB3");
  });
});
