import type { Feature } from "geojson";
import type { MapSpecificationId } from "../../map-specification";
import { mapOfmLandcoverForOmap } from "./ofm-symbol";
import {
  mapOptbvFeaturesForOmap,
  sortOptbvOmapFeatures,
  type OptbvOmapFeature,
} from "./collect-optbv-basemap";
import { BACKGROUND_SYMBOL_ID, PARK_SYMBOL_ID } from "./symbols";

export function mergeBasemapOmapFeatures(
  optbvRaw: Feature[],
  ofmLandcoverRaw: Feature[],
  specification: MapSpecificationId,
  extras: {
    background?: Feature;
    parks?: Feature[];
  } = {}
): OptbvOmapFeature[] {
  const mapped: OptbvOmapFeature[] = [
    ...mapOptbvFeaturesForOmap(optbvRaw, specification),
    ...mapOfmLandcoverForOmap(ofmLandcoverRaw, specification),
  ];
  if (extras.background) {
    mapped.push({
      feature: extras.background,
      symbolId: BACKGROUND_SYMBOL_ID[specification],
    });
  }
  for (const park of extras.parks ?? []) {
    mapped.push({
      feature: park,
      symbolId: PARK_SYMBOL_ID[specification],
    });
  }
  return sortOptbvOmapFeatures(mapped, specification);
}
