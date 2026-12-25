import type { MapSpecificationId } from "../../map-specification";
import {
  OFM_CULTIVATED_SUBCLASSES,
  OFM_OPEN_LAND_EXCLUDED_SUBCLASSES,
  OFM_PARK_LANDCOVER_SUBCLASSES,
  OFM_PARK_LANDUSE_CLASSES,
  OFM_ROUGH_OPEN_SUBCLASSES,
} from "./landcover-constants";

export type OfmLandcoverSourceLayer = "landcover" | "landuse";

export type OfmLandcoverCategory =
  | "pitch"
  | "track"
  | "cultivated"
  | "orchard"
  | "vineyard"
  | "marsh"
  | "sandy"
  | "boulder"
  | "bare-rock"
  | "shrubbery"
  | "scrub"
  | "forest"
  | "rough-open"
  | "open-land";

export type OfmLandcoverMatch = {
  category: OfmLandcoverCategory;
  sourceLayer: OfmLandcoverSourceLayer;
  classEquals?: string;
  subclassEquals?: string;
  subclassIn?: readonly string[];
  subclassNotIn?: readonly string[];
};

/** 判定順は先に一致した規則を採用する。プレビュー・ラベル・書き出しで共用する。 */
export const OFM_LANDCOVER_MATCHES: readonly OfmLandcoverMatch[] = [
  { category: "pitch", sourceLayer: "landuse", classEquals: "pitch" },
  { category: "track", sourceLayer: "landuse", classEquals: "track" },
  {
    category: "cultivated",
    sourceLayer: "landcover",
    subclassIn: OFM_CULTIVATED_SUBCLASSES,
  },
  { category: "orchard", sourceLayer: "landcover", subclassEquals: "orchard" },
  {
    category: "vineyard",
    sourceLayer: "landcover",
    subclassEquals: "vineyard",
  },
  { category: "marsh", sourceLayer: "landcover", classEquals: "wetland" },
  { category: "sandy", sourceLayer: "landcover", classEquals: "sand" },
  {
    category: "boulder",
    sourceLayer: "landcover",
    classEquals: "rock",
    subclassEquals: "scree",
  },
  {
    category: "bare-rock",
    sourceLayer: "landcover",
    subclassEquals: "bare_rock",
  },
  {
    category: "shrubbery",
    sourceLayer: "landcover",
    subclassEquals: "shrubbery",
  },
  { category: "scrub", sourceLayer: "landcover", subclassEquals: "scrub" },
  { category: "forest", sourceLayer: "landcover", classEquals: "wood" },
  {
    category: "rough-open",
    sourceLayer: "landcover",
    subclassIn: OFM_ROUGH_OPEN_SUBCLASSES,
  },
  {
    category: "open-land",
    sourceLayer: "landcover",
    classEquals: "grass",
    subclassNotIn: OFM_OPEN_LAND_EXCLUDED_SUBCLASSES,
  },
];

const PARK_LANDCOVER_SUBCLASSES = new Set<string>(
  OFM_PARK_LANDCOVER_SUBCLASSES
);
const PARK_LANDUSE_CLASSES = new Set<string>(OFM_PARK_LANDUSE_CLASSES);
const SUBCLASS_IN_SETS = new Map<OfmLandcoverCategory, Set<string>>(
  OFM_LANDCOVER_MATCHES.flatMap((match) =>
    match.subclassIn ? [[match.category, new Set(match.subclassIn)]] : []
  )
);
const SUBCLASS_NOT_IN_SETS = new Map<OfmLandcoverCategory, Set<string>>(
  OFM_LANDCOVER_MATCHES.flatMap((match) =>
    match.subclassNotIn ? [[match.category, new Set(match.subclassNotIn)]] : []
  )
);

function propsOf(
  properties: Record<string, unknown> | null | undefined
): Record<string, unknown> {
  return properties ?? {};
}

function matchOfmLandcover(
  match: OfmLandcoverMatch,
  sourceLayer: OfmLandcoverSourceLayer,
  cls: string,
  sub: string
): boolean {
  if (match.sourceLayer !== sourceLayer) return false;
  if (match.classEquals != null && cls !== match.classEquals) return false;
  if (match.subclassEquals != null && sub !== match.subclassEquals) {
    return false;
  }
  if (match.subclassIn && !SUBCLASS_IN_SETS.get(match.category)?.has(sub)) {
    return false;
  }
  return !SUBCLASS_NOT_IN_SETS.get(match.category)?.has(sub);
}

export function ofmLandcoverMatchForCategory(
  category: OfmLandcoverCategory
): OfmLandcoverMatch {
  const match = OFM_LANDCOVER_MATCHES.find(
    (entry) => entry.category === category
  );
  if (!match) {
    throw new Error(`OFM 分類規則がありません（${category}）`);
  }
  return match;
}

export function ofmLandcoverMatchLabel(match: OfmLandcoverMatch): string {
  if (match.classEquals && match.subclassEquals) {
    return `${match.sourceLayer} class=${match.classEquals} subclass=${match.subclassEquals}`;
  }
  const parts: string[] = [];
  if (match.classEquals) {
    parts.push(`${match.sourceLayer} class=${match.classEquals}`);
  }
  if (match.subclassEquals) {
    parts.push(`${match.sourceLayer} subclass=${match.subclassEquals}`);
  }
  if (match.subclassIn) {
    parts.push(
      ...match.subclassIn.map(
        (subclass) => `${match.sourceLayer} subclass=${subclass}`
      )
    );
  }
  if (match.subclassNotIn) {
    parts.push(`（subclass=${match.subclassNotIn.join(", ")} を除く）`);
  }
  return parts.join("\n");
}

export function classifyOfmLandcoverFeature(
  sourceLayer: OfmLandcoverSourceLayer,
  properties: Record<string, unknown> | null | undefined
): OfmLandcoverCategory | null {
  const p = propsOf(properties);
  const cls = String(p.class ?? "");
  const sub = String(p.subclass ?? "");
  for (const match of OFM_LANDCOVER_MATCHES) {
    if (matchOfmLandcover(match, sourceLayer, cls, sub)) return match.category;
  }
  return null;
}

/** 公園・庭園・遊び場。既存の landcover 分類とは分けて扱う */
export function isOfmParkFeature(
  sourceLayer: OfmLandcoverSourceLayer,
  properties: Record<string, unknown> | null | undefined
): boolean {
  const p = propsOf(properties);
  const cls = String(p.class ?? "");
  const sub = String(p.subclass ?? "");
  if (sourceLayer === "landuse") return PARK_LANDUSE_CLASSES.has(cls);
  return cls === "park" || PARK_LANDCOVER_SUBCLASSES.has(sub);
}

/** ISSprOM / ISOM テンプレートの symbol id（.omap）。複数は下→上の描画順 */
const OMAP_SYMBOLS: Record<
  OfmLandcoverCategory,
  Record<MapSpecificationId, readonly number[]>
> = {
  forest: { issprom: [81], isom: [85] },
  "open-land": { issprom: [75], isom: [79] },
  "rough-open": { issprom: [78], isom: [82] },
  scrub: { issprom: [77], isom: [81] },
  sandy: { issprom: [51], isom: [51] },
  boulder: { issprom: [43], isom: [43] },
  "bare-rock": { issprom: [52], isom: [52] },
  marsh: { issprom: [65], isom: [69] },
  cultivated: { issprom: [93, 94], isom: [99, 100] },
  orchard: { issprom: [95], isom: [101] },
  vineyard: { issprom: [97], isom: [103] },
  shrubbery: { issprom: [86], isom: [89] },
  pitch: { issprom: [105], isom: [112] },
  track: { issprom: [105], isom: [112] },
};

export const OFM_LANDCOVER_CATEGORIES = Object.keys(
  OMAP_SYMBOLS
) as OfmLandcoverCategory[];

export function omapSymbolIdsForOfmCategory(
  category: OfmLandcoverCategory,
  specification: MapSpecificationId
): readonly number[] {
  return OMAP_SYMBOLS[category][specification];
}
