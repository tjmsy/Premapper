import { describe, expect, it } from "vitest";
import {
  magneticDeclinationAttributionHtml,
  magneticDeclinationAttributionLink,
  OPENSTREETMAP_OPENFREEMAP_ATTRIBUTION,
  optimalBvmapAttributionHtml,
} from "./map-attributions";

describe("magneticDeclinationAttributionLink", () => {
  it("uses GSI magnetic chart page for 2020.0 sources", () => {
    const approx = magneticDeclinationAttributionLink("gsi-2020");
    expect(approx.url).toBe(
      "https://www.gsi.go.jp/buturisokuchi/menu03_magnetic_chart.html"
    );
    const grid = magneticDeclinationAttributionLink("gsi-grid");
    expect(grid.url).toContain("menu03_magnetic_chart.html#menu02");
  });

  it("links WMM to NOAA", () => {
    expect(magneticDeclinationAttributionLink("wmm").url).toContain(
      "ncei.noaa.gov"
    );
  });
});

describe("magneticDeclinationAttributionHtml", () => {
  it("embeds label in anchor", () => {
    expect(magneticDeclinationAttributionHtml("gsi-grid")).toContain(
      "偏角一覧"
    );
  });
});

describe("optimalBvmapAttributionHtml", () => {
  it("matches catalog label", () => {
    expect(optimalBvmapAttributionHtml()).toContain("optimal_bvmap");
  });
});

describe("OPENSTREETMAP_OPENFREEMAP_ATTRIBUTION", () => {
  it("names OpenStreetMap data served by OpenFreeMap", () => {
    expect(OPENSTREETMAP_OPENFREEMAP_ATTRIBUTION.label).toBe(
      "OpenStreetMap (OpenFreeMap)"
    );
    expect(OPENSTREETMAP_OPENFREEMAP_ATTRIBUTION.url).toBe(
      "https://www.openstreetmap.org/copyright"
    );
  });
});
