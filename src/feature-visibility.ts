import type { Map as MaplibreMap } from "maplibre-gl";
import type { MapSpecificationId } from "./map-specification";
import {
  classifyOfmLandcoverFeature,
  omapSymbolIdsForOfmCategory,
  type OfmLandcoverCategory,
  type OfmLandcoverSourceLayer,
} from "./export/ofm/ofm-landcover-classify";
import { ISOM_ROAD_WIDTHS, isomRoadSymbolId } from "./export/omap/isom-roads";
import { omsSymbolId, type OmsSymbolLabel } from "./export/omap/oms-symbols";
import {
  OPTBV_TEMPLATE_SYMBOL,
  symbolIdForOptbvFeature,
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
    label:
      "TpgphLine 7501 土崖 コンクリート、堅固な石積等斜面\nTpgphLine 7502 土崖 コンクリート、堅固な石積でない斜面\nTpgphLine 7509 土崖（不明）",
    isomCode: 104.3,
    previewLayerIds: ["optbv-earth-bank-tag"],
  },
  {
    id: "impassable-cliff",
    source: "optbv",
    label: "TpgphLine 7511 岩崖",
    isomCode: 201.4,
    previewLayerIds: ["optbv-rock-face-tag"],
  },
  {
    id: "passable-rock-face",
    source: "optbv",
    label: "TpgphLine 7512 岩",
    isomCode: 202.2,
    previewLayerIds: ["optbv-rock-tag"],
  },
  {
    id: "optbv-sandy",
    source: "optbv",
    label: "TpgphArea 7403 砂礫地（領域が明瞭な場合）",
    isomCode: 213,
    previewLayerIds: ["optbv-sandy-ground-fill"],
  },
  {
    id: "uncrossable-water",
    source: "optbv",
    label:
      "WA 5100 海\nWA 5101 海岸線 通常部\nWA 5102 海岸線 岩等に接する部分\nWA 5103 海岸線 堤防等に接する部分\nWA 5200 河川・湖池\nWA 5201 河川 通常部\nWA 5231 湖池 通常部\nWL 5201 河川 通常部\nWL 5203 河川 堤防等に接する部分\nWL 5231 湖沼 通常部\nWL 5233 湖沼 堤防等に接する部分\nWL 5302\nCstline 5101 海岸線 通常部\nCstline 5103 海岸線 堤防等に接する部分",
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
    label: "RvrCL 5301 一条河川 通常部",
    isomCode: 305,
    previewLayerIds: ["optbv-small-watercourse"],
  },
  {
    id: "minor-watercourse",
    source: "optbv",
    label:
      "RvrCL 5302 一条河川 枯れ川部\nRvrCL 5321 人工水路 空間\nRvrCL 5331 用水路",
    isomCode: 306,
    previewLayerIds: ["optbv-minor-watercourse"],
  },
  {
    id: "optbv-marsh",
    source: "optbv",
    label: "TpgphArea 7401 湿地",
    isomCode: 307.1,
    previewLayerIds: ["optbv-marsh-fill"],
  },
  {
    id: "road",
    source: "optbv",
    label:
      "RdCL 2701 ２条道路中心線 通常部\nRdCL 2702 ２条道路中心線 雪覆い\nRdCL 2703 ２条道路中心線 橋・高架\nRdCL 2711 庭園路 通常部\nRdCL 2712 庭園路 雪覆い\nRdCL 2713 庭園路 橋・高架\nRdEdg 2201 道路縁 通常部 通常部\nRdEdg 2203 道路縁 通常部 橋・高架\nRdEdg 2204 道路縁 通常部 トンネル入り口線\nRdEdg 2221 道路縁 庭園路 通常部\nRdEdg 2223 道路縁 庭園路 橋・高架\nRdEdg 2224 道路縁 庭園路 トンネル入り口線\nRdEdg 2241 道路縁 中心線由来 通常部\nRdEdg 2243 道路縁 中心線由来 橋・高架\nRdEdg 2244 道路縁 中心線由来 トンネル入り口線\nRdEdg 2251 道路縁 中心線由来 庭園路",
    isomCode: 502,
    previewLayerIds: [
      ...ISSPROM_ROAD_PREVIEW_LAYER_IDS,
      ...ISOM_ROAD_PREVIEW_LAYER_IDS,
    ],
  },
  {
    id: "footpath",
    source: "optbv",
    label:
      "RdCL 2721 徒歩道 通常部\nRdCL 2722 徒歩道 雪覆い\nRdCL 2723 徒歩道 橋・高架",
    isomCode: 506,
    previewLayerIds: ["optbv-footpath"],
  },
  {
    id: "railway",
    source: "optbv",
    label:
      "RailTrCL 2801 普通鉄道 通常部\nRailTrCL 2802 普通鉄道 遮蔽\nRailTrCL 2803 普通鉄道 橋・高架\nRailTrCL 2811 特殊鉄道 通常部\nRailTrCL 2813 特殊鉄道 橋・高架\nRailTrCL 2841 側線 通常部\nRailTrCL 2843 側線 橋・高架\nRailCL 8201 鉄道中心線（vt_rtcode=路面・索道以外）",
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
    label:
      "RailTrCL 2831 路面の鉄道 通常部\nRailTrCL 2832 路面の鉄道 遮蔽\nRailTrCL 2833 路面の鉄道 橋・高架\nRailCL 8201 鉄道中心線 vt_rtcode=路面",
    isomCode: 509,
    previewLayerIds: ["optbv-tramway-railtrcl", "optbv-tramway-railcl"],
  },
  {
    id: "power-line",
    source: "optbv",
    label:
      "RailTrCL 2821 索道 通常部\nRailTrCL 2822 索道 遮蔽\nRailTrCL 2823\nRailCL 8201 鉄道中心線 vt_rtcode=索道\nPwrTrnsmL 8202 送電線",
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
    label: "WStrL 5511 桟橋（鉄、コンクリート）",
    isomCode: 512,
    previewLayerIds: ["optbv-bridge"],
  },
  {
    id: "building",
    source: "optbv",
    label: "BldA 3101 普通建物\nBldA 3102 堅ろう建物\nBldA 3103 高層建物",
    isomCode: 521,
    previewLayerIds: ["optbv-building-fill"],
  },
  {
    id: "canopy",
    source: "optbv",
    label: "BldA 3111 普通無壁舎\nBldA 3112 堅ろう無壁舎",
    isomCode: 522.1,
    previewLayerIds: ["optbv-canopy-fill"],
  },
  {
    id: "prominent-line",
    source: "optbv",
    label: "StrctLine 4202 坑口",
    isomCode: 528,
    previewLayerIds: ["optbv-prominent-line"],
  },
  {
    id: "stairway",
    source: "optbv",
    label:
      "RdCL 2731 石段 通常部\nRdCL 2732 石段 雪覆い\nRdCL 2733 石段 橋・高架",
    isomCode: 532,
    previewLayerIds: ["optbv-stairway"],
  },
  {
    id: "boulder",
    source: "ofm",
    label: "landcover class=rock subclass=scree",
    isomCode: 208,
    previewLayerIds: ["ofm-208-boulder"],
  },
  {
    id: "ofm-sandy",
    source: "ofm",
    label: "landcover class=sand",
    isomCode: 213,
    previewLayerIds: ["ofm-213-sandy"],
  },
  {
    id: "bare-rock",
    source: "ofm",
    label: "landcover subclass=bare_rock",
    isomCode: 214,
    previewLayerIds: ["ofm-214-bare-rock"],
  },
  {
    id: "ofm-marsh",
    source: "ofm",
    label: "landcover class=wetland",
    isomCode: 307.1,
    previewLayerIds: ["ofm-307-marsh"],
  },
  {
    id: "open-land",
    source: "ofm",
    label:
      "landcover class=grass\n（subclass=golf_course, scrub, park, garden, meadow, grassland, heath, logging, tundra を除く）",
    isomCode: 401,
    previewLayerIds: ["ofm-401-open-land"],
  },
  {
    id: "scrub",
    source: "ofm",
    label: "landcover subclass=scrub",
    isomCode: 402.1,
    previewLayerIds: ["ofm-scrub"],
  },
  {
    id: "rough-open",
    source: "ofm",
    label:
      "landcover subclass=meadow\nlandcover subclass=grassland\nlandcover subclass=heath\nlandcover subclass=logging\nlandcover subclass=tundra",
    isomCode: 403,
    previewLayerIds: ["ofm-403-rough-open"],
  },
  {
    id: "forest",
    source: "ofm",
    label: "landcover class=wood",
    isomCode: 405,
    previewLayerIds: ["ofm-405-forest"],
  },
  {
    id: "shrubbery",
    source: "ofm",
    label: "landcover subclass=shrubbery",
    isomCode: 408,
    previewLayerIds: ["ofm-410-vegetation-fight"],
  },
  {
    id: "cultivated",
    source: "ofm",
    label: "landcover subclass=farm\nlandcover subclass=farmland",
    isomCode: 412,
    previewLayerIds: ["ofm-412-cultivated"],
  },
  {
    id: "orchard",
    source: "ofm",
    label: "landcover subclass=orchard\nlandcover subclass=vineyard",
    isomCode: 413,
    previewLayerIds: ["ofm-413-orchard"],
  },
  {
    id: "pitch",
    source: "ofm",
    label: "landuse class=pitch",
    isomCode: 501.1,
    previewLayerIds: ["ofm-501-pitch"],
  },
  {
    id: "track",
    source: "ofm",
    label: "landuse class=track",
    isomCode: 501.1,
    previewLayerIds: ["ofm-501-track"],
  },
  {
    id: "park",
    source: "ofm",
    label:
      "landcover class=park\nlandcover subclass=park\nlandcover subclass=garden\nlanduse class=park\nlanduse class=playground\nlanduse class=garden",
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
