import type { Feature } from "geojson";
import proj4 from "proj4";
import {
  planeRectangularZones,
  WGS84_EPSG,
  type PlaneRectangularEpsg,
} from "../crs";
import type { ExportKind } from "../types";
import type { ProjectedRef } from "./coords";
import { buildGeoreferencingXml } from "./georef";
import {
  omapExportOrientationNote,
  omapGeorefMagneticFromGrivation,
  type OmapExportOrientation,
} from "./orientation";
import type { OptbvOmapFeature } from "./collect-optbv-basemap";
import {
  featureToObjectXml,
  featuresToObjectXml,
  mappedFeaturesToObjectXml,
} from "./objects";
import {
  MAP_SPECIFICATIONS,
  type MapExportFormat,
  type MapSpecificationId,
} from "../../map-specification";
import { omsSymbolTypes } from "./oms-symbols";

const GEOREF_PATTERN = /<georeferencing[\s\S]*?<\/georeferencing>/;
const NOTES_PATTERN = /<notes>[\s\S]*?<\/notes>/;
const OBJECTS_PART_PATTERN =
  /<part name="default layer"><objects count="\d+">[\s\S]*?<\/objects><\/part>/;

export type BuildBasemapOmapOptions = {
  orientation: OmapExportOrientation;
  specification?: MapSpecificationId;
  format?: MapExportFormat;
  /** 平面直角座標（m）の LineString。等高線より下に描画する */
  magneticNorthLines?: Feature[];
};

function escapeXml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function applyMapNotes(templateXml: string, note: string): string {
  return templateXml.replace(
    NOTES_PATTERN,
    `<notes>${escapeXml(note)}</notes>`
  );
}

function projectedRefForCenter(
  lon: number,
  lat: number,
  epsg: PlaneRectangularEpsg
): ProjectedRef {
  ensurePlaneRectangularDefs();
  const [easting, northing] = proj4(`EPSG:${WGS84_EPSG}`, `EPSG:${epsg}`, [
    lon,
    lat,
  ]);
  return { easting, northing };
}

function ensurePlaneRectangularDefs(): void {
  for (const zone of planeRectangularZones) {
    proj4.defs(`EPSG:${zone.epsg}`, zone.proj4);
  }
}

/** @internal for tests */
export function mergeOmapTemplate(
  templateXml: string,
  georefXml: string,
  objectXmlChunks: string[],
  format: MapExportFormat = "omap"
): string {
  const georefReplaced = templateXml.replace(GEOREF_PATTERN, georefXml);
  const count = objectXmlChunks.length;
  const layerName = format === "oms" ? "メインレイヤー" : "default layer";
  const part = `<part name="${layerName}"><objects count="${count}">${objectXmlChunks.join("")}</objects></part>`;
  const objectsPattern =
    format === "oms"
      ? /<part name="メインレイヤー"><objects count="0"\s*\/><\/part>/
      : OBJECTS_PART_PATTERN;
  const objectsReplaced = georefReplaced.replace(objectsPattern, part);
  if (objectsReplaced === georefReplaced) {
    throw new Error("テンプレート内の objects 部分を置換できませんでした");
  }
  if (georefReplaced === templateXml) {
    throw new Error("テンプレート内の georeferencing を置換できませんでした");
  }
  if (format === "oms") {
    // 実際の projected_crs を設定したので、新規地図の暫定位置を取り除く。
    return objectsReplaced
      .replace(/<provisional_georef\b[^>]*\/>/, "")
      .replace(
        /<map_view\b[^>]*>/,
        '<map_view grid="true" position_x="0" position_y="0" zoom="1.0">'
      );
  }
  return objectsReplaced;
}

export type FeaturesByKind = Partial<Record<ExportKind, Feature[]>>;

const OMAP_LAYER_ORDER: ExportKind[] = [
  "paved-area",
  "road-edges",
  "contours",
  "index-contours",
  "formlines",
];

export function buildBasemapOmapXml(
  templateXml: string,
  featuresByKind: FeaturesByKind,
  epsg: PlaneRectangularEpsg,
  center: { lon: number; lat: number },
  options: BuildBasemapOmapOptions,
  optbvFeatures: OptbvOmapFeature[] = []
): string {
  ensurePlaneRectangularDefs();
  const specification = options.specification ?? "issprom";
  const format = options.format ?? "omap";
  const omsSymbolTypeById =
    format === "oms" ? omsSymbolTypes(templateXml, specification) : undefined;
  const config = MAP_SPECIFICATIONS[specification];
  const magnetic = omapGeorefMagneticFromGrivation(
    options.orientation.grivationDeg,
    center.lat,
    center.lon,
    epsg
  );
  const ref: ProjectedRef = {
    ...projectedRefForCenter(center.lon, center.lat, epsg),
    grivationDeg: magnetic.grivationDeg,
    scale: config.scale,
  };
  const georef = buildGeoreferencingXml(
    epsg,
    center,
    ref,
    magnetic,
    config.scale
  );
  const objectXmlChunks: string[] = [];
  if (optbvFeatures.length > 0) {
    objectXmlChunks.push(
      ...mappedFeaturesToObjectXml(
        optbvFeatures,
        ref,
        specification,
        format,
        omsSymbolTypeById
      )
    );
  }
  for (const kind of OMAP_LAYER_ORDER) {
    if (kind === "contours") {
      const northLines = options.magneticNorthLines;
      if (northLines?.length) {
        for (const feature of northLines) {
          objectXmlChunks.push(
            ...featureToObjectXml(
              feature,
              config.magneticNorthSymbolId,
              ref,
              specification,
              format,
              omsSymbolTypeById
            )
          );
        }
      }
    }
    const features = featuresByKind[kind];
    if (!features?.length) continue;
    objectXmlChunks.push(
      ...featuresToObjectXml(
        features,
        kind,
        ref,
        specification,
        format,
        omsSymbolTypeById
      )
    );
  }
  if (objectXmlChunks.length === 0) {
    throw new Error("エクスポートするオブジェクトがありません");
  }
  const notedTemplate = applyMapNotes(
    templateXml,
    omapExportOrientationNote(
      magnetic.grivationDeg,
      options.orientation.noteDetail
    )
  );
  return mergeOmapTemplate(notedTemplate, georef, objectXmlChunks, format);
}
