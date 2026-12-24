import { describe, expect, it } from "vitest";
import {
  exportContourZoomLevels,
  splitContourTilesForOmap,
  tileCoordsForBbox,
} from "./contour-tiles";

describe("exportContourZoomLevels", () => {
  it("lists zoom 11 through 18", () => {
    expect(exportContourZoomLevels()).toEqual([11, 12, 13, 14, 15, 16, 17, 18]);
  });
});

describe("splitContourTilesForOmap", () => {
  it("splits index contours by level property", () => {
    const split = splitContourTilesForOmap({
      contours: [
        {
          type: "Feature",
          properties: { level: 0 },
          geometry: { type: "LineString", coordinates: [] },
        },
        {
          type: "Feature",
          properties: { level: 1 },
          geometry: { type: "LineString", coordinates: [] },
        },
      ],
      formlines: [
        {
          type: "Feature",
          properties: {},
          geometry: { type: "LineString", coordinates: [] },
        },
      ],
    });
    expect(split.contours).toHaveLength(1);
    expect(split.indexContours).toHaveLength(1);
    expect(split.formlines).toHaveLength(1);
  });
});

describe("tileCoordsForBbox", () => {
  it("covers a small bbox at zoom 15 with at least one tile", () => {
    const tiles = tileCoordsForBbox(
      {
        west: 138.382,
        south: 35.878,
        east: 138.383,
        north: 35.879,
      },
      15
    );
    expect(tiles.length).toBeGreaterThan(0);
    expect(tiles.every((tile) => tile.z === 15)).toBe(true);
  });
});
