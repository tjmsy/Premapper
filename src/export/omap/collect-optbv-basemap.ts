import type { MapSpecificationId } from "../../map-specification";
import { MIN_OMAP_OPTBV_ZOOM } from "../basemap-zoom";
import type { Feature } from "geojson";
import type { LngLatBounds, Map } from "maplibre-gl";
import { omapSymbolDrawRank } from "./draw-priority";
import { symbolIdForOptbvFeature } from "./optbv-symbol";
import {
  defaultFeatureVisibility,
  isOptbvFeatureVisible,
  type FeatureVisibilityState,
} from "../../feature-visibility";
import {
  fetchOptbvGeoFeaturesForOmap,
  type OptbvFetchBbox,
} from "./optbv-layers";

export { MIN_OMAP_OPTBV_ZOOM };

export const OPTBV_BASEMAP_SOURCE_ID = "optbv-basemap";

/** 建築物 BldA のみ z15 表示用 underzoom ソース（他レイヤは GSI タイルをズームどおり取得） */
export const OPTBV_BLDA_UNDERZOOM_SOURCE_ID = "optbv-bldA-underzoom";

export type OptbvOmapFeature = {
  feature: Feature;
  symbolId: number;
};

export function viewBboxesFromClipBbox(
  clipToBbox: [number, number, number, number],
  padRatio = 0.05
): OptbvFetchBbox {
  const padX = (clipToBbox[2] - clipToBbox[0]) * padRatio;
  const padY = (clipToBbox[3] - clipToBbox[1]) * padRatio;
  return {
    bbox: [
      clipToBbox[0] - padX,
      clipToBbox[1] - padY,
      clipToBbox[2] + padX,
      clipToBbox[3] + padY,
    ],
    clipToBbox,
  };
}

export function viewBboxesFromMapBounds(
  bounds: LngLatBounds,
  padRatio = 0.05
): OptbvFetchBbox {
  return viewBboxesFromClipBbox(
    [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()],
    padRatio
  );
}

export function sortOptbvOmapFeatures(
  mapped: OptbvOmapFeature[],
  specification: MapSpecificationId = "issprom"
): OptbvOmapFeature[] {
  return [...mapped].sort(
    (a, b) =>
      omapSymbolDrawRank(a.symbolId, specification) -
      omapSymbolDrawRank(b.symbolId, specification)
  );
}

export function mapOptbvFeaturesForOmap(
  features: Feature[],
  specification: MapSpecificationId = "issprom",
  visibility: FeatureVisibilityState = defaultFeatureVisibility()
): OptbvOmapFeature[] {
  const mapped: OptbvOmapFeature[] = [];
  for (const feature of features) {
    const properties = (feature.properties ?? {}) as Record<string, unknown>;
    if (!isOptbvFeatureVisible(properties, specification, visibility)) continue;
    const symbolId = symbolIdForOptbvFeature(properties, specification);
    if (symbolId == null) continue;
    mapped.push({ feature, symbolId });
  }
  return mapped;
}

/** 表示範囲の OPTBV タイルを保存用に取得する。表示自体はベクトルタイルのまま */
export async function collectOptbvBasemapFeaturesFromMap(
  map: Map
): Promise<Feature[]> {
  return fetchOptbvGeoFeaturesForOmap(viewBboxesFromMapBounds(map.getBounds()));
}
