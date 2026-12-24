import {
  MAP_SPECIFICATIONS,
  type MapSpecificationId,
} from "../../map-specification";
import type { ExportKind } from "../types";

export const OMAP_SCALE: number = MAP_SPECIFICATIONS.issprom.scale;

export const OMAP_TEMPLATE_URL = MAP_SPECIFICATIONS.issprom.templateUrl;

/** ISSprOM 601 磁北線（`ISSprOM 2019_4000.omap` symbol id） */
export const MAGNETIC_NORTH_LINE_SYMBOL_ID =
  MAP_SPECIFICATIONS.issprom.magneticNorthSymbolId;

/** ISSprOM 2019_4000.omap 内の `<symbol id="...">` への対応 */
export const symbolIdByKind: Record<ExportKind, number> = {
  contours: 0,
  "index-contours": 2,
  formlines: 5,
  "paved-area": 105,
  "road-edges": 108,
};

/** area_symbol として閉じたリング + ClosePoint が必要なレイヤ */
export function isAreaExportKind(kind: ExportKind): boolean {
  return kind === "paved-area";
}

/** 市街地背面のオリーブ。テンプレート末尾の 800 */
export const BACKGROUND_SYMBOL_ID: Record<MapSpecificationId, number> = {
  issprom: 185,
  isom: 194,
};

/** 公園・庭園・遊び場の背面白。テンプレート末尾の 801 */
export const PARK_SYMBOL_ID: Record<MapSpecificationId, number> = {
  issprom: 186,
  isom: 195,
};

const AREA_SYMBOL_IDS = new Set([
  43, 51, 52, 54, 59, 65, 75, 77, 78, 81, 86, 93, 94, 95, 97, 105, 139, 143,
  146, 185, 186,
]);
const ISOM_AREA_SYMBOL_IDS = new Set([
  43, 51, 52, 55, 60, 69, 79, 81, 82, 85, 89, 99, 100, 101, 103, 112, 142, 146,
  152, 194, 195,
]);

export const isomSymbolIdByKind: Partial<Record<ExportKind, number>> = {
  contours: 0,
  "index-contours": 2,
  formlines: 4,
};

/** 規格別のテンプレートで面記号として閉リングが必要な symbol id */
export function isAreaSymbolId(
  symbolId: number,
  specification: MapSpecificationId = "issprom"
): boolean {
  return specification === "isom"
    ? ISOM_AREA_SYMBOL_IDS.has(symbolId)
    : AREA_SYMBOL_IDS.has(symbolId);
}
