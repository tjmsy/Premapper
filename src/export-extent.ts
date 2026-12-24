import type { Map as MaplibreMap } from "maplibre-gl";
import { OMAP_SCALE } from "./export/omap/symbols";

export type LngLat = { lng: number; lat: number };

export type LocalMeters = { x: number; y: number };

/** 出力範囲。回転は Mapper grivation と同じく時計回り正。 */
export type ExportExtent = {
  center: LngLat;
  widthM: number;
  heightM: number;
  rotationDeg: number;
  /**
   * 真北から格子北への収差角（東偏を正、度）。
   * 地理上の向きは rotationDeg + convergenceDeg。
   */
  convergenceDeg?: number;
};

export type ExtentCorners = {
  topLeft: LngLat;
  topRight: LngLat;
  bottomRight: LngLat;
  bottomLeft: LngLat;
};

export type ExtentBbox = {
  west: number;
  south: number;
  east: number;
  north: number;
};

export const A3_SHORT_MM = 297;
export const A3_LONG_MM = 420;
export const A3_SHORT_M = (A3_SHORT_MM * OMAP_SCALE) / 1000;
export const A3_LONG_M = (A3_LONG_MM * OMAP_SCALE) / 1000;
export const MIN_EXTENT_SIDE_M = 40;

export type PaperSizeId = "A5" | "A4" | "A3";
export type PaperOrientation = "portrait" | "landscape";

export const PAPER_SIZES_MM: Record<
  PaperSizeId,
  { short: number; long: number }
> = {
  A5: { short: 148, long: 210 },
  A4: { short: 210, long: 297 },
  A3: { short: 297, long: 420 },
};

export const paperSizeIds = Object.keys(PAPER_SIZES_MM) as PaperSizeId[];

function paperMmToGroundM(mm: number, scale: number): number {
  return (mm * scale) / 1000;
}

export function paperSizeMeters(
  sizeId: PaperSizeId,
  orientation: PaperOrientation,
  scale = OMAP_SCALE
): { widthM: number; heightM: number } {
  const paper = PAPER_SIZES_MM[sizeId];
  const shortM = paperMmToGroundM(paper.short, scale);
  const longM = paperMmToGroundM(paper.long, scale);
  return orientation === "portrait"
    ? { widthM: shortM, heightM: longM }
    : { widthM: longM, heightM: shortM };
}

export function applyPaperSize(
  extent: ExportExtent,
  sizeId: PaperSizeId,
  orientation: PaperOrientation,
  scale = OMAP_SCALE
): ExportExtent {
  return { ...extent, ...paperSizeMeters(sizeId, orientation, scale) };
}

export function extentMatchesPaperSize(
  extent: ExportExtent,
  sizeId: PaperSizeId,
  orientation: PaperOrientation,
  toleranceM = 1,
  scale = OMAP_SCALE
): boolean {
  const size = paperSizeMeters(sizeId, orientation, scale);
  return (
    Math.abs(extent.widthM - size.widthM) <= toleranceM &&
    Math.abs(extent.heightM - size.heightM) <= toleranceM
  );
}

const WGS84_RADIUS_M = 6_378_137;

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function lngLatToLocalMeters(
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

export function localMetersToLngLat(
  point: LocalMeters,
  origin: LngLat
): LngLat {
  const cosLat = Math.cos(degToRad(origin.lat));
  const scale = (WGS84_RADIUS_M * Math.PI) / 180;
  return {
    lng: origin.lng + point.x / (cosLat * scale),
    lat: origin.lat + point.y / scale,
  };
}

export function extentAxes(rotationDeg: number): {
  up: LocalMeters;
  right: LocalMeters;
} {
  const rad = degToRad(rotationDeg);
  return {
    up: { x: Math.sin(rad), y: Math.cos(rad) },
    right: { x: Math.cos(rad), y: -Math.sin(rad) },
  };
}

/** 範囲の回転（grivation）を、真北基準の地理回転へ直す */
export function extentGeographicRotationDeg(extent: ExportExtent): number {
  return extent.rotationDeg + (extent.convergenceDeg ?? 0);
}

export function clampExtentSize(
  widthM: number,
  heightM: number,
  mapScale = OMAP_SCALE
): { widthM: number; heightM: number } {
  let width = Math.max(widthM, MIN_EXTENT_SIDE_M);
  let height = Math.max(heightM, MIN_EXTENT_SIDE_M);
  const long = Math.max(width, height);
  const short = Math.min(width, height);
  const scale = Math.min(
    1,
    paperMmToGroundM(A3_LONG_MM, mapScale) / long,
    paperMmToGroundM(A3_SHORT_MM, mapScale) / short
  );
  width *= scale;
  height *= scale;
  return { widthM: width, heightM: height };
}

export function clampExportExtent(
  extent: ExportExtent,
  scale = OMAP_SCALE
): ExportExtent {
  const size = clampExtentSize(extent.widthM, extent.heightM, scale);
  return { ...extent, ...size };
}

export function extentCorners(extent: ExportExtent): ExtentCorners {
  const { up, right } = extentAxes(extentGeographicRotationDeg(extent));
  const hw = extent.widthM / 2;
  const hh = extent.heightM / 2;
  const origin = extent.center;
  const corner = (sx: number, sy: number): LngLat =>
    localMetersToLngLat(
      {
        x: right.x * hw * sx + up.x * hh * sy,
        y: right.y * hw * sx + up.y * hh * sy,
      },
      origin
    );
  return {
    topLeft: corner(-1, 1),
    topRight: corner(1, 1),
    bottomRight: corner(1, -1),
    bottomLeft: corner(-1, -1),
  };
}

export function extentEdgeMidpoints(extent: ExportExtent): {
  top: LngLat;
  bottom: LngLat;
  left: LngLat;
  right: LngLat;
} {
  const { up, right } = extentAxes(extentGeographicRotationDeg(extent));
  const hw = extent.widthM / 2;
  const hh = extent.heightM / 2;
  const origin = extent.center;
  return {
    top: localMetersToLngLat({ x: up.x * hh, y: up.y * hh }, origin),
    bottom: localMetersToLngLat({ x: -up.x * hh, y: -up.y * hh }, origin),
    left: localMetersToLngLat({ x: -right.x * hw, y: -right.y * hw }, origin),
    right: localMetersToLngLat({ x: right.x * hw, y: right.y * hw }, origin),
  };
}

export function extentBbox(extent: ExportExtent, padRatio = 0): ExtentBbox {
  const corners = Object.values(extentCorners(extent));
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;
  for (const corner of corners) {
    west = Math.min(west, corner.lng);
    east = Math.max(east, corner.lng);
    south = Math.min(south, corner.lat);
    north = Math.max(north, corner.lat);
  }
  const padX = (east - west) * padRatio;
  const padY = (north - south) * padRatio;
  return {
    west: west - padX,
    south: south - padY,
    east: east + padX,
    north: north + padY,
  };
}

export function exportExtentFromMap(
  map: MaplibreMap,
  scale = OMAP_SCALE
): ExportExtent {
  const container = map.getContainer();
  const w = container.clientWidth;
  const h = container.clientHeight;
  const left = map.unproject([0, h / 2]);
  const right = map.unproject([w, h / 2]);
  const top = map.unproject([w / 2, 0]);
  const bottom = map.unproject([w / 2, h]);
  const center = map.getCenter();
  const origin = { lng: center.lng, lat: center.lat };
  const leftM = lngLatToLocalMeters(left.lng, left.lat, origin);
  const rightM = lngLatToLocalMeters(right.lng, right.lat, origin);
  const topM = lngLatToLocalMeters(top.lng, top.lat, origin);
  const bottomM = lngLatToLocalMeters(bottom.lng, bottom.lat, origin);
  return clampExportExtent(
    {
      center: origin,
      widthM: Math.hypot(rightM.x - leftM.x, rightM.y - leftM.y),
      heightM: Math.hypot(bottomM.x - topM.x, bottomM.y - topM.y),
      rotationDeg: 0,
    },
    scale
  );
}

export function moveExtent(
  extent: ExportExtent,
  nextCenter: LngLat
): ExportExtent {
  return { ...extent, center: nextCenter };
}

export function rotateExtent(
  extent: ExportExtent,
  rotationDeg: number
): ExportExtent {
  return { ...extent, rotationDeg };
}

export function resizeExtentFromCorner(
  extent: ExportExtent,
  corner: keyof ExtentCorners,
  pointer: LngLat,
  scale = OMAP_SCALE
): ExportExtent {
  const corners = extentCorners(extent);
  const opposite: Record<keyof ExtentCorners, keyof ExtentCorners> = {
    topLeft: "bottomRight",
    topRight: "bottomLeft",
    bottomRight: "topLeft",
    bottomLeft: "topRight",
  };
  const fixed = corners[opposite[corner]];
  const { up, right } = extentAxes(extentGeographicRotationDeg(extent));
  const delta = lngLatToLocalMeters(pointer.lng, pointer.lat, fixed);
  const widthM = Math.abs(delta.x * right.x + delta.y * right.y);
  const heightM = Math.abs(delta.x * up.x + delta.y * up.y);
  const size = clampExtentSize(widthM, heightM, scale);
  const signX = corner === "topRight" || corner === "bottomRight" ? 1 : -1;
  const signY = corner === "topLeft" || corner === "topRight" ? 1 : -1;
  const center = localMetersToLngLat(
    {
      x:
        right.x * (size.widthM / 2) * signX + up.x * (size.heightM / 2) * signY,
      y:
        right.y * (size.widthM / 2) * signX + up.y * (size.heightM / 2) * signY,
    },
    fixed
  );
  return { ...extent, center, ...size };
}

export function rotationDegFromPointer(
  extent: ExportExtent,
  pointer: LngLat
): number {
  const delta = lngLatToLocalMeters(pointer.lng, pointer.lat, extent.center);
  return (Math.atan2(delta.x, delta.y) * 180) / Math.PI;
}
