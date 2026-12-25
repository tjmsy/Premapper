import type { Map as MaplibreMap } from "maplibre-gl";
import type { MapSpecificationId } from "./map-specification";
import {
  classifyOfmLandcoverFeature,
  type OfmLandcoverCategory,
  type OfmLandcoverSourceLayer,
} from "./export/ofm/ofm-landcover-classify";
import { isomRoadSymbolId } from "./export/omap/isom-roads";
import { symbolIdForOptbvFeature } from "./export/omap/optbv-symbol";
import type { Feature } from "geojson";
import type { ExportKind } from "./export/types";

type FeaturesByKind = Partial<Record<ExportKind, Feature[]>>;

const CONTOUR_LINE_LAYER_ID = "contour-lines";
const INDEX_CONTOUR_LINE_LAYER_ID = "index-contour-lines";
const FORM_LINE_LAYER_ID = "form-lines";
const PAVED_AREA_FILL_LAYER_ID = "paved-area-fill";
const ROAD_EDGE_LINE_LAYER_ID = "road-edge-lines";

export const ISOM_ROAD_PREVIEW_LAYER_IDS = [
  "isom-road-casing",
  "isom-road-fill",
  "isom-road-narrow",
] as const;

export const ISSPROM_ROAD_PREVIEW_LAYER_IDS = [
  PAVED_AREA_FILL_LAYER_ID,
  ROAD_EDGE_LINE_LAYER_ID,
] as const;

export type FeatureVisibilitySourceId = "dem" | "optbv" | "ofm";

export type FeatureVisibilityId =
  | "contours"
  | "index-contours"
  | "formlines"
  | "building"
  | "canopy"
  | "uncrossable-water"
  | "small-watercourse"
  | "minor-watercourse"
  | "bridge"
  | "road"
  | "footpath"
  | "stairway"
  | "railway"
  | "tramway"
  | "power-line"
  | "prominent-line"
  | "optbv-marsh"
  | "optbv-sandy"
  | "earth-bank"
  | "impassable-cliff"
  | "passable-rock-face"
  | "park"
  | "forest"
  | "open-land"
  | "rough-open"
  | "scrub"
  | "ofm-sandy"
  | "boulder"
  | "bare-rock"
  | "ofm-marsh"
  | "cultivated"
  | "orchard"
  | "shrubbery"
  | "pitch"
  | "track";

export type FeatureVisibilityItem = {
  id: FeatureVisibilityId;
  source: FeatureVisibilitySourceId;
  label: string;
  isomCode: number;
  previewLayerIds: readonly string[];
};

export type FeatureVisibilityClassification = {
  id: number;
  label: string;
};

const ISOM_CLASSIFICATIONS: Record<number, string> = {
  1: "地形",
  2: "岩と崖",
  3: "水と湿地",
  4: "植生",
  5: "人工特徴物",
  8: "その他",
};

export type FeatureVisibilityState = Record<FeatureVisibilityId, boolean>;

export const FEATURE_VISIBILITY_SOURCES: readonly {
  id: FeatureVisibilitySourceId;
  label: string;
}[] = [
  { id: "dem", label: "標高データ" },
  { id: "optbv", label: "国土地理院 最適化ベクトルタイル" },
  { id: "ofm", label: "OpenFreeMap" },
];

export const FEATURE_VISIBILITY_ITEMS: readonly FeatureVisibilityItem[] = [
  {
    id: "contours",
    source: "dem",
    label: "主曲線",
    isomCode: 101,
    previewLayerIds: [CONTOUR_LINE_LAYER_ID],
  },
  {
    id: "index-contours",
    source: "dem",
    label: "計曲線",
    isomCode: 102,
    previewLayerIds: [INDEX_CONTOUR_LINE_LAYER_ID],
  },
  {
    id: "formlines",
    source: "dem",
    label: "補助曲線",
    isomCode: 103,
    previewLayerIds: [FORM_LINE_LAYER_ID],
  },
  {
    id: "earth-bank",
    source: "optbv",
    label: "土崖",
    isomCode: 104.3,
    previewLayerIds: ["optbv-earth-bank-tag"],
  },
  {
    id: "impassable-cliff",
    source: "optbv",
    label: "通行不能の崖",
    isomCode: 201.4,
    previewLayerIds: ["optbv-rock-face-tag"],
  },
  {
    id: "passable-rock-face",
    source: "optbv",
    label: "通行可能な岩壁",
    isomCode: 202.2,
    previewLayerIds: ["optbv-rock-tag"],
  },
  {
    id: "optbv-sandy",
    source: "optbv",
    label: "砂地",
    isomCode: 213,
    previewLayerIds: ["optbv-sandy-ground-fill"],
  },
  {
    id: "uncrossable-water",
    source: "optbv",
    label: "渡れない水域",
    isomCode: 301,
    previewLayerIds: [
      "optbv-uncrossable-water-fill",
      "optbv-uncrossable-bank",
      "optbv-uncrossable-coast",
    ],
  },
  {
    id: "small-watercourse",
    source: "optbv",
    label: "小川",
    isomCode: 305,
    previewLayerIds: ["optbv-small-watercourse"],
  },
  {
    id: "minor-watercourse",
    source: "optbv",
    label: "細い水路",
    isomCode: 306,
    previewLayerIds: ["optbv-minor-watercourse"],
  },
  {
    id: "optbv-marsh",
    source: "optbv",
    label: "湿地",
    isomCode: 307.1,
    previewLayerIds: ["optbv-marsh-fill"],
  },
  {
    id: "road",
    source: "optbv",
    label: "道路",
    isomCode: 502,
    previewLayerIds: [
      ...ISSPROM_ROAD_PREVIEW_LAYER_IDS,
      ...ISOM_ROAD_PREVIEW_LAYER_IDS,
    ],
  },
  {
    id: "footpath",
    source: "optbv",
    label: "小径",
    isomCode: 506,
    previewLayerIds: ["optbv-footpath"],
  },
  {
    id: "railway",
    source: "optbv",
    label: "鉄道",
    isomCode: 509,
    previewLayerIds: [
      "optbv-railway-casing-railtrcl",
      "optbv-railway-railtrcl",
      "optbv-railway-casing-railcl",
      "optbv-railway-railcl",
    ],
  },
  {
    id: "tramway",
    source: "optbv",
    label: "路面電車",
    isomCode: 509,
    previewLayerIds: ["optbv-tramway-railtrcl", "optbv-tramway-railcl"],
  },
  {
    id: "power-line",
    source: "optbv",
    label: "送電線・索道",
    isomCode: 510,
    previewLayerIds: [
      "optbv-power-line-railtrcl",
      "optbv-power-line",
      "optbv-cableway-railcl",
    ],
  },
  {
    id: "bridge",
    source: "optbv",
    label: "橋",
    isomCode: 512,
    previewLayerIds: ["optbv-bridge"],
  },
  {
    id: "building",
    source: "optbv",
    label: "建物",
    isomCode: 521,
    previewLayerIds: ["optbv-building-fill"],
  },
  {
    id: "canopy",
    source: "optbv",
    label: "上屋",
    isomCode: 522.1,
    previewLayerIds: ["optbv-canopy-fill"],
  },
  {
    id: "prominent-line",
    source: "optbv",
    label: "特徴的な線",
    isomCode: 528,
    previewLayerIds: ["optbv-prominent-line"],
  },
  {
    id: "stairway",
    source: "optbv",
    label: "階段",
    isomCode: 532,
    previewLayerIds: ["optbv-stairway"],
  },
  {
    id: "boulder",
    source: "ofm",
    label: "岩塊地",
    isomCode: 208,
    previewLayerIds: ["ofm-208-boulder"],
  },
  {
    id: "ofm-sandy",
    source: "ofm",
    label: "砂地",
    isomCode: 213,
    previewLayerIds: ["ofm-213-sandy"],
  },
  {
    id: "bare-rock",
    source: "ofm",
    label: "露岩",
    isomCode: 214,
    previewLayerIds: ["ofm-214-bare-rock"],
  },
  {
    id: "ofm-marsh",
    source: "ofm",
    label: "湿地",
    isomCode: 307.1,
    previewLayerIds: ["ofm-307-marsh"],
  },
  {
    id: "open-land",
    source: "ofm",
    label: "開けた土地",
    isomCode: 401,
    previewLayerIds: ["ofm-401-open-land"],
  },
  {
    id: "scrub",
    source: "ofm",
    label: "やぶ",
    isomCode: 402.1,
    previewLayerIds: ["ofm-scrub"],
  },
  {
    id: "rough-open",
    source: "ofm",
    label: "荒地",
    isomCode: 403,
    previewLayerIds: ["ofm-403-rough-open"],
  },
  {
    id: "forest",
    source: "ofm",
    label: "森林",
    isomCode: 405,
    previewLayerIds: ["ofm-405-forest"],
  },
  {
    id: "shrubbery",
    source: "ofm",
    label: "通行困難な植生",
    isomCode: 408,
    previewLayerIds: ["ofm-410-vegetation-fight"],
  },
  {
    id: "cultivated",
    source: "ofm",
    label: "耕作地",
    isomCode: 412,
    previewLayerIds: ["ofm-412-cultivated"],
  },
  {
    id: "orchard",
    source: "ofm",
    label: "果樹園",
    isomCode: 413,
    previewLayerIds: ["ofm-413-orchard"],
  },
  {
    id: "pitch",
    source: "ofm",
    label: "競技場",
    isomCode: 501.1,
    previewLayerIds: ["ofm-501-pitch"],
  },
  {
    id: "track",
    source: "ofm",
    label: "トラック",
    isomCode: 501.1,
    previewLayerIds: ["ofm-501-track"],
  },
  {
    id: "park",
    source: "ofm",
    label: "公園",
    isomCode: 801,
    previewLayerIds: ["ofm-801-park-landcover", "ofm-801-park-landuse"],
  },
];

const OPTBV_FEATURE_ID_BY_ISSPROM_SYMBOL: Record<number, FeatureVisibilityId> =
  {
    143: "building",
    146: "canopy",
    54: "uncrossable-water",
    57: "uncrossable-water",
    62: "small-watercourse",
    63: "minor-watercourse",
    130: "bridge",
    122: "footpath",
    157: "stairway",
    125: "railway",
    126: "tramway",
    127: "power-line",
    153: "prominent-line",
    65: "optbv-marsh",
    51: "optbv-sandy",
    9: "earth-bank",
    25: "impassable-cliff",
    32: "passable-rock-face",
  };

const OFM_FEATURE_ID_BY_CATEGORY: Record<
  OfmLandcoverCategory,
  FeatureVisibilityId
> = {
  forest: "forest",
  "open-land": "open-land",
  "rough-open": "rough-open",
  scrub: "scrub",
  sandy: "ofm-sandy",
  boulder: "boulder",
  "bare-rock": "bare-rock",
  marsh: "ofm-marsh",
  cultivated: "cultivated",
  orchard: "orchard",
  vineyard: "orchard",
  shrubbery: "shrubbery",
  pitch: "pitch",
  track: "track",
};

export function defaultFeatureVisibility(): FeatureVisibilityState {
  return Object.fromEntries(
    FEATURE_VISIBILITY_ITEMS.map((item) => [item.id, true])
  ) as FeatureVisibilityState;
}

export function isomClassificationForCode(
  isomCode: number
): FeatureVisibilityClassification {
  const id = Math.floor(isomCode / 100);
  return {
    id,
    label: ISOM_CLASSIFICATIONS[id] ?? "その他",
  };
}

export function featureVisibilityItemsForSource(
  source: FeatureVisibilitySourceId
): FeatureVisibilityItem[] {
  return FEATURE_VISIBILITY_ITEMS.filter((item) => item.source === source).sort(
    (a, b) => a.isomCode - b.isomCode
  );
}

export function featureVisibilityClassificationsForSource(
  source: FeatureVisibilitySourceId
): {
  classification: FeatureVisibilityClassification;
  items: FeatureVisibilityItem[];
}[] {
  const groups: {
    classification: FeatureVisibilityClassification;
    items: FeatureVisibilityItem[];
  }[] = [];
  for (const item of featureVisibilityItemsForSource(source)) {
    const classification = isomClassificationForCode(item.isomCode);
    const current = groups.at(-1);
    if (current?.classification.id === classification.id) {
      current.items.push(item);
    } else {
      groups.push({ classification, items: [item] });
    }
  }
  return groups;
}

export function isFeatureVisible(
  visibility: FeatureVisibilityState,
  id: FeatureVisibilityId
): boolean {
  return visibility[id] !== false;
}

export function optbvFeatureVisibilityId(
  properties: Record<string, unknown> | null,
  specification: MapSpecificationId
): FeatureVisibilityId | null {
  if (specification === "isom" && properties?.optbv_layer === "RdCL") {
    if (isomRoadSymbolId(properties) != null) return "road";
  }
  const symbolId = symbolIdForOptbvFeature(properties, "issprom");
  if (symbolId == null) return null;
  return OPTBV_FEATURE_ID_BY_ISSPROM_SYMBOL[symbolId] ?? null;
}

export function ofmLandcoverFeatureVisibilityId(
  sourceLayer: OfmLandcoverSourceLayer,
  properties: Record<string, unknown> | null | undefined
): FeatureVisibilityId | null {
  const category = classifyOfmLandcoverFeature(sourceLayer, properties);
  return category ? OFM_FEATURE_ID_BY_CATEGORY[category] : null;
}

export function isOptbvFeatureVisible(
  properties: Record<string, unknown> | null,
  specification: MapSpecificationId,
  visibility: FeatureVisibilityState
): boolean {
  const id = optbvFeatureVisibilityId(properties, specification);
  return id == null || isFeatureVisible(visibility, id);
}

export function isOfmLandcoverFeatureVisible(
  sourceLayer: OfmLandcoverSourceLayer,
  properties: Record<string, unknown> | null | undefined,
  visibility: FeatureVisibilityState
): boolean {
  const id = ofmLandcoverFeatureVisibilityId(sourceLayer, properties);
  return id == null || isFeatureVisible(visibility, id);
}

function previewLayerVisible(
  item: FeatureVisibilityItem,
  layerId: string,
  visibility: FeatureVisibilityState,
  specification: MapSpecificationId
): boolean {
  if (!isFeatureVisible(visibility, item.id)) return false;
  if (item.id !== "road") return true;
  const roadLayerIds =
    specification === "isom"
      ? ISOM_ROAD_PREVIEW_LAYER_IDS
      : ISSPROM_ROAD_PREVIEW_LAYER_IDS;
  return (roadLayerIds as readonly string[]).includes(layerId);
}

export function applyFeatureVisibility(
  map: MaplibreMap,
  visibility: FeatureVisibilityState,
  specification: MapSpecificationId
): void {
  for (const item of FEATURE_VISIBILITY_ITEMS) {
    for (const layerId of item.previewLayerIds) {
      if (!map.getLayer(layerId)) continue;
      map.setLayoutProperty(
        layerId,
        "visibility",
        previewLayerVisible(item, layerId, visibility, specification)
          ? "visible"
          : "none"
      );
    }
  }
}

export function filterBasemapFeaturesByKind(
  featuresByKind: FeaturesByKind,
  visibility: FeatureVisibilityState
): { featuresByKind: FeaturesByKind; totalFeatures: number } {
  const next: FeaturesByKind = { ...featuresByKind };
  if (!isFeatureVisible(visibility, "contours")) delete next.contours;
  if (!isFeatureVisible(visibility, "index-contours")) {
    delete next["index-contours"];
  }
  if (!isFeatureVisible(visibility, "formlines")) delete next.formlines;
  if (!isFeatureVisible(visibility, "road")) {
    delete next["paved-area"];
    delete next["road-edges"];
  }
  const totalFeatures = Object.values(next).reduce(
    (sum, features) => sum + (features?.length ?? 0),
    0
  );
  return { featuresByKind: next, totalFeatures };
}
