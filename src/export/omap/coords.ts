import type { Position } from "geojson";
import { OMAP_SCALE } from "./symbols";

export type ProjectedRef = {
  easting: number;
  northing: number;
  /** Mapper georeferencing の grivation（度）。省略時は格子北＝紙面北 */
  grivationDeg?: number;
  scale?: number;
};

/** Mapper と同じ: 投影 m → 紙面 mm は Δ×1000/scale、native は mm×1000 */
export function projectedToNative(
  easting: number,
  northing: number,
  ref: ProjectedRef,
  scale: number = ref.scale ?? OMAP_SCALE
): [number, number] {
  let deltaE = easting - ref.easting;
  let deltaN = northing - ref.northing;
  const grivation = ref.grivationDeg ?? 0;
  if (grivation !== 0) {
    const rad = (grivation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const rotatedE = cos * deltaE - sin * deltaN;
    const rotatedN = sin * deltaE + cos * deltaN;
    deltaE = rotatedE;
    deltaN = rotatedN;
  }
  const nativeX = Math.round((deltaE * 1_000_000) / scale);
  const nativeY = Math.round((-deltaN * 1_000_000) / scale);
  return [nativeX, nativeY === 0 ? 0 : nativeY];
}

/** `MapCoord::isRegular()` と同じ上限（2 × printable import bound） */
const NATIVE_REGULAR_ABS = 100_000_000;

export function isNativeCoordRegular(x: number, y: number): boolean {
  return (
    x > -NATIVE_REGULAR_ABS &&
    x < NATIVE_REGULAR_ABS &&
    y > -NATIVE_REGULAR_ABS &&
    y < NATIVE_REGULAR_ABS
  );
}

function formatCoord(x: number, y: number, flags?: number): string {
  return flags === undefined ? `${x} ${y}` : `${x} ${y} ${flags}`;
}

function dropDuplicateClosingRing(positions: Position[]): Position[] {
  if (positions.length < 2) return positions;
  const first = positions[0];
  const last = positions[positions.length - 1];
  if (first[0] === last[0] && first[1] === last[1]) {
    return positions.slice(0, -1);
  }
  return positions;
}

/** 投影後に同じ native 点に潰れる連続頂点を除く */
export function dedupePositions(
  positions: Position[],
  ref: ProjectedRef
): Position[] {
  const result: Position[] = [];
  let lastNative: [number, number] | null = null;
  for (const position of positions) {
    const [e, n] = position;
    const native = projectedToNative(e, n, ref);
    if (
      lastNative &&
      native[0] === lastNative[0] &&
      native[1] === lastNative[1]
    ) {
      continue;
    }
    result.push(position);
    lastNative = native;
  }
  return result;
}

export function pathStartEndRegular(
  positions: Position[],
  closed: boolean,
  ref: ProjectedRef
): boolean {
  const vertices = closed
    ? dedupePositions(dropDuplicateClosingRing(positions), ref)
    : dedupePositions(positions, ref);
  const minLen = closed ? 3 : 2;
  if (vertices.length < minLen) return false;
  const indices = closed ? [0] : [0, vertices.length - 1];
  for (const i of indices) {
    const [x, y] = projectedToNative(vertices[i][0], vertices[i][1], ref);
    if (!isNativeCoordRegular(x, y)) return false;
  }
  return true;
}

export function encodeOpenLineCoords(
  positions: Position[],
  ref: ProjectedRef
): string {
  const vertices = dedupePositions(positions, ref);
  if (vertices.length < 2) return "";
  const parts = vertices.map(([e, n]) => {
    const [x, y] = projectedToNative(e, n, ref);
    return `${formatCoord(x, y)};`;
  });
  return parts.join("");
}

/** Point 記号（object type="0"）用の 1 頂点エンコード */
export function encodePointCoord(
  position: Position,
  ref: ProjectedRef
): string {
  const [e, n] = position;
  const [x, y] = projectedToNative(e, n, ref);
  if (!isNativeCoordRegular(x, y)) return "";
  return `${formatCoord(x, y)};`;
}

export function encodeClosedRingCoords(
  positions: Position[],
  ref: ProjectedRef
): string {
  return encodeAreaPolygonCoords([positions], ref);
}

/** area_symbol 用: 外環＋穴を 1 地物の複数 PathPart に（穴は HolePoint で区切る） */
export function encodeAreaPolygonCoords(
  rings: Position[][],
  ref: ProjectedRef,
  singleRingCloseFlags = 18
): string {
  const parts = rings
    .map((ring) => dedupePositions(dropDuplicateClosingRing(ring), ref))
    .filter((ring) => ring.length >= 3);
  if (parts.length === 0) return "";

  const segments: string[] = [];
  for (let partIndex = 0; partIndex < parts.length; partIndex++) {
    const ring = parts[partIndex]!;
    const isLastPart = partIndex === parts.length - 1;
    const closeFlags =
      parts.length === 1 ? singleRingCloseFlags : isLastPart ? 2 : 18;

    for (const [e, n] of ring) {
      const [x, y] = projectedToNative(e, n, ref);
      segments.push(`${formatCoord(x, y)};`);
    }
    const [closeX, closeY] = projectedToNative(ring[0][0], ring[0][1], ref);
    segments.push(`${formatCoord(closeX, closeY, closeFlags)};`);
  }
  return segments.join("");
}

export function pathStartEndRegularForAreaRings(
  rings: Position[][],
  ref: ProjectedRef
): boolean {
  const parts = rings
    .map((ring) => dedupePositions(dropDuplicateClosingRing(ring), ref))
    .filter((ring) => ring.length >= 3);
  if (parts.length === 0) return false;
  const first = parts[0]![0]!;
  const last = parts[parts.length - 1]![0]!;
  for (const [e, n] of [first, last]) {
    const [x, y] = projectedToNative(e, n, ref);
    if (!isNativeCoordRegular(x, y)) return false;
  }
  return true;
}

export function coordCountFromEncoded(encoded: string): number {
  if (!encoded) return 0;
  return encoded.split(";").filter((segment) => segment.trim().length > 0)
    .length;
}
