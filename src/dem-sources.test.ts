import { describe, expect, it } from "vitest";
import {
  DEFAULT_DEM_CATALOG_ID,
  DEM_CATALOG,
  contourSourceMaxZoom,
  demAttributionHtml,
  demCatalogEntry,
} from "./dem-sources";

describe("demCatalogEntry", () => {
  it("resolves every catalog id", () => {
    for (const { id, url } of DEM_CATALOG) {
      expect(demCatalogEntry(id).url).toBe(url);
    }
  });

  it("defaults to GSJ seamless mixed", () => {
    expect(demCatalogEntry(DEFAULT_DEM_CATALOG_ID).encoding).toBe("gsi");
  });
});

describe("contourSourceMaxZoom", () => {
  it("caps overzoom at 18", () => {
    const gsj = demCatalogEntry("gsj-mixed");
    expect(contourSourceMaxZoom(gsj)).toBe(18);
    const dem1a = demCatalogEntry("gsi-dem1a");
    expect(contourSourceMaxZoom(dem1a)).toBe(18);
  });

  it("adds modest overzoom for lower-maxzoom sources", () => {
    const dem5a = demCatalogEntry("gsi-dem5a");
    expect(contourSourceMaxZoom(dem5a)).toBe(17);
  });
});

describe("demAttributionHtml", () => {
  it("includes label and url", () => {
    const html = demAttributionHtml(demCatalogEntry("mapterhorn"));
    expect(html).toContain("Mapterhorn");
    expect(html).toContain("https://mapterhorn.com/attribution/");
  });
});
