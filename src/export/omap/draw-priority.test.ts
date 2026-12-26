import { describe, expect, it } from "vitest";
import { omapSymbolDrawRank } from "./draw-priority";

describe("omapSymbolDrawRank", () => {
  it("draws ISOM vegetation areas before paved areas", () => {
    expect(omapSymbolDrawRank(79, "isom")).toBeLessThan(
      omapSymbolDrawRank(112, "isom")
    );
  });

  it("draws background and park behind other ISSprOM areas", () => {
    expect(omapSymbolDrawRank(185, "issprom")).toBeLessThan(
      omapSymbolDrawRank(186, "issprom")
    );
    expect(omapSymbolDrawRank(186, "issprom")).toBeLessThan(
      omapSymbolDrawRank(81, "issprom")
    );
  });

  it("draws background and park behind other ISOM areas", () => {
    expect(omapSymbolDrawRank(194, "isom")).toBeLessThan(
      omapSymbolDrawRank(195, "isom")
    );
    expect(omapSymbolDrawRank(195, "isom")).toBeLessThan(
      omapSymbolDrawRank(85, "isom")
    );
  });

  it("draws highway symbols above ordinary roads and paved areas", () => {
    expect(omapSymbolDrawRank(196, "isom")).toBeLessThan(
      omapSymbolDrawRank(197, "isom")
    );
    expect(omapSymbolDrawRank(105, "issprom")).toBeLessThan(
      omapSymbolDrawRank(191, "issprom")
    );
    expect(omapSymbolDrawRank(108, "issprom")).toBeLessThan(
      omapSymbolDrawRank(191, "issprom")
    );
  });

  it("does not treat ISOM-only ids as high priority on ISSprOM", () => {
    expect(omapSymbolDrawRank(79, "issprom")).toBe(
      omapSymbolDrawRank(999, "issprom")
    );
    expect(omapSymbolDrawRank(75, "issprom")).toBeLessThan(
      omapSymbolDrawRank(999, "issprom")
    );
  });
});
