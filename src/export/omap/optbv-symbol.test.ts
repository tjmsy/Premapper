import { describe, expect, it } from "vitest";
import { omsSymbolId } from "./oms-symbols";
import {
  isomSymbolIdForOptbvIsspromSymbol,
  OPTBV_FEATURE_RULES,
  OPTBV_TEMPLATE_SYMBOL,
  symbolIdForOptbvFeature,
} from "./optbv-symbol";

describe("symbolIdForOptbvFeature", () => {
  it("maps BldA 3101 to building fill", () => {
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "BldA",
        vt_code: 3101,
      })
    ).toBe(OPTBV_TEMPLATE_SYMBOL.buildingFill);
  });

  it("maps WA 5100 to uncrossable water fill", () => {
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "WA",
        vt_code: 5100,
      })
    ).toBe(OPTBV_TEMPLATE_SYMBOL.uncrossableWaterFill);
  });

  it("maps WA 5201 (river) to uncrossable water fill, not crossable shallow water", () => {
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "WA",
        vt_code: 5201,
      })
    ).toBe(OPTBV_TEMPLATE_SYMBOL.uncrossableWaterFill);
  });

  it("omits underground artificial watercourse (RvrCL 5322)", () => {
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "RvrCL",
        vt_code: 5322,
      })
    ).toBeNull();
  });

  it("maps paths, marsh, and terrain lines", () => {
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "RdCL",
        vt_code: 2721,
      })
    ).toBe(OPTBV_TEMPLATE_SYMBOL.footpath);
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "RdCL",
        vt_code: 2732,
      })
    ).toBe(OPTBV_TEMPLATE_SYMBOL.stairway);
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "TpgphArea",
        vt_code: 7401,
      })
    ).toBe(OPTBV_TEMPLATE_SYMBOL.uncrossableMarshFill);
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "TpgphArea",
        vt_code: 7403,
      })
    ).toBe(OPTBV_TEMPLATE_SYMBOL.openSandyGround);
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "TpgphLine",
        vt_code: 7501,
      })
    ).toBe(OPTBV_TEMPLATE_SYMBOL.earthBankTagLine);
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "TpgphLine",
        vt_code: 7509,
      })
    ).toBe(OPTBV_TEMPLATE_SYMBOL.earthBankTagLine);
    expect(
      symbolIdForOptbvFeature(
        { optbv_layer: "TpgphLine", vt_code: 7509 },
        "isom"
      )
    ).toBe(9);
    expect(omsSymbolId("issprom", OPTBV_TEMPLATE_SYMBOL.earthBankTagLine)).toBe(
      8
    );
    expect(omsSymbolId("isom", 9)).toBe(14);
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "TpgphLine",
        vt_code: 7511,
      })
    ).toBe(OPTBV_TEMPLATE_SYMBOL.impassableCliffTagLine);
    expect(
      symbolIdForOptbvFeature(
        { optbv_layer: "TpgphLine", vt_code: 7511 },
        "isom"
      )
    ).toBe(27);
    expect(
      omsSymbolId("issprom", OPTBV_TEMPLATE_SYMBOL.impassableCliffTagLine)
    ).toBe(27);
    expect(omsSymbolId("isom", 27)).toBe(37);
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "TpgphLine",
        vt_code: 7512,
      })
    ).toBe(OPTBV_TEMPLATE_SYMBOL.passableRockFaceTagLine);
    expect(
      symbolIdForOptbvFeature(
        { optbv_layer: "TpgphLine", vt_code: 7512 },
        "isom"
      )
    ).toBe(31);
    expect(
      omsSymbolId("issprom", OPTBV_TEMPLATE_SYMBOL.passableRockFaceTagLine)
    ).toBe(31);
    expect(omsSymbolId("isom", 31)).toBe(45);
  });

  it("omits RdCL tunnel segments", () => {
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "RdCL",
        vt_code: 2724,
      })
    ).toBeNull();
  });

  it("maps RailCL 8201 to railway and 路面 to tramway", () => {
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "RailCL",
        vt_code: 8201,
        vt_rtcode: "JR以外",
      })
    ).toBe(OPTBV_TEMPLATE_SYMBOL.railway);
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "RailCL",
        vt_code: 8201,
        vt_rtcode: "路面",
      })
    ).toBe(OPTBV_TEMPLATE_SYMBOL.tramway);
  });

  it("omits RailCL tunnel and underground segments", () => {
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "RailCL",
        vt_code: 8201,
        vt_railstate: "トンネル",
      })
    ).toBeNull();
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "RailCL",
        vt_code: 8201,
        vt_rtcode: "路面",
        vt_railstate: "地下",
      })
    ).toBeNull();
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "RailCL",
        vt_code: 8201,
        vt_rtcode: "索道",
        vt_railstate: "トンネル",
      })
    ).toBeNull();
  });

  it("maps z15 cableways to the power line and cableway symbol", () => {
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "RailCL",
        vt_code: 8201,
        vt_rtcode: "索道",
      })
    ).toBe(OPTBV_TEMPLATE_SYMBOL.powerLine);
  });

  it("maps RvrCL 5301 to small watercourse", () => {
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "RvrCL",
        vt_code: 5301,
      })
    ).toBe(OPTBV_TEMPLATE_SYMBOL.smallWatercourse);
  });

  it("does not map structure areas to partial out-of-bounds symbols", () => {
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "StrctArea",
        vt_code: 4301,
      })
    ).toBeNull();
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "WStrA",
        vt_code: 5401,
      })
    ).toBeNull();
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "WStrL",
        vt_code: 5501,
      })
    ).toBeNull();
  });

  it("does not map line-only GSI features to point ISSprOM symbols", () => {
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "WStrL",
        vt_code: 5521,
      })
    ).toBeNull();
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "StrctLine",
        vt_code: 4201,
      })
    ).toBeNull();
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "StrctLine",
        vt_code: 4202,
      })
    ).toBeNull();
  });

  it("does not map WStrA 5411 pier polygon to line bridge symbol", () => {
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "WStrA",
        vt_code: 5411,
      })
    ).toBeNull();
  });

  it("maps every OPTBV rule symbol to an ISOM template symbol", () => {
    for (const rule of OPTBV_FEATURE_RULES) {
      expect(
        isomSymbolIdForOptbvIsspromSymbol(rule.symbolId),
        String(rule.symbolId)
      ).not.toBeNull();
    }
  });

  it("returns null for unmapped features", () => {
    expect(
      symbolIdForOptbvFeature({
        optbv_layer: "BldA",
        vt_code: 9999,
      })
    ).toBeNull();
    expect(
      symbolIdForOptbvFeature({ optbv_layer: "Anno", vt_code: 6331 })
    ).toBe(null);
  });
});
