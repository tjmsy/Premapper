import type { MapSpecificationId } from "../../map-specification";
import { isomRoadSymbolId } from "./isom-roads";

/** ISSprOM 2019_4000.omap の symbol id（CRT の ISSprOM code → テンプレート id） */
export const OPTBV_TEMPLATE_SYMBOL = {
  uncrossableWaterFill: 54,
  uncrossableWaterBank: 57,
  crossableWaterFill: 59,
  crossableWaterBorder: 60,
  smallWatercourse: 62,
  minorWatercourse: 63,
  prominentWaterFeature: 74,
  railway: 125,
  tramway: 126,
  powerLine: 127,
  bridge: 130,
  outOfBoundsArea: 139,
  outOfBoundsBoundary: 140,
  buildingFill: 143,
  canopyFill: 146,
  highTower: 149,
  prominentLine: 153,
  /** ISSprOM 506 Small unpaved footpath or track */
  footpath: 122,
  /** ISSprOM 532.6 Stairway */
  stairway: 157,
  /** ISSprOM 307.1 Uncrossable marsh, fill */
  uncrossableMarshFill: 65,
  /** ISSprOM 213 Open sandy ground */
  openSandyGround: 51,
  /** ISSprOM 104.2 Earth bank, tag line（土崖 7501/7502/7509 は短線記号に統一） */
  earthBankTagLine: 9,
  /** ISSprOM 202.4 Passable rock face, tag line（岩 7512） */
  passableRockFaceTagLine: 32,
  /** ISSprOM 201.4 Impassable cliff, tag line（岩崖 7511） */
  impassableCliffTagLine: 25,
} as const;

export type OptbvFeatureRule = {
  layer: string;
  symbolId: number;
  vtCodes?: readonly number[];
  vtRtcode?: string;
  excludeVtRtcode?: string;
  excludeVtRtcodes?: readonly string[];
  excludeVtRailstates?: readonly string[];
};

const RAILCL_HIDDEN_STATES = ["地下", "トンネル"] as const;

/**
 * OPTBV 地物の判定規則。プレビューのフィルタと書き出しで共用する。
 * 判定順は先に一致した規則を採用する。
 */
export const OPTBV_FEATURE_RULES: readonly OptbvFeatureRule[] = [
  {
    layer: "BldA",
    symbolId: OPTBV_TEMPLATE_SYMBOL.buildingFill,
    vtCodes: [3101, 3102, 3103],
  },
  {
    layer: "BldA",
    symbolId: OPTBV_TEMPLATE_SYMBOL.canopyFill,
    vtCodes: [3111, 3112],
  },
  {
    layer: "WA",
    symbolId: OPTBV_TEMPLATE_SYMBOL.uncrossableWaterFill,
    vtCodes: [5100, 5101, 5102, 5103, 5231, 5201, 5200],
  },
  {
    layer: "WL",
    symbolId: OPTBV_TEMPLATE_SYMBOL.uncrossableWaterBank,
    vtCodes: [5201, 5203, 5231, 5233, 5302],
  },
  {
    layer: "Cstline",
    symbolId: OPTBV_TEMPLATE_SYMBOL.uncrossableWaterBank,
    vtCodes: [5101, 5103],
  },
  {
    layer: "RvrCL",
    symbolId: OPTBV_TEMPLATE_SYMBOL.smallWatercourse,
    vtCodes: [5301],
  },
  {
    layer: "RvrCL",
    symbolId: OPTBV_TEMPLATE_SYMBOL.minorWatercourse,
    vtCodes: [5302, 5331, 5321],
  },
  {
    layer: "WStrL",
    symbolId: OPTBV_TEMPLATE_SYMBOL.bridge,
    vtCodes: [5511],
  },
  {
    layer: "RailTrCL",
    symbolId: OPTBV_TEMPLATE_SYMBOL.tramway,
    vtCodes: [2831, 2832, 2833],
  },
  {
    layer: "RailTrCL",
    symbolId: OPTBV_TEMPLATE_SYMBOL.railway,
    vtCodes: [2801, 2802, 2803, 2811, 2813, 2841, 2843],
  },
  {
    layer: "RailTrCL",
    symbolId: OPTBV_TEMPLATE_SYMBOL.powerLine,
    vtCodes: [2821, 2822, 2823],
  },
  {
    layer: "RailCL",
    symbolId: OPTBV_TEMPLATE_SYMBOL.tramway,
    vtRtcode: "路面",
    excludeVtRailstates: RAILCL_HIDDEN_STATES,
  },
  {
    layer: "RailCL",
    symbolId: OPTBV_TEMPLATE_SYMBOL.powerLine,
    vtRtcode: "索道",
    excludeVtRailstates: RAILCL_HIDDEN_STATES,
  },
  {
    layer: "RailCL",
    symbolId: OPTBV_TEMPLATE_SYMBOL.railway,
    vtCodes: [8201],
    excludeVtRtcode: "路面",
    excludeVtRtcodes: ["索道"],
    excludeVtRailstates: RAILCL_HIDDEN_STATES,
  },
  {
    layer: "PwrTrnsmL",
    symbolId: OPTBV_TEMPLATE_SYMBOL.powerLine,
    vtCodes: [8202],
  },
  {
    layer: "StrctLine",
    symbolId: OPTBV_TEMPLATE_SYMBOL.prominentLine,
    vtCodes: [4202],
  },
  {
    layer: "RdCL",
    symbolId: OPTBV_TEMPLATE_SYMBOL.stairway,
    vtCodes: [2731, 2732, 2733],
  },
  {
    layer: "RdCL",
    symbolId: OPTBV_TEMPLATE_SYMBOL.footpath,
    vtCodes: [2721, 2722, 2723],
  },
  {
    layer: "TpgphArea",
    symbolId: OPTBV_TEMPLATE_SYMBOL.uncrossableMarshFill,
    vtCodes: [7401],
  },
  {
    layer: "TpgphArea",
    symbolId: OPTBV_TEMPLATE_SYMBOL.openSandyGround,
    vtCodes: [7403],
  },
  {
    layer: "TpgphLine",
    symbolId: OPTBV_TEMPLATE_SYMBOL.earthBankTagLine,
    vtCodes: [7501, 7502, 7509],
  },
  {
    layer: "TpgphLine",
    symbolId: OPTBV_TEMPLATE_SYMBOL.impassableCliffTagLine,
    vtCodes: [7511],
  },
  {
    layer: "TpgphLine",
    symbolId: OPTBV_TEMPLATE_SYMBOL.passableRockFaceTagLine,
    vtCodes: [7512],
  },
];

function vtCode(properties: Record<string, unknown> | null): number | null {
  const raw = properties?.vt_code;
  if (raw == null || raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function optbvLayer(properties: Record<string, unknown> | null): string {
  const layer = properties?.optbv_layer;
  return typeof layer === "string" ? layer : "";
}

function hasVtCode(code: number | null, codes: readonly number[]): boolean {
  return code != null && codes.includes(code);
}

/** 地上ベースマップに載せない区間（地下・トンネル等） */
function isNonSurfaceOptbvFeature(
  properties: Record<string, unknown> | null
): boolean {
  const layer = optbvLayer(properties);
  const code = vtCode(properties);
  if (layer === "RvrCL" && code === 5322) return true;
  if (layer === "RdCL" && hasVtCode(code, [2704, 2714, 2724, 2734])) {
    return true;
  }
  if (layer === "RailCL") {
    const state = properties?.vt_railstate;
    return state === "地下" || state === "トンネル";
  }
  return false;
}

export function optbvFeatureRuleMatches(
  rule: OptbvFeatureRule,
  properties: Record<string, unknown> | null
): boolean {
  if (optbvLayer(properties) !== rule.layer) return false;
  if (rule.vtRtcode != null && properties?.vt_rtcode !== rule.vtRtcode) {
    return false;
  }
  if (
    rule.excludeVtRtcode != null &&
    properties?.vt_rtcode === rule.excludeVtRtcode
  ) {
    return false;
  }
  if (rule.excludeVtRtcodes?.includes(String(properties?.vt_rtcode ?? ""))) {
    return false;
  }
  if (
    rule.excludeVtRailstates?.includes(String(properties?.vt_railstate ?? ""))
  ) {
    return false;
  }
  if (rule.vtCodes) return hasVtCode(vtCode(properties), rule.vtCodes);
  return rule.vtRtcode != null;
}

/**
 * OPTBV 地物の template symbol id。CRT（OPTBV-ISSprOM2019.crt）に沿う。
 * ルール外は null（書き出さない）。
 */
function isspromSymbolIdForOptbvFeature(
  properties: Record<string, unknown> | null
): number | null {
  if (isNonSurfaceOptbvFeature(properties)) return null;
  for (const rule of OPTBV_FEATURE_RULES) {
    if (optbvFeatureRuleMatches(rule, properties)) return rule.symbolId;
  }
  return null;
}

// ISSprOM の地物判定を共用し、ISOM テンプレートの対応記号へ変換する。
const ISOM_SYMBOL_BY_ISSPROM_ID: Record<number, number> = {
  54: 55,
  57: 58,
  59: 60,
  60: 61,
  62: 66,
  63: 67,
  74: 78,
  78: 93,
  125: 127,
  126: 127,
  127: 128,
  130: 132,
  132: 132,
  139: 142,
  140: 143,
  143: 146,
  146: 152,
  149: 156,
  153: 160,
  122: 120,
  157: 164,
  65: 69,
  51: 51,
  9: 9,
  25: 27,
  32: 31,
};

export function isomSymbolIdForOptbvIsspromSymbol(
  symbolId: number
): number | null {
  return ISOM_SYMBOL_BY_ISSPROM_ID[symbolId] ?? null;
}

export function symbolIdForOptbvFeature(
  properties: Record<string, unknown> | null,
  specification: MapSpecificationId = "issprom"
): number | null {
  if (specification === "isom" && properties?.optbv_layer === "RdCL") {
    const road = isomRoadSymbolId(properties);
    if (road !== null) return road;
  }
  const symbolId = isspromSymbolIdForOptbvFeature(properties);
  if (symbolId === null || specification === "issprom") return symbolId;
  return isomSymbolIdForOptbvIsspromSymbol(symbolId);
}
