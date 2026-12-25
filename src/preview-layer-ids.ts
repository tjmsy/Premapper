export const CONTOUR_LINE_LAYER_ID = "contour-lines";
export const INDEX_CONTOUR_LINE_LAYER_ID = "index-contour-lines";
export const FORM_LINE_LAYER_ID = "form-lines";
export const PAVED_AREA_FILL_LAYER_ID = "paved-area-fill";
export const ROAD_EDGE_LINE_LAYER_ID = "road-edge-lines";

export const ISOM_ROAD_PREVIEW_LAYER_IDS = [
  "isom-road-casing",
  "isom-road-fill",
  "isom-road-narrow",
] as const;

export const ISSPROM_ROAD_PREVIEW_LAYER_IDS = [
  PAVED_AREA_FILL_LAYER_ID,
  ROAD_EDGE_LINE_LAYER_ID,
] as const;
