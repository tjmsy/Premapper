import type { Feature } from "geojson";
import type { Map, GeoJSONSource } from "maplibre-gl";
import { dedupeFeatures } from "./dedupe-features";
import { exportLayers, type ExportKind } from "./types";

const GEOJSON_ONLY_KINDS: ExportKind[] = ["paved-area", "road-edges"];

export type CollectResult =
  { ok: true; features: Feature[] } | { ok: false; message: string };

export function collectSourceFeatures(
  map: Map,
  sourceId: string,
  sourceLayer?: string
): Feature[] {
  const queried = map.querySourceFeatures(
    sourceId,
    sourceLayer ? { sourceLayer } : {}
  );
  return dedupeFeatures(queried.map((feature) => feature.toJSON()));
}

export async function collectGeoJsonSourceFeatures(
  map: Map,
  sourceId: string
): Promise<Feature[]> {
  const source = map.getSource(sourceId) as GeoJSONSource | undefined;
  if (!source?.getData) return [];
  const data = await source.getData();
  if (data.type === "FeatureCollection") {
    return data.features.filter(
      (feature): feature is Feature =>
        feature.type === "Feature" && feature.geometry != null
    );
  }
  if (data.type === "Feature" && data.geometry) {
    return [data];
  }
  return [];
}

export async function collectExportFeatures(
  map: Map,
  kind: ExportKind
): Promise<CollectResult> {
  const spec = exportLayers[kind];
  if (!map.getSource(spec.source)) {
    return {
      ok: false,
      message: "地図データの準備が完了してから保存してください",
    };
  }

  let features = GEOJSON_ONLY_KINDS.includes(kind)
    ? await collectGeoJsonSourceFeatures(map, spec.source)
    : collectSourceFeatures(map, spec.source, spec.sourceLayer);
  if (kind === "index-contours") {
    features = features.filter(
      (feature) => Number(feature.properties?.level) >= 1
    );
  }
  if (features.length === 0) {
    return {
      ok: false,
      message: "このレイヤには保存できるデータがありません",
    };
  }

  return { ok: true, features };
}
