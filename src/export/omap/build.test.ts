import { describe, expect, it } from "vitest";
import type { Feature } from "geojson";
import isomTemplate from "../../../public/assets/ISOM 2017-2_10000.omap?raw";
import { mapOptbvFeaturesForOmap } from "./collect-optbv-basemap";
import templateXml from "../../../public/assets/ISSprOM 2019_4000.omap?raw";
import { buildBasemapOmapXml, mergeOmapTemplate } from "./build";
import { buildGeoreferencingXml } from "./georef";
import { computeOmapMagnetic } from "./magnetic";
import { MAGNETIC_NORTH_LINE_SYMBOL_ID } from "./symbols";

function lineFeature(e0: number, n0: number, e1: number, n1: number): Feature {
  return {
    type: "Feature",
    properties: {},
    geometry: {
      type: "LineString",
      coordinates: [
        [e0, n0],
        [e1, n1],
      ],
    },
  };
}

describe("mergeOmapTemplate", () => {
  it("replaces georef and objects in ISSprOM template", () => {
    const georef = buildGeoreferencingXml(
      6677,
      { lon: 139.5, lat: 36 },
      { easting: 12345.6, northing: 67890.1 }
    );
    const object = `<object type="1" symbol="0"><coords count="2">0 0;1000 0;</coords><pattern rotation="0"><coord x="0" y="0"/></pattern></object>`;
    const merged = mergeOmapTemplate(templateXml, georef, [object]);
    expect(merged).toContain('<georeferencing scale="4000"');
    expect(merged).toContain('<objects count="1">');
    const objectsMatch = merged.match(
      /<part name="default layer"><objects count="1">([\s\S]*?)<\/objects><\/part>/
    );
    expect(objectsMatch?.[1]).toContain('symbol="0"');
    expect(objectsMatch?.[1]).not.toContain('symbol="54"');
  });
});

describe("buildBasemapOmapXml", () => {
  it("produces valid omap using supplied map rotation (grivation)", () => {
    const { grivationDeg } = computeOmapMagnetic(36, 139.833333333333, 6677);
    const xml = buildBasemapOmapXml(
      templateXml,
      {
        contours: [lineFeature(0, 0, 10, 0)],
      },
      6677,
      { lon: 139.833333333333, lat: 36 },
      { orientation: { grivationDeg } }
    );
    expect(xml).toContain('symbol="0"');
    expect(xml).toContain('<projected_crs id="EPSG">');
    expect(xml).toContain("<parameter>6677</parameter>");
    expect(xml).toMatch(/declination="-/);
    expect(xml).toMatch(/grivation="/);
    expect(xml).toContain("地図回転");
  });

  it("records orientation detail in notes", () => {
    const xml = buildBasemapOmapXml(
      templateXml,
      {
        contours: [lineFeature(0, 0, 10, 0)],
      },
      6677,
      { lon: 139.833333333333, lat: 36 },
      {
        orientation: {
          grivationDeg: -6.25,
          noteDetail: "手動で設定した角度。",
        },
      }
    );
    expect(xml).toContain("手動で設定した角度");
    expect(xml).toContain("-6.25");
  });

  it("embeds ISSprOM 601 magnetic north lines before contours", () => {
    const xml = buildBasemapOmapXml(
      templateXml,
      {
        contours: [lineFeature(0, 0, 10, 0)],
      },
      6677,
      { lon: 139.833333333333, lat: 36 },
      {
        orientation: { grivationDeg: 0 },
        magneticNorthLines: [lineFeature(0, 0, 0, 500)],
      }
    );
    expect(xml).toContain(`symbol="${MAGNETIC_NORTH_LINE_SYMBOL_ID}"`);
    const objectsBody = xml.match(
      /<part name="default layer"><objects count="\d+">([\s\S]*?)<\/objects><\/part>/
    )?.[1];
    expect(objectsBody).toBeTruthy();
    const northIdx = objectsBody!.indexOf(
      `symbol="${MAGNETIC_NORTH_LINE_SYMBOL_ID}"`
    );
    const contourIdx = objectsBody!.indexOf('symbol="0"');
    expect(northIdx).toBeGreaterThanOrEqual(0);
    expect(contourIdx).toBeGreaterThan(northIdx);
  });
});
describe("ISOM 1:10000", () => {
  it("exports centerlines and correct ISOM symbols at the selected scale", () => {
    const road = lineFeature(0, 0, 100, 0);
    road.properties = {
      optbv_layer: "RdCL",
      vt_code: 2701,
      vt_rnkwidth: "13m-19.5m未満",
    };
    const xml = buildBasemapOmapXml(
      isomTemplate,
      {
        contours: [road],
        formlines: [road],
        "paved-area": [road],
        "road-edges": [road],
      },
      6677,
      { lon: 139.833333333333, lat: 36 },
      {
        specification: "isom",
        orientation: { grivationDeg: 0 },
        magneticNorthLines: [road],
      },
      mapOptbvFeaturesForOmap([road], "isom")
    );
    expect(xml).toContain('<georeferencing scale="10000"');
    const body = xml.match(
      /<part name="default layer"><objects count="4">([\s\S]*?)<\/objects>/
    )?.[1];
    expect(body).toBeDefined();
    expect(body).toContain('symbol="193"');
    expect(body).toContain('symbol="4"');
    expect(body).toContain('symbol="166"');
    expect(body).toContain("0 0;10000 0;");
    expect(body).not.toContain('symbol="112"');
    expect(body).not.toContain('symbol="113"');
    expect(isomTemplate).toContain('id="193" code="502.5"');
  });

  it("exports highway centerlines with the dedicated ISOM symbol", () => {
    const road = lineFeature(0, 0, 100, 0);
    road.properties = {
      optbv_layer: "RdCL",
      vt_code: 2701,
      vt_rnkwidth: "3m未満",
      vt_motorway: 1,
    };
    const xml = buildBasemapOmapXml(
      isomTemplate,
      {},
      6677,
      { lon: 139.833333333333, lat: 36 },
      {
        specification: "isom",
        orientation: { grivationDeg: 0 },
      },
      mapOptbvFeaturesForOmap([road], "isom")
    );
    const body = xml.match(
      /<part name="default layer"><objects count="\d+">([\s\S]*?)<\/objects>/
    )?.[1];
    expect(body).toContain('symbol="197"');
    expect(body).not.toContain('symbol="117"');
  });
});
