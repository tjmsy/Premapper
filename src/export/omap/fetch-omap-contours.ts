import type { ExtentBbox } from "../../export-extent";
import {
  collectContourTilesForBbox,
  splitContourTilesForOmap,
  type ContourTileSource,
} from "../contour-tiles";
import type { FeaturesByKind } from "./build";

const CONTOUR_KINDS = ["contours", "index-contours", "formlines"] as const;
type ContourKind = (typeof CONTOUR_KINDS)[number];

export type OmapContourFetchOptions = {
  contourInterval: number;
  formlineSteepness: number;
  zoom: number;
};

export async function fetchOmapContourFeaturesByKind(
  source: ContourTileSource,
  bbox: ExtentBbox,
  options: OmapContourFetchOptions
): Promise<Pick<FeaturesByKind, ContourKind>> {
  const tiles = await collectContourTilesForBbox(source, bbox, options);
  const { contours, indexContours, formlines } =
    splitContourTilesForOmap(tiles);
  const byKind: Pick<FeaturesByKind, ContourKind> = {};
  if (contours.length > 0) byKind.contours = contours;
  if (indexContours.length > 0) byKind["index-contours"] = indexContours;
  if (formlines.length > 0) byKind.formlines = formlines;
  return byKind;
}

export function replaceContourFeaturesInBasemap(
  featuresByKind: FeaturesByKind,
  totalFeatures: number,
  contoursByKind: Pick<FeaturesByKind, ContourKind>
): { featuresByKind: FeaturesByKind; totalFeatures: number } {
  const next: FeaturesByKind = { ...featuresByKind };
  let total = totalFeatures;
  for (const kind of CONTOUR_KINDS) {
    total -= next[kind]?.length ?? 0;
    delete next[kind];
  }
  for (const kind of CONTOUR_KINDS) {
    const features = contoursByKind[kind];
    if (!features?.length) continue;
    next[kind] = features;
    total += features.length;
  }
  return { featuresByKind: next, totalFeatures: total };
}
