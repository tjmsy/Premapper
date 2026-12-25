import { ISOM_ROAD_CODES, ISOM_ROAD_WIDTHS } from "../export/omap/isom-roads";
import {
  MAP_SPECIFICATIONS,
  type MapSpecificationId,
} from "../map-specification";
import type {
  CircleLayerSpecification,
  FillLayerSpecification,
  FilterSpecification,
  ExpressionSpecification,
  LayerSpecification,
  LineLayerSpecification,
  Map as MaplibreMap,
  VectorSourceSpecification,
} from "maplibre-gl";
import { MIN_OMAP_OPTBV_ZOOM } from "../export/basemap-zoom";
import {
  OPTBV_BASEMAP_SOURCE_ID,
  OPTBV_BLDA_UNDERZOOM_SOURCE_ID,
} from "../export/omap/collect-optbv-basemap";
import { mvtUnderzoomTilesUrl } from "ml-mvt-underzoom";
import { GSI_OPTIMAL_BVMAP_PMTILES } from "optbv-roadpolylgon";
import {
  MAGNETIC_NORTH_LINE_LAYER_ID,
  MAGNETIC_NORTH_LINE_MIN_ZOOM,
  MAGNETIC_NORTH_LINE_SOURCE_ID,
} from "../magnetic-north-lines";
import { optimalBvmapAttributionHtml } from "../map-attributions";

/** ISSprOM 2019_4000.omap の RGB を hex にした近似色 */
export const ISSPROM_PREVIEW_COLOR = {
  brown: "#D15C00",
  paved: "#F1CEB3",
  black: "#000000",
  white: "#FFFFFF",
  building: "#666666",
  canopy: "#CCCCCC",
  outOfBounds: "#9EBA1D",
  waterUncrossable: "#00FFFF",
  waterCrossable: "#B3FFFF",
  blue: "#00FFFF",
  tramway: "#808080",
  marsh: "#B8D4A8",
  sand: "#E8DCC8",
} as const;

export const CONTOUR_LINE_LAYER_ID = "contour-lines";
export const INDEX_CONTOUR_LINE_LAYER_ID = "index-contour-lines";
export const FORM_LINE_LAYER_ID = "form-lines";
export const PAVED_AREA_FILL_LAYER_ID = "paved-area-fill";
export const ROAD_EDGE_LINE_LAYER_ID = "road-edge-lines";
export const FOOTPATH_LINE_LAYER_ID = "optbv-footpath";

const FOOTPATH_LINE_WIDTH_MM = 0.27;
const FOOTPATH_DASH_LENGTH_MM = 1.5;
const FOOTPATH_GAP_LENGTH_MM = 0.375;
const PREVIEW_REFERENCE_LATITUDE = 35.9;
const EARTH_CIRCUMFERENCE_M = 40_075_016.686;

function omapLineWidthAtZoom(
  zoom: number,
  scale: number,
  lineWidthMm: number
): number {
  const metersPerPixel =
    (EARTH_CIRCUMFERENCE_M *
      Math.cos((PREVIEW_REFERENCE_LATITUDE * Math.PI) / 180)) /
    (256 * 2 ** zoom);
  return (lineWidthMm * scale) / (metersPerPixel * 1000);
}

function omapLineWidthExpression(
  scale: number,
  lineWidthMm: number
): ExpressionSpecification {
  return [
    "interpolate",
    ["exponential", 2],
    ["zoom"],
    14,
    omapLineWidthAtZoom(14, scale, lineWidthMm),
    18,
    omapLineWidthAtZoom(18, scale, lineWidthMm),
  ];
}

/** ISSprOM / ISOM の計曲線（102）線幅 */
const INDEX_CONTOUR_LINE_WIDTH_MM: Record<MapSpecificationId, number> = {
  issprom: 0.3,
  isom: 0.375,
};

const INDEX_CONTOUR_FILTER: FilterSpecification = [
  ">=",
  ["to-number", ["get", "level"]],
  1,
];

const OMAP_LINE_WIDTH_MM: Record<
  MapSpecificationId,
  Partial<Record<string, number>>
> = {
  issprom: {
    [CONTOUR_LINE_LAYER_ID]: 0.21,
    [INDEX_CONTOUR_LINE_LAYER_ID]: INDEX_CONTOUR_LINE_WIDTH_MM.issprom,
    [FORM_LINE_LAYER_ID]: 0.15,
    "optbv-uncrossable-bank": 0.18,
    "optbv-uncrossable-coast": 0.18,
    "optbv-crossable-water-border": 0.18,
    "optbv-small-watercourse": 0.21,
    "optbv-minor-watercourse": 0.21,
    "optbv-bridge": 0.4,
    "optbv-railway-railtrcl": 0.3,
    "optbv-railway-railcl": 0.3,
    "optbv-tramway-railtrcl": 0.3,
    "optbv-tramway-railcl": 0.3,
    "optbv-power-line-railtrcl": 0.15,
    "optbv-power-line": 0.15,
    "optbv-cableway-railcl": 0.15,
    "optbv-high-tower-line": 0.15,
    "optbv-prominent-line": 0.21,
    "optbv-prominent-water-line": 0.21,
    [MAGNETIC_NORTH_LINE_LAYER_ID]: 0.14,
  },
  isom: {
    [CONTOUR_LINE_LAYER_ID]: 0.21,
    [INDEX_CONTOUR_LINE_LAYER_ID]: INDEX_CONTOUR_LINE_WIDTH_MM.isom,
    [FORM_LINE_LAYER_ID]: 0.15,
    "optbv-uncrossable-bank": 0.27,
    "optbv-uncrossable-coast": 0.27,
    "optbv-crossable-water-border": 0.27,
    "optbv-small-watercourse": 0.45,
    "optbv-minor-watercourse": 0.27,
    "optbv-bridge": 0.27,
    "optbv-railway-railtrcl": 0.27,
    "optbv-railway-railcl": 0.27,
    "optbv-tramway-railtrcl": 0.27,
    "optbv-tramway-railcl": 0.27,
    "optbv-power-line-railtrcl": 0.21,
    "optbv-power-line": 0.21,
    "optbv-cableway-railcl": 0.21,
    "optbv-high-tower-line": 0.27,
    "optbv-prominent-line": 0.21,
    "optbv-prominent-water-line": 0.21,
    [MAGNETIC_NORTH_LINE_LAYER_ID]: 0.15,
  },
};

const OMAP_LINE_DASH_MM: Partial<Record<string, [number, number]>> = {
  [FORM_LINE_LAYER_ID]: [3, 0.3],
  "optbv-minor-watercourse": [1.87, 0.37],
};

function applyOmapLineAppearance(
  map: MaplibreMap,
  specification: MapSpecificationId
): void {
  const scale = MAP_SPECIFICATIONS[specification].scale;
  for (const [id, widthMm] of Object.entries(
    OMAP_LINE_WIDTH_MM[specification]
  )) {
    if (!widthMm || !map.getLayer(id)) continue;
    map.setPaintProperty(
      id,
      "line-width",
      omapLineWidthExpression(scale, widthMm)
    );
  }
  for (const [id, dimensions] of Object.entries(OMAP_LINE_DASH_MM)) {
    if (!dimensions || !map.getLayer(id)) continue;
    const widthMm = OMAP_LINE_WIDTH_MM[specification][id];
    if (!widthMm) continue;
    map.setPaintProperty(
      id,
      "line-dasharray",
      dimensions.map((mm) => mm / widthMm)
    );
  }
}

/** 等高線をこのレイヤの手前（面の上・線の下）に挿す */
export const CONTOUR_INSERT_BEFORE_LAYER_ID = "optbv-uncrossable-bank";

/** 国土地理院 最適化ベクトルタイル（PMTiles）。従来の .pbf タイル配信は更新停止。 */
export const OPTBV_PMTILES_URL = GSI_OPTIMAL_BVMAP_PMTILES;

export const OPTBV_VECTOR_TILE_URL = `pmtiles://${OPTBV_PMTILES_URL}/{z}/{x}/{y}`;

/** 最適化ベクトルタイルの格納ズーム。これより上は overzoom */
export const OPTBV_VECTOR_MAXZOOM = 16;

/**
 * 軌道の中心線 RailTrCL（28xx）は ZL17 相当で z16 タイルにのみ載る。
 * z15 では鉄道中心線 RailCL（8201）をプレビューする。
 */
export const OPTBV_RAIL_TRCL_MIN_ZOOM = OPTBV_VECTOR_MAXZOOM;

/** BldA 用: z15 表示で z16 タイルを合成する MapLibre protocol */
export const OPTBV_BLDA_UNDERZOOM_PROTOCOL = "optbv-bldA-underzoom";

type OptbvPreviewRule = {
  layer: string;
  symbolId: number;
  vtCodes?: readonly number[];
  vtRtcode?: string;
  excludeVtRtcode?: string;
  excludeVtRtcodes?: readonly string[];
  excludeVtRailstates?: readonly string[];
};

/**
 * プレビュー用ルール。判定順は symbolIdForOptbvFeature と同じ。
 * z15 は RailCL、z16+ は RailTrCL（併用時はレイヤ min/maxzoom で切り替える）。
 */
export const OPTBV_PREVIEW_RULES: readonly OptbvPreviewRule[] = [
  { layer: "BldA", symbolId: 143, vtCodes: [3101, 3102, 3103] },
  { layer: "BldA", symbolId: 146, vtCodes: [3111, 3112] },
  {
    layer: "WA",
    symbolId: 54,
    vtCodes: [5100, 5101, 5102, 5103, 5231, 5201, 5200],
  },
  { layer: "WL", symbolId: 57, vtCodes: [5201, 5203, 5231, 5233, 5302] },
  { layer: "Cstline", symbolId: 57, vtCodes: [5101, 5103] },
  { layer: "RvrCL", symbolId: 62, vtCodes: [5301] },
  { layer: "RvrCL", symbolId: 63, vtCodes: [5302, 5331, 5321] },
  { layer: "WStrL", symbolId: 130, vtCodes: [5511] },
  { layer: "RailTrCL", symbolId: 126, vtCodes: [2831, 2832, 2833] },
  {
    layer: "RailTrCL",
    symbolId: 125,
    vtCodes: [2801, 2802, 2803, 2811, 2813, 2841, 2843],
  },
  { layer: "RailTrCL", symbolId: 127, vtCodes: [2821, 2822, 2823] },
  { layer: "RailCL", symbolId: 126, vtRtcode: "路面" },
  {
    layer: "RailCL",
    symbolId: 125,
    vtCodes: [8201],
    excludeVtRtcode: "路面",
    excludeVtRtcodes: ["索道"],
    excludeVtRailstates: ["地下", "トンネル"],
  },
  { layer: "RailCL", symbolId: 127, vtRtcode: "索道" },
  { layer: "PwrTrnsmL", symbolId: 127, vtCodes: [8202] },
  { layer: "StrctLine", symbolId: 153, vtCodes: [4202] },
  { layer: "RdCL", symbolId: 157, vtCodes: [2731, 2732, 2733] },
  { layer: "RdCL", symbolId: 122, vtCodes: [2721, 2722, 2723] },
  { layer: "TpgphArea", symbolId: 65, vtCodes: [7401] },
  { layer: "TpgphArea", symbolId: 51, vtCodes: [7403] },
  { layer: "TpgphLine", symbolId: 9, vtCodes: [7501, 7502, 7509] },
  { layer: "TpgphLine", symbolId: 25, vtCodes: [7511] },
  { layer: "TpgphLine", symbolId: 32, vtCodes: [7512] },
];

function vtCodeOf(properties: Record<string, unknown> | null): number | null {
  const raw = properties?.vt_code;
  if (raw == null || raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function ruleMatches(
  rule: OptbvPreviewRule,
  properties: Record<string, unknown> | null
): boolean {
  if (properties?.optbv_layer !== rule.layer) return false;
  if (rule.vtRtcode != null && properties.vt_rtcode !== rule.vtRtcode) {
    return false;
  }
  if (
    rule.excludeVtRtcode != null &&
    properties.vt_rtcode === rule.excludeVtRtcode
  ) {
    return false;
  }
  if (rule.excludeVtRtcodes?.includes(String(properties.vt_rtcode ?? ""))) {
    return false;
  }
  if (
    rule.excludeVtRailstates != null &&
    rule.excludeVtRailstates.includes(String(properties?.vt_railstate ?? ""))
  ) {
    return false;
  }
  if (rule.vtCodes) {
    const code = vtCodeOf(properties);
    return code != null && rule.vtCodes.includes(code);
  }
  return rule.vtRtcode != null;
}

/** プレビュー規則による symbol id。未割当は null */
export function optbvPreviewSymbolId(
  properties: Record<string, unknown> | null
): number | null {
  for (const rule of OPTBV_PREVIEW_RULES) {
    if (ruleMatches(rule, properties)) return rule.symbolId;
  }
  return null;
}

function vtCodeIn(codes: readonly number[]): FilterSpecification {
  return ["in", ["to-number", ["get", "vt_code"]], ["literal", [...codes]]];
}

function ruleFilter(rule: OptbvPreviewRule): FilterSpecification {
  const parts: FilterSpecification[] = [];
  if (rule.vtRtcode != null) {
    parts.push(["==", ["get", "vt_rtcode"], rule.vtRtcode]);
  }
  if (rule.excludeVtRtcode != null) {
    parts.push(["!=", ["get", "vt_rtcode"], rule.excludeVtRtcode]);
  }
  for (const routeCode of rule.excludeVtRtcodes ?? []) {
    parts.push(["!=", ["get", "vt_rtcode"], routeCode]);
  }
  if (rule.excludeVtRailstates) {
    for (const state of rule.excludeVtRailstates) {
      parts.push(["!=", ["get", "vt_railstate"], state]);
    }
  }
  if (rule.vtCodes) parts.push(vtCodeIn(rule.vtCodes));
  if (parts.length === 0) return ["has", "vt_code"];
  return (
    parts.length === 1 ? parts[0]! : ["all", ...parts]
  ) as FilterSpecification;
}

function filtersForLayerSymbol(
  sourceLayer: string,
  symbolId: number
): FilterSpecification {
  const filters = OPTBV_PREVIEW_RULES.filter(
    (rule) => rule.layer === sourceLayer && rule.symbolId === symbolId
  ).map(ruleFilter);
  if (filters.length === 1) return filters[0]!;
  return ["any", ...filters] as FilterSpecification;
}

function withGeometry(
  geometry: "Polygon" | "LineString" | "Point",
  filter: FilterSpecification
): FilterSpecification {
  return [
    "all",
    ["==", ["geometry-type"], geometry],
    filter,
  ] as FilterSpecification;
}

function lineOrPolygon(filter: FilterSpecification): FilterSpecification {
  return [
    "all",
    [
      "any",
      ["==", ["geometry-type"], "LineString"],
      ["==", ["geometry-type"], "Polygon"],
    ],
    filter,
  ] as FilterSpecification;
}

function zoomWidth(
  at15: number,
  at18: number
): LineLayerSpecification["paint"] {
  return {
    "line-width": ["interpolate", ["linear"], ["zoom"], 15, at15, 18, at18],
  };
}

type OptbvLayerSource = {
  source?: string;
  minzoom?: number;
  maxzoom?: number;
};

function fillLayer(
  id: string,
  sourceLayer: string,
  symbolId: number,
  color: string,
  layerSource: OptbvLayerSource = {}
): FillLayerSpecification {
  return {
    id,
    type: "fill",
    minzoom: layerSource.minzoom ?? MIN_OMAP_OPTBV_ZOOM,
    ...(layerSource.maxzoom != null ? { maxzoom: layerSource.maxzoom } : {}),
    source: layerSource.source ?? OPTBV_BASEMAP_SOURCE_ID,
    "source-layer": sourceLayer,
    filter: withGeometry(
      "Polygon",
      filtersForLayerSymbol(sourceLayer, symbolId)
    ),
    paint: { "fill-color": color },
  };
}

function lineLayer(
  id: string,
  sourceLayer: string,
  symbolId: number,
  color: string,
  at15: number,
  at18: number,
  extra?: Partial<LineLayerSpecification>,
  layerSource: OptbvLayerSource = {}
): LineLayerSpecification {
  return {
    id,
    type: "line",
    minzoom: layerSource.minzoom ?? MIN_OMAP_OPTBV_ZOOM,
    ...(layerSource.maxzoom != null ? { maxzoom: layerSource.maxzoom } : {}),
    source: layerSource.source ?? OPTBV_BASEMAP_SOURCE_ID,
    "source-layer": sourceLayer,
    filter: lineOrPolygon(filtersForLayerSymbol(sourceLayer, symbolId)),
    paint: {
      "line-color": color,
      ...zoomWidth(at15, at18),
    },
    ...extra,
  };
}

function railwayLayers(
  sourceLayer: string,
  idSuffix: string,
  layerSource: OptbvLayerSource = {}
): LineLayerSpecification[] {
  const filter = lineOrPolygon(filtersForLayerSymbol(sourceLayer, 125));
  return [
    {
      id: `optbv-railway-casing-${idSuffix}`,
      type: "line",
      minzoom: layerSource.minzoom ?? MIN_OMAP_OPTBV_ZOOM,
      ...(layerSource.maxzoom != null ? { maxzoom: layerSource.maxzoom } : {}),
      source: layerSource.source ?? OPTBV_BASEMAP_SOURCE_ID,
      "source-layer": sourceLayer,
      filter,
      paint: {
        "line-color": ISSPROM_PREVIEW_COLOR.white,
        ...zoomWidth(2.4, 4),
      },
    },
    {
      id: `optbv-railway-${idSuffix}`,
      type: "line",
      minzoom: layerSource.minzoom ?? MIN_OMAP_OPTBV_ZOOM,
      ...(layerSource.maxzoom != null ? { maxzoom: layerSource.maxzoom } : {}),
      source: layerSource.source ?? OPTBV_BASEMAP_SOURCE_ID,
      "source-layer": sourceLayer,
      filter,
      layout: { "line-cap": "butt" },
      paint: {
        "line-color": ISSPROM_PREVIEW_COLOR.black,
        ...zoomWidth(1.6, 2.6),
        "line-dasharray": [2, 2],
      },
    },
  ];
}

const optbvBldALayerSource: OptbvLayerSource = {
  source: OPTBV_BLDA_UNDERZOOM_SOURCE_ID,
  minzoom: MIN_OMAP_OPTBV_ZOOM,
};

/** z15 のみ（z16 以降は RailTrCL と二重にならないよう非表示） */
const optbvRailClLayerSource: OptbvLayerSource = {
  maxzoom: OPTBV_RAIL_TRCL_MIN_ZOOM,
};

const optbvRailTrClLayerSource: OptbvLayerSource = {
  minzoom: OPTBV_RAIL_TRCL_MIN_ZOOM,
};

export function optbvVectorSource(
  minzoom = MIN_OMAP_OPTBV_ZOOM
): VectorSourceSpecification {
  return {
    type: "vector",
    tiles: [OPTBV_VECTOR_TILE_URL],
    minzoom,
    maxzoom: OPTBV_VECTOR_MAXZOOM,
    attribution: optimalBvmapAttributionHtml(),
  };
}

export function optbvBldAUnderzoomVectorSource(): VectorSourceSpecification {
  return {
    type: "vector",
    tiles: [mvtUnderzoomTilesUrl(OPTBV_BLDA_UNDERZOOM_PROTOCOL)],
    minzoom: MIN_OMAP_OPTBV_ZOOM,
    maxzoom: OPTBV_VECTOR_MAXZOOM,
    attribution: optimalBvmapAttributionHtml(),
  };
}

export function optbvFillLayers(): FillLayerSpecification[] {
  return [
    fillLayer(
      "optbv-uncrossable-water-fill",
      "WA",
      54,
      ISSPROM_PREVIEW_COLOR.waterUncrossable
    ),
    fillLayer(
      "optbv-crossable-water-fill",
      "WA",
      59,
      ISSPROM_PREVIEW_COLOR.waterCrossable
    ),
    fillLayer("optbv-marsh-fill", "TpgphArea", 65, ISSPROM_PREVIEW_COLOR.marsh),
    fillLayer(
      "optbv-sandy-ground-fill",
      "TpgphArea",
      51,
      ISSPROM_PREVIEW_COLOR.sand
    ),
    fillLayer(
      "optbv-building-fill",
      "BldA",
      143,
      ISSPROM_PREVIEW_COLOR.building,
      optbvBldALayerSource
    ),
    fillLayer(
      "optbv-canopy-fill",
      "BldA",
      146,
      ISSPROM_PREVIEW_COLOR.canopy,
      optbvBldALayerSource
    ),
  ];
}

export function optbvLineAndPointLayers(): LayerSpecification[] {
  const highTower: CircleLayerSpecification = {
    id: "optbv-high-tower-point",
    type: "circle",
    minzoom: MIN_OMAP_OPTBV_ZOOM,
    source: OPTBV_BASEMAP_SOURCE_ID,
    "source-layer": "StrctLine",
    filter: withGeometry("Point", filtersForLayerSymbol("StrctLine", 149)),
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 15, 3, 18, 5],
      "circle-color": ISSPROM_PREVIEW_COLOR.black,
    },
  };
  const prominentWater: CircleLayerSpecification = {
    id: "optbv-prominent-water-point",
    type: "circle",
    minzoom: MIN_OMAP_OPTBV_ZOOM,
    source: OPTBV_BASEMAP_SOURCE_ID,
    "source-layer": "WStrL",
    filter: withGeometry("Point", filtersForLayerSymbol("WStrL", 74)),
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 15, 2.5, 18, 4],
      "circle-color": ISSPROM_PREVIEW_COLOR.blue,
    },
  };

  return [
    lineLayer(
      CONTOUR_INSERT_BEFORE_LAYER_ID,
      "WL",
      57,
      ISSPROM_PREVIEW_COLOR.black,
      0.8,
      1.4
    ),
    lineLayer(
      "optbv-uncrossable-coast",
      "Cstline",
      57,
      ISSPROM_PREVIEW_COLOR.black,
      0.8,
      1.4
    ),
    lineLayer(
      "optbv-crossable-water-border",
      "WL",
      60,
      ISSPROM_PREVIEW_COLOR.blue,
      0.8,
      1.4
    ),
    lineLayer(
      "optbv-small-watercourse",
      "RvrCL",
      62,
      ISSPROM_PREVIEW_COLOR.blue,
      1,
      1.8
    ),
    {
      ...lineLayer(
        "optbv-minor-watercourse",
        "RvrCL",
        63,
        ISSPROM_PREVIEW_COLOR.blue,
        1,
        1.8
      ),
      paint: {
        "line-color": ISSPROM_PREVIEW_COLOR.blue,
        ...zoomWidth(1, 1.8),
        "line-dasharray": [4, 1],
      },
    },
    lineLayer(
      "optbv-bridge",
      "WStrL",
      130,
      ISSPROM_PREVIEW_COLOR.black,
      1.2,
      2
    ),
    {
      ...lineLayer(
        "optbv-footpath",
        "RdCL",
        122,
        ISSPROM_PREVIEW_COLOR.black,
        0.5,
        0.9
      ),
      paint: {
        "line-color": ISSPROM_PREVIEW_COLOR.black,
        "line-width": omapLineWidthExpression(
          MAP_SPECIFICATIONS.issprom.scale,
          FOOTPATH_LINE_WIDTH_MM
        ),
        "line-dasharray": [
          FOOTPATH_DASH_LENGTH_MM / FOOTPATH_LINE_WIDTH_MM,
          FOOTPATH_GAP_LENGTH_MM / FOOTPATH_LINE_WIDTH_MM,
        ],
      },
    },
    {
      ...lineLayer(
        "optbv-stairway",
        "RdCL",
        157,
        ISSPROM_PREVIEW_COLOR.brown,
        0.9,
        1.4
      ),
      paint: {
        "line-color": ISSPROM_PREVIEW_COLOR.brown,
        ...zoomWidth(0.9, 1.4),
        "line-dasharray": [1, 0.8],
      },
    },
    lineLayer(
      "optbv-earth-bank-tag",
      "TpgphLine",
      9,
      ISSPROM_PREVIEW_COLOR.brown,
      0.6,
      1
    ),
    lineLayer(
      "optbv-rock-face-tag",
      "TpgphLine",
      25,
      ISSPROM_PREVIEW_COLOR.black,
      0.7,
      1.2
    ),
    lineLayer(
      "optbv-rock-tag",
      "TpgphLine",
      32,
      ISSPROM_PREVIEW_COLOR.black,
      0.7,
      1.2
    ),
    ...railwayLayers("RailTrCL", "railtrcl", optbvRailTrClLayerSource),
    ...railwayLayers("RailCL", "railcl", optbvRailClLayerSource),
    lineLayer(
      "optbv-tramway-railtrcl",
      "RailTrCL",
      126,
      ISSPROM_PREVIEW_COLOR.tramway,
      1.2,
      2,
      undefined,
      optbvRailTrClLayerSource
    ),
    lineLayer(
      "optbv-tramway-railcl",
      "RailCL",
      126,
      ISSPROM_PREVIEW_COLOR.tramway,
      1.2,
      2,
      undefined,
      optbvRailClLayerSource
    ),
    lineLayer(
      "optbv-power-line-railtrcl",
      "RailTrCL",
      127,
      ISSPROM_PREVIEW_COLOR.black,
      0.7,
      1.2,
      undefined,
      optbvRailTrClLayerSource
    ),
    lineLayer(
      "optbv-power-line",
      "PwrTrnsmL",
      127,
      ISSPROM_PREVIEW_COLOR.black,
      0.7,
      1.2
    ),
    lineLayer(
      "optbv-cableway-railcl",
      "RailCL",
      127,
      ISSPROM_PREVIEW_COLOR.black,
      0.7,
      1.2,
      undefined,
      optbvRailClLayerSource
    ),
    lineLayer(
      "optbv-high-tower-line",
      "StrctLine",
      149,
      ISSPROM_PREVIEW_COLOR.black,
      1,
      1.6
    ),
    lineLayer(
      "optbv-prominent-line",
      "StrctLine",
      153,
      ISSPROM_PREVIEW_COLOR.black,
      1,
      1.6
    ),
    lineLayer(
      "optbv-prominent-water-line",
      "WStrL",
      74,
      ISSPROM_PREVIEW_COLOR.blue,
      1,
      1.6
    ),
    highTower,
    prominentWater,
  ];
}

export function pavedAreaFillLayer(): FillLayerSpecification {
  return {
    id: PAVED_AREA_FILL_LAYER_ID,
    type: "fill",
    source: "paved-area",
    paint: { "fill-color": ISSPROM_PREVIEW_COLOR.paved },
  };
}

export function roadEdgeLineLayer(): LineLayerSpecification {
  return {
    id: ROAD_EDGE_LINE_LAYER_ID,
    type: "line",
    source: "road-edges",
    paint: {
      "line-color": ISSPROM_PREVIEW_COLOR.black,
      ...zoomWidth(0.6, 1.1),
    },
  };
}

export function contourLineLayer(): LineLayerSpecification {
  return {
    id: CONTOUR_LINE_LAYER_ID,
    type: "line",
    minzoom: 15,
    source: "contours",
    "source-layer": "contours",
    filter: [
      "!",
      [">=", ["to-number", ["get", "level"]], 1],
    ] as FilterSpecification,
    paint: {
      "line-color": ISSPROM_PREVIEW_COLOR.brown,
      "line-width": 1,
    },
  };
}

export function indexContourLineLayer(): LineLayerSpecification {
  return {
    id: INDEX_CONTOUR_LINE_LAYER_ID,
    type: "line",
    minzoom: 15,
    source: "contours",
    "source-layer": "contours",
    filter: INDEX_CONTOUR_FILTER,
    paint: {
      "line-color": ISSPROM_PREVIEW_COLOR.brown,
      "line-width": 1.7,
    },
  };
}

export function formLineLayer(): LineLayerSpecification {
  return {
    id: FORM_LINE_LAYER_ID,
    type: "line",
    minzoom: 15,
    source: "contours",
    "source-layer": "formlines",
    layout: { "line-cap": "butt" },
    paint: {
      "line-color": ISSPROM_PREVIEW_COLOR.brown,
      ...zoomWidth(0.7, 1.1),
      "line-dasharray": [6, 1],
    },
  };
}

export function magneticNorthLineLayer(): LineLayerSpecification {
  return {
    id: MAGNETIC_NORTH_LINE_LAYER_ID,
    type: "line",
    source: MAGNETIC_NORTH_LINE_SOURCE_ID,
    minzoom: MAGNETIC_NORTH_LINE_MIN_ZOOM,
    layout: { "line-cap": "butt" },
    paint: {
      "line-color": ISSPROM_PREVIEW_COLOR.black,
      ...zoomWidth(0.8, 1.2),
    },
  };
}

export function addIsspromBasemapLayers(map: MaplibreMap): void {
  for (const layer of optbvFillLayers()) map.addLayer(layer);
  map.addLayer(pavedAreaFillLayer());
  for (const layer of optbvLineAndPointLayers()) map.addLayer(layer);
  map.addLayer(roadEdgeLineLayer());
  map.addLayer(magneticNorthLineLayer());
}

const ISOM_ROAD_LAYER_IDS = [
  "isom-road-casing",
  "isom-road-fill",
  "isom-road-narrow",
];

export function isomRoadLayers(): LineLayerSpecification[] {
  const wide = ISOM_ROAD_WIDTHS.filter((entry) => entry.wide);
  const rank: ExpressionSpecification = [
    "coalesce",
    ["get", "vt_rnkwidth"],
    ["get", "vt_rnkWidth"],
    "",
  ];
  const wideFilter: ExpressionSpecification = [
    "in",
    rank,
    ["literal", wide.map((entry) => entry.rank)],
  ];
  const roadFilter = vtCodeIn(ISOM_ROAD_CODES);
  function layer(
    id: string,
    color: string,
    isWide: boolean,
    insetMm: number
  ): LineLayerSpecification {
    const width = (factor: number): ExpressionSpecification => [
      "match",
      rank,
      wide[0]!.rank,
      (wide[0]!.widthMm - insetMm) * factor,
      wide[1]!.rank,
      (wide[1]!.widthMm - insetMm) * factor,
      wide[2]!.rank,
      (wide[2]!.widthMm - insetMm) * factor,
      0.525 * factor,
    ];
    return {
      id,
      type: "line",
      source: OPTBV_BASEMAP_SOURCE_ID,
      "source-layer": "RdCL",
      minzoom: 14,
      filter: [
        "all",
        ["==", ["geometry-type"], "LineString"],
        roadFilter,
        isWide ? wideFilter : ["!", wideFilter],
      ] as FilterSpecification,
      layout: { visibility: "none", "line-join": "round" },
      paint: {
        "line-color": color,
        "line-width": [
          "interpolate",
          ["linear"],
          ["zoom"],
          14,
          width(2),
          18,
          width(8),
        ],
      },
    };
  }
  return [
    layer(ISOM_ROAD_LAYER_IDS[0], "#000000", true, 0),
    layer(ISOM_ROAD_LAYER_IDS[1], "#E8AD80", true, 0.42),
    layer(ISOM_ROAD_LAYER_IDS[2], "#000000", false, 0),
  ];
}

export function applyBasemapSpecification(
  map: MaplibreMap,
  specification: MapSpecificationId
): void {
  const isom = specification === "isom";
  for (const id of ISOM_ROAD_LAYER_IDS) {
    map.setLayoutProperty(id, "visibility", isom ? "visible" : "none");
  }
  for (const id of [PAVED_AREA_FILL_LAYER_ID, ROAD_EDGE_LINE_LAYER_ID]) {
    map.setLayoutProperty(id, "visibility", isom ? "none" : "visible");
  }
  map.setPaintProperty(
    "optbv-building-fill",
    "fill-color",
    isom ? "#000000" : ISSPROM_PREVIEW_COLOR.building
  );
  map.setPaintProperty(
    "optbv-stairway",
    "line-color",
    isom ? "#000000" : ISSPROM_PREVIEW_COLOR.brown
  );
  map.setPaintProperty(
    FOOTPATH_LINE_LAYER_ID,
    "line-width",
    omapLineWidthExpression(
      MAP_SPECIFICATIONS[specification].scale,
      FOOTPATH_LINE_WIDTH_MM
    )
  );
  applyOmapLineAppearance(map, specification);
  for (const layer of [...optbvFillLayers(), ...optbvLineAndPointLayers()]) {
    if ("source" in layer && layer.source === OPTBV_BASEMAP_SOURCE_ID) {
      const minzoom = layer.minzoom ?? MIN_OMAP_OPTBV_ZOOM;
      map.setLayerZoomRange(
        layer.id,
        isom && minzoom === MIN_OMAP_OPTBV_ZOOM ? 14 : minzoom,
        layer.maxzoom ?? 24
      );
    }
  }
  for (const id of [
    CONTOUR_LINE_LAYER_ID,
    INDEX_CONTOUR_LINE_LAYER_ID,
    FORM_LINE_LAYER_ID,
  ]) {
    if (map.getLayer(id)) map.setLayerZoomRange(id, isom ? 14 : 15, 24);
  }
  if (map.getLayer(MAGNETIC_NORTH_LINE_LAYER_ID)) {
    map.setLayerZoomRange(MAGNETIC_NORTH_LINE_LAYER_ID, 12, 24);
  }
}
