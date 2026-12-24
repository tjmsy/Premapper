import { describe, expect, it } from "vitest";
import gridTxt from "../../../public/assets/gsi-declination-2020.txt?raw";
import {
  buildGsiDeclinationGrid,
  gsiDeclination2020WestDegFromGrid,
  parseGsiDeclinationGridLine,
} from "./gsi-grid";
import { gsiDeclination2020WestDeg } from "./magnetic";

describe("parseGsiDeclinationGridLine", () => {
  it("parses lat, lon, and west declination from a data line", () => {
    const point = parseGsiDeclinationGridLine(
      "35.6250  140.5625   7 30  534034"
    );
    expect(point).toEqual({ lat: 35.625, lon: 140.5625, westDeg: 7.5 });
  });
});

describe("gsiDeclination2020WestDegFromGrid", () => {
  const grid = buildGsiDeclinationGrid(gridTxt);

  it("loads thousands of grid nodes from bundled file", () => {
    expect(grid.points.length).toBeGreaterThan(4000);
  });

  it("interpolates near the GSI formula example for Tokyo", () => {
    const west = gsiDeclination2020WestDegFromGrid(grid, 35.68, 139.7);
    const formula = gsiDeclination2020WestDeg(35.68, 139.7);
    expect(west).toBeCloseTo(formula, 0.15);
  });

  it("matches a grid node exactly", () => {
    const point = grid.points[0]!;
    const west = gsiDeclination2020WestDegFromGrid(grid, point.lat, point.lon);
    expect(west).toBeCloseTo(point.westDeg, 6);
  });
});
