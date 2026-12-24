import {
  fetchLayerGeoFeatures,
  GSI_OPTIMAL_BVMAP_PMTILES,
  type GeoFeature,
} from "optbv-roadpolylgon";
import type { Feature } from "geojson";

/** .omap 用に取得する OPTBV MVT レイヤ（CRT の建築物・水・鉄道・構造物） */
export const OPTBV_OMAP_LAYER_NAMES = [
  "BldA",
  "WA",
  "WL",
  "Cstline",
  "RvrCL",
  "WStrL",
  "WStrA",
  "RailTrCL",
  "PwrTrnsmL",
  "StrctLine",
  "StrctArea",
  "RdCL",
  "TpgphArea",
  "TpgphLine",
] as const;

export const OPTBV_FETCH_ZOOM = 16;

export type OptbvFetchBbox = {
  /** タイル取得用（パディング込み） */
  bbox: [number, number, number, number];
  /** 表示範囲でのクリップ */
  clipToBbox: [number, number, number, number];
  pmtilesUrl?: string;
};

export async function fetchOptbvGeoFeaturesForOmap(
  options: OptbvFetchBbox
): Promise<Feature[]> {
  const { layers } = await fetchLayerGeoFeatures({
    bbox: options.bbox,
    clipToBbox: options.clipToBbox,
    zoom: OPTBV_FETCH_ZOOM,
    layers: [...OPTBV_OMAP_LAYER_NAMES],
    pmtilesUrl: options.pmtilesUrl ?? GSI_OPTIMAL_BVMAP_PMTILES,
  });

  return Object.values(layers).flat() as GeoFeature[];
}
