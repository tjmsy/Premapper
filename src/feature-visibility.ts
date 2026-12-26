import type { FilterSpecification, Map as MaplibreMap } from "maplibre-gl";
import type { MapSpecificationId } from "./map-specification";
import {
  classifyOfmLandcoverFeature,
  ofmLandcoverMatchForCategory,
  ofmLandcoverMatchLabel,
  omapSymbolIdsForOfmCategory,
  type OfmLandcoverCategory,
  type OfmLandcoverSourceLayer,
} from "./export/ofm/ofm-landcover-classify";
import {
  OFM_PARK_LANDCOVER_SUBCLASSES,
  OFM_PARK_LANDUSE_CLASSES,
} from "./export/ofm/landcover-constants";
import {
  HIGHWAY_SYMBOL_IDS,
  ISOM_ROAD_CODES,
  ISOM_ROAD_WIDTHS,
  isGeneralRoadCenterline,
  isHighwayRoad,
  isomRoadSymbolId,
} from "./export/omap/isom-roads";
import { omsSymbolId, type OmsSymbolLabel } from "./export/omap/oms-symbols";
import {
  OPTBV_RDEDG_CODES,
  optbvVtCodeLabel,
  optbvVtCodeLabels,
} from "./export/omap/optbv-schema";
import {
  isomSymbolIdForOptbvIsspromSymbol,
  OPTBV_FEATURE_RULES,
  symbolIdForOptbvFeature,
  type OptbvFeatureRule,
} from "./export/omap/optbv-symbol";
import {
  isomSymbolIdByKind,
  PARK_SYMBOL_ID,
  symbolIdByKind,
} from "./export/omap/symbols";
import type { Feature } from "geojson";
import type { ExportKind } from "./export/types";
import {
  CONTOUR_LINE_LAYER_ID,
  FORM_LINE_LAYER_ID,
  INDEX_CONTOUR_LINE_LAYER_ID,
  ISOM_HIGHWAY_PREVIEW_LAYER_IDS,
  ISOM_ROAD_PREVIEW_LAYER_IDS,
  ISSPROM_HIGHWAY_PREVIEW_LAYER_IDS,
  ISSPROM_ROAD_PREVIEW_LAYER_IDS,
  PAVED_AREA_FILL_LAYER_ID,
  ROAD_EDGE_LINE_LAYER_ID,
} from "./preview-layer-ids";

type FeaturesByKind = Partial<Record<ExportKind, Feature[]>>;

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
  | "highway"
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

export type FeatureVisibilityConditionMatch =
  | { type: "optbv-vt"; layer: string; code: number }
  | { type: "highway-motorway" }
  | { type: "highway-rdctg" }
  | {
      type: "ofm-subclass";
      sourceLayer: OfmLandcoverSourceLayer;
      subclass: string;
    }
  | {
      type: "ofm-class";
      sourceLayer: OfmLandcoverSourceLayer;
      className: string;
    }
  | { type: "always" };

export type FeatureVisibilityCondition = {
  id: string;
  label: string;
  previewLayerIds: readonly string[];
  match: FeatureVisibilityConditionMatch;
};

export type FeatureVisibilityItem = {
  id: FeatureVisibilityId;
  source: FeatureVisibilitySourceId;
  label: string;
  isomCode: number;
  previewLayerIds: readonly string[];
  conditions: readonly FeatureVisibilityCondition[];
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

const HIGHWAY_CATEGORY = "高速自動車国道等";

export type FeatureVisibilityState = {
  groups: Record<FeatureVisibilityId, boolean>;
  conditions: Record<string, boolean>;
};

export const FEATURE_VISIBILITY_SOURCES: readonly {
  id: FeatureVisibilitySourceId;
  label: string;
}[] = [
  { id: "dem", label: "標高データ" },
  { id: "optbv", label: "国土地理院 最適化ベクトルタイル" },
  { id: "ofm", label: "OpenFreeMap" },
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

function optbvIsspromSymbolIds(id: FeatureVisibilityId): number[] {
  return Object.entries(OPTBV_FEATURE_ID_BY_ISSPROM_SYMBOL)
    .filter(([, featureId]) => featureId === id)
    .map(([symbolId]) => Number(symbolId));
}

function optbvRuleLabelLines(rule: OptbvFeatureRule): string[] {
  if (rule.layer === "RailCL") {
    const base = optbvVtCodeLabel("RailCL", rule.vtCodes?.[0] ?? 8201);
    if (rule.vtRtcode) return [`${base} vt_rtcode=${rule.vtRtcode}`];
    const excluded = rule.excludeVtRtcodes ?? [];
    return excluded.length > 0
      ? [`${base}（vt_rtcode=${excluded.join("・")}以外）`]
      : [base];
  }
  return [...(rule.vtCodes ?? [])]
    .sort((a, b) => a - b)
    .map((code) => optbvVtCodeLabel(rule.layer, code));
}

function optbvVisibilityLabel(id: FeatureVisibilityId): string {
  if (id === "road") {
    return `${optbvVtCodeLabels("RdCL", ISOM_ROAD_CODES)}\n${optbvVtCodeLabels("RdEdg", OPTBV_RDEDG_CODES)}`;
  }
  if (id === "highway") {
    return `${optbvVtCodeLabels("RdCL", ISOM_ROAD_CODES)}\nvt_motorway=1\nvt_rdctg=高速自動車国道等`;
  }
  const symbolIds = new Set(optbvIsspromSymbolIds(id));
  return OPTBV_FEATURE_RULES.filter((rule) => symbolIds.has(rule.symbolId))
    .flatMap(optbvRuleLabelLines)
    .join("\n");
}

function ofmLandcoverClassLabel(cls: string): string {
  return `landcover class=${cls}`;
}

function ofmLandcoverSubclassLabel(subclass: string): string {
  return `landcover subclass=${subclass}`;
}

function ofmLanduseClassLabel(cls: string): string {
  return `landuse class=${cls}`;
}

function ofmVisibilityLabel(
  ...categories: readonly OfmLandcoverCategory[]
): string {
  return categories
    .map((category) =>
      ofmLandcoverMatchLabel(ofmLandcoverMatchForCategory(category))
    )
    .join("\n");
}

type FeatureVisibilityItemDef = Omit<FeatureVisibilityItem, "conditions">;

const FEATURE_VISIBILITY_ITEM_DEFS: readonly FeatureVisibilityItemDef[] = [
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
    label: optbvVisibilityLabel("earth-bank"),
    isomCode: 104.3,
    previewLayerIds: ["optbv-earth-bank-tag"],
  },
  {
    id: "impassable-cliff",
    source: "optbv",
    label: optbvVisibilityLabel("impassable-cliff"),
    isomCode: 201.4,
    previewLayerIds: ["optbv-rock-face-tag"],
  },
  {
    id: "passable-rock-face",
    source: "optbv",
    label: optbvVisibilityLabel("passable-rock-face"),
    isomCode: 202.2,
    previewLayerIds: ["optbv-rock-tag"],
  },
  {
    id: "optbv-sandy",
    source: "optbv",
    label: optbvVisibilityLabel("optbv-sandy"),
    isomCode: 213,
    previewLayerIds: ["optbv-sandy-ground-fill"],
  },
  {
    id: "uncrossable-water",
    source: "optbv",
    label: optbvVisibilityLabel("uncrossable-water"),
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
    label: optbvVisibilityLabel("small-watercourse"),
    isomCode: 305,
    previewLayerIds: ["optbv-small-watercourse"],
  },
  {
    id: "minor-watercourse",
    source: "optbv",
    label: optbvVisibilityLabel("minor-watercourse"),
    isomCode: 306,
    previewLayerIds: ["optbv-minor-watercourse"],
  },
  {
    id: "optbv-marsh",
    source: "optbv",
    label: optbvVisibilityLabel("optbv-marsh"),
    isomCode: 307.1,
    previewLayerIds: ["optbv-marsh-fill"],
  },
  {
    id: "road",
    source: "optbv",
    label: optbvVisibilityLabel("road"),
    isomCode: 502,
    previewLayerIds: [
      ...ISSPROM_ROAD_PREVIEW_LAYER_IDS,
      ...ISOM_ROAD_PREVIEW_LAYER_IDS,
    ],
  },
  {
    id: "highway",
    source: "optbv",
    label: optbvVisibilityLabel("highway"),
    isomCode: 502.7,
    previewLayerIds: [
      ...ISOM_HIGHWAY_PREVIEW_LAYER_IDS,
      ...ISSPROM_HIGHWAY_PREVIEW_LAYER_IDS,
    ],
  },
  {
    id: "footpath",
    source: "optbv",
    label: optbvVisibilityLabel("footpath"),
    isomCode: 506,
    previewLayerIds: ["optbv-footpath"],
  },
  {
    id: "railway",
    source: "optbv",
    label: optbvVisibilityLabel("railway"),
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
    label: optbvVisibilityLabel("tramway"),
    isomCode: 509,
    previewLayerIds: ["optbv-tramway-railtrcl", "optbv-tramway-railcl"],
  },
  {
    id: "power-line",
    source: "optbv",
    label: optbvVisibilityLabel("power-line"),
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
    label: optbvVisibilityLabel("bridge"),
    isomCode: 512,
    previewLayerIds: ["optbv-bridge"],
  },
  {
    id: "building",
    source: "optbv",
    label: optbvVisibilityLabel("building"),
    isomCode: 521,
    previewLayerIds: ["optbv-building-fill"],
  },
  {
    id: "canopy",
    source: "optbv",
    label: optbvVisibilityLabel("canopy"),
    isomCode: 522.1,
    previewLayerIds: ["optbv-canopy-fill"],
  },
  {
    id: "prominent-line",
    source: "optbv",
    label: optbvVisibilityLabel("prominent-line"),
    isomCode: 528,
    previewLayerIds: ["optbv-prominent-line"],
  },
  {
    id: "stairway",
    source: "optbv",
    label: optbvVisibilityLabel("stairway"),
    isomCode: 532,
    previewLayerIds: ["optbv-stairway"],
  },
  {
    id: "boulder",
    source: "ofm",
    label: ofmVisibilityLabel("boulder"),
    isomCode: 208,
    previewLayerIds: ["ofm-208-boulder"],
  },
  {
    id: "ofm-sandy",
    source: "ofm",
    label: ofmVisibilityLabel("sandy"),
    isomCode: 213,
    previewLayerIds: ["ofm-213-sandy"],
  },
  {
    id: "bare-rock",
    source: "ofm",
    label: ofmVisibilityLabel("bare-rock"),
    isomCode: 214,
    previewLayerIds: ["ofm-214-bare-rock"],
  },
  {
    id: "ofm-marsh",
    source: "ofm",
    label: ofmVisibilityLabel("marsh"),
    isomCode: 307.1,
    previewLayerIds: ["ofm-307-marsh"],
  },
  {
    id: "open-land",
    source: "ofm",
    label: ofmVisibilityLabel("open-land"),
    isomCode: 401,
    previewLayerIds: ["ofm-401-open-land"],
  },
  {
    id: "scrub",
    source: "ofm",
    label: ofmVisibilityLabel("scrub"),
    isomCode: 402.1,
    previewLayerIds: ["ofm-scrub"],
  },
  {
    id: "rough-open",
    source: "ofm",
    label: ofmVisibilityLabel("rough-open"),
    isomCode: 403,
    previewLayerIds: ["ofm-403-rough-open"],
  },
  {
    id: "forest",
    source: "ofm",
    label: ofmVisibilityLabel("forest"),
    isomCode: 405,
    previewLayerIds: ["ofm-405-forest"],
  },
  {
    id: "shrubbery",
    source: "ofm",
    label: ofmVisibilityLabel("shrubbery"),
    isomCode: 408,
    previewLayerIds: ["ofm-410-vegetation-fight"],
  },
  {
    id: "cultivated",
    source: "ofm",
    label: ofmVisibilityLabel("cultivated"),
    isomCode: 412,
    previewLayerIds: ["ofm-412-cultivated"],
  },
  {
    id: "orchard",
    source: "ofm",
    label: ofmVisibilityLabel("orchard", "vineyard"),
    isomCode: 413,
    previewLayerIds: ["ofm-413-orchard"],
  },
  {
    id: "pitch",
    source: "ofm",
    label: ofmVisibilityLabel("pitch"),
    isomCode: 501.1,
    previewLayerIds: ["ofm-501-pitch"],
  },
  {
    id: "track",
    source: "ofm",
    label: ofmVisibilityLabel("track"),
    isomCode: 501.1,
    previewLayerIds: ["ofm-501-track"],
  },
  {
    id: "park",
    source: "ofm",
    label: [
      ofmLandcoverClassLabel("park"),
      ...OFM_PARK_LANDCOVER_SUBCLASSES.map(ofmLandcoverSubclassLabel),
      ...OFM_PARK_LANDUSE_CLASSES.map(ofmLanduseClassLabel),
    ].join("\n"),
    isomCode: 801,
    previewLayerIds: ["ofm-801-park-landcover", "ofm-801-park-landuse"],
  },
];

function optbvPreviewLayerSource(layerId: string): string | null {
  switch (layerId) {
    case "optbv-building-fill":
    case "optbv-canopy-fill":
      return "BldA";
    case "optbv-uncrossable-water-fill":
      return "WA";
    case "optbv-uncrossable-bank":
      return "WL";
    case "optbv-uncrossable-coast":
      return "Cstline";
    case "optbv-small-watercourse":
    case "optbv-minor-watercourse":
      return "RvrCL";
    case "optbv-bridge":
      return "WStrL";
    case "optbv-footpath":
    case "optbv-stairway":
      return "RdCL";
    case "optbv-marsh-fill":
    case "optbv-sandy-ground-fill":
      return "TpgphArea";
    case "optbv-earth-bank-tag":
    case "optbv-rock-face-tag":
    case "optbv-rock-tag":
      return "TpgphLine";
    case "optbv-prominent-line":
      return "StrctLine";
    case "optbv-power-line":
      return "PwrTrnsmL";
    case ROAD_EDGE_LINE_LAYER_ID:
      return "RdEdg";
    default:
      break;
  }
  if (layerId.includes("railtrcl")) return "RailTrCL";
  if (layerId.includes("railcl")) return "RailCL";
  if (
    (ISOM_ROAD_PREVIEW_LAYER_IDS as readonly string[]).includes(layerId) ||
    (ISOM_HIGHWAY_PREVIEW_LAYER_IDS as readonly string[]).includes(layerId) ||
    (ISSPROM_HIGHWAY_PREVIEW_LAYER_IDS as readonly string[]).includes(layerId)
  ) {
    return "RdCL";
  }
  return null;
}

function previewLayersForOptbvSource(
  item: FeatureVisibilityItemDef,
  layer: string
): string[] {
  return item.previewLayerIds.filter(
    (layerId) => optbvPreviewLayerSource(layerId) === layer
  );
}

function alwaysCondition(
  item: FeatureVisibilityItemDef
): FeatureVisibilityCondition {
  return {
    id: item.id,
    label: item.label,
    previewLayerIds: item.previewLayerIds,
    match: { type: "always" },
  };
}

function optbvVtCondition(
  groupId: FeatureVisibilityId,
  layer: string,
  code: number,
  previewLayerIds: readonly string[]
): FeatureVisibilityCondition {
  return {
    id: `${groupId}:${layer}:${code}`,
    label: optbvVtCodeLabel(layer, code),
    previewLayerIds,
    match: { type: "optbv-vt", layer, code },
  };
}

function conditionsForItem(
  item: FeatureVisibilityItemDef
): FeatureVisibilityCondition[] {
  if (item.source === "dem") return [alwaysCondition(item)];
  if (item.id === "road") {
    return [
      ...ISOM_ROAD_CODES.map((code) =>
        optbvVtCondition("road", "RdCL", code, ISOM_ROAD_PREVIEW_LAYER_IDS)
      ),
      ...OPTBV_RDEDG_CODES.map((code) =>
        optbvVtCondition("road", "RdEdg", code, [ROAD_EDGE_LINE_LAYER_ID])
      ),
    ];
  }
  if (item.id === "highway") {
    const previewLayerIds = item.previewLayerIds;
    return [
      ...ISOM_ROAD_CODES.map((code) =>
        optbvVtCondition("highway", "RdCL", code, previewLayerIds)
      ),
      {
        id: "highway:vt_motorway:1",
        label: "vt_motorway=1",
        previewLayerIds,
        match: { type: "highway-motorway" },
      },
      {
        id: "highway:vt_rdctg:高速自動車国道等",
        label: "vt_rdctg=高速自動車国道等",
        previewLayerIds,
        match: { type: "highway-rdctg" },
      },
    ];
  }
  if (item.source === "optbv") {
    const symbolIds = new Set(optbvIsspromSymbolIds(item.id));
    const conditions: FeatureVisibilityCondition[] = [];
    for (const rule of OPTBV_FEATURE_RULES) {
      if (!symbolIds.has(rule.symbolId)) continue;
      const previewLayerIds = previewLayersForOptbvSource(item, rule.layer);
      if (rule.layer === "RailCL") {
        conditions.push({
          id: `${item.id}:RailCL:${rule.vtRtcode ?? "other"}`,
          label: optbvRuleLabelLines(rule)[0] ?? item.label,
          previewLayerIds,
          match: { type: "always" },
        });
        continue;
      }
      for (const code of [...(rule.vtCodes ?? [])].sort((a, b) => a - b)) {
        conditions.push(
          optbvVtCondition(item.id, rule.layer, code, previewLayerIds)
        );
      }
    }
    return conditions.length > 0 ? conditions : [alwaysCondition(item)];
  }
  if (item.id === "park") {
    return [
      {
        id: "park:landcover:class:park",
        label: ofmLandcoverClassLabel("park"),
        previewLayerIds: ["ofm-801-park-landcover"],
        match: {
          type: "ofm-class",
          sourceLayer: "landcover",
          className: "park",
        },
      },
      ...OFM_PARK_LANDCOVER_SUBCLASSES.map((subclass) => ({
        id: `park:landcover:subclass:${subclass}`,
        label: ofmLandcoverSubclassLabel(subclass),
        previewLayerIds: ["ofm-801-park-landcover"],
        match: {
          type: "ofm-subclass" as const,
          sourceLayer: "landcover" as const,
          subclass,
        },
      })),
      ...OFM_PARK_LANDUSE_CLASSES.map((className) => ({
        id: `park:landuse:class:${className}`,
        label: ofmLanduseClassLabel(className),
        previewLayerIds: ["ofm-801-park-landuse"],
        match: {
          type: "ofm-class" as const,
          sourceLayer: "landuse" as const,
          className,
        },
      })),
    ];
  }
  if (item.id === "orchard") {
    return (["orchard", "vineyard"] as const).map((category) => {
      const match = ofmLandcoverMatchForCategory(category);
      const subclass = match.subclassEquals ?? category;
      return {
        id: `orchard:landcover:subclass:${subclass}`,
        label: ofmLandcoverMatchLabel(match),
        previewLayerIds: item.previewLayerIds,
        match: {
          type: "ofm-subclass" as const,
          sourceLayer: "landcover" as const,
          subclass,
        },
      };
    });
  }
  const categories = OFM_CATEGORIES_BY_FEATURE_ID[item.id];
  if (!categories) return [alwaysCondition(item)];
  const conditions: FeatureVisibilityCondition[] = [];
  for (const category of categories) {
    const match = ofmLandcoverMatchForCategory(category);
    if (match.subclassIn) {
      for (const subclass of match.subclassIn) {
        conditions.push({
          id: `${item.id}:${match.sourceLayer}:subclass:${subclass}`,
          label: `${match.sourceLayer} subclass=${subclass}`,
          previewLayerIds: item.previewLayerIds,
          match: {
            type: "ofm-subclass",
            sourceLayer: match.sourceLayer,
            subclass,
          },
        });
      }
      continue;
    }
    conditions.push({
      id: `${item.id}:${category}`,
      label: ofmLandcoverMatchLabel(match),
      previewLayerIds: item.previewLayerIds,
      match: { type: "always" },
    });
  }
  return conditions.length > 0 ? conditions : [alwaysCondition(item)];
}

const OFM_CATEGORIES_BY_FEATURE_ID: Partial<
  Record<FeatureVisibilityId, readonly OfmLandcoverCategory[]>
> = {
  forest: ["forest"],
  "open-land": ["open-land"],
  "rough-open": ["rough-open"],
  scrub: ["scrub"],
  "ofm-sandy": ["sandy"],
  boulder: ["boulder"],
  "bare-rock": ["bare-rock"],
  "ofm-marsh": ["marsh"],
  cultivated: ["cultivated"],
  orchard: ["orchard", "vineyard"],
  shrubbery: ["shrubbery"],
  pitch: ["pitch"],
  track: ["track"],
};

export const FEATURE_VISIBILITY_ITEMS: readonly FeatureVisibilityItem[] =
  FEATURE_VISIBILITY_ITEM_DEFS.map((item) => ({
    ...item,
    conditions: conditionsForItem(item),
  }));

const FEATURE_VISIBILITY_IDS = new Set<string>(
  FEATURE_VISIBILITY_ITEMS.map((item) => item.id)
);

const FEATURE_VISIBILITY_ITEM_BY_ID = Object.fromEntries(
  FEATURE_VISIBILITY_ITEMS.map((item) => [item.id, item])
) as Record<FeatureVisibilityId, FeatureVisibilityItem>;

const FEATURE_VISIBILITY_CONDITION_IDS = new Set(
  FEATURE_VISIBILITY_ITEMS.flatMap((item) =>
    item.conditions.map((condition) => condition.id)
  )
);

export function isFeatureVisibilityId(
  id: string | undefined
): id is FeatureVisibilityId {
  return id != null && FEATURE_VISIBILITY_IDS.has(id);
}

export function isFeatureVisibilityConditionId(
  id: string | undefined
): id is string {
  return id != null && FEATURE_VISIBILITY_CONDITION_IDS.has(id);
}

export function featureVisibilityHasNestedConditions(
  item: FeatureVisibilityItem
): boolean {
  return item.conditions.length >= 2;
}

const OFM_FEATURE_ID_BY_CATEGORY = Object.fromEntries(
  Object.entries(OFM_CATEGORIES_BY_FEATURE_ID).flatMap(([id, categories]) =>
    (categories ?? []).map((category) => [category, id])
  )
) as Record<OfmLandcoverCategory, FeatureVisibilityId>;

export function defaultFeatureVisibility(): FeatureVisibilityState {
  return {
    groups: Object.fromEntries(
      FEATURE_VISIBILITY_ITEMS.map((item) => [item.id, true])
    ) as Record<FeatureVisibilityId, boolean>,
    conditions: Object.fromEntries(
      FEATURE_VISIBILITY_ITEMS.flatMap((item) =>
        item.conditions.map((condition) => [condition.id, true])
      )
    ),
  };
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

export function omapSymbolIdsForFeatureVisibility(
  id: FeatureVisibilityId,
  specification: MapSpecificationId
): readonly number[] {
  if (id === "contours" || id === "index-contours" || id === "formlines") {
    const symbolId =
      specification === "isom" ? isomSymbolIdByKind[id] : symbolIdByKind[id];
    return symbolId == null ? [] : [symbolId];
  }
  if (id === "road") {
    return specification === "isom"
      ? [...new Set(ISOM_ROAD_WIDTHS.map((road) => road.symbolId))]
      : [symbolIdByKind["paved-area"], symbolIdByKind["road-edges"]];
  }
  if (id === "highway") return HIGHWAY_SYMBOL_IDS[specification];
  if (id === "park") return [PARK_SYMBOL_ID[specification]];
  const ofmCategories = OFM_CATEGORIES_BY_FEATURE_ID[id];
  if (ofmCategories) {
    return ofmCategories.flatMap((category) =>
      omapSymbolIdsForOfmCategory(category, specification)
    );
  }
  const isspromIds = optbvIsspromSymbolIds(id);
  if (isspromIds.length === 0) return [];
  if (specification === "issprom") return isspromIds;
  return [
    ...new Set(
      isspromIds.map((symbolId) => {
        const isomId = isomSymbolIdForOptbvIsspromSymbol(symbolId);
        if (isomId == null) {
          throw new Error(`ISOM 記号がありません（ISSprOM: ${symbolId}）`);
        }
        return isomId;
      })
    ),
  ];
}

export function omsSymbolsForFeatureVisibility(
  id: FeatureVisibilityId,
  specification: MapSpecificationId,
  catalog: ReadonlyMap<number, OmsSymbolLabel>
): OmsSymbolLabel[] {
  const symbols: OmsSymbolLabel[] = [];
  const seen = new Set<string>();
  for (const omapId of omapSymbolIdsForFeatureVisibility(id, specification)) {
    const symbol = catalog.get(omsSymbolId(specification, omapId));
    if (!symbol) {
      throw new Error(
        `OMS テンプレートに記号がありません（${specification}: ${omapId}）`
      );
    }
    const key = `${symbol.code}\0${symbol.name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    symbols.push(symbol);
  }
  return symbols;
}

export function isFeatureVisible(
  visibility: FeatureVisibilityState,
  id: FeatureVisibilityId
): boolean {
  return visibility.groups[id] !== false;
}

export function isFeatureConditionVisible(
  visibility: FeatureVisibilityState,
  conditionId: string
): boolean {
  return visibility.conditions[conditionId] !== false;
}

function matchedConditionsVisible(
  visibility: FeatureVisibilityState,
  groupId: FeatureVisibilityId,
  conditionIds: readonly string[]
): boolean {
  if (!isFeatureVisible(visibility, groupId)) return false;
  return conditionIds.every((id) => isFeatureConditionVisible(visibility, id));
}

function vtCodeOf(properties: Record<string, unknown> | null): number | null {
  const raw = properties?.vt_code;
  if (raw == null || raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function isMotorwayFlag(properties: Record<string, unknown>): boolean {
  const motorway = properties.vt_motorway;
  return motorway === 1 || motorway === "1";
}

export function optbvFeatureVisibilityId(
  properties: Record<string, unknown> | null,
  specification: MapSpecificationId
): FeatureVisibilityId | null {
  if (
    properties?.optbv_layer === "RdCL" &&
    isGeneralRoadCenterline(properties)
  ) {
    if (isHighwayRoad(properties)) return "highway";
    if (specification === "isom" && isomRoadSymbolId(properties) != null) {
      return "road";
    }
    return null;
  }
  const symbolId = symbolIdForOptbvFeature(properties, "issprom");
  if (symbolId == null) return null;
  return OPTBV_FEATURE_ID_BY_ISSPROM_SYMBOL[symbolId] ?? null;
}

function optbvMatchedConditionIds(
  properties: Record<string, unknown> | null,
  groupId: FeatureVisibilityId
): string[] {
  const item = FEATURE_VISIBILITY_ITEM_BY_ID[groupId];
  if (groupId === "highway" && properties) {
    const ids: string[] = [];
    const code = vtCodeOf(properties);
    if (code != null) ids.push(`highway:RdCL:${code}`);
    if (isMotorwayFlag(properties)) ids.push("highway:vt_motorway:1");
    if (properties.vt_rdctg === HIGHWAY_CATEGORY) {
      ids.push("highway:vt_rdctg:高速自動車国道等");
    }
    return ids;
  }
  if (groupId === "road" && properties) {
    const code = vtCodeOf(properties);
    return code == null ? [] : [`road:RdCL:${code}`];
  }
  const layer =
    typeof properties?.optbv_layer === "string" ? properties.optbv_layer : "";
  if (layer === "RailCL") {
    return item.conditions
      .filter((condition) =>
        condition.previewLayerIds.some((id) => id.includes("railcl"))
      )
      .map((condition) => condition.id);
  }
  const code = vtCodeOf(properties);
  if (code == null) return [];
  return item.conditions
    .filter(
      (condition) =>
        condition.match.type === "optbv-vt" &&
        condition.match.layer === layer &&
        condition.match.code === code
    )
    .map((condition) => condition.id);
}

export function ofmLandcoverFeatureVisibilityId(
  sourceLayer: OfmLandcoverSourceLayer,
  properties: Record<string, unknown> | null | undefined
): FeatureVisibilityId | null {
  const category = classifyOfmLandcoverFeature(sourceLayer, properties);
  return category ? OFM_FEATURE_ID_BY_CATEGORY[category] : null;
}

function ofmLandcoverMatchedConditionIds(
  sourceLayer: OfmLandcoverSourceLayer,
  properties: Record<string, unknown> | null | undefined,
  groupId: FeatureVisibilityId
): string[] {
  const item = FEATURE_VISIBILITY_ITEM_BY_ID[groupId];
  const subclass = String(properties?.subclass ?? "");
  const matched = item.conditions.filter((condition) => {
    const match = condition.match;
    if (match.type === "always") return true;
    if (match.type === "ofm-subclass") {
      return match.sourceLayer === sourceLayer && match.subclass === subclass;
    }
    if (match.type === "ofm-class") {
      return (
        match.sourceLayer === sourceLayer &&
        match.className === String(properties?.class ?? "")
      );
    }
    return false;
  });
  return matched.map((condition) => condition.id);
}

export function ofmParkMatchedConditionIds(
  sourceLayer: OfmLandcoverSourceLayer,
  properties: Record<string, unknown> | null | undefined
): string[] {
  const cls = String(properties?.class ?? "");
  const sub = String(properties?.subclass ?? "");
  const ids: string[] = [];
  if (sourceLayer === "landuse") {
    if ((OFM_PARK_LANDUSE_CLASSES as readonly string[]).includes(cls)) {
      ids.push(`park:landuse:class:${cls}`);
    }
    return ids;
  }
  if (cls === "park") ids.push("park:landcover:class:park");
  if ((OFM_PARK_LANDCOVER_SUBCLASSES as readonly string[]).includes(sub)) {
    ids.push(`park:landcover:subclass:${sub}`);
  }
  return ids;
}

export function isOptbvFeatureVisible(
  properties: Record<string, unknown> | null,
  specification: MapSpecificationId,
  visibility: FeatureVisibilityState
): boolean {
  const id = optbvFeatureVisibilityId(properties, specification);
  if (id == null) return true;
  return matchedConditionsVisible(
    visibility,
    id,
    optbvMatchedConditionIds(properties, id)
  );
}

export function isOfmLandcoverFeatureVisible(
  sourceLayer: OfmLandcoverSourceLayer,
  properties: Record<string, unknown> | null | undefined,
  visibility: FeatureVisibilityState
): boolean {
  const id = ofmLandcoverFeatureVisibilityId(sourceLayer, properties);
  if (id == null) return true;
  return matchedConditionsVisible(
    visibility,
    id,
    ofmLandcoverMatchedConditionIds(sourceLayer, properties, id)
  );
}

export function isOfmParkFeatureVisible(
  sourceLayer: OfmLandcoverSourceLayer,
  properties: Record<string, unknown> | null | undefined,
  visibility: FeatureVisibilityState
): boolean {
  return matchedConditionsVisible(
    visibility,
    "park",
    ofmParkMatchedConditionIds(sourceLayer, properties)
  );
}

export function isRoadEdgeFeatureVisible(
  properties: Record<string, unknown> | null | undefined,
  visibility: FeatureVisibilityState
): boolean {
  if (!isFeatureVisible(visibility, "road")) return false;
  const code = vtCodeOf((properties ?? null) as Record<string, unknown> | null);
  if (code == null) return true;
  return isFeatureConditionVisible(visibility, `road:RdEdg:${code}`);
}

function anyRoadEdgeConditionVisible(
  visibility: FeatureVisibilityState
): boolean {
  return OPTBV_RDEDG_CODES.some((code) =>
    isFeatureConditionVisible(visibility, `road:RdEdg:${code}`)
  );
}

function previewLayerVisible(
  item: FeatureVisibilityItem,
  layerId: string,
  visibility: FeatureVisibilityState,
  specification: MapSpecificationId
): boolean {
  if (!isFeatureVisible(visibility, item.id)) return false;
  if (item.id === "road") {
    const roadLayerIds =
      specification === "isom"
        ? ISOM_ROAD_PREVIEW_LAYER_IDS
        : ISSPROM_ROAD_PREVIEW_LAYER_IDS;
    if (!(roadLayerIds as readonly string[]).includes(layerId)) return false;
    if (
      specification === "issprom" &&
      (layerId === PAVED_AREA_FILL_LAYER_ID ||
        layerId === ROAD_EDGE_LINE_LAYER_ID) &&
      !anyRoadEdgeConditionVisible(visibility)
    ) {
      return false;
    }
    return true;
  }
  if (item.id === "highway") {
    const highwayLayerIds =
      specification === "isom"
        ? ISOM_HIGHWAY_PREVIEW_LAYER_IDS
        : ISSPROM_HIGHWAY_PREVIEW_LAYER_IDS;
    return (highwayLayerIds as readonly string[]).includes(layerId);
  }
  return true;
}

function vtCodeIn(codes: readonly number[]): FilterSpecification {
  return ["in", ["to-number", ["get", "vt_code"]], ["literal", [...codes]]];
}

function extraFilterForPreviewLayer(
  item: FeatureVisibilityItem,
  layerId: string,
  visibility: FeatureVisibilityState
): FilterSpecification | null | false {
  if (item.id === "road" && layerId === PAVED_AREA_FILL_LAYER_ID) return null;
  const layerConditions = item.conditions.filter((condition) =>
    condition.previewLayerIds.includes(layerId)
  );
  if (layerConditions.length === 0) return null;
  const visible = layerConditions.filter((condition) =>
    isFeatureConditionVisible(visibility, condition.id)
  );
  if (visible.length === 0) return false;
  if (visible.length === layerConditions.length) return null;

  if (item.id === "highway") {
    const parts: FilterSpecification[] = [];
    const visibleCodes = visible
      .filter((condition) => condition.match.type === "optbv-vt")
      .map((condition) =>
        condition.match.type === "optbv-vt" ? condition.match.code : 0
      );
    const allCodes = layerConditions.filter(
      (condition) => condition.match.type === "optbv-vt"
    );
    if (visibleCodes.length === 0) return false;
    if (visibleCodes.length < allCodes.length)
      parts.push(vtCodeIn(visibleCodes));
    if (
      !visible.some((condition) => condition.match.type === "highway-motorway")
    ) {
      parts.push(["!=", ["to-number", ["get", "vt_motorway"]], 1]);
    }
    if (
      !visible.some((condition) => condition.match.type === "highway-rdctg")
    ) {
      parts.push(["!=", ["get", "vt_rdctg"], HIGHWAY_CATEGORY]);
    }
    if (
      !visible.some(
        (condition) => condition.match.type === "highway-motorway"
      ) &&
      !visible.some((condition) => condition.match.type === "highway-rdctg")
    ) {
      return false;
    }
    if (parts.length === 0) return null;
    return (
      parts.length === 1 ? parts[0]! : ["all", ...parts]
    ) as FilterSpecification;
  }

  if (item.id === "park" && layerId === "ofm-801-park-landcover") {
    const parts: FilterSpecification[] = [];
    for (const condition of layerConditions) {
      if (isFeatureConditionVisible(visibility, condition.id)) continue;
      if (condition.match.type === "ofm-class") {
        parts.push(["!=", ["get", "class"], condition.match.className]);
      }
      if (condition.match.type === "ofm-subclass") {
        parts.push(["!=", ["get", "subclass"], condition.match.subclass]);
      }
    }
    if (parts.length === 0) return null;
    return (
      parts.length === 1 ? parts[0]! : ["all", ...parts]
    ) as FilterSpecification;
  }

  const vtCodes = visible.flatMap((condition) =>
    condition.match.type === "optbv-vt" ? [condition.match.code] : []
  );
  if (vtCodes.length > 0) return vtCodeIn(vtCodes);

  const subclasses = visible.flatMap((condition) =>
    condition.match.type === "ofm-subclass" ? [condition.match.subclass] : []
  );
  if (subclasses.length > 0) {
    return ["in", ["get", "subclass"], ["literal", subclasses]];
  }

  const classNames = visible.flatMap((condition) =>
    condition.match.type === "ofm-class" ? [condition.match.className] : []
  );
  if (classNames.length > 0) {
    return ["in", ["get", "class"], ["literal", classNames]];
  }

  return null;
}

const previewBaseFilters = new WeakMap<
  MaplibreMap,
  Map<string, FilterSpecification | undefined>
>();

function baseFilterForLayer(
  map: MaplibreMap,
  layerId: string
): FilterSpecification | undefined {
  let filters = previewBaseFilters.get(map);
  if (!filters) {
    filters = new Map();
    previewBaseFilters.set(map, filters);
  }
  if (!filters.has(layerId)) {
    filters.set(
      layerId,
      map.getFilter(layerId) as FilterSpecification | undefined
    );
  }
  return filters.get(layerId);
}

function combinedFilter(
  base: FilterSpecification | undefined,
  extra: FilterSpecification | null
): FilterSpecification | null {
  if (extra == null) return base ?? null;
  if (base == null) return extra;
  return ["all", base, extra] as FilterSpecification;
}

export function applyFeatureVisibility(
  map: MaplibreMap,
  visibility: FeatureVisibilityState,
  specification: MapSpecificationId
): void {
  for (const item of FEATURE_VISIBILITY_ITEMS) {
    for (const layerId of item.previewLayerIds) {
      if (!map.getLayer(layerId)) continue;
      const base = baseFilterForLayer(map, layerId);
      if (!previewLayerVisible(item, layerId, visibility, specification)) {
        map.setLayoutProperty(layerId, "visibility", "none");
        map.setFilter(layerId, base ?? null);
        continue;
      }
      const extra = extraFilterForPreviewLayer(item, layerId, visibility);
      if (extra === false) {
        map.setLayoutProperty(layerId, "visibility", "none");
        map.setFilter(layerId, base ?? null);
        continue;
      }
      map.setLayoutProperty(layerId, "visibility", "visible");
      map.setFilter(layerId, combinedFilter(base, extra));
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
  if (
    !isFeatureVisible(visibility, "road") ||
    !anyRoadEdgeConditionVisible(visibility)
  ) {
    delete next["paved-area"];
    delete next["road-edges"];
  } else if (next["road-edges"]) {
    const edges = next["road-edges"].filter((feature) =>
      isRoadEdgeFeatureVisible(
        feature.properties as Record<string, unknown> | null,
        visibility
      )
    );
    if (edges.length === 0) delete next["road-edges"];
    else next["road-edges"] = edges;
  }
  const totalFeatures = Object.values(next).reduce(
    (sum, features) => sum + (features?.length ?? 0),
    0
  );
  return { featuresByKind: next, totalFeatures };
}
