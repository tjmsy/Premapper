import { VectorTile } from "@mapbox/vector-tile";
import type { Feature } from "geojson";
import type { Map } from "maplibre-gl";
import { PbfReader } from "pbf";
import { dedupeFeatures } from "../dedupe-features";
import { collectSourceFeatures } from "../collect";
import { clipFeatureToBbox } from "../clip-feature-to-bbox";
import { OPENFREEMAP_VECTOR_SOURCE_ID } from "./landcover-constants";
import {
  classifyOfmLandcoverFeature,
  isOfmParkFeature,
  type OfmLandcoverSourceLayer,
} from "./ofm-landcover-classify";
import {
  type Bbox,
  bboxToTileCoords,
  geometryIntersectsBbox,
} from "./tile-grid";

/** OpenFreeMap landcover の格納ズーム（それより上は overzoom） */
export const OFM_LANDCOVER_FETCH_ZOOM = 14;
const OFM_TILE_FETCH_CONCURRENCY = 6;

const OPENFREEMAP_TILEJSON_URL = "https://tiles.openfreemap.org/planet";

let cachedTileTemplate: string | undefined;

async function openFreeMapTileTemplate(): Promise<string> {
  if (cachedTileTemplate) return cachedTileTemplate;
  const response = await fetch(OPENFREEMAP_TILEJSON_URL);
  if (!response.ok) {
    throw new Error(
      `OpenFreeMap TileJSON の取得に失敗しました (${response.status})`
    );
  }
  const json = (await response.json()) as { tiles?: string[] };
  const template = json.tiles?.[0];
  if (!template) {
    throw new Error("OpenFreeMap TileJSON に tiles URL がありません");
  }
  cachedTileTemplate = template;
  return template;
}

function withSourceLayer(
  feature: Feature,
  sourceLayer: OfmLandcoverSourceLayer
): Feature {
  return {
    ...feature,
    properties: {
      ...(feature.properties ?? {}),
      _ofmSourceLayer: sourceLayer,
    },
  };
}

function polygonParts(
  feature: Feature,
  sourceLayer: OfmLandcoverSourceLayer
): Feature[] {
  const geometry = feature.geometry;
  if (!geometry) return [];
  const base = withSourceLayer(feature, sourceLayer);
  if (geometry.type === "Polygon") {
    return [base];
  }
  if (geometry.type === "MultiPolygon") {
    return geometry.coordinates.map((polygon, partIndex) => ({
      type: "Feature" as const,
      properties: { ...base.properties, _multiPartIndex: partIndex },
      geometry: { type: "Polygon" as const, coordinates: polygon },
    }));
  }
  return [];
}

function sourceLayerOfPart(feature: Feature): OfmLandcoverSourceLayer {
  return feature.properties?._ofmSourceLayer === "landuse"
    ? "landuse"
    : "landcover";
}

function classifiedPolygonParts(
  feature: Feature,
  sourceLayer: OfmLandcoverSourceLayer
): Feature[] {
  return polygonParts(feature, sourceLayer).filter(
    (part) =>
      classifyOfmLandcoverFeature(
        sourceLayer,
        part.properties as Record<string, unknown>
      ) != null
  );
}

function parkPolygonParts(
  feature: Feature,
  sourceLayer: OfmLandcoverSourceLayer
): Feature[] {
  return polygonParts(feature, sourceLayer).filter((part) =>
    isOfmParkFeature(sourceLayer, part.properties as Record<string, unknown>)
  );
}

function collectFromMapLayer(
  map: Map,
  sourceLayer: OfmLandcoverSourceLayer,
  partsOf: (feature: Feature, sourceLayer: OfmLandcoverSourceLayer) => Feature[]
): Feature[] {
  if (!map.getSource(OPENFREEMAP_VECTOR_SOURCE_ID)) return [];
  const features = collectSourceFeatures(
    map,
    OPENFREEMAP_VECTOR_SOURCE_ID,
    sourceLayer
  );
  return features.flatMap((feature) => partsOf(feature, sourceLayer));
}

export function collectOfmLandcoverFromMap(map: Map): Feature[] {
  return [
    ...collectFromMapLayer(map, "landcover", classifiedPolygonParts),
    ...collectFromMapLayer(map, "landuse", classifiedPolygonParts),
  ];
}

export function collectOfmParkFromMap(map: Map): Feature[] {
  return [
    ...collectFromMapLayer(map, "landcover", parkPolygonParts),
    ...collectFromMapLayer(map, "landuse", parkPolygonParts),
  ];
}

export function collectOfmLandcoverAndParkFromMap(map: Map): {
  landcover: Feature[];
  park: Feature[];
} {
  const landcover: Feature[] = [];
  const park: Feature[] = [];
  if (!map.getSource(OPENFREEMAP_VECTOR_SOURCE_ID)) {
    return { landcover, park };
  }

  for (const sourceLayer of ["landcover", "landuse"] as const) {
    const features = collectSourceFeatures(
      map,
      OPENFREEMAP_VECTOR_SOURCE_ID,
      sourceLayer
    );
    for (const feature of features) {
      landcover.push(...classifiedPolygonParts(feature, sourceLayer));
      park.push(...parkPolygonParts(feature, sourceLayer));
    }
  }
  return { landcover, park };
}

async function fetchTilePolygonParts(
  template: string,
  tile: { z: number; x: number; y: number },
  signal: AbortSignal
): Promise<Feature[]> {
  const url = template
    .replace("{z}", String(tile.z))
    .replace("{x}", String(tile.x))
    .replace("{y}", String(tile.y));
  const response = await fetch(url, { signal });
  if (response.status === 404) return [];
  if (!response.ok) {
    throw new Error(
      `OpenFreeMap タイルの取得に失敗しました (${response.status})`
    );
  }
  const data = await response.arrayBuffer();
  const vectorTile = new VectorTile(new PbfReader(data));
  const features: Feature[] = [];
  for (const sourceLayer of ["landcover", "landuse"] as const) {
    const layer = vectorTile.layers[sourceLayer];
    if (!layer) continue;
    for (let i = 0; i < layer.length; i++) {
      const geojson = layer
        .feature(i)
        .toGeoJSON(tile.x, tile.y, tile.z) as Feature;
      features.push(...polygonParts(geojson, sourceLayer));
    }
  }
  return features;
}

async function fetchPolygonPartsForBbox(options: {
  bbox: Bbox;
  clipToBbox: Bbox;
  zoom?: number;
}): Promise<Feature[]> {
  const zoom = options.zoom ?? OFM_LANDCOVER_FETCH_ZOOM;
  const template = await openFreeMapTileTemplate();
  const tiles = bboxToTileCoords(options.bbox, zoom);
  const tileFeatures: Feature[][] = new Array(tiles.length);
  const abort = new AbortController();
  let nextTileIndex = 0;

  const fetchNextTile = async (): Promise<void> => {
    while (true) {
      const index = nextTileIndex++;
      const tile = tiles[index];
      if (!tile) return;
      tileFeatures[index] = await fetchTilePolygonParts(
        template,
        tile,
        abort.signal
      );
    }
  };

  try {
    await Promise.all(
      Array.from(
        { length: Math.min(OFM_TILE_FETCH_CONCURRENCY, tiles.length) },
        fetchNextTile
      )
    );
  } catch (error) {
    abort.abort();
    throw error;
  }
  const merged = tileFeatures.flat();

  return dedupeFeatures(merged)
    .filter(
      (feature) =>
        feature.geometry?.type === "Polygon" &&
        geometryIntersectsBbox(feature.geometry, options.clipToBbox)
    )
    .flatMap((feature) => clipFeatureToBbox(feature, options.clipToBbox));
}

export async function fetchOfmLandcoverForBbox(options: {
  bbox: Bbox;
  clipToBbox: Bbox;
  zoom?: number;
}): Promise<Feature[]> {
  const parts = await fetchPolygonPartsForBbox(options);
  return parts.filter(
    (feature) =>
      classifyOfmLandcoverFeature(
        sourceLayerOfPart(feature),
        feature.properties as Record<string, unknown>
      ) != null
  );
}

export async function fetchOfmParkForBbox(options: {
  bbox: Bbox;
  clipToBbox: Bbox;
  zoom?: number;
}): Promise<Feature[]> {
  const parts = await fetchPolygonPartsForBbox(options);
  return parts.filter((feature) =>
    isOfmParkFeature(
      sourceLayerOfPart(feature),
      feature.properties as Record<string, unknown>
    )
  );
}

export async function fetchOfmLandcoverAndParkForBbox(options: {
  bbox: Bbox;
  clipToBbox: Bbox;
  zoom?: number;
}): Promise<{ landcover: Feature[]; park: Feature[] }> {
  const parts = await fetchPolygonPartsForBbox(options);
  return {
    landcover: parts.filter(
      (feature) =>
        classifyOfmLandcoverFeature(
          sourceLayerOfPart(feature),
          feature.properties as Record<string, unknown>
        ) != null
    ),
    park: parts.filter((feature) =>
      isOfmParkFeature(
        sourceLayerOfPart(feature),
        feature.properties as Record<string, unknown>
      )
    ),
  };
}
