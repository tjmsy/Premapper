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

/**
 * OPTBV 地物の template symbol id。CRT（OPTBV-ISSprOM2019.crt）に沿う。
 * ルール外は null（書き出さない）。
 */
function isspromSymbolIdForOptbvFeature(
  properties: Record<string, unknown> | null
): number | null {
  if (isNonSurfaceOptbvFeature(properties)) return null;

  const layer = optbvLayer(properties);
  const code = vtCode(properties);

  if (layer === "BldA") {
    if (hasVtCode(code, [3101, 3102, 3103])) {
      return OPTBV_TEMPLATE_SYMBOL.buildingFill;
    }
    if (hasVtCode(code, [3111, 3112])) {
      return OPTBV_TEMPLATE_SYMBOL.canopyFill;
    }
    return null;
  }

  if (layer === "WA") {
    if (
      code === 5100 ||
      hasVtCode(code, [5101, 5102, 5103, 5231, 5201, 5200])
    ) {
      return OPTBV_TEMPLATE_SYMBOL.uncrossableWaterFill;
    }
    return null;
  }

  if (layer === "WL") {
    if (hasVtCode(code, [5201, 5203, 5231, 5233, 5302])) {
      return OPTBV_TEMPLATE_SYMBOL.uncrossableWaterBank;
    }
    return null;
  }

  if (layer === "Cstline") {
    if (hasVtCode(code, [5101, 5103])) {
      return OPTBV_TEMPLATE_SYMBOL.uncrossableWaterBank;
    }
    return null;
  }

  if (layer === "RvrCL") {
    if (code === 5301) return OPTBV_TEMPLATE_SYMBOL.smallWatercourse;
    if (hasVtCode(code, [5302, 5331, 5321])) {
      return OPTBV_TEMPLATE_SYMBOL.minorWatercourse;
    }
    return null;
  }

  if (layer === "WStrL") {
    if (code === 5511) return OPTBV_TEMPLATE_SYMBOL.bridge;
    return null;
  }

  if (layer === "RailTrCL") {
    if (hasVtCode(code, [2831, 2832, 2833])) {
      return OPTBV_TEMPLATE_SYMBOL.tramway;
    }
    if (hasVtCode(code, [2801, 2802, 2803, 2811, 2813, 2841, 2843])) {
      return OPTBV_TEMPLATE_SYMBOL.railway;
    }
    if (hasVtCode(code, [2821, 2822, 2823])) {
      return OPTBV_TEMPLATE_SYMBOL.powerLine;
    }
    return null;
  }

  if (layer === "RailCL") {
    const rt = properties?.vt_rtcode;
    if (rt === "索道") return OPTBV_TEMPLATE_SYMBOL.powerLine;
    if (rt === "路面") return OPTBV_TEMPLATE_SYMBOL.tramway;
    if (code === 8201) return OPTBV_TEMPLATE_SYMBOL.railway;
    return null;
  }

  if (layer === "PwrTrnsmL") {
    if (code === 8202) return OPTBV_TEMPLATE_SYMBOL.powerLine;
    return null;
  }

  if (layer === "StrctLine") {
    if (code === 4202) return OPTBV_TEMPLATE_SYMBOL.prominentLine;
    return null;
  }

  if (layer === "RdCL") {
    if (hasVtCode(code, [2731, 2732, 2733])) {
      return OPTBV_TEMPLATE_SYMBOL.stairway;
    }
    if (hasVtCode(code, [2721, 2722, 2723])) {
      return OPTBV_TEMPLATE_SYMBOL.footpath;
    }
    return null;
  }

  if (layer === "TpgphArea") {
    if (code === 7401) return OPTBV_TEMPLATE_SYMBOL.uncrossableMarshFill;
    if (code === 7403) return OPTBV_TEMPLATE_SYMBOL.openSandyGround;
    return null;
  }

  if (layer === "TpgphLine") {
    if (hasVtCode(code, [7501, 7502, 7509])) {
      return OPTBV_TEMPLATE_SYMBOL.earthBankTagLine;
    }
    if (code === 7511) return OPTBV_TEMPLATE_SYMBOL.impassableCliffTagLine;
    if (code === 7512) return OPTBV_TEMPLATE_SYMBOL.passableRockFaceTagLine;
    return null;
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
  return ISOM_SYMBOL_BY_ISSPROM_ID[symbolId] ?? null;
}
