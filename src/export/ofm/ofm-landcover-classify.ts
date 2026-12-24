import type { MapSpecificationId } from "../../map-specification";
import {
  OFM_CULTIVATED_SUBCLASSES,
  OFM_OPEN_LAND_EXCLUDED_SUBCLASSES,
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

const ROUGH_OPEN_SUBCLASSES = new Set<string>(OFM_ROUGH_OPEN_SUBCLASSES);
const OPEN_LAND_EXCLUDED_SUBCLASSES = new Set<string>(
  OFM_OPEN_LAND_EXCLUDED_SUBCLASSES
);

function propsOf(
  properties: Record<string, unknown> | null | undefined
): Record<string, unknown> {
  return properties ?? {};
}

export function classifyOfmLandcoverFeature(
  sourceLayer: OfmLandcoverSourceLayer,
  properties: Record<string, unknown> | null | undefined
): OfmLandcoverCategory | null {
  const p = propsOf(properties);
  const cls = String(p.class ?? "");
  const sub = String(p.subclass ?? "");

  if (sourceLayer === "landuse") {
    if (cls === "pitch") return "pitch";
    if (cls === "track") return "track";
    return null;
  }

  if (
    OFM_CULTIVATED_SUBCLASSES.includes(
      sub as (typeof OFM_CULTIVATED_SUBCLASSES)[number]
    )
  ) {
    return "cultivated";
  }
  if (sub === "orchard") return "orchard";
  if (sub === "vineyard") return "vineyard";
  if (cls === "wetland") return "marsh";
  if (cls === "sand") return "sandy";
  if (cls === "rock" && sub === "scree") return "boulder";
  if (sub === "bare_rock") return "bare-rock";
  if (sub === "shrubbery") return "shrubbery";
  if (sub === "scrub") return "scrub";
  if (cls === "wood") return "forest";
  if (ROUGH_OPEN_SUBCLASSES.has(sub)) return "rough-open";
  if (cls === "grass" && !OPEN_LAND_EXCLUDED_SUBCLASSES.has(sub)) {
    return "open-land";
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
  if (sourceLayer === "landuse") {
    return cls === "park" || cls === "playground" || cls === "garden";
  }
  return cls === "park" || sub === "park" || sub === "garden";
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
