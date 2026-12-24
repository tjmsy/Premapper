import type { Feature, Polygon } from "geojson";
import {
  extentCorners,
  type ExportExtent,
  type LngLat,
} from "../../export-extent";

function closedPolygon(points: LngLat[]): Polygon {
  const ring = points.map((point) => [point.lng, point.lat]);
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first && last && (first[0] !== last[0] || first[1] !== last[1])) {
    ring.push([first[0]!, first[1]!]);
  }
  return { type: "Polygon", coordinates: [ring] };
}

function backgroundFeature(geometry: Polygon): Feature {
  return { type: "Feature", properties: {}, geometry };
}

/** 出力範囲の回転矩形を Background 面にする */
export function backgroundFeatureFromExtent(extent: ExportExtent): Feature {
  const corners = extentCorners(extent);
  return backgroundFeature(
    closedPolygon([
      corners.bottomLeft,
      corners.bottomRight,
      corners.topRight,
      corners.topLeft,
    ])
  );
}

/** 範囲なし保存時の表示範囲矩形を Background 面にする */
export function backgroundFeatureFromBounds(bounds: {
  west: number;
  south: number;
  east: number;
  north: number;
}): Feature {
  return backgroundFeature(
    closedPolygon([
      { lng: bounds.west, lat: bounds.south },
      { lng: bounds.east, lat: bounds.south },
      { lng: bounds.east, lat: bounds.north },
      { lng: bounds.west, lat: bounds.north },
    ])
  );
}
