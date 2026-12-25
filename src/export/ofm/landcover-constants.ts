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

export const OFM_PARK_LANDCOVER_SUBCLASSES = ["park", "garden"] as const;

export const OFM_PARK_LANDUSE_CLASSES = [
  "park",
  "playground",
  "garden",
] as const;

export const OFM_ORCHARD_SUBCLASSES = ["orchard", "vineyard"] as const;

export const OFM_OPEN_LAND_EXCLUDED_SUBCLASSES = [
  "golf_course",
  "scrub",
  "shrubbery",
  ...OFM_PARK_LANDCOVER_SUBCLASSES,
  ...OFM_ROUGH_OPEN_SUBCLASSES,
] as const;
