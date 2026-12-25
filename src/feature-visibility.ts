import type { Map as MaplibreMap } from "maplibre-gl";
import type { MapSpecificationId } from "./map-specification";
import {
  classifyOfmLandcoverFeature,
  omapSymbolIdsForOfmCategory,
  type OfmLandcoverCategory,
  type OfmLandcoverSourceLayer,
} from "./export/ofm/ofm-landcover-classify";
import {
  OFM_CULTIVATED_SUBCLASSES,
  OFM_OPEN_LAND_EXCLUDED_SUBCLASSES,
  OFM_ORCHARD_SUBCLASSES,
  OFM_PARK_LANDCOVER_SUBCLASSES,
  OFM_PARK_LANDUSE_CLASSES,
  OFM_ROUGH_OPEN_SUBCLASSES,
} from "./export/ofm/landcover-constants";
import {
  ISOM_ROAD_CODES,
  ISOM_ROAD_WIDTHS,
  isomRoadSymbolId,
} from "./export/omap/isom-roads";
import { omsSymbolId, type OmsSymbolLabel } from "./export/omap/oms-symbols";
import {
  OPTBV_RDEDG_CODES,
  optbvVtCodeLabel,
  optbvVtCodeLabels,
} from "./export/omap/optbv-schema";
import {
  OPTBV_FEATURE_RULES,
  OPTBV_TEMPLATE_SYMBOL,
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

function optbvRuleLabelLines(rule: OptbvFeatureRule): string[] {
  if (rule.layer === "RailCL") {
    const base = optbvVtCodeLabel("RailCL", rule.vtCodes?.[0] ?? 8201);
    if (rule.vtRtcode) return [`${base} vt_rtcode=${rule.vtRtcode}`];
    const excluded = [
      ...(rule.excludeVtRtcode != null ? [rule.excludeVtRtcode] : []),
      ...(rule.excludeVtRtcodes ?? []),
    ];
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
  const symbolIds = new Set(
    Object.entries(OPTBV_FEATURE_ID_BY_ISSPROM_SYMBOL)
      .filter(([, featureId]) => featureId === id)
      .map(([symbolId]) => Number(symbolId))
  );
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

function ofmSubclassLabels(subclasses: readonly string[]): string {
  return subclasses.map(ofmLandcoverSubclassLabel).join("\n");
}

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
    label: `${ofmLandcoverClassLabel("rock")} subclass=scree`,
    isomCode: 208,
    previewLayerIds: ["ofm-208-boulder"],
  },
  {
    id: "ofm-sandy",
    source: "ofm",
    label: ofmLandcoverClassLabel("sand"),
    isomCode: 213,
    previewLayerIds: ["ofm-213-sandy"],
  },
  {
    id: "bare-rock",
    source: "ofm",
    label: ofmLandcoverSubclassLabel("bare_rock"),
    isomCode: 214,
    previewLayerIds: ["ofm-214-bare-rock"],
  },
  {
    id: "ofm-marsh",
    source: "ofm",
    label: ofmLandcoverClassLabel("wetland"),
    isomCode: 307.1,
    previewLayerIds: ["ofm-307-marsh"],
  },
  {
    id: "open-land",
    source: "ofm",
    label: `${ofmLandcoverClassLabel("grass")}\n（subclass=${OFM_OPEN_LAND_EXCLUDED_SUBCLASSES.join(", ")} を除く）`,
    isomCode: 401,
    previewLayerIds: ["ofm-401-open-land"],
  },
  {
    id: "scrub",
    source: "ofm",
    label: ofmLandcoverSubclassLabel("scrub"),
    isomCode: 402.1,
    previewLayerIds: ["ofm-scrub"],
  },
  {
    id: "rough-open",
    source: "ofm",
    label: ofmSubclassLabels(OFM_ROUGH_OPEN_SUBCLASSES),
    isomCode: 403,
    previewLayerIds: ["ofm-403-rough-open"],
  },
  {
    id: "forest",
    source: "ofm",
    label: ofmLandcoverClassLabel("wood"),
    isomCode: 405,
    previewLayerIds: ["ofm-405-forest"],
  },
  {
    id: "shrubbery",
    source: "ofm",
    label: ofmLandcoverSubclassLabel("shrubbery"),
    isomCode: 408,
    previewLayerIds: ["ofm-410-vegetation-fight"],
  },
  {
    id: "cultivated",
    source: "ofm",
    label: ofmSubclassLabels(OFM_CULTIVATED_SUBCLASSES),
    isomCode: 412,
    previewLayerIds: ["ofm-412-cultivated"],
  },
  {
    id: "orchard",
    source: "ofm",
    label: ofmSubclassLabels(OFM_ORCHARD_SUBCLASSES),
    isomCode: 413,
    previewLayerIds: ["ofm-413-orchard"],
  },
  {
    id: "pitch",
    source: "ofm",
    label: ofmLanduseClassLabel("pitch"),
    isomCode: 501.1,
    previewLayerIds: ["ofm-501-pitch"],
  },
  {
    id: "track",
    source: "ofm",
    label: ofmLanduseClassLabel("track"),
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

const OPTBV_OMAP_SYMBOL_IDS: Record<
  Exclude<
    FeatureVisibilityId,
    | "contours"
    | "index-contours"
    | "formlines"
    | "road"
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
    | "track"
  >,
  Record<MapSpecificationId, readonly number[]>
> = {
  building: {
    issprom: [OPTBV_TEMPLATE_SYMBOL.buildingFill],
    isom: [146],
  },
  canopy: {
    issprom: [OPTBV_TEMPLATE_SYMBOL.canopyFill],
    isom: [152],
  },
  "uncrossable-water": {
    issprom: [
      OPTBV_TEMPLATE_SYMBOL.uncrossableWaterFill,
      OPTBV_TEMPLATE_SYMBOL.uncrossableWaterBank,
    ],
    isom: [55, 58],
  },
  "small-watercourse": {
    issprom: [OPTBV_TEMPLATE_SYMBOL.smallWatercourse],
    isom: [66],
  },
  "minor-watercourse": {
    issprom: [OPTBV_TEMPLATE_SYMBOL.minorWatercourse],
    isom: [67],
  },
  bridge: {
    issprom: [OPTBV_TEMPLATE_SYMBOL.bridge],
    isom: [132],
  },
  footpath: {
    issprom: [OPTBV_TEMPLATE_SYMBOL.footpath],
    isom: [120],
  },
  stairway: {
    issprom: [OPTBV_TEMPLATE_SYMBOL.stairway],
    isom: [164],
  },
  railway: {
    issprom: [OPTBV_TEMPLATE_SYMBOL.railway],
    isom: [127],
  },
  tramway: {
    issprom: [OPTBV_TEMPLATE_SYMBOL.tramway],
    isom: [127],
  },
  "power-line": {
    issprom: [OPTBV_TEMPLATE_SYMBOL.powerLine],
    isom: [128],
  },
  "prominent-line": {
    issprom: [OPTBV_TEMPLATE_SYMBOL.prominentLine],
    isom: [160],
  },
  "optbv-marsh": {
    issprom: [OPTBV_TEMPLATE_SYMBOL.uncrossableMarshFill],
    isom: [69],
  },
  "optbv-sandy": {
    issprom: [OPTBV_TEMPLATE_SYMBOL.openSandyGround],
    isom: [51],
  },
  "earth-bank": {
    issprom: [OPTBV_TEMPLATE_SYMBOL.earthBankTagLine],
    isom: [9],
  },
  "impassable-cliff": {
    issprom: [OPTBV_TEMPLATE_SYMBOL.impassableCliffTagLine],
    isom: [27],
  },
  "passable-rock-face": {
    issprom: [OPTBV_TEMPLATE_SYMBOL.passableRockFaceTagLine],
    isom: [31],
  },
};

const OFM_CATEGORY_BY_FEATURE_ID: Partial<
  Record<FeatureVisibilityId, OfmLandcoverCategory>
> = {
  forest: "forest",
  "open-land": "open-land",
  "rough-open": "rough-open",
  scrub: "scrub",
  "ofm-sandy": "sandy",
  boulder: "boulder",
  "bare-rock": "bare-rock",
  "ofm-marsh": "marsh",
  cultivated: "cultivated",
  orchard: "orchard",
  shrubbery: "shrubbery",
  pitch: "pitch",
  track: "track",
};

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
  if (id === "park") return [PARK_SYMBOL_ID[specification]];
  if (id === "orchard") {
    return [
      ...omapSymbolIdsForOfmCategory("orchard", specification),
      ...omapSymbolIdsForOfmCategory("vineyard", specification),
    ];
  }
  const ofmCategory = OFM_CATEGORY_BY_FEATURE_ID[id];
  if (ofmCategory) {
    return omapSymbolIdsForOfmCategory(ofmCategory, specification);
  }
  if (id in OPTBV_OMAP_SYMBOL_IDS) {
    return OPTBV_OMAP_SYMBOL_IDS[id as keyof typeof OPTBV_OMAP_SYMBOL_IDS][
      specification
    ];
  }
  return [];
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
