import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import type { Feature } from "geojson";
import isomTemplate from "../../../public/assets/isom_10000.oms.omap?raw";
import isspromTemplate from "../../../public/assets/issprom_4000.oms.omap?raw";
import { buildBasemapOmapXml } from "./build";
import { ISOM_ROAD_WIDTHS } from "./isom-roads";
import { omsBlob, OMS_MIMETYPE } from "./oms-blob";
import {
  OMS_SYMBOL_BY_OMAP_ID,
  isOmsAreaSymbol,
  omsSymbolTypes,
} from "./oms-symbols";
import { featureToObjectXml } from "./objects";
import { OPTBV_TEMPLATE_SYMBOL } from "./optbv-symbol";

const line: Feature = {
  type: "Feature",
  properties: {},
  geometry: {
    type: "LineString",
    coordinates: [
      [0, 0],
      [10, 0],
    ],
  },
};
const area: Feature = {
  type: "Feature",
  properties: {},
  geometry: {
    type: "Polygon",
    coordinates: [
      [
        [0, 0],
        [10, 0],
        [10, 10],
        [0, 0],
      ],
    ],
  },
};
const center = { lon: 139.833333333333, lat: 36 };

describe("OMS export", () => {
  it("maps every ISSprOM OPTBV symbol and both road surface symbols", () => {
    for (const id of [...Object.values(OPTBV_TEMPLATE_SYMBOL), 105, 108]) {
      expect(OMS_SYMBOL_BY_OMAP_ID.issprom[id]).toBeDefined();
    }
    const xml = buildBasemapOmapXml(
      isspromTemplate,
      {
        contours: [line],
        "paved-area": [area],
        "road-edges": [line],
      },
      6677,
      center,
      {
        specification: "issprom",
        format: "oms",
        orientation: { grivationDeg: 0 },
        magneticNorthLines: [line],
      }
    );
    expect(xml).toContain('<georeferencing scale="4000"');
    expect(xml).toContain('<projected_crs id="EPSG">');
    expect(xml).toContain("<parameter>6677</parameter>");
    expect(xml).not.toContain("provisional_georef");
    const objects = xml.match(
      /<part name="メインレイヤー"><objects count="4">([\s\S]*?)<\/objects>/
    )?.[1];
    expect(objects).toContain('symbol="103"');
    expect(objects).toContain('symbol="113"');
    expect(objects).toContain('symbol="175"');
    expect(objects).toContain('symbol="0"');
    expect(objects).toMatch(/ 2;<\/coords>/);
    expect(objects).not.toMatch(/ 18;<\/coords>/);
  });

  it("retains ISOM road widths and remaps contour and north line symbols", () => {
    const xml = buildBasemapOmapXml(
      isomTemplate,
      {
        "index-contours": [line],
        formlines: [line],
      },
      6677,
      center,
      {
        specification: "isom",
        format: "oms",
        orientation: { grivationDeg: 0 },
        magneticNorthLines: [line],
      },
      [...ISOM_ROAD_WIDTHS.map(({ symbolId }) => ({ feature: line, symbolId }))]
    );
    const objects = xml.match(
      /<part name="メインレイヤー"><objects count="8">([\s\S]*?)<\/objects>/
    )?.[1];
    for (const id of [130, 211, 212, 213, 216, 176, 4, 8]) {
      expect(objects).toContain(`symbol="${id}"`);
    }
    expect(xml).toContain('<georeferencing scale="10000"');
    for (const { symbolId, widthMm, wide } of ISOM_ROAD_WIDTHS.filter(
      (road) => road.wide
    )) {
      const id = OMS_SYMBOL_BY_OMAP_ID.isom[symbolId];
      const definition = xml.match(
        new RegExp(`<symbol type="2" id="${id}"[^>]*>([\\s\\S]*?)<\\/symbol>`)
      )?.[1];
      expect(definition).toContain(
        `line_width="${Math.round(widthMm * 1000) - (wide ? 420 : 0)}"`
      );
      expect(definition).toContain('width="210"');
    }
  });

  it("keeps the hole delimiter on non-final rings in OMS", () => {
    const polygon: Feature = {
      type: "Feature",
      properties: {},
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [0, 0],
            [10, 0],
            [10, 10],
            [0, 0],
          ],
          [
            [2, 1],
            [4, 1],
            [4, 2],
            [2, 1],
          ],
        ],
      },
    };
    const [xml] = featureToObjectXml(
      polygon,
      105,
      { easting: 0, northing: 0 },
      "issprom",
      "oms",
      omsSymbolTypes(isspromTemplate, "issprom")
    );
    expect(xml).toContain(" 18;");
    expect(xml).toContain(" 2;</coords>");
  });

  it("uses the OMS symbol type when deciding whether to close a feature as an area", () => {
    const symbolTypes = omsSymbolTypes(isspromTemplate, "issprom");
    const pavedArea = featureToObjectXml(
      area,
      105,
      { easting: 0, northing: 0 },
      "issprom",
      "oms",
      symbolTypes
    )[0];
    const roadEdge = featureToObjectXml(
      line,
      108,
      { easting: 0, northing: 0 },
      "issprom",
      "oms",
      symbolTypes
    )[0];
    expect(pavedArea).toContain('symbol="103"');
    expect(pavedArea).toMatch(/ 2;<\/coords>/);
    expect(roadEdge).toContain('symbol="113"');
    expect(roadEdge).not.toMatch(/ 2;<\/coords>/);
    expect(isOmsAreaSymbol(symbolTypes, "issprom", 103)).toBe(true);
    expect(isOmsAreaSymbol(symbolTypes, "issprom", 113)).toBe(false);
    expect(isOmsAreaSymbol(symbolTypes, "issprom", 212)).toBe(false);
  });

  it("exports ISSprOM highway centerlines as open OMS lines", () => {
    const highway: Feature = {
      ...line,
      properties: {
        optbv_layer: "RdCL",
        vt_code: 2701,
        vt_rnkwidth: "3m未満",
        vt_motorway: "1",
      },
    };
    const xml = buildBasemapOmapXml(
      isspromTemplate,
      {
        "paved-area": [area],
        "road-edges": [line],
      },
      6677,
      center,
      {
        specification: "issprom",
        format: "oms",
        orientation: { grivationDeg: 0 },
      },
      [{ feature: highway, symbolId: 191 }]
    );
    const objects = xml.match(
      /<part name="メインレイヤー"><objects count="3">([\s\S]*?)<\/objects>/
    )?.[1];
    expect(objects).toContain('symbol="212"');
    expect(objects).toContain('symbol="103"');
    const highwayObject = objects?.match(
      /<object type="1" symbol="212"><coords count="2">([\s\S]*?)<\/coords>/
    )?.[1];
    expect(highwayObject).toBeDefined();
    expect(highwayObject).not.toMatch(/ 2;/);
  });

  it("maps ISOM boulder, bare rock and scrub to the matching OMS codes", () => {
    expect(isomTemplate).toContain(
      `<symbol type="4" id="${OMS_SYMBOL_BY_OMAP_ID.isom[43]}" oms_symbol_id="59" code="208"`
    );
    expect(isomTemplate).toContain(
      `<symbol type="4" id="${OMS_SYMBOL_BY_OMAP_ID.isom[52]}" oms_symbol_id="70" code="214"`
    );
    expect(isomTemplate).toContain(
      `<symbol type="4" id="${OMS_SYMBOL_BY_OMAP_ID.isom[81]}" oms_symbol_id="99" code="402.1"`
    );
  });

  it.each([
    ["isom", isomTemplate],
    ["issprom", isspromTemplate],
  ] as const)(
    "references existing %s template indices",
    (specification, template) => {
      for (const id of Object.values(OMS_SYMBOL_BY_OMAP_ID[specification])) {
        expect(template).toMatch(
          new RegExp(`<symbol type="\\d+" id="${id}" oms_symbol_id="\\d+"`)
        );
      }
    }
  );

  it("packages OMS with the first entry stored and a matching manifest", async () => {
    const blob = omsBlob(isomTemplate);
    const buffer = await blob.arrayBuffer();
    const header = new DataView(buffer);
    expect(blob.type).toBe(OMS_MIMETYPE);
    expect(header.getUint32(0, true)).toBe(0x04034b50);
    expect(header.getUint16(8, true)).toBe(0);
    const files = unzipSync(new Uint8Array(buffer));
    expect(Object.keys(files)).toEqual([
      "mimetype",
      "manifest.json",
      "map.omap",
    ]);
    expect(strFromU8(files.mimetype)).toBe(OMS_MIMETYPE);
    expect(JSON.parse(strFromU8(files["manifest.json"]))).toMatchObject({
      format: "oms",
      formatVersion: "6.0",
      map: { format: "omap", path: "map.omap" },
    });
    expect(strFromU8(files["map.omap"])).toBe(isomTemplate);
  });
});
