import type { Feature, FeatureCollection } from "geojson";
import type { Map } from "maplibre-gl";
import { GSI_OPTIMAL_BVMAP_PMTILES } from "optbv-roadpolylgon";
import {
  MAP_SPECIFICATIONS,
  type MapSpecificationId,
} from "../../map-specification";
import {
  extentBbox,
  type ExtentBbox,
  type ExportExtent,
} from "../../export-extent";
import {
  collectContourTilesForBbox,
  splitContourTilesForOmap,
  type ContourTileSource,
} from "../contour-tiles";
import { fetchOfmLandcoverAndParkForBbox } from "../ofm/collect-ofm-landcover";
import {
  runRangeBasemapWorker,
  type RangeBasemapWorkerResult,
} from "../road-surface-worker-client";
import { viewBboxesFromClipBbox } from "./collect-optbv-basemap";
import { OPTBV_FETCH_ZOOM, OPTBV_OMAP_LAYER_NAMES } from "./optbv-layers";
import {
  collectCachedOfm,
  collectCachedOptbv,
  collectCachedRoadPreview,
  roadPreviewCoversBbox,
} from "./collect-cached-range-features";
import type { FeaturesByKind } from "./build";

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
  const bboxTuple: [number, number, number, number] = [
    bbox.west,
    bbox.south,
    bbox.east,
    bbox.north,
  ];
  const fetchBoxes = viewBboxesFromClipBbox(bboxTuple);
  const optbvFromMap = collectCachedOptbv(map, bbox);
  const ofmFromMap = collectCachedOfm(map, bbox);
  const roadSurfaceEnabled = MAP_SPECIFICATIONS[specification].roadSurface;
  const useRoadPreview =
    roadSurfaceEnabled &&
    roadPreviewCoversBbox(bbox, roadPreviewCoverage);
  const roadPreviewPromise = useRoadPreview
    ? collectCachedRoadPreview(map, bbox)
    : Promise.resolve(null);

  try {
    const [contourTiles, optbvAndRoad, ofmAreas, roadPreview] =
      await Promise.all([
        collectContourTilesForBbox(contourSource, bbox, contourOptions),
        collectBasemapWithWorker(
          fetchBoxes,
          optbvFromMap,
          roadSurfaceEnabled && !useRoadPreview
        ),
        ofmFromMap ??
          fetchOfmLandcoverAndParkForBbox({
            bbox: fetchBoxes.bbox,
            clipToBbox: fetchBoxes.clipToBbox,
          }),
        roadPreviewPromise,
      ]);
    const optbvFeatures = optbvFromMap ?? optbvAndRoad.optbvFeatures;
    const { contours, indexContours, formlines } =
      splitContourTilesForOmap(contourTiles);
    const paved = roadPreview?.paved ?? optbvAndRoad.road?.features ?? [];
    const edges =
      roadPreview?.edges ??
      (optbvAndRoad.road?.artifacts["input-rd-edg"] as
        | FeatureCollection
        | undefined)?.features ?? [];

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
      ofmAreas.landcover.length === 0 &&
      ofmAreas.park.length === 0
    ) {
      return {
        ok: false,
        message: "出力できるベース地図データがありません",
      };
    }

    return {
      ok: true,
      featuresByKind,
      totalFeatures,
      optbvFeatures,
      ofmLandcoverFeatures: ofmAreas.landcover,
      ofmParkFeatures: ofmAreas.park,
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

async function collectBasemapWithWorker(
  fetchBoxes: ReturnType<typeof viewBboxesFromClipBbox>,
  optbvFromMap: Feature[] | null,
  fetchRoad: boolean
): Promise<RangeBasemapWorkerResult> {
  const optbvOptions = optbvFromMap
    ? undefined
    : {
        bbox: fetchBoxes.bbox,
        clipToBbox: fetchBoxes.clipToBbox,
        pmtilesUrl: GSI_OPTIMAL_BVMAP_PMTILES,
        zoom: OPTBV_FETCH_ZOOM,
        layers: [...OPTBV_OMAP_LAYER_NAMES],
      };
  const roadOptions = fetchRoad
    ? {
        bbox: fetchBoxes.bbox,
        clipToBbox: fetchBoxes.clipToBbox,
        pmtilesUrl: GSI_OPTIMAL_BVMAP_PMTILES,
        zoom: OPTBV_FETCH_ZOOM,
        includeArtifacts: false,
        includeInputEdges: true,
      }
    : undefined;
  if (!optbvOptions && !roadOptions) return { optbvFeatures: [] };
  return runRangeBasemapWorker(optbvOptions, roadOptions);
}
