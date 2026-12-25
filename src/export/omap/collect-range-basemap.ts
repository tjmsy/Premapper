import {
  MAP_SPECIFICATIONS,
  type MapSpecificationId,
} from "../../map-specification";
import bboxClip from "@turf/bbox-clip";
import type {
  Feature,
  FeatureCollection,
  LineString,
  MultiLineString,
  MultiPolygon,
  Polygon,
} from "geojson";
import { GSI_OPTIMAL_BVMAP_PMTILES } from "optbv-roadpolylgon";
import type { ExtentBbox } from "../../export-extent";
import type { Map } from "maplibre-gl";
import {
  runRangeBasemapWorker,
  type RangeBasemapWorkerResult,
} from "../road-surface-worker-client";
import { extentBbox, type ExportExtent } from "../../export-extent";
import {
  collectContourTilesForBbox,
  splitContourTilesForOmap,
  type ContourTileSource,
} from "../contour-tiles";
import type { FeaturesByKind } from "./build";
import { viewBboxesFromClipBbox } from "./collect-optbv-basemap";
import { fetchOfmLandcoverAndParkForBbox } from "../ofm/collect-ofm-landcover";
import {
  collectOfmLandcoverFromMap,
  collectOfmParkFromMap,
} from "../ofm/collect-ofm-landcover";
import { OPENFREEMAP_VECTOR_SOURCE_ID } from "../ofm/landcover-constants";
import { geometryIntersectsBbox } from "../ofm/tile-grid";
import {
  collectGeoJsonSourceFeatures,
  collectSourceFeatures,
} from "../collect";
import { dedupeFeatures } from "../dedupe-features";
import { OPTBV_BASEMAP_SOURCE_ID } from "./collect-optbv-basemap";
import { OPTBV_FETCH_ZOOM, OPTBV_OMAP_LAYER_NAMES } from "./optbv-layers";

function clipFeatureToBbox(
  feature: Feature,
  bbox: [number, number, number, number]
): Feature[] {
  const geometry = feature.geometry;
  if (!geometry) return [];
  if (geometry.type === "GeometryCollection") {
    return geometry.geometries.flatMap((child) =>
      clipFeatureToBbox({ ...feature, geometry: child }, bbox)
    );
  }
  if (geometry.type === "Point") {
    const [x, y] = geometry.coordinates;
    return x >= bbox[0] && x <= bbox[2] && y >= bbox[1] && y <= bbox[3]
      ? [feature]
      : [];
  }
  if (geometry.type === "MultiPoint") {
    const coordinates = geometry.coordinates.filter(
      ([x, y]) => x >= bbox[0] && x <= bbox[2] && y >= bbox[1] && y <= bbox[3]
    );
    return coordinates.length > 0
      ? [{ ...feature, geometry: { ...geometry, coordinates } }]
      : [];
  }

  const clipped = bboxClip(
    feature as Feature<LineString | MultiLineString | Polygon | MultiPolygon>,
    bbox
  );
  const clippedGeometry = clipped.geometry;
  const hasCoordinates =
    clippedGeometry.type === "LineString"
      ? clippedGeometry.coordinates.length >= 2
      : clippedGeometry.type === "MultiLineString"
        ? clippedGeometry.coordinates.some((line) => line.length >= 2)
        : clippedGeometry.type === "Polygon"
          ? clippedGeometry.coordinates.some((ring) => ring.length >= 4)
          : clippedGeometry.coordinates.some((polygon) =>
              polygon.some((ring) => ring.length >= 4)
            );
  return hasCoordinates ? [clipped as Feature] : [];
}

export type RangeBasemapCollectResult =
  | {
      ok: true;
      featuresByKind: FeaturesByKind;
      totalFeatures: number;
      optbvFeatures: Feature[];
      ofmLandcoverFeatures: Feature[];
      ofmParkFeatures: Feature[];
    }
  | { ok: false; message: string };

export async function collectRangeBasemap(
  map: Map,
  extent: ExportExtent,
  contourSource: ContourTileSource,
  contourOptions: {
    contourInterval: number;
    formlineSteepness: number;
    zoom: number;
  },
  specification: MapSpecificationId = "issprom",
  roadPreviewCoverage?: ExtentBbox | null
): Promise<RangeBasemapCollectResult> {
  const bbox = extentBbox(extent);
  const clipToBbox: [number, number, number, number] = [
    bbox.west,
    bbox.south,
    bbox.east,
    bbox.north,
  ];
  const fetchBoxes = viewBboxesFromClipBbox(clipToBbox);
  const bounds = map.getBounds();
  const extentIsVisible =
    bounds.getWest() <= bbox.west &&
    bounds.getSouth() <= bbox.south &&
    bounds.getEast() >= bbox.east &&
    bounds.getNorth() >= bbox.north;
  const optbvIsLoaded =
    extentIsVisible &&
    map.getZoom() >= OPTBV_FETCH_ZOOM &&
    map.isSourceLoaded(OPTBV_BASEMAP_SOURCE_ID);
  const ofmIsLoaded =
    extentIsVisible && map.isSourceLoaded(OPENFREEMAP_VECTOR_SOURCE_ID);
  const roadPreviewIsLoaded =
    MAP_SPECIFICATIONS[specification].roadSurface &&
    roadPreviewCoverage != null &&
    roadPreviewCoverage.west <= bbox.west &&
    roadPreviewCoverage.south <= bbox.south &&
    roadPreviewCoverage.east >= bbox.east &&
    roadPreviewCoverage.north >= bbox.north;

  const optbvFromMap = optbvIsLoaded
    ? dedupeFeatures(
        OPTBV_OMAP_LAYER_NAMES.flatMap((sourceLayer) =>
          collectSourceFeatures(map, OPTBV_BASEMAP_SOURCE_ID, sourceLayer)
        )
      ).flatMap((feature) => clipFeatureToBbox(feature, clipToBbox))
    : null;
  const ofmFromMap = ofmIsLoaded
    ? {
        landcover: collectOfmLandcoverFromMap(map).filter(
          (feature) =>
            feature.geometry &&
            geometryIntersectsBbox(feature.geometry, clipToBbox)
        ),
        park: collectOfmParkFromMap(map).filter(
          (feature) =>
            feature.geometry &&
            geometryIntersectsBbox(feature.geometry, clipToBbox)
        ),
      }
    : null;

  try {
    const [contourTiles, optbvAndRoad, ofmAreas, roadPreview] =
      await Promise.all([
        collectContourTilesForBbox(contourSource, bbox, contourOptions),
        optbvFromMap ||
        (MAP_SPECIFICATIONS[specification].roadSurface && !roadPreviewIsLoaded)
          ? runRangeBasemapWorker(
              optbvFromMap
                ? undefined
                : {
                    bbox: fetchBoxes.bbox,
                    clipToBbox: [...fetchBoxes.clipToBbox],
                    pmtilesUrl: GSI_OPTIMAL_BVMAP_PMTILES,
                    zoom: OPTBV_FETCH_ZOOM,
                    layers: [...OPTBV_OMAP_LAYER_NAMES],
                  },
              MAP_SPECIFICATIONS[specification].roadSurface &&
                !roadPreviewIsLoaded
                ? {
                    bbox: fetchBoxes.bbox,
                    clipToBbox: [...fetchBoxes.clipToBbox],
                    pmtilesUrl: GSI_OPTIMAL_BVMAP_PMTILES,
                    zoom: OPTBV_FETCH_ZOOM,
                    includeArtifacts: false,
                    includeInputEdges: true,
                  }
                : undefined
            )
          : Promise.resolve<RangeBasemapWorkerResult>({ optbvFeatures: [] }),
        ofmFromMap ??
          fetchOfmLandcoverAndParkForBbox({
            bbox: fetchBoxes.bbox,
            clipToBbox: fetchBoxes.clipToBbox,
          }),
        roadPreviewIsLoaded
          ? Promise.all([
              collectGeoJsonSourceFeatures(map, "paved-area"),
              collectGeoJsonSourceFeatures(map, "road-edges"),
            ]).then(([paved, edges]) => ({
              paved: paved.flatMap((feature) =>
                clipFeatureToBbox(feature, clipToBbox)
              ),
              edges: edges.flatMap((feature) =>
                clipFeatureToBbox(feature, clipToBbox)
              ),
            }))
          : Promise.resolve(null),
      ]);
    const { road } = optbvAndRoad;
    const optbvFeatures = optbvFromMap ?? optbvAndRoad.optbvFeatures;
    const ofmLandcoverFeatures = ofmAreas.landcover;
    const ofmParkFeatures = ofmAreas.park;

    const { contours, indexContours, formlines } =
      splitContourTilesForOmap(contourTiles);
    const paved = roadPreview?.paved ?? road?.features ?? [];
    const edges =
      roadPreview?.edges ??
      (road?.artifacts["input-rd-edg"] as FeatureCollection | undefined)
        ?.features ?? [];

    const featuresByKind: FeaturesByKind = {};
    let totalFeatures = 0;
    const add = (
      kind:
        | "contours"
        | "index-contours"
        | "formlines"
        | "paved-area"
        | "road-edges",
      features: Feature[]
    ) => {
      if (features.length === 0) return;
      featuresByKind[kind] = features;
      totalFeatures += features.length;
    };
    add("paved-area", paved);
    add("road-edges", edges);
    add("contours", contours);
    add("index-contours", indexContours);
    add("formlines", formlines);

    if (
      totalFeatures === 0 &&
      optbvFeatures.length === 0 &&
      ofmLandcoverFeatures.length === 0
    ) {
      return {
        ok: false,
        message: "保存できるベース地図データがありません",
      };
    }

    return {
      ok: true,
      featuresByKind,
      totalFeatures,
      optbvFeatures,
      ofmLandcoverFeatures,
      ofmParkFeatures,
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : "出力範囲のデータを取得できませんでした",
    };
  }
}
