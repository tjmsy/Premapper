import type { PlaneRectangularEpsg } from "../crs";
import {
  mapperGridConvergenceDeg,
  roundMapperAngleDeg,
  ensureZoneProj4ForEpsg,
} from "./magnetic";

export type OmapExportOrientation = {
  /** 表示中の地図回転＝Mapper grivation（度、時計回り正） */
  grivationDeg: number;
  /** `<notes>` に追記する説明（任意） */
  noteDetail?: string;
};

export type OmapGeorefMagnetic = {
  declinationDeg: number;
  grivationDeg: number;
};

export function omapGeorefMagneticFromGrivation(
  grivationDeg: number,
  lat: number,
  lon: number,
  epsg: PlaneRectangularEpsg
): OmapGeorefMagnetic {
  const grivationRounded = roundMapperAngleDeg(grivationDeg);
  const convergenceDeg = mapperGridConvergenceDeg(
    lat,
    lon,
    ensureZoneProj4ForEpsg(epsg)
  );
  return {
    grivationDeg: grivationRounded,
    declinationDeg: roundMapperAngleDeg(grivationRounded + convergenceDeg),
  };
}

export function omapExportOrientationNote(
  grivationDeg: number,
  detail?: string
): string {
  const base = `地図回転（Mapper grivation）: ${roundMapperAngleDeg(grivationDeg)}°。`;
  return detail?.trim()
    ? `${base}${detail.trim()}`
    : `${base}表示中の角度で出力。`;
}
