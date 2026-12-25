import { publicAssetUrl } from "./public-asset-url";

export type MapSpecificationId = "issprom" | "isom";
export type MapExportFormat = "omap" | "oms";

export const MAP_SPECIFICATIONS = {
  issprom: {
    label: "ISSprOM 2019（1:4000）",
    scale: 4000,
    templateUrl: publicAssetUrl("assets/ISSprOM 2019_4000.omap"),
    omsTemplateUrl: publicAssetUrl("assets/issprom_4000.oms.omap"),
    magneticNorthLineSpacingM: 120,
    magneticNorthSymbolId: 162,
    roadSurface: true,
  },
  isom: {
    label: "ISOM 2017-2（1:10000）",
    scale: 10000,
    templateUrl: publicAssetUrl("assets/ISOM 2017-2_10000.omap"),
    omsTemplateUrl: publicAssetUrl("assets/isom_10000.oms.omap"),
    magneticNorthLineSpacingM: 300,
    magneticNorthSymbolId: 166,
    roadSurface: false,
  },
} as const;
