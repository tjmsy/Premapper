import type { GsiDeclinationGrid } from "./gsi-grid";

export type MagneticDeclinationSourceId = "gsi-2020" | "gsi-grid" | "wmm";

export type MagneticDeclinationOptions = {
  source?: MagneticDeclinationSourceId;
  /** `wmm` の評価日時（UTC）。省略時はエクスポート時の現在 */
  at?: Date;
  /** `gsi-grid` 用。省略時は `loadGsiDeclinationGrid()` で取得 */
  gsiGrid?: GsiDeclinationGrid;
};

/** グリッドデータの読み込みを行わない同期計算の既定値。 */
export const DEFAULT_MAGNETIC_DECLINATION_SOURCE: MagneticDeclinationSourceId =
  "gsi-2020";

/** 地図画面では偏角一覧を読み込んで使用する。 */
export const DEFAULT_MAP_MAGNETIC_DECLINATION_SOURCE: MagneticDeclinationSourceId =
  "gsi-grid";

export const magneticDeclinationSourceLabels: Record<
  MagneticDeclinationSourceId,
  string
> = {
  "gsi-grid": "国土地理院 2020.0年値（偏角一覧）",
  "gsi-2020": "国土地理院 2020.0年値（近似式）",
  wmm: "世界磁気モデル（WMM・現在）",
};

export function magneticDeclinationSourceNote(
  source: MagneticDeclinationSourceId,
  at?: Date
): string {
  if (source === "gsi-2020") {
    return "磁気偏角ソース: 国土地理院 磁気図 2020.0 年値（二次近似）。基準: 2020-01-01 UT。";
  }
  if (source === "gsi-grid") {
    return "磁気偏角ソース: 国土地理院 磁気図 2020.0 偏角一覧（10分相当格子・内挿）。基準: 2020-01-01 UT。";
  }
  const iso = (at ?? new Date()).toISOString().slice(0, 10);
  return `磁気偏角ソース: NOAA World Magnetic Model（${iso} UTC）。`;
}
