import type { MapSpecificationId } from "../../map-specification";

/** GSI OPTBV の一般用道路中心線（通常部・橋・高架）。 */
export const ISOM_ROAD_CODES = [2701, 2702, 2703, 2711, 2712, 2713] as const;

const HIGHWAY_CATEGORY = "高速自動車国道等";

/** 幅員階級に対応する紙面上の全幅（黒い縁を含む）とテンプレート ID。 */
export const ISOM_ROAD_WIDTHS = [
  { rank: "3m未満", symbolId: 117, widthMm: 0.525, wide: false },
  { rank: "3m-5.5m未満", symbolId: 191, widthMm: 0.58, wide: true },
  { rank: "5.5m-13m未満", symbolId: 192, widthMm: 0.925, wide: true },
  { rank: "13m-19.5m未満", symbolId: 193, widthMm: 1.625, wide: true },
  { rank: "19.5m以上", symbolId: 196, widthMm: 2, wide: true },
] as const;

export const ISOM_UNKNOWN_ROAD = ISOM_ROAD_WIDTHS[0];

const HIGHWAY_SYMBOL_BY_RANK: Record<
  MapSpecificationId,
  Readonly<Record<string, number>>
> = {
  isom: {
    "3m未満": 197,
    "3m-5.5m未満": 198,
    "5.5m-13m未満": 199,
    "13m-19.5m未満": 200,
    "19.5m以上": 201,
  },
  issprom: {
    "3m未満": 191,
    "3m-5.5m未満": 192,
    "5.5m-13m未満": 193,
    "13m-19.5m未満": 194,
    "19.5m以上": 195,
  },
};

const HIGHWAY_UNKNOWN_SYMBOL: Record<MapSpecificationId, number> = {
  isom: 197,
  issprom: 191,
};

export const HIGHWAY_SYMBOL_IDS: Record<
  MapSpecificationId,
  readonly number[]
> = {
  isom: [197, 198, 199, 200, 201],
  issprom: [191, 192, 193, 194, 195],
};

function roadWidthRank(properties: Record<string, unknown>): string {
  return String(properties.vt_rnkwidth ?? properties.vt_rnkWidth ?? "").replace(
    /\s/g,
    ""
  );
}

export function isHighwayRoad(properties: Record<string, unknown>): boolean {
  const motorway = properties.vt_motorway;
  return (
    motorway === 1 ||
    motorway === "1" ||
    properties.vt_rdctg === HIGHWAY_CATEGORY
  );
}

export function isGeneralRoadCenterline(
  properties: Record<string, unknown>
): boolean {
  return (ISOM_ROAD_CODES as readonly number[]).includes(
    Number(properties.vt_code)
  );
}

export function isomRoadSymbolId(
  properties: Record<string, unknown>
): number | null {
  return roadCenterlineSymbolId(properties, "isom");
}

/** 一般用道路中心線の記号。ISSprOM の一般道は舗装区域なので null。 */
export function roadCenterlineSymbolId(
  properties: Record<string, unknown>,
  specification: MapSpecificationId
): number | null {
  if (!isGeneralRoadCenterline(properties)) return null;
  const rank = roadWidthRank(properties);
  if (isHighwayRoad(properties)) {
    return (
      HIGHWAY_SYMBOL_BY_RANK[specification][rank] ??
      HIGHWAY_UNKNOWN_SYMBOL[specification]
    );
  }
  if (specification !== "isom") return null;
  return (
    ISOM_ROAD_WIDTHS.find((entry) => entry.rank === rank) ?? ISOM_UNKNOWN_ROAD
  ).symbolId;
}
