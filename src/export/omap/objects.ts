import type { Feature, Geometry, Position } from "geojson";
import {
  type MapExportFormat,
  type MapSpecificationId,
} from "../../map-specification";
import {
  isOmsAreaSymbol,
  omsSymbolId,
  type OmsSymbolKind,
} from "./oms-symbols";
import type { ExportKind } from "../types";
import {
  coordCountFromEncoded,
  encodeAreaPolygonCoords,
  encodeOpenLineCoords,
  encodePointCoord,
  pathStartEndRegular,
  pathStartEndRegularForAreaRings,
  type ProjectedRef,
} from "./coords";
import {
  isAreaExportKind,
  isAreaSymbolId,
  symbolIdByKind,
  isomSymbolIdByKind,
} from "./symbols";

function pathObjectXml(symbolId: number, coordsEncoded: string): string {
  const count = coordCountFromEncoded(coordsEncoded);
  // ISSprOM 雛形の地物は type="1"（Path）。type="2" は Mapper で読込エラーになる。
  return `<object type="1" symbol="${symbolId}"><coords count="${count}">${coordsEncoded}</coords><pattern rotation="0"><coord x="0" y="0"/></pattern></object>`;
}

function pointObjectXml(
  position: Position,
  symbolId: number,
  ref: ProjectedRef
): string | null {
  const encoded = encodePointCoord(position, ref);
  if (!encoded) return null;
  return `<object type="0" symbol="${symbolId}"><coords count="1">${encoded}</coords></object>`;
}

function lineObject(
  positions: Position[],
  symbolId: number,
  closed: boolean,
  ref: ProjectedRef
): string | null {
  const encoded = encodeOpenLineCoords(positions, ref);
  if (!encoded) return null;
  if (!pathStartEndRegular(positions, closed, ref)) return null;
  return pathObjectXml(symbolId, encoded);
}

function areaObjectFromRings(
  rings: Position[][],
  symbolId: number,
  ref: ProjectedRef,
  format: MapExportFormat
): string | null {
  const encoded = encodeAreaPolygonCoords(
    rings,
    ref,
    format === "oms" ? 2 : 18
  );
  if (!encoded) return null;
  if (!pathStartEndRegularForAreaRings(rings, ref)) return null;
  return pathObjectXml(symbolId, encoded);
}

function objectsFromGeometry(
  geometry: Geometry,
  symbolId: number,
  ref: ProjectedRef,
  asArea: boolean,
  format: MapExportFormat
): string[] {
  if (geometry.type === "Point") {
    const xml = pointObjectXml(geometry.coordinates, symbolId, ref);
    return xml ? [xml] : [];
  }
  if (geometry.type === "MultiPoint") {
    return geometry.coordinates.flatMap((coord) => {
      const xml = pointObjectXml(coord, symbolId, ref);
      return xml ? [xml] : [];
    });
  }

  switch (geometry.type) {
    case "LineString": {
      const xml = lineObject(geometry.coordinates, symbolId, false, ref);
      return xml ? [xml] : [];
    }
    case "MultiLineString":
      return geometry.coordinates.flatMap((line) => {
        const xml = lineObject(line, symbolId, false, ref);
        return xml ? [xml] : [];
      });
    case "Polygon":
      if (asArea) {
        const xml = areaObjectFromRings(
          geometry.coordinates,
          symbolId,
          ref,
          format
        );
        return xml ? [xml] : [];
      }
      return geometry.coordinates.flatMap((ring, ringIndex) => {
        if (ringIndex > 0) return [];
        const xml = lineObject(ring, symbolId, false, ref);
        return xml ? [xml] : [];
      });
    case "MultiPolygon":
      if (asArea) {
        return geometry.coordinates.flatMap((polygon) => {
          const xml = areaObjectFromRings(polygon, symbolId, ref, format);
          return xml ? [xml] : [];
        });
      }
      return geometry.coordinates.flatMap((polygon) => {
        const ring = polygon[0];
        if (!ring) return [];
        const xml = lineObject(ring, symbolId, false, ref);
        return xml ? [xml] : [];
      });
    case "GeometryCollection":
      return geometry.geometries.flatMap((child) =>
        objectsFromGeometry(child, symbolId, ref, asArea, format)
      );
    default:
      return [];
  }
}

function resolveOmapObjectEncoding(
  symbolId: number,
  specification: MapSpecificationId,
  format: MapExportFormat,
  omsSymbolTypeById: ReadonlyMap<number, OmsSymbolKind> | undefined,
  omapAreaPredicate: (omapSymbolId: number) => boolean
): { outputSymbolId: number; asArea: boolean } {
  const outputSymbolId =
    format === "oms" ? omsSymbolId(specification, symbolId) : symbolId;
  const asArea =
    format === "oms"
      ? isOmsAreaSymbol(
          requireOmsSymbolTypes(omsSymbolTypeById),
          specification,
          outputSymbolId
        )
      : omapAreaPredicate(symbolId);
  return { outputSymbolId, asArea };
}

export function featureToObjectXml(
  feature: Feature,
  symbolId: number,
  ref: ProjectedRef,
  specification: MapSpecificationId = "issprom",
  format: MapExportFormat = "omap",
  omsSymbolTypeById?: ReadonlyMap<number, OmsSymbolKind>
): string[] {
  if (!feature.geometry) return [];
  const { outputSymbolId, asArea } = resolveOmapObjectEncoding(
    symbolId,
    specification,
    format,
    omsSymbolTypeById,
    (id) => isAreaSymbolId(id, specification)
  );
  return objectsFromGeometry(
    feature.geometry,
    outputSymbolId,
    ref,
    asArea,
    format
  );
}

export function featuresToObjectXml(
  features: Feature[],
  kind: ExportKind,
  ref: ProjectedRef,
  specification: MapSpecificationId = "issprom",
  format: MapExportFormat = "omap",
  omsSymbolTypeById?: ReadonlyMap<number, OmsSymbolKind>
): string[] {
  const symbolId =
    specification === "isom" ? isomSymbolIdByKind[kind] : symbolIdByKind[kind];
  if (symbolId === undefined) return [];
  const { outputSymbolId, asArea } = resolveOmapObjectEncoding(
    symbolId,
    specification,
    format,
    omsSymbolTypeById,
    () => isAreaExportKind(kind)
  );
  const result: string[] = [];
  for (const feature of features) {
    if (!feature.geometry) continue;
    result.push(
      ...objectsFromGeometry(
        feature.geometry,
        outputSymbolId,
        ref,
        asArea,
        format
      )
    );
  }
  return result;
}

export function mappedFeaturesToObjectXml(
  mapped: { feature: Feature; symbolId: number }[],
  ref: ProjectedRef,
  specification: MapSpecificationId = "issprom",
  format: MapExportFormat = "omap",
  omsSymbolTypeById?: ReadonlyMap<number, OmsSymbolKind>
): string[] {
  const result: string[] = [];
  for (const { feature, symbolId } of mapped) {
    result.push(
      ...featureToObjectXml(
        feature,
        symbolId,
        ref,
        specification,
        format,
        omsSymbolTypeById
      )
    );
  }
  return result;
}

function requireOmsSymbolTypes(
  symbolTypes: ReadonlyMap<number, OmsSymbolKind> | undefined
): ReadonlyMap<number, OmsSymbolKind> {
  if (!symbolTypes) throw new Error("OMS 記号テンプレートが必要です");
  return symbolTypes;
}
