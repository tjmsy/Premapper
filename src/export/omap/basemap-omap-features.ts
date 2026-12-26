import type { Feature } from "geojson";
import type { MapSpecificationId } from "../../map-specification";
import { mapOfmLandcoverForOmap, sourceLayerOfOfmFeature } from "./ofm-symbol";
import {
  mapOptbvFeaturesForOmap,
  sortOptbvOmapFeatures,
  type OptbvOmapFeature,
} from "./collect-optbv-basemap";
import { BACKGROUND_SYMBOL_ID, PARK_SYMBOL_ID } from "./symbols";
import {
  defaultFeatureVisibility,
  isOfmParkFeatureVisible,
  type FeatureVisibilityState,
} from "../../feature-visibility";

export function mergeBasemapOmapFeatures(
  optbvRaw: Feature[],
  ofmLandcoverRaw: Feature[],
  specification: MapSpecificationId,
  extras: {
    background?: Feature;
    parks?: Feature[];
    visibility?: FeatureVisibilityState;
  } = {}
): OptbvOmapFeature[] {
  const visibility = extras.visibility ?? defaultFeatureVisibility();
  const mapped: OptbvOmapFeature[] = [
    ...mapOptbvFeaturesForOmap(optbvRaw, specification, visibility),
    ...mapOfmLandcoverForOmap(ofmLandcoverRaw, specification, visibility),
  ];
  if (extras.background) {
    mapped.push({
      feature: extras.background,
      symbolId: BACKGROUND_SYMBOL_ID[specification],
    });
  }
  for (const park of extras.parks ?? []) {
    const properties = park.properties as Record<string, unknown> | undefined;
    if (
      !isOfmParkFeatureVisible(
        sourceLayerOfOfmFeature(properties),
        properties,
        visibility
      )
    ) {
      continue;
    }
    mapped.push({
      feature: park,
      symbolId: PARK_SYMBOL_ID[specification],
    });
  }
  return sortOptbvOmapFeatures(mapped, specification);
}
