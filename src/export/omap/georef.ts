import type { PlaneRectangularEpsg } from "../crs";
import { planeRectangularZoneByEpsg } from "../zone";
import { roundMapperAngleDeg, type OmapMagnetic } from "./magnetic";

type GeorefMagneticAttributes = Pick<
  OmapMagnetic,
  "declinationDeg" | "grivationDeg"
>;
import { OMAP_SCALE } from "./symbols";

function formatMapperAngleAttr(value: number): string {
  return roundMapperAngleDeg(value).toFixed(2);
}

function escapeXml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function buildGeoreferencingXml(
  epsg: PlaneRectangularEpsg,
  center: { lon: number; lat: number },
  refProjected: { easting: number; northing: number },
  magnetic?: GeorefMagneticAttributes,
  scale = OMAP_SCALE
): string {
  const zone = planeRectangularZoneByEpsg(epsg);
  const proj4 = zone?.proj4 ?? "";
  const { easting, northing } = refProjected;
  const magneticAttrs = magnetic
    ? ` declination="${formatMapperAngleAttr(magnetic.declinationDeg)}" grivation="${formatMapperAngleAttr(magnetic.grivationDeg)}"`
    : "";
  return `<georeferencing scale="${scale}" auxiliary_scale_factor="1"${magneticAttrs}>
<ref_point x="0" y="0"/>
<projected_crs id="EPSG">
<spec language="PROJ.4">${escapeXml(proj4)}</spec>
<parameter>${epsg}</parameter>
<ref_point x="${easting}" y="${northing}"/>
</projected_crs>
<geographic_crs id="Geographic coordinates">
<spec language="PROJ.4">+proj=latlong +datum=WGS84</spec>
<ref_point_deg lat="${center.lat}" lon="${center.lon}"/>
</geographic_crs>
</georeferencing>`;
}
