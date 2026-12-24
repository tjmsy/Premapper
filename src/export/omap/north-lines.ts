import proj4 from "proj4";
import type { Feature, LineString } from "geojson";
import { extentCorners, type ExportExtent } from "../../export-extent";
import { WGS84_EPSG, type PlaneRectangularEpsg } from "../crs";
import { MAGNETIC_NORTH_LINE_BOUNDS_BUFFER_RATIO } from "../../magnetic-north-lines";
import { ensureZoneProj4ForEpsg } from "./magnetic";

type PlanePoint = { e: number; n: number };

function projectLngLat(
  lng: number,
  lat: number,
  epsg: PlaneRectangularEpsg
): PlanePoint {
  ensureZoneProj4ForEpsg(epsg);
  const [e, n] = proj4(`EPSG:${WGS84_EPSG}`, `EPSG:${epsg}`, [lng, lat]) as [
    number,
    number,
  ];
  return { e, n };
}

function dot(a: PlanePoint, b: PlanePoint): number {
  return a.e * b.e + a.n * b.n;
}

/**
 * 平面直角上で磁北（格子北から grivation）に平行な磁北線を作る。
 * 出力後の紙面では鉛直になり、OMS のグリッド縦線と揃う。
 */
export function projectedMagneticNorthLinesFromExtent(
  extent: ExportExtent,
  epsg: PlaneRectangularEpsg,
  grivationDeg: number,
  groundSpacingM: number,
  bufferRatio = MAGNETIC_NORTH_LINE_BOUNDS_BUFFER_RATIO
): Feature<LineString>[] {
  if (groundSpacingM <= 0) return [];

  const rad = (grivationDeg * Math.PI) / 180;
  const lineUnit: PlanePoint = { e: Math.sin(rad), n: Math.cos(rad) };
  const spacingUnit: PlanePoint = { e: Math.cos(rad), n: -Math.sin(rad) };

  const corners = Object.values(extentCorners(extent)).map((corner) =>
    projectLngLat(corner.lng, corner.lat, epsg)
  );
  let minE = Infinity;
  let maxE = -Infinity;
  let minN = Infinity;
  let maxN = -Infinity;
  for (const corner of corners) {
    minE = Math.min(minE, corner.e);
    maxE = Math.max(maxE, corner.e);
    minN = Math.min(minN, corner.n);
    maxN = Math.max(maxN, corner.n);
  }
  const padE = (maxE - minE) * bufferRatio;
  const padN = (maxN - minN) * bufferRatio;
  const cover: PlanePoint[] = [
    { e: minE - padE, n: minN - padN },
    { e: maxE + padE, n: minN - padN },
    { e: maxE + padE, n: maxN + padN },
    { e: minE - padE, n: maxN + padN },
  ];

  let alongMin = Infinity;
  let alongMax = -Infinity;
  for (const corner of cover) {
    const along = dot(corner, spacingUnit);
    alongMin = Math.min(alongMin, along);
    alongMax = Math.max(alongMax, along);
  }

  const kMin = Math.floor(alongMin / groundSpacingM) - 1;
  const kMax = Math.ceil(alongMax / groundSpacingM) + 1;
  const extendM = groundSpacingM;
  const features: Feature<LineString>[] = [];

  for (let k = kMin; k <= kMax; k++) {
    const origin: PlanePoint = {
      e: k * groundSpacingM * spacingUnit.e,
      n: k * groundSpacingM * spacingUnit.n,
    };
    let tMin = Infinity;
    let tMax = -Infinity;
    for (const corner of cover) {
      const t = dot(
        { e: corner.e - origin.e, n: corner.n - origin.n },
        lineUnit
      );
      tMin = Math.min(tMin, t);
      tMax = Math.max(tMax, t);
    }
    tMin -= extendM;
    tMax += extendM;
    features.push({
      type: "Feature",
      properties: {},
      geometry: {
        type: "LineString",
        coordinates: [
          [origin.e + tMin * lineUnit.e, origin.n + tMin * lineUnit.n],
          [origin.e + tMax * lineUnit.e, origin.n + tMax * lineUnit.n],
        ],
      },
    });
  }

  return features;
}
