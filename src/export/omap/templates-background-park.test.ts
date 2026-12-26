import { describe, expect, it } from "vitest";
import isomOmap from "../../../public/assets/ISOM 2017-2_10000.omap?raw";
import isspromOmap from "../../../public/assets/ISSprOM 2019_4000.omap?raw";
import isomOms from "../../../public/assets/isom_10000.oms.omap?raw";
import isspromOms from "../../../public/assets/issprom_4000.oms.omap?raw";
import { omsSymbolId } from "./oms-symbols";
import { BACKGROUND_SYMBOL_ID, PARK_SYMBOL_ID } from "./symbols";

function colorCount(xml: string): number {
  return Number(xml.match(/<colors count="(\d+)">/)?.[1]);
}

function symbolCount(xml: string): number {
  return Number(xml.match(/<symbols count="(\d+)"/)?.[1]);
}

describe("background and park template symbols", () => {
  it("appends park white and 520 olive to ISSprOM OMAP", () => {
    expect(colorCount(isspromOmap)).toBe(34);
    expect(symbolCount(isspromOmap)).toBe(187);
    expect(isspromOmap).toContain('<color priority="32" name="White for park"');
    expect(isspromOmap).toContain(
      '<color priority="33" name="Olive for background" c="0.38" m="0.27" y="0.886" k="0"'
    );
    expect(isspromOmap).toContain(
      `<symbol type="4" id="${BACKGROUND_SYMBOL_ID.issprom}" code="800" name="Background">`
    );
    expect(isspromOmap).toContain(
      `<symbol type="4" id="${PARK_SYMBOL_ID.issprom}" code="801" name="Park">`
    );
    expect(isspromOmap).toContain(
      'inner_color="33" min_area="0" patterns="0"/>'
    );
    expect(isspromOmap).toContain(
      'inner_color="32" min_area="0" patterns="0"/>'
    );
  });

  it("appends park white and 520 olive to ISOM OMAP", () => {
    expect(colorCount(isomOmap)).toBe(37);
    expect(symbolCount(isomOmap)).toBe(197);
    expect(isomOmap).toContain('<color priority="35" name="White for park"');
    expect(isomOmap).toContain(
      '<color priority="36" name="Olive for background" c="0.38" m="0.27" y="0.886" k="0"'
    );
    expect(isomOmap).toContain(
      `<symbol type="4" id="${BACKGROUND_SYMBOL_ID.isom}" code="800" name="Background">`
    );
    expect(isomOmap).toContain(
      `<symbol type="4" id="${PARK_SYMBOL_ID.isom}" code="801" name="Park">`
    );
  });

  it("appends matching OMS colors and maps OMAP ids", () => {
    expect(colorCount(isspromOms)).toBe(43);
    expect(symbolCount(isspromOms)).toBe(208);
    expect(isspromOms).toContain(
      '<color priority="41" oms_color_number="112" name="公園用の白"'
    );
    expect(isspromOms).toContain(
      '<color priority="42" oms_color_number="113" name="背景用オリーブ" c="0.380" m="0.270" y="1.000" k="0.000"'
    );
    expect(isspromOms).toContain(
      `id="${omsSymbolId("issprom", BACKGROUND_SYMBOL_ID.issprom)}" oms_symbol_id="9203" code="800"`
    );
    expect(isspromOms).toContain(
      `id="${omsSymbolId("issprom", PARK_SYMBOL_ID.issprom)}" oms_symbol_id="9204" code="801"`
    );

    expect(colorCount(isomOms)).toBe(41);
    expect(symbolCount(isomOms)).toBe(217);
    expect(isomOms).toContain(
      '<color priority="39" oms_color_number="112" name="公園用の白"'
    );
    expect(isomOms).toContain(
      '<color priority="40" oms_color_number="113" name="背景用オリーブ" c="0.380" m="0.270" y="1.000" k="0.000"'
    );
    expect(isomOms).toContain(
      `id="${omsSymbolId("isom", BACKGROUND_SYMBOL_ID.isom)}" oms_symbol_id="9206" code="800"`
    );
    expect(isomOms).toContain(
      `id="${omsSymbolId("isom", PARK_SYMBOL_ID.isom)}" oms_symbol_id="9207" code="801"`
    );
  });
});
