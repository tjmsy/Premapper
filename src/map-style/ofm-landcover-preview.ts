import {
  MIN_OMAP_OPTBV_ZOOM,
  previewMinZoomForSpecification,
} from "../export/basemap-zoom";
import type { MapSpecificationId } from "../map-specification";
import {
  OFM_OPEN_LAND_EXCLUDED_SUBCLASSES,
  OFM_ORCHARD_SUBCLASSES,
  OFM_PARK_LANDCOVER_SUBCLASSES,
  OFM_PARK_LANDUSE_CLASSES,
  OPENFREEMAP_VECTOR_SOURCE_ID,
} from "../export/ofm/landcover-constants";
import {
  ofmLandcoverMatchForCategory,
  type OfmLandcoverCategory,
} from "../export/ofm/ofm-landcover-classify";
import type {
  BackgroundLayerSpecification,
  FillLayerSpecification,
  FilterSpecification,
  Map as MaplibreMap,
} from "maplibre-gl";
import { ISSPROM_PREVIEW_COLOR } from "./issprom-preview";

export { OPENFREEMAP_VECTOR_SOURCE_ID } from "../export/ofm/landcover-constants";

/** OpenFreeMap CDN の sprite に無い ISSprOM パターンはプレビューで単色近似する */
export const OFM_PREVIEW_COLOR = {
  openLand: "#FFC048",
  roughOpen: "#FFDD9A",
  scrub: "#FFDD9A",
  sandy: ISSPROM_PREVIEW_COLOR.sand,
  boulder: "#BFBFBF",
  bareRock: "#BFBFBF",
  marsh: ISSPROM_PREVIEW_COLOR.marsh,
  cultivated: "#FFC048",
  orchard: "#FFC048",
  shrubbery: "#31AA47",
} as const;

function ofmMatchFilter(category: OfmLandcoverCategory): FilterSpecification {
  const match = ofmLandcoverMatchForCategory(category);
  const parts: FilterSpecification[] = [];
  if (match.classEquals) {
    parts.push(["==", ["get", "class"], match.classEquals]);
  }
  if (match.subclassEquals) {
    parts.push(["==", ["get", "subclass"], match.subclassEquals]);
  }
  if (match.subclassIn) {
    parts.push(["in", ["get", "subclass"], ["literal", [...match.subclassIn]]]);
  }
  if (category === "open-land") {
    parts.push([
      "!",
      [
        "in",
        ["get", "subclass"],
        ["literal", [...OFM_OPEN_LAND_EXCLUDED_SUBCLASSES]],
      ],
    ]);
  }
  return (
    parts.length === 1 ? parts[0]! : ["all", ...parts]
  ) as FilterSpecification;
}

function landcoverFill(
  id: string,
  sourceLayer: "landcover" | "landuse",
  filter: FilterSpecification,
  paint: NonNullable<FillLayerSpecification["paint"]>,
  minzoom = MIN_OMAP_OPTBV_ZOOM
): FillLayerSpecification {
  return {
    id,
    type: "fill",
    source: OPENFREEMAP_VECTOR_SOURCE_ID,
    "source-layer": sourceLayer,
    minzoom,
    filter,
    paint,
  };
}

/** positron の不透明塗りがオリーブ背面を隠すレイヤ */
const POSITRON_COVERING_FILL_IDS = [
  "park",
  "landcover_wood",
  "landuse_residential",
] as const;

export function ofmOliveBackgroundLayer(
  minzoom = MIN_OMAP_OPTBV_ZOOM
): BackgroundLayerSpecification {
  return {
    id: "ofm-800-background",
    type: "background",
    minzoom,
    paint: { "background-color": ISSPROM_PREVIEW_COLOR.outOfBounds },
  };
}

export function ofmLandcoverPreviewLayers(
  minzoom = MIN_OMAP_OPTBV_ZOOM
): FillLayerSpecification[] {
  return [
    landcoverFill(
      "ofm-801-park-landcover",
      "landcover",
      [
        "any",
        ["==", ["get", "class"], "park"],
        [
          "in",
          ["get", "subclass"],
          ["literal", [...OFM_PARK_LANDCOVER_SUBCLASSES]],
        ],
      ],
      { "fill-color": ISSPROM_PREVIEW_COLOR.white },
      minzoom
    ),
    landcoverFill(
      "ofm-801-park-landuse",
      "landuse",
      ["in", ["get", "class"], ["literal", [...OFM_PARK_LANDUSE_CLASSES]]],
      { "fill-color": ISSPROM_PREVIEW_COLOR.white },
      minzoom
    ),
    landcoverFill(
      "ofm-405-forest",
      "landcover",
      ofmMatchFilter("forest"),
      { "fill-color": "#FFFFFF" },
      minzoom
    ),
    landcoverFill(
      "ofm-401-open-land",
      "landcover",
      ofmMatchFilter("open-land"),
      { "fill-color": OFM_PREVIEW_COLOR.openLand },
      minzoom
    ),
    landcoverFill(
      "ofm-403-rough-open",
      "landcover",
      ofmMatchFilter("rough-open"),
      { "fill-color": OFM_PREVIEW_COLOR.roughOpen },
      minzoom
    ),
    landcoverFill(
      "ofm-scrub",
      "landcover",
      ofmMatchFilter("scrub"),
      { "fill-color": OFM_PREVIEW_COLOR.scrub },
      minzoom
    ),
    landcoverFill(
      "ofm-213-sandy",
      "landcover",
      ofmMatchFilter("sandy"),
      { "fill-color": OFM_PREVIEW_COLOR.sandy },
      minzoom
    ),
    landcoverFill(
      "ofm-208-boulder",
      "landcover",
      ofmMatchFilter("boulder"),
      { "fill-color": OFM_PREVIEW_COLOR.boulder },
      minzoom
    ),
    landcoverFill(
      "ofm-214-bare-rock",
      "landcover",
      ofmMatchFilter("bare-rock"),
      { "fill-color": OFM_PREVIEW_COLOR.bareRock },
      minzoom
    ),
    landcoverFill(
      "ofm-307-marsh",
      "landcover",
      ofmMatchFilter("marsh"),
      { "fill-color": OFM_PREVIEW_COLOR.marsh },
      minzoom
    ),
    landcoverFill(
      "ofm-412-cultivated",
      "landcover",
      ofmMatchFilter("cultivated"),
      { "fill-color": OFM_PREVIEW_COLOR.cultivated },
      minzoom
    ),
    landcoverFill(
      "ofm-413-orchard",
      "landcover",
      ["in", ["get", "subclass"], ["literal", [...OFM_ORCHARD_SUBCLASSES]]],
      { "fill-color": OFM_PREVIEW_COLOR.orchard },
      minzoom
    ),
    landcoverFill(
      "ofm-410-vegetation-fight",
      "landcover",
      ofmMatchFilter("shrubbery"),
      { "fill-color": OFM_PREVIEW_COLOR.shrubbery },
      minzoom
    ),
    landcoverFill(
      "ofm-501-pitch",
      "landuse",
      ofmMatchFilter("pitch"),
      { "fill-color": ISSPROM_PREVIEW_COLOR.paved },
      minzoom
    ),
    landcoverFill(
      "ofm-501-track",
      "landuse",
      ofmMatchFilter("track"),
      { "fill-color": ISSPROM_PREVIEW_COLOR.paved },
      minzoom
    ),
  ];
}

function firstLayerAboveBackground(map: MaplibreMap): string | undefined {
  return map.getStyle().layers?.find((layer) => layer.id !== "background")?.id;
}

function hidePositronCoveringFills(
  map: MaplibreMap,
  previewMinZoom: number
): void {
  for (const id of POSITRON_COVERING_FILL_IDS) {
    const layer = map.getLayer(id);
    if (!layer) continue;
    map.setLayerZoomRange(id, layer.minzoom ?? 0, previewMinZoom);
  }
}

export function applyOfmLandcoverPreviewSpecification(
  map: MaplibreMap,
  specification: MapSpecificationId
): void {
  const minzoom = previewMinZoomForSpecification(specification);
  if (map.getLayer("ofm-800-background")) {
    map.setLayerZoomRange("ofm-800-background", minzoom, 24);
  }
  hidePositronCoveringFills(map, minzoom);
  for (const layer of ofmLandcoverPreviewLayers(minzoom)) {
    if (map.getLayer(layer.id)) {
      map.setLayerZoomRange(layer.id, minzoom, 24);
    }
  }
}

export function addOfmLandcoverPreviewLayers(
  map: MaplibreMap,
  beforeId?: string,
  specification: MapSpecificationId = "issprom"
): void {
  const minzoom = previewMinZoomForSpecification(specification);
  map.addLayer(
    ofmOliveBackgroundLayer(minzoom),
    firstLayerAboveBackground(map)
  );
  hidePositronCoveringFills(map, minzoom);
  for (const layer of ofmLandcoverPreviewLayers(minzoom)) {
    map.addLayer(layer, beforeId);
  }
}
