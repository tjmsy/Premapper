import proj4 from "proj4";
import type { Feature, Geometry, Position } from "geojson";
import { planeRectangularZones, WGS84_EPSG, type ExportEpsg } from "./crs";

let defsRegistered = false;

function registerPlaneRectangularDefs(): void {
  if (defsRegistered) return;
  for (const zone of planeRectangularZones) {
    proj4.defs(`EPSG:${zone.epsg}`, zone.proj4);
  }
  defsRegistered = true;
}

function reprojectPosition(
  position: Position,
  targetEpsg: ExportEpsg
): Position {
  const [easting, northing] = proj4(
    `EPSG:${WGS84_EPSG}`,
    `EPSG:${targetEpsg}`,
    [position[0], position[1]]
  );
  return position.length > 2
    ? [easting, northing, ...position.slice(2)]
    : [easting, northing];
}

function reprojectGeometry(
  geometry: Geometry,
  targetEpsg: ExportEpsg
): Geometry {
  switch (geometry.type) {
    case "Point":
      return {
        ...geometry,
        coordinates: reprojectPosition(geometry.coordinates, targetEpsg),
      };
    case "MultiPoint":
    case "LineString":
      return {
        ...geometry,
        coordinates: geometry.coordinates.map((position) =>
          reprojectPosition(position, targetEpsg)
        ),
      };
    case "MultiLineString":
    case "Polygon":
      return {
        ...geometry,
        coordinates: geometry.coordinates.map((line) =>
          line.map((position) => reprojectPosition(position, targetEpsg))
        ),
      };
    case "MultiPolygon":
      return {
        ...geometry,
        coordinates: geometry.coordinates.map((polygon) =>
          polygon.map((line) =>
            line.map((position) => reprojectPosition(position, targetEpsg))
          )
        ),
      };
    case "GeometryCollection":
      return {
        ...geometry,
        geometries: geometry.geometries.map((child) =>
          reprojectGeometry(child, targetEpsg)
        ),
      };
  }
}

export function reprojectFeatures(
  features: Feature[],
  targetEpsg: ExportEpsg
): Feature[] {
  if (targetEpsg === WGS84_EPSG) return features;

  registerPlaneRectangularDefs();
  return features.map((feature) => ({
    ...feature,
    geometry: feature.geometry
      ? reprojectGeometry(feature.geometry, targetEpsg)
      : feature.geometry,
  }));
}
