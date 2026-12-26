import { describe, expect, it } from "vitest";
import { symbolIdForOptbvFeature } from "./optbv-symbol";
import { ISOM_ROAD_WIDTHS, isHighwayRoad } from "./isom-roads";
import templateXml from "../../../public/assets/ISOM 2017-2_10000.omap?raw";
import isspromTemplate from "../../../public/assets/ISSprOM 2019_4000.omap?raw";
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
  it("treats motorway flags and highway category as a union", () => {
    expect(isHighwayRoad({ vt_motorway: 1 })).toBe(true);
    expect(isHighwayRoad({ vt_motorway: "1" })).toBe(true);
    expect(isHighwayRoad({ vt_rdctg: "高速自動車国道等" })).toBe(true);
    expect(
      isHighwayRoad({ vt_motorway: 0, vt_rdctg: "高速自動車国道等" })
    ).toBe(true);
    expect(isHighwayRoad({ vt_motorway: 1, vt_rdctg: "一般国道" })).toBe(true);
    expect(isHighwayRoad({ vt_motorway: 0, vt_rdctg: "一般国道" })).toBe(false);
  });
  it("assigns highway symbols on both specifications and keeps ordinary ISSprOM centerlines unused", () => {
    const highway = {
      optbv_layer: "RdCL",
      vt_code: 2701,
      vt_rnkwidth: "3m未満",
      vt_motorway: 1,
    };
    expect(symbolIdForOptbvFeature(highway, "isom")).toBe(197);
    expect(symbolIdForOptbvFeature(highway, "issprom")).toBe(191);
    expect(templateXml).toContain('<symbol type="16" id="197" code="503.1"');
    expect(isspromTemplate).toContain(
      '<symbol type="16" id="191" code="503.1"'
    );
    expect(templateXml).toContain('segment_length="1200"');
    expect(templateXml).toContain('line_width="375"');
    expect(templateXml).toContain(">600 -600;-600 600;<");
    expect(isspromTemplate).toContain('segment_length="800"');
    expect(isspromTemplate).toContain(">400 -400;-400 400;<");
    expect(
      symbolIdForOptbvFeature(
        {
          optbv_layer: "RdCL",
          vt_code: 2701,
          vt_rnkwidth: "3m-5.5m未満",
          vt_rdctg: "高速自動車国道等",
        },
        "isom"
      )
    ).toBe(198);
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "RdCL",
        vt_code: 2701,
        vt_rnkwidth: "5.5m-13m未満",
      })
    ).toBeNull();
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
