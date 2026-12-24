/** GSI OPTBV の一般用道路中心線（通常部・橋・高架）。 */
export const ISOM_ROAD_CODES = [2701, 2702, 2703, 2711, 2712, 2713] as const;

/** 幅員階級に対応する紙面上の全幅（黒い縁を含む）とテンプレート ID。 */
export const ISOM_ROAD_WIDTHS = [
  { rank: "3m未満", symbolId: 117, widthMm: 0.525, wide: false },
  { rank: "3m-5.5m未満", symbolId: 117, widthMm: 0.525, wide: false },
  { rank: "5.5m-13m未満", symbolId: 191, widthMm: 0.925, wide: true },
  { rank: "13m-19.5m未満", symbolId: 192, widthMm: 1.625, wide: true },
  { rank: "19.5m以上", symbolId: 193, widthMm: 2, wide: true },
] as const;

export const ISOM_UNKNOWN_ROAD = ISOM_ROAD_WIDTHS[0];

export function isomRoadSymbolId(
  properties: Record<string, unknown>
): number | null {
  if (
    !(ISOM_ROAD_CODES as readonly number[]).includes(Number(properties.vt_code))
  )
    return null;
  const rank = String(
    properties.vt_rnkwidth ?? properties.vt_rnkWidth ?? ""
  ).replace(/\s/g, "");
  return (
    ISOM_ROAD_WIDTHS.find((entry) => entry.rank === rank) ?? ISOM_UNKNOWN_ROAD
  ).symbolId;
}
