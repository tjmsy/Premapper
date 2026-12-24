/** Positron スタイルに含まれる OpenFreeMap ベクトルソース */
export const OPENFREEMAP_VECTOR_SOURCE_ID = "openmaptiles";

export const OFM_CULTIVATED_SUBCLASSES = ["farm", "farmland"] as const;

export const OFM_ROUGH_OPEN_SUBCLASSES = [
  "meadow",
  "grassland",
  "heath",
  "logging",
  "tundra",
] as const;

export const OFM_OPEN_LAND_EXCLUDED_SUBCLASSES = [
  "golf_course",
  "scrub",
  "park",
  "garden",
  ...OFM_ROUGH_OPEN_SUBCLASSES,
] as const;
