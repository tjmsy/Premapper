import proj4 from "proj4";
import type { PlaneRectangularEpsg } from "../crs";
import { planeRectangularZones, WGS84_EPSG } from "../crs";
import {
  DEFAULT_MAGNETIC_DECLINATION_SOURCE,
  type MagneticDeclinationOptions,
  type MagneticDeclinationSourceId,
} from "./declination-source";
import { gsiDeclination2020WestDegFromGrid } from "./gsi-grid";
import { wmmDeclinationEastDeg } from "./wmm";

/** 国土地理院 磁気図 2020.0 年値の偏角（真北基準・西偏を正、度） */
export function gsiDeclination2020WestDeg(lat: number, lon: number): number {
  const dPhi = lat - 37;
  const dLambda = lon - 138;
  const dArcmin =
    8 * 60 +
    15.822 +
    18.462 * dPhi -
    7.726 * dLambda +
    0.007 * dPhi ** 2 -
    0.007 * dPhi * dLambda -
    0.655 * dLambda ** 2;
  return dArcmin / 60;
}

/** 横メルカトル格子の収差角（真北→格子北、東偏を正、度） */
export function transverseMercatorConvergenceDeg(
  latDeg: number,
  lonDeg: number,
  centralMeridianDeg: number
): number {
  const lat = (latDeg * Math.PI) / 180;
  const dLon = ((lonDeg - centralMeridianDeg) * Math.PI) / 180;
  return (Math.atan(Math.tan(dLon) * Math.sin(lat)) * 180) / Math.PI;
}

/**
 * OpenOrienteering Mapper `Georeferencing::updateGridCompensation()` と同系の収差角。
 * 参照点付近の楕円体基線を投影 CRS に写して求める（東偏を正、度）。
 */
export function mapperGridConvergenceDeg(
  latDeg: number,
  lonDeg: number,
  projectedProj4: string
): number {
  const delta = 1000;
  const localSterea = `MAPPER_LOCAL_STEREA`;
  const wgs84 = `EPSG:${WGS84_EPSG}`;
  const projectedKey = `MAPPER_PROJECTED_CRS`;
  proj4.defs(
    localSterea,
    `+proj=sterea +lat_0=${latDeg} +lon_0=${lonDeg} +ellps=WGS84 +units=m`
  );
  proj4.defs(projectedKey, projectedProj4);

  const geographicOffsetToProjected = (localX: number, localY: number) => {
    const [lon, lat] = proj4(localSterea, wgs84, [localX, localY]) as [
      number,
      number,
    ];
    return proj4(wgs84, projectedKey, [lon, lat]) as [number, number];
  };

  const east = geographicOffsetToProjected(delta / 2, 0);
  const north = geographicOffsetToProjected(0, delta / 2);
  const west = geographicOffsetToProjected(-delta / 2, 0);
  const south = geographicOffsetToProjected(0, -delta / 2);

  const dNorthingDy = (north[1] - south[1]) / delta;
  const dEastingDy = (north[0] - south[0]) / delta;
  const dNorthingDx = (east[1] - west[1]) / delta;
  const dEastingDx = (east[0] - west[0]) / delta;
  const determinant = dEastingDx * dNorthingDy - dNorthingDx * dEastingDy;
  if (determinant < 1e-11) {
    return 0;
  }

  return (
    (Math.atan2(dNorthingDx - dEastingDy, dEastingDx + dNorthingDy) * 180) /
    Math.PI
  );
}

export function ensureZoneProj4ForEpsg(epsg: PlaneRectangularEpsg): string {
  const zone = planeRectangularZones.find((z) => z.epsg === epsg);
  if (!zone) {
    throw new Error(`Unknown plane rectangular EPSG: ${epsg}`);
  }
  const key = `EPSG:${epsg}`;
  if (!proj4.defs(key)) {
    proj4.defs(key, zone.proj4);
  }
  return zone.proj4;
}

export function centralMeridianDeg(epsg: PlaneRectangularEpsg): number {
  const zone = planeRectangularZones.find((z) => z.epsg === epsg);
  if (!zone) {
    throw new Error(`Unknown plane rectangular EPSG: ${epsg}`);
  }
  const match = /\+lon_0=([0-9.]+)/.exec(zone.proj4);
  if (!match) {
    throw new Error(`No +lon_0 in proj4 for EPSG:${epsg}`);
  }
  return Number(match[1]);
}

/** Mapper `Georeferencing::roundDeclination()`（小数第 2 位） */
export function roundMapperAngleDeg(deg: number): number {
  return Math.floor(deg * 100 + 0.5) / 100;
}

export type OmapMagnetic = {
  /** Mapper: 東偏を正（度） */
  declinationDeg: number;
  /** Mapper: declination − convergence（度） */
  grivationDeg: number;
  source: MagneticDeclinationSourceId;
};

/** Mapper 向け偏角（東偏を正、度） */
export function mapperDeclinationEastDeg(
  lat: number,
  lon: number,
  options: MagneticDeclinationOptions = {}
): number {
  const source = options.source ?? DEFAULT_MAGNETIC_DECLINATION_SOURCE;
  switch (source) {
    case "gsi-2020":
      return -gsiDeclination2020WestDeg(lat, lon);
    case "gsi-grid": {
      const grid = options.gsiGrid;
      if (!grid) {
        throw new Error(
          "gsi-grid を使うには偏角一覧グリッドを読み込む必要があります"
        );
      }
      return -gsiDeclination2020WestDegFromGrid(grid, lat, lon);
    }
    case "wmm":
      return wmmDeclinationEastDeg(lat, lon, options.at ?? new Date());
    default: {
      const _exhaustive: never = source;
      return _exhaustive;
    }
  }
}

/** 表示中心と系から OpenOrienteering Mapper 用の declination / grivation を求める */
export function computeOmapMagnetic(
  lat: number,
  lon: number,
  epsg: PlaneRectangularEpsg,
  options: MagneticDeclinationOptions = {}
): OmapMagnetic {
  const source = options.source ?? DEFAULT_MAGNETIC_DECLINATION_SOURCE;
  const declinationRaw = mapperDeclinationEastDeg(lat, lon, {
    ...options,
    source,
  });
  const projectedProj4 = ensureZoneProj4ForEpsg(epsg);
  const convergenceDeg = mapperGridConvergenceDeg(lat, lon, projectedProj4);
  const grivationDeg = roundMapperAngleDeg(declinationRaw - convergenceDeg);
  const declinationDeg = roundMapperAngleDeg(grivationDeg + convergenceDeg);
  return { declinationDeg, grivationDeg, source };
}
