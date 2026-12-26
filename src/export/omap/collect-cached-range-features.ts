import type { Feature } from "geojson";
import type { Map } from "maplibre-gl";
import { clipFeatureToBbox, type BboxTuple } from "../clip-feature-to-bbox";
import type { ExtentBbox } from "../../export-extent";
import {
  collectGeoJsonSourceFeatures,
  collectSourceFeatures,
} from "../collect";
import { dedupeFeatures } from "../dedupe-features";
import {
  collectOfmLandcoverAndParkFromMap,
  OFM_LANDCOVER_FETCH_ZOOM,
} from "../ofm/collect-ofm-landcover";
import { OPENFREEMAP_VECTOR_SOURCE_ID } from "../ofm/landcover-constants";
import { geometryIntersectsBbox } from "../ofm/tile-grid";
import { OPTBV_BASEMAP_SOURCE_ID } from "./collect-optbv-basemap";
import { OPTBV_FETCH_ZOOM, OPTBV_OMAP_LAYER_NAMES } from "./optbv-layers";

export type CachedOfmAreas = {
  landcover: Feature[];
  park: Feature[];
};

export type CachedRoadPreview = {
  paved: Feature[];
  edges: Feature[];
};

function asBboxTuple(bbox: ExtentBbox): BboxTuple {
  return [bbox.west, bbox.south, bbox.east, bbox.north];
}

function bboxContains(outer: ExtentBbox, inner: ExtentBbox): boolean {
  return (
    outer.west <= inner.west &&
    outer.south <= inner.south &&
    outer.east >= inner.east &&
    outer.north >= inner.north
  );
}

function mapBoundsContain(map: Map, bbox: ExtentBbox): boolean {
  const bounds = map.getBounds();
  return bboxContains(
    {
      west: bounds.getWest(),
      south: bounds.getSouth(),
      east: bounds.getEast(),
      north: bounds.getNorth(),
    },
    bbox
  );
}

export function collectCachedOptbv(
  map: Map,
  bbox: ExtentBbox
): Feature[] | null {
  if (
    map.getZoom() < OPTBV_FETCH_ZOOM ||
    !map.isSourceLoaded(OPTBV_BASEMAP_SOURCE_ID) ||
    !mapBoundsContain(map, bbox)
  ) {
    return null;
  }

  const tuple = asBboxTuple(bbox);
  return dedupeFeatures(
    OPTBV_OMAP_LAYER_NAMES.flatMap((sourceLayer) =>
      collectSourceFeatures(map, OPTBV_BASEMAP_SOURCE_ID, sourceLayer)
    )
  ).flatMap((feature) => clipFeatureToBbox(feature, tuple));
}

export function collectCachedOfm(
  map: Map,
  bbox: ExtentBbox
): CachedOfmAreas | null {
  if (
    map.getZoom() < OFM_LANDCOVER_FETCH_ZOOM ||
    !map.isSourceLoaded(OPENFREEMAP_VECTOR_SOURCE_ID) ||
    !mapBoundsContain(map, bbox)
  ) {
    return null;
  }

  const tuple = asBboxTuple(bbox);
  const intersects = (feature: Feature): boolean =>
    feature.geometry != null && geometryIntersectsBbox(feature.geometry, tuple);
  const areas = collectOfmLandcoverAndParkFromMap(map);
  return {
    landcover: areas.landcover
      .filter(intersects)
      .flatMap((feature) => clipFeatureToBbox(feature, tuple)),
    park: areas.park
      .filter(intersects)
      .flatMap((feature) => clipFeatureToBbox(feature, tuple)),
  };
}

export function roadPreviewCoversBbox(
  bbox: ExtentBbox,
  previewCoverage: ExtentBbox | null | undefined
): boolean {
  return previewCoverage != null && bboxContains(previewCoverage, bbox);
}

export async function collectCachedRoadPreview(
  map: Map,
  bbox: ExtentBbox
): Promise<CachedRoadPreview> {
  const tuple = asBboxTuple(bbox);
  const [paved, edges] = await Promise.all([
    collectGeoJsonSourceFeatures(map, "paved-area"),
    collectGeoJsonSourceFeatures(map, "road-edges"),
  ]);
  return {
    paved: paved.flatMap((feature) => clipFeatureToBbox(feature, tuple)),
    edges: edges.flatMap((feature) => clipFeatureToBbox(feature, tuple)),
  };
}
