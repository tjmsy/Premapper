import bboxClip from "@turf/bbox-clip";
import type {
  Feature,
  LineString,
  MultiLineString,
  MultiPolygon,
  Polygon,
} from "geojson";

export type BboxTuple = [
  west: number,
  south: number,
  east: number,
  north: number,
];

export function clipFeatureToBbox(
  feature: Feature,
  bbox: BboxTuple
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
