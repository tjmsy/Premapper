import type { Geometry } from "geojson";

export type Bbox = [number, number, number, number];

export type TileCoord = { z: number; x: number; y: number };

const TILE_BUFFER = 1;

export function lonLatToTile(lon: number, lat: number, z: number): TileCoord {
  const n = 2 ** z;
  const x = Math.floor(((lon + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
  );
  return { z, x, y };
}

export function bboxToTileCoords(bbox: Bbox, z: number): TileCoord[] {
  const [west, south, east, north] = bbox;
  const min = lonLatToTile(west, north, z);
  const max = lonLatToTile(east, south, z);
  const tiles: TileCoord[] = [];
  for (let x = min.x - TILE_BUFFER; x <= max.x + TILE_BUFFER; x++) {
    for (let y = min.y - TILE_BUFFER; y <= max.y + TILE_BUFFER; y++) {
      if (x < 0 || y < 0 || x >= 2 ** z || y >= 2 ** z) continue;
      tiles.push({ z, x, y });
    }
  }
  return tiles;
}

function pointInRing(point: number[], ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]!;
    const b = ring[j]!;
    if (
      a[1]! > point[1] !== b[1]! > point[1] &&
      point[0] <
        ((b[0]! - a[0]!) * (point[1] - a[1]!)) / (b[1]! - a[1]!) + a[0]!
    ) {
      inside = !inside;
    }
  }
  return inside;
}

function pointInPolygon(point: number[], rings: number[][][]): boolean {
  return (
    !!rings[0] &&
    pointInRing(point, rings[0]) &&
    !rings.slice(1).some((ring) => pointInRing(point, ring))
  );
}

function orientation(a: number[], b: number[], c: number[]): number {
  return (b[0]! - a[0]!) * (c[1]! - a[1]!) - (b[1]! - a[1]!) * (c[0]! - a[0]!);
}

function pointOnSegment(
  point: number[],
  start: number[],
  end: number[]
): boolean {
  return (
    orientation(start, end, point) === 0 &&
    point[0]! >= Math.min(start[0]!, end[0]!) &&
    point[0]! <= Math.max(start[0]!, end[0]!) &&
    point[1]! >= Math.min(start[1]!, end[1]!) &&
    point[1]! <= Math.max(start[1]!, end[1]!)
  );
}

function segmentsIntersect(
  a: number[],
  b: number[],
  c: number[],
  d: number[]
): boolean {
  const abC = orientation(a, b, c);
  const abD = orientation(a, b, d);
  const cdA = orientation(c, d, a);
  const cdB = orientation(c, d, b);
  if (abC === 0 && pointOnSegment(c, a, b)) return true;
  if (abD === 0 && pointOnSegment(d, a, b)) return true;
  if (cdA === 0 && pointOnSegment(a, c, d)) return true;
  if (cdB === 0 && pointOnSegment(b, c, d)) return true;
  return abC * abD < 0 && cdA * cdB < 0;
}

function ringIntersectsBbox(ring: number[][], bbox: Bbox): boolean {
  const [west, south, east, north] = bbox;
  const corners = [
    [west, south],
    [east, south],
    [east, north],
    [west, north],
  ];
  for (let i = 0; i < ring.length; i++) {
    const start = ring[i]!;
    const end = ring[(i + 1) % ring.length]!;
    if (
      (start[0]! >= west &&
        start[0]! <= east &&
        start[1]! >= south &&
        start[1]! <= north) ||
      corners.some((corner, index) =>
        segmentsIntersect(start, end, corner, corners[(index + 1) % 4]!)
      )
    ) {
      return true;
    }
  }
  return false;
}

function polygonIntersectsBbox(rings: number[][][], bbox: Bbox): boolean {
  const outer = rings[0];
  if (!outer) return false;
  if (rings.some((ring) => ringIntersectsBbox(ring, bbox))) return true;
  const [west, south, east, north] = bbox;
  return [
    [west, south],
    [east, south],
    [east, north],
    [west, north],
  ].some((corner) => pointInPolygon(corner, rings));
}

export function geometryIntersectsBbox(
  geometry: Geometry,
  bbox: Bbox
): boolean {
  switch (geometry.type) {
    case "Polygon":
      return polygonIntersectsBbox(geometry.coordinates, bbox);
    case "MultiPolygon":
      return geometry.coordinates.some((polygon) =>
        polygonIntersectsBbox(polygon, bbox)
      );
    default:
      return false;
  }
}
