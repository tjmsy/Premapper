import type { MapSpecificationId } from "../../map-specification";

/** OMAP 描画順（下 → 上）。symbol id は各規格の .omap テンプレート */
const ISSPROM_OMAP_DRAW_PRIORITY: readonly number[] = [
  185, 186, 54, 59, 75, 78, 77, 81, 51, 43, 52, 65, 93, 94, 95, 97, 86, 105,
  143, 146, 139, 57, 60, 62, 63, 7, 9, 25, 28, 32, 122, 157, 130, 140, 125, 126,
  127, 149, 153, 108, 191, 192, 193, 194, 195, 74,
];

const ISOM_OMAP_DRAW_PRIORITY: readonly number[] = [
  194, 195, 55, 60, 69, 79, 82, 81, 85, 51, 43, 52, 99, 100, 101, 103, 89, 112,
  142, 146, 152, 139, 58, 61, 66, 67, 78, 117, 120, 127, 128, 132, 143, 156,
  160, 164, 166, 191, 192, 193, 196, 197, 198, 199, 200, 201, 6, 9, 23, 27, 29,
];

export function omapSymbolDrawRank(
  symbolId: number,
  specification: MapSpecificationId
): number {
  const order =
    specification === "isom"
      ? ISOM_OMAP_DRAW_PRIORITY
      : ISSPROM_OMAP_DRAW_PRIORITY;
  const idx = order.indexOf(symbolId);
  return idx >= 0 ? idx : order.length;
}
