import {
  MAP_SPECIFICATIONS,
  type MapSpecificationId,
} from "../../map-specification";
import type { Feature } from "geojson";
import type { Map } from "maplibre-gl";
import { collectExportFeatures } from "../collect";
import { exportKinds, exportLayers, type ExportKind } from "../types";
import type { FeaturesByKind } from "./build";

export type CollectBasemapResult =
  | { ok: true; featuresByKind: FeaturesByKind; totalFeatures: number }
  | { ok: false; message: string };

const OPTIONAL_KINDS: ExportKind[] = ["paved-area", "road-edges"];

function isIndexContour(feature: Feature): boolean {
  return Number(feature.properties?.level) >= 1;
}

function filterContoursForOmap(features: Feature[]): Feature[] {
  return features.filter((feature) => !isIndexContour(feature));
}

function isOptionalKind(kind: ExportKind): boolean {
  return OPTIONAL_KINDS.includes(kind);
}

export async function collectBasemapFeatures(
  map: Map,
  specification: MapSpecificationId = "issprom"
): Promise<CollectBasemapResult> {
  const kinds = exportKinds.filter(
    (kind) =>
      MAP_SPECIFICATIONS[specification].roadSurface || !isOptionalKind(kind)
  );
  for (const kind of kinds) {
    const spec = exportLayers[kind];
    if (!map.getSource(spec.source)) {
      if (isOptionalKind(kind)) continue;
      return {
        ok: false,
        message: "地図データの準備が完了してから出力してください",
      };
    }
  }

  const results = await Promise.all(
    kinds.map(async (kind) => ({
      kind,
      result: await collectExportFeatures(map, kind),
    }))
  );
  const featuresByKind: FeaturesByKind = {};
  let totalFeatures = 0;

  for (const { kind, result: collected } of results) {
    if (!collected.ok) {
      if (isOptionalKind(kind)) continue;
      if (collected.message === "このレイヤには出力できるデータがありません") {
        continue;
      }
      return collected;
    }
    let features = collected.features;
    if (kind === "contours") {
      features = filterContoursForOmap(features);
    }
    if (features.length === 0) continue;
    featuresByKind[kind] = features;
    totalFeatures += features.length;
  }

  if (totalFeatures === 0 && specification === "issprom") {
    return {
      ok: false,
      message: "出力できるベース地図データがありません",
    };
  }

  return { ok: true, featuresByKind, totalFeatures };
}
