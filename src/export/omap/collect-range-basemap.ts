import {
  MAP_SPECIFICATIONS,
  type MapSpecificationId,
} from "../../map-specification";
import type { Feature, FeatureCollection } from "geojson";
import { GSI_OPTIMAL_BVMAP_PMTILES } from "optbv-roadpolylgon";
import { runRoadSurfaceWorker } from "../road-surface-worker-client";
import { extentBbox, type ExportExtent } from "../../export-extent";
import {
  collectContourTilesForBbox,
  splitContourTilesForOmap,
  type ContourTileSource,
} from "../contour-tiles";
import type { FeaturesByKind } from "./build";
import { viewBboxesFromClipBbox } from "./collect-optbv-basemap";
import { fetchOfmLandcoverAndParkForBbox } from "../ofm/collect-ofm-landcover";
import { fetchOptbvGeoFeaturesForOmap, OPTBV_FETCH_ZOOM } from "./optbv-layers";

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
  extent: ExportExtent,
  contourSource: ContourTileSource,
  contourOptions: {
    contourInterval: number;
    formlineSteepness: number;
    zoom: number;
  },
  specification: MapSpecificationId = "issprom"
): Promise<RangeBasemapCollectResult> {
  const bbox = extentBbox(extent, 0.05);
  const clipToBbox: [number, number, number, number] = [
    bbox.west,
    bbox.south,
    bbox.east,
    bbox.north,
  ];
  const fetchBoxes = viewBboxesFromClipBbox(clipToBbox);

  try {
    const [contourTiles, road, optbvFeatures, ofmAreas] = await Promise.all([
      collectContourTilesForBbox(contourSource, bbox, contourOptions),
      MAP_SPECIFICATIONS[specification].roadSurface
        ? runRoadSurfaceWorker({
            bbox: fetchBoxes.bbox,
            clipToBbox: [...fetchBoxes.clipToBbox],
            pmtilesUrl: GSI_OPTIMAL_BVMAP_PMTILES,
            zoom: OPTBV_FETCH_ZOOM,
            includeArtifacts: false,
            includeInputEdges: true,
          })
        : Promise.resolve(null),
      fetchOptbvGeoFeaturesForOmap(fetchBoxes),
      fetchOfmLandcoverAndParkForBbox({
        bbox: fetchBoxes.bbox,
        clipToBbox: fetchBoxes.clipToBbox,
      }),
    ]);
    const ofmLandcoverFeatures = ofmAreas.landcover;
    const ofmParkFeatures = ofmAreas.park;

    const { contours, indexContours, formlines } =
      splitContourTilesForOmap(contourTiles);
    const paved = road?.features ?? [];
    const edges =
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
