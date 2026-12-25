import type { MapSpecificationId } from "../../map-specification";
import type { Feature } from "geojson";
import {
  classifyOfmLandcoverFeature,
  omapSymbolIdsForOfmCategory,
  type OfmLandcoverSourceLayer,
} from "../ofm/ofm-landcover-classify";
import type { OptbvOmapFeature } from "./collect-optbv-basemap";
import {
  defaultFeatureVisibility,
  isOfmLandcoverFeatureVisible,
  type FeatureVisibilityState,
} from "../../feature-visibility";

export function sourceLayerOfOfmFeature(
  properties: Record<string, unknown> | null | undefined
): OfmLandcoverSourceLayer {
  return properties?._ofmSourceLayer === "landuse" ? "landuse" : "landcover";
}

export function mapOfmLandcoverForOmap(
  features: Feature[],
  specification: MapSpecificationId,
  visibility: FeatureVisibilityState = defaultFeatureVisibility()
): OptbvOmapFeature[] {
  const mapped: OptbvOmapFeature[] = [];
  for (const feature of features) {
    const properties = feature.properties as
      Record<string, unknown> | undefined;
    const sourceLayer = sourceLayerOfOfmFeature(properties);
    if (!isOfmLandcoverFeatureVisible(sourceLayer, properties, visibility)) {
      continue;
    }
    const category = classifyOfmLandcoverFeature(sourceLayer, properties);
    if (category == null) continue;
    if (
      feature.geometry?.type !== "Polygon" &&
      feature.geometry?.type !== "MultiPolygon"
    ) {
      continue;
    }
    for (const symbolId of omapSymbolIdsForOfmCategory(
      category,
      specification
    )) {
      mapped.push({ feature, symbolId });
    }
  }
  return mapped;
}
