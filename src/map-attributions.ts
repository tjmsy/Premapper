import type { Map as MaplibreMap } from "maplibre-gl";
import type { MagneticDeclinationSourceId } from "./export/omap/declination-source";

export const OPTIMAL_BVMAP_ATTRIBUTION = {
  label: "国土地理院 最適化ベクトルタイル",
  url: "https://github.com/gsi-cyberjapan/optimal_bvmap",
} as const;

/** OMS に出す植生・公園。OpenFreeMap 経由の OpenStreetMap データ。 */
export const OPENSTREETMAP_OPENFREEMAP_ATTRIBUTION = {
  label: "OpenStreetMap (OpenFreeMap)",
  url: "https://www.openstreetmap.org/copyright",
} as const;

export function optimalBvmapAttributionHtml(): string {
  return `<a href='${OPTIMAL_BVMAP_ATTRIBUTION.url}' target='_blank'>${OPTIMAL_BVMAP_ATTRIBUTION.label}</a>`;
}

export type MagneticAttributionLink = {
  label: string;
  url: string;
};

/** 国土地理院 磁気図2020.0: https://www.gsi.go.jp/buturisokuchi/menu03_magnetic_chart.html */
export function magneticDeclinationAttributionLink(
  source: MagneticDeclinationSourceId
): MagneticAttributionLink {
  if (source === "wmm") {
    return {
      label: "NOAA World Magnetic Model",
      url: "https://www.ncei.noaa.gov/products/world-magnetic-model",
    };
  }
  if (source === "gsi-grid") {
    return {
      label: "国土地理院 磁気図 2020.0（偏角一覧）",
      url: "https://www.gsi.go.jp/buturisokuchi/menu03_magnetic_chart.html#menu02",
    };
  }
  return {
    label: "国土地理院 磁気図 2020.0（偏角）",
    url: "https://www.gsi.go.jp/buturisokuchi/menu03_magnetic_chart.html",
  };
}

export function magneticDeclinationAttributionHtml(
  source: MagneticDeclinationSourceId
): string {
  const { label, url } = magneticDeclinationAttributionLink(source);
  return `<a href='${url}' target='_blank'>${label}</a>`;
}

type SourceWithAttribution = { attribution?: string };

export function setMapSourceAttribution(
  map: MaplibreMap,
  sourceId: string,
  attributionHtml: string
): void {
  const source = map.getSource(sourceId) as SourceWithAttribution | undefined;
  if (!source) return;
  source.attribution = attributionHtml;
  map.fire("sourcedata", {
    dataType: "source",
    sourceDataType: "metadata",
    sourceId,
    isSourceLoaded: true,
  });
}
