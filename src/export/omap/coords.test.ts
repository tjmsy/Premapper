import { describe, expect, it } from "vitest";
import {
  dedupePositions,
  encodeAreaPolygonCoords,
  encodeClosedRingCoords,
  encodeOpenLineCoords,
  projectedToNative,
} from "./coords";

describe("projectedToNative", () => {
  const ref = { easting: 100, northing: 200 };

  it("maps the reference point to origin", () => {
    expect(projectedToNative(100, 200, ref)).toEqual([0, 0]);
  });

  it("scales easting offset at 1:4000 (1 m → 0.25 mm → 250 native)", () => {
    expect(projectedToNative(101, 200, ref)).toEqual([250, 0]);
  });

  it("negates northing for map Y", () => {
    expect(projectedToNative(100, 201, ref)).toEqual([0, -250]);
  });

  it("rotates grid offset by +grivation before scaling", () => {
    const grivRef = { ...ref, grivationDeg: 90 };
    expect(projectedToNative(101, 200, grivRef)).toEqual([0, -250]);
  });
});

describe("dedupePositions", () => {
  const ref = { easting: 0, northing: 0 };

  it("removes consecutive vertices that collapse to the same native point", () => {
    const deduped = dedupePositions(
      [
        [0, 0],
        [0, 0],
        [1, 0],
      ],
      ref
    );
    expect(deduped).toHaveLength(2);
  });
});

describe("encodeOpenLineCoords", () => {
  it("joins vertices with semicolons", () => {
    const encoded = encodeOpenLineCoords(
      [
        [0, 0],
        [1, 0],
      ],
      { easting: 0, northing: 0 }
    );
    expect(encoded).toBe("0 0;250 0;");
  });

  it("returns empty for a single vertex", () => {
    expect(encodeOpenLineCoords([[0, 0]], { easting: 0, northing: 0 })).toBe(
      ""
    );
  });
});

describe("encodeAreaPolygonCoords", () => {
  it("encodes a hole as a second part with ClosePoint on the last ring", () => {
    const ref = { easting: 0, northing: 0 };
    const encoded = encodeAreaPolygonCoords(
      [
        [
          [0, 0],
          [4, 0],
          [4, 4],
          [0, 4],
          [0, 0],
        ],
        [
          [1, 1],
          [3, 1],
          [3, 3],
          [1, 3],
          [1, 1],
        ],
      ],
      ref
    );
    expect(encoded).toMatch(/0 0 18;/);
    expect(encoded).toMatch(/250 -250 2;$/);
  });
});

describe("encodeClosedRingCoords", () => {
  it("marks only the last vertex of a closed ring", () => {
    const encoded = encodeClosedRingCoords(
      [
        [0, 0],
        [1, 0],
        [0, 1],
        [0, 0],
      ],
      { easting: 0, northing: 0 }
    );
    expect(encoded).toMatch(/^0 0;/);
    expect(encoded).not.toMatch(/^0 0 1;/);
    expect(encoded).toMatch(/0 0 18;$/);
    expect(encoded).not.toMatch(/0 -250000 18;/);
  });
});
