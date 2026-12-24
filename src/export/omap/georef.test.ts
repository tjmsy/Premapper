import { describe, expect, it } from "vitest";
import { buildGeoreferencingXml } from "./georef";

describe("buildGeoreferencingXml", () => {
  it("stores the projected CRS as an EPSG code", () => {
    const xml = buildGeoreferencingXml(
      6677,
      { lon: 139.5, lat: 36 },
      { easting: 0, northing: 0 }
    );
    expect(xml).toContain('<projected_crs id="EPSG">');
    expect(xml).toContain("<parameter>6677</parameter>");
  });

  it("uses latlong WGS84 spec accepted by OpenOrienteering Mapper", () => {
    const xml = buildGeoreferencingXml(
      6677,
      { lon: 139.5, lat: 36 },
      { easting: 0, northing: 0 }
    );
    expect(xml).toContain(
      '<spec language="PROJ.4">+proj=latlong +datum=WGS84</spec>'
    );
    expect(xml).not.toContain("longlat");
    const geoMatch = xml.match(
      /<geographic_crs[\s\S]*?<\/geographic_crs>/
    )?.[0];
    expect(geoMatch).not.toContain("+no_defs");
  });

  it("writes declination and grivation when magnetic is given", () => {
    const xml = buildGeoreferencingXml(
      6677,
      { lon: 139.7, lat: 35.68 },
      { easting: 100, northing: 200 },
      { declinationDeg: -7.6083, grivationDeg: -6.5 }
    );
    expect(xml).toContain('declination="-7.61"');
    expect(xml).toContain('grivation="-6.50"');
  });
});
