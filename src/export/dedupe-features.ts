import type { Feature } from "geojson";

export function dedupeFeatures(features: Feature[]): Feature[] {
  const seen = new Set<string>();
  return features.filter((feature) => {
    const key = JSON.stringify([feature.geometry, feature.properties]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
