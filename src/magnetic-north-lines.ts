import { MAP_SPECIFICATIONS } from "./map-specification";
import type { Feature, FeatureCollection, LineString } from "geojson";
import type { Map as MaplibreMap } from "maplibre-gl";
import {
  extentBbox,
  extentEdgeMidpoints,
  type ExportExtent,
} from "./export-extent";

/** ISSprOM 2019 1:4000 — 磁北線間隔（地上 120 m ≒ 紙面 30 mm） */
export const ISSPROM_4000_NORTH_LINE_GROUND_SPACING_M =
  MAP_SPECIFICATIONS.issprom.magneticNorthLineSpacingM;

export const MAGNETIC_NORTH_LINE_MIN_ZOOM = 12;
export const MAGNETIC_NORTH_LINE_BOUNDS_BUFFER_RATIO = 0.1;

export const MAGNETIC_NORTH_LINE_SOURCE_ID = "magnetic-north-lines";
export const MAGNETIC_NORTH_LINE_LAYER_ID = "magnetic-north-lines";

const WGS84_RADIUS_M = 6_378_137;

export type LngLat = { lng: number; lat: number };

type LocalMeters = { x: number; y: number };

export const EMPTY_MAGNETIC_NORTH_LINES: FeatureCollection<LineString> = {
  type: "FeatureCollection",
  features: [],
};

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function lngLatToLocalMeters(
  lng: number,
  lat: number,
  origin: LngLat
): LocalMeters {
  const cosLat = Math.cos(degToRad(origin.lat));
  const scale = (WGS84_RADIUS_M * Math.PI) / 180;
  return {
    x: (lng - origin.lng) * cosLat * scale,
    y: (lat - origin.lat) * scale,
  };
}

function localMetersToLngLat(point: LocalMeters, origin: LngLat): LngLat {
  const cosLat = Math.cos(degToRad(origin.lat));
  const scale = (WGS84_RADIUS_M * Math.PI) / 180;
  return {
    lng: origin.lng + point.x / (cosLat * scale),
    lat: origin.lat + point.y / scale,
  };
}

function normalizeVector(v: LocalMeters): LocalMeters | null {
  const len = Math.hypot(v.x, v.y);
  if (len < 1e-6) return null;
  return { x: v.x / len, y: v.y / len };
}

function dot(a: LocalMeters, b: LocalMeters): number {
  return a.x * b.x + a.y * b.y;
}

export type MagneticNorthLineBuildInput = {
  top: LngLat;
  bottom: LngLat;
  left: LngLat;
  right: LngLat;
  bounds: { west: number; south: number; east: number; north: number };
  groundSpacingM?: number;
  bufferRatio?: number;
};

/**
 * 画面上の垂線方向（top→bottom）に平行な線を、画面横方向に groundSpacingM 間隔で生成する。
 * 地図の bearing（grivation プレビュー）が top/bottom の地理方向に反映されている前提。
 */
export function buildMagneticNorthLineFeatures(
  input: MagneticNorthLineBuildInput
): FeatureCollection<LineString> {
  const groundSpacingM =
    input.groundSpacingM ?? ISSPROM_4000_NORTH_LINE_GROUND_SPACING_M;
  const bufferRatio =
    input.bufferRatio ?? MAGNETIC_NORTH_LINE_BOUNDS_BUFFER_RATIO;

  if (groundSpacingM <= 0) return EMPTY_MAGNETIC_NORTH_LINES;

  const origin: LngLat = {
    lng: (input.top.lng + input.bottom.lng) / 2,
    lat: (input.top.lat + input.bottom.lat) / 2,
  };

  const topL = lngLatToLocalMeters(input.top.lng, input.top.lat, origin);
  const bottomL = lngLatToLocalMeters(
    input.bottom.lng,
    input.bottom.lat,
    origin
  );
  const leftL = lngLatToLocalMeters(input.left.lng, input.left.lat, origin);
  const rightL = lngLatToLocalMeters(input.right.lng, input.right.lat, origin);

  const lineUnit = normalizeVector({
    x: bottomL.x - topL.x,
    y: bottomL.y - topL.y,
  });
  const spacingUnit = normalizeVector({
    x: rightL.x - leftL.x,
    y: rightL.y - leftL.y,
  });
  if (!lineUnit || !spacingUnit) return EMPTY_MAGNETIC_NORTH_LINES;

  const padX = (input.bounds.east - input.bounds.west) * bufferRatio;
  const padY = (input.bounds.north - input.bounds.south) * bufferRatio;
  const west = input.bounds.west - padX;
  const south = input.bounds.south - padY;
  const east = input.bounds.east + padX;
  const north = input.bounds.north + padY;

  const corners = [
    lngLatToLocalMeters(west, south, origin),
    lngLatToLocalMeters(east, south, origin),
    lngLatToLocalMeters(east, north, origin),
    lngLatToLocalMeters(west, north, origin),
  ];

  let alongMin = Infinity;
  let alongMax = -Infinity;
  for (const corner of corners) {
    const along = dot(corner, spacingUnit);
    alongMin = Math.min(alongMin, along);
    alongMax = Math.max(alongMax, along);
  }

  const kMin = Math.floor(alongMin / groundSpacingM) - 1;
  const kMax = Math.ceil(alongMax / groundSpacingM) + 1;
  const extendM = groundSpacingM;

  const features: Feature<LineString>[] = [];
  for (let k = kMin; k <= kMax; k++) {
    const originOnSpacing: LocalMeters = {
      x: k * groundSpacingM * spacingUnit.x,
      y: k * groundSpacingM * spacingUnit.y,
    };

    let tMin = Infinity;
    let tMax = -Infinity;
    for (const corner of corners) {
      const rel = {
        x: corner.x - originOnSpacing.x,
        y: corner.y - originOnSpacing.y,
      };
      const t = dot(rel, lineUnit);
      tMin = Math.min(tMin, t);
      tMax = Math.max(tMax, t);
    }
    tMin -= extendM;
    tMax += extendM;

    const start = localMetersToLngLat(
      {
        x: originOnSpacing.x + tMin * lineUnit.x,
        y: originOnSpacing.y + tMin * lineUnit.y,
      },
      origin
    );
    const end = localMetersToLngLat(
      {
        x: originOnSpacing.x + tMax * lineUnit.x,
        y: originOnSpacing.y + tMax * lineUnit.y,
      },
      origin
    );
    features.push({
      type: "Feature",
      properties: {},
      geometry: {
        type: "LineString",
        coordinates: [
          [start.lng, start.lat],
          [end.lng, end.lat],
        ],
      },
    });
  }

  return { type: "FeatureCollection", features };
}

/** setData の重複を避けるための表示状態キー（pan / zoom / bearing / サイズ） */
export function magneticNorthLinesViewKey(map: MaplibreMap): string {
  const c = map.getCenter();
  const { clientWidth, clientHeight } = map.getContainer();
  return [
    map.getZoom().toFixed(4),
    map.getBearing().toFixed(4),
    c.lng.toFixed(7),
    c.lat.toFixed(7),
    clientWidth,
    clientHeight,
  ].join("|");
}

export function magneticNorthLinesFromExtent(
  extent: ExportExtent,
  groundSpacingM: number = ISSPROM_4000_NORTH_LINE_GROUND_SPACING_M
): FeatureCollection<LineString> {
  const edges = extentEdgeMidpoints(extent);
  return buildMagneticNorthLineFeatures({
    top: edges.top,
    bottom: edges.bottom,
    left: edges.left,
    right: edges.right,
    bounds: extentBbox(extent),
    groundSpacingM,
  });
}

export function magneticNorthLinesFromMap(
  map: MaplibreMap,
  options?: {
    groundSpacingM?: number;
    bufferRatio?: number;
  }
): FeatureCollection<LineString> {
  const zoom = map.getZoom();
  if (zoom < MAGNETIC_NORTH_LINE_MIN_ZOOM) {
    return EMPTY_MAGNETIC_NORTH_LINES;
  }

  const container = map.getContainer();
  const w = container.clientWidth;
  const h = container.clientHeight;
  if (w <= 0 || h <= 0) return EMPTY_MAGNETIC_NORTH_LINES;

  const top = map.unproject([w / 2, 0]);
  const bottom = map.unproject([w / 2, h]);
  const left = map.unproject([0, h / 2]);
  const right = map.unproject([w, h / 2]);
  const raw = map.getBounds();

  return buildMagneticNorthLineFeatures({
    top,
    bottom,
    left,
    right,
    bounds: {
      west: raw.getWest(),
      south: raw.getSouth(),
      east: raw.getEast(),
      north: raw.getNorth(),
    },
    groundSpacingM: options?.groundSpacingM,
    bufferRatio: options?.bufferRatio,
  });
}
