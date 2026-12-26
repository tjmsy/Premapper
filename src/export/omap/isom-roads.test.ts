import { describe, expect, it } from "vitest";
import { symbolIdForOptbvFeature } from "./optbv-symbol";
import { ISOM_ROAD_WIDTHS } from "./isom-roads";
import templateXml from "../../../public/assets/ISOM 2017-2_10000.omap?raw";
import { paperSizeMeters } from "../../export-extent";

describe("ISOM road assignments", () => {
  it("assigns each GSI width rank to a line symbol in the template", () => {
    for (const { rank, symbolId } of ISOM_ROAD_WIDTHS) {
      const properties = {
        optbv_layer: "RdCL",
        vt_code: 2701,
        vt_rnkwidth: rank,
      };
      expect(symbolIdForOptbvFeature(properties, "isom")).toBe(symbolId);
      expect(symbolIdForOptbvFeature(properties)).toBeNull();
      expect(templateXml).toContain(`<symbol type="2" id="${symbolId}"`);
    }
  });
  it("uses fallback and excludes tunnels while retaining footpaths and stairs", () => {
    const mapRoad = (vt_code: number, rank?: string) =>
      symbolIdForOptbvFeature(
        { optbv_layer: "RdCL", vt_code, vt_rnkWidth: rank },
        "isom"
      );
    expect(mapRoad(2701)).toBe(117);
    expect(mapRoad(2701, "3m-5.5m未満")).toBe(191);
    expect(mapRoad(2701, "5.5m-13m未満")).toBe(192);
    expect(mapRoad(2701, "19.5m以上")).toBe(196);
    expect(mapRoad(2704, "19.5m以上")).toBeNull();
    expect(mapRoad(2724)).toBeNull();
    expect(mapRoad(2721)).toBe(120);
    expect(mapRoad(2731)).toBe(164);
  });
  it("sizes A3 for 1:10000", () => {
    expect(paperSizeMeters("A3", "portrait", 10000)).toEqual({
      widthM: 2970,
      heightM: 4200,
    });
  });
});
