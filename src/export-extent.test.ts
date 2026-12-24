import { describe, expect, it } from "vitest";
import {
  A3_LONG_M,
  A3_SHORT_M,
  clampExtentSize,
  extentBbox,
  extentCorners,
  extentGeographicRotationDeg,
  resizeExtentFromCorner,
  applyPaperSize,
  extentMatchesPaperSize,
  paperSizeMeters,
  type ExportExtent,
} from "./export-extent";

const base: ExportExtent = {
  center: { lng: 138.4, lat: 35.88 },
  widthM: 800,
  heightM: 600,
  rotationDeg: 0,
};

describe("clampExtentSize", () => {
  it("keeps a size that already fits on A3", () => {
    expect(clampExtentSize(800, 600)).toEqual({ widthM: 800, heightM: 600 });
  });

  it("scales down while keeping aspect when larger than A3", () => {
    const size = clampExtentSize(A3_LONG_M * 2, A3_SHORT_M * 2);
    expect(size.widthM).toBeCloseTo(A3_LONG_M, 6);
    expect(size.heightM).toBeCloseTo(A3_SHORT_M, 6);
  });

  it("allows the long side to exceed the A3 short side", () => {
    const size = clampExtentSize(1600, 1000);
    expect(size).toEqual({ widthM: 1600, heightM: 1000 });
  });
});

describe("extentCorners", () => {
  it("places north at the top when rotation is 0", () => {
    const corners = extentCorners(base);
    expect(corners.topLeft.lat).toBeGreaterThan(corners.bottomLeft.lat);
    expect(corners.topRight.lng).toBeGreaterThan(corners.topLeft.lng);
  });

  it("adds grid convergence to the geographic orientation", () => {
    expect(
      extentGeographicRotationDeg({
        ...base,
        rotationDeg: -7.36,
        convergenceDeg: -0.57,
      })
    ).toBeCloseTo(-7.93, 10);
    const without = extentCorners({ ...base, rotationDeg: -7.36 });
    const withConv = extentCorners({
      ...base,
      rotationDeg: -7.36,
      convergenceDeg: -0.57,
    });
    expect(withConv.topLeft.lng).not.toBeCloseTo(without.topLeft.lng, 7);
  });
});

describe("extentBbox", () => {
  it("covers all corners", () => {
    const extent = { ...base, rotationDeg: 30 };
    const bbox = extentBbox(extent);
    for (const corner of Object.values(extentCorners(extent))) {
      expect(corner.lng).toBeGreaterThanOrEqual(bbox.west);
      expect(corner.lng).toBeLessThanOrEqual(bbox.east);
      expect(corner.lat).toBeGreaterThanOrEqual(bbox.south);
      expect(corner.lat).toBeLessThanOrEqual(bbox.north);
    }
  });
});

describe("paperSizeMeters", () => {
  it("uses portrait short-by-long ground size at 1:4000", () => {
    expect(paperSizeMeters("A4", "portrait")).toEqual({
      widthM: 840,
      heightM: 1188,
    });
  });

  it("swaps sides for landscape", () => {
    expect(paperSizeMeters("A4", "landscape")).toEqual({
      widthM: 1188,
      heightM: 840,
    });
  });
});

describe("applyPaperSize", () => {
  it("keeps center and rotation", () => {
    const next = applyPaperSize({ ...base, rotationDeg: 25 }, "A5", "portrait");
    expect(next.center).toEqual(base.center);
    expect(next.rotationDeg).toBe(25);
    expect(next.widthM).toBe(592);
    expect(next.heightM).toBe(840);
    expect(extentMatchesPaperSize(next, "A5", "portrait")).toBe(true);
  });
});

describe("resizeExtentFromCorner", () => {
  it("keeps the opposite corner fixed", () => {
    const before = extentCorners(base).bottomLeft;
    const next = resizeExtentFromCorner(base, "topRight", {
      lng: base.center.lng + 0.01,
      lat: base.center.lat + 0.01,
    });
    const after = extentCorners(next).bottomLeft;
    expect(after.lng).toBeCloseTo(before.lng, 6);
    expect(after.lat).toBeCloseTo(before.lat, 6);
  });
});
