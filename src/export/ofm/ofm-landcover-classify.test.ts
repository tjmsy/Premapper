import { describe, expect, it } from "vitest";
import type { MapSpecificationId } from "../../map-specification";
import { omsSymbolId } from "../omap/oms-symbols";
import {
  classifyOfmLandcoverFeature,
  isOfmParkFeature,
  OFM_LANDCOVER_CATEGORIES,
  OFM_LANDCOVER_MATCHES,
  omapSymbolIdsForOfmCategory,
} from "./ofm-landcover-classify";

describe("classifyOfmLandcoverFeature", () => {
  it("classifies landuse pitch and landcover wetland", () => {
    expect(classifyOfmLandcoverFeature("landuse", { class: "pitch" })).toBe(
      "pitch"
    );
    expect(classifyOfmLandcoverFeature("landcover", { class: "wetland" })).toBe(
      "marsh"
    );
  });

  it("classifies orchard and vineyard as orchard", () => {
    expect(
      classifyOfmLandcoverFeature("landcover", { subclass: "orchard" })
    ).toBe("orchard");
    expect(
      classifyOfmLandcoverFeature("landcover", { subclass: "vineyard" })
    ).toBe("orchard");
  });

  it("skips excluded grass subclasses", () => {
    expect(
      classifyOfmLandcoverFeature("landcover", {
        class: "grass",
        subclass: "park",
      })
    ).toBeNull();
    expect(
      classifyOfmLandcoverFeature("landcover", {
        class: "grass",
        subclass: "shrubbery",
      })
    ).toBe("shrubbery");
  });
});

describe("isOfmParkFeature", () => {
  it("collects park, garden and playground without changing landcover classes", () => {
    expect(
      isOfmParkFeature("landcover", { class: "park", subclass: "park" })
    ).toBe(true);
    expect(isOfmParkFeature("landcover", { subclass: "garden" })).toBe(true);
    expect(isOfmParkFeature("landuse", { class: "playground" })).toBe(true);
    expect(isOfmParkFeature("landuse", { class: "garden" })).toBe(true);
    expect(isOfmParkFeature("landcover", { class: "wood" })).toBe(false);
    expect(classifyOfmLandcoverFeature("landcover", { class: "wood" })).toBe(
      "forest"
    );
  });
});

describe("OFM_LANDCOVER_MATCHES", () => {
  it("covers every landcover category", () => {
    expect(OFM_LANDCOVER_MATCHES.map((match) => match.category).sort()).toEqual(
      [...OFM_LANDCOVER_CATEGORIES].sort()
    );
  });
});

describe("omapSymbolIdsForOfmCategory", () => {
  it("returns overlay ids for cultivated land", () => {
    expect(omapSymbolIdsForOfmCategory("cultivated", "issprom")).toEqual([
      93, 94,
    ]);
  });

  it("maps orchard to 413 symbols", () => {
    expect(omapSymbolIdsForOfmCategory("orchard", "issprom")).toEqual([95]);
    expect(omapSymbolIdsForOfmCategory("orchard", "isom")).toEqual([101]);
  });

  it("maps every category to OMS template symbols", () => {
    for (const spec of ["issprom", "isom"] as MapSpecificationId[]) {
      for (const category of OFM_LANDCOVER_CATEGORIES) {
        for (const omapId of omapSymbolIdsForOfmCategory(category, spec)) {
          expect(() => omsSymbolId(spec, omapId)).not.toThrow();
        }
      }
    }
  });
});
