import { VectorTile } from "@mapbox/vector-tile";
import type { Feature } from "geojson";
import { PbfReader } from "pbf";
import type { ExtentBbox } from "../export-extent";
import { dedupeFeatures } from "./dedupe-features";

export const DEFAULT_EXPORT_CONTOUR_ZOOM = 15;
export const MIN_EXPORT_CONTOUR_ZOOM = 11;
export const MAX_EXPORT_CONTOUR_ZOOM = 18;
const CONTOUR_TILE_FETCH_CONCURRENCY = 6;

export function exportContourZoomLevels(): number[] {
  const levels: number[] = [];
  for (let z = MIN_EXPORT_CONTOUR_ZOOM; z <= MAX_EXPORT_CONTOUR_ZOOM; z++) {
    levels.push(z);
  }
  return levels;
}

function isIndexContour(feature: Feature): boolean {
  return Number(feature.properties?.level) >= 1;
}

export type CollectedContourTiles = {
  contours: Feature[];
  formlines: Feature[];
};

export function splitContourTilesForOmap(contourTiles: CollectedContourTiles): {
  contours: Feature[];
  indexContours: Feature[];
  formlines: Feature[];
} {
  const contours = contourTiles.contours.filter(
    (feature) => !isIndexContour(feature)
  );
  const indexContours = contourTiles.contours.filter(isIndexContour);
  return {
    contours,
    indexContours,
    formlines: contourTiles.formlines,
  };
}

export type ContourTileSource = {
  manager: {
    fetchContourTile: (
      z: number,
      x: number,
      y: number,
      options: {
        levels: number[];
        formlines?: boolean;
        formlineSteepness?: number;
      },
      abortController: AbortController
    ) => Promise<{ arrayBuffer: ArrayBuffer }>;
  };
};

export type ContourTileCoord = { z: number; x: number; y: number };

function lngToTileX(lng: number, zoom: number): number {
  return Math.floor(((lng + 180) / 360) * 2 ** zoom);
}

function latToTileY(lat: number, zoom: number): number {
  const rad = (lat * Math.PI) / 180;
  return Math.floor(
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) *
      2 ** zoom
  );
}

export function tileCoordsForBbox(
  bbox: ExtentBbox,
  zoom: number
): ContourTileCoord[] {
  const max = 2 ** zoom - 1;
  const xMin = Math.max(0, Math.min(max, lngToTileX(bbox.west, zoom)));
  const xMax = Math.max(0, Math.min(max, lngToTileX(bbox.east, zoom)));
  const yMin = Math.max(0, Math.min(max, latToTileY(bbox.north, zoom)));
  const yMax = Math.max(0, Math.min(max, latToTileY(bbox.south, zoom)));
  const tiles: ContourTileCoord[] = [];
  for (let x = Math.min(xMin, xMax); x <= Math.max(xMin, xMax); x++) {
    for (let y = Math.min(yMin, yMax); y <= Math.max(yMin, yMax); y++) {
      tiles.push({ z: zoom, x, y });
    }
  }
  return tiles;
}

function featuresFromLayer(
  tile: VectorTile,
  layerName: string,
  coord: ContourTileCoord
): Feature[] {
  const layer = tile.layers[layerName];
  if (!layer) return [];
  const features: Feature[] = [];
  for (let i = 0; i < layer.length; i++) {
    features.push(layer.feature(i).toGeoJSON(coord.x, coord.y, coord.z));
  }
  return features;
}

export async function collectContourTilesForBbox(
  source: ContourTileSource,
  bbox: ExtentBbox,
  options: {
    contourInterval: number;
    formlineSteepness: number;
    zoom?: number;
  }
): Promise<CollectedContourTiles> {
  const zoom = options.zoom ?? DEFAULT_EXPORT_CONTOUR_ZOOM;
  const tiles = tileCoordsForBbox(bbox, zoom);
  const abort = new AbortController();
  const tileResults: CollectedContourTiles[] = new Array(tiles.length);
  let nextTileIndex = 0;

  const fetchNextTile = async (): Promise<void> => {
    while (true) {
      const index = nextTileIndex++;
      const coord = tiles[index];
      if (!coord) return;

      const tile = await source.manager.fetchContourTile(
        coord.z,
        coord.x,
        coord.y,
        {
          levels: [options.contourInterval, options.contourInterval * 5],
          formlines: options.contourInterval !== 10,
          formlineSteepness: options.formlineSteepness,
        },
        abort
      );
      if (tile.arrayBuffer.byteLength === 0) {
        tileResults[index] = { contours: [], formlines: [] };
        continue;
      }
      const decoded = new VectorTile(new PbfReader(tile.arrayBuffer));
      tileResults[index] = {
        contours: featuresFromLayer(decoded, "contours", coord),
        formlines: featuresFromLayer(decoded, "formlines", coord),
      };
    }
  };

  try {
    await Promise.all(
      Array.from(
        { length: Math.min(CONTOUR_TILE_FETCH_CONCURRENCY, tiles.length) },
        fetchNextTile
      )
    );
  } catch (error) {
    abort.abort();
    throw error;
  }

  const contours: Feature[] = [];
  const formlines: Feature[] = [];
  for (const result of tileResults) {
    contours.push(...result!.contours);
    formlines.push(...result!.formlines);
  }
  return {
    contours: dedupeFeatures(contours),
    formlines: dedupeFeatures(formlines),
  };
}
