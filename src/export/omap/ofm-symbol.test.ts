import { describe, expect, it } from "vitest";
import { omsSymbolId } from "./oms-symbols";
import { mapOfmLandcoverForOmap } from "./ofm-symbol";
import { defaultFeatureVisibility } from "../../feature-visibility";

describe("mapOfmLandcoverForOmap", () => {
  it("maps farmland to cultivated symbols (base + pattern overlay)", () => {
    const mapped = mapOfmLandcoverForOmap(
      [
        {
          type: "Feature",
          properties: { subclass: "farmland" },
          geometry: {
            type: "Polygon",
            coordinates: [
              [
                [0, 0],
                [1, 0],
                [1, 1],
                [0, 0],
              ],
            ],
          },
        },
      ],
      "issprom"
    );
    expect(mapped.map((m) => m.symbolId)).toEqual([93, 94]);
    expect(omsSymbolId("issprom", 93)).toBe(91);
  });

  it("maps vineyard to orchard 413 symbols", () => {
    const vineyard = {
      type: "Feature" as const,
      properties: { subclass: "vineyard" },
      geometry: {
        type: "Polygon" as const,
        coordinates: [
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 0],
          ],
        ],
      },
    };
    expect(
      mapOfmLandcoverForOmap([vineyard], "issprom").map((item) => item.symbolId)
    ).toEqual([95]);
    expect(omsSymbolId("issprom", 95)).toBe(92);
    expect(
      mapOfmLandcoverForOmap([vineyard], "isom").map((item) => item.symbolId)
    ).toEqual([101]);
    expect(omsSymbolId("isom", 101)).toBe(114);
  });

  it("maps wood to forest and drops unknown subclasses", () => {
    const mapped = mapOfmLandcoverForOmap(
      [
        {
          type: "Feature",
          properties: { class: "wood" },
          geometry: {
            type: "Polygon",
            coordinates: [
              [
                [0, 0],
                [1, 0],
                [1, 1],
                [0, 0],
              ],
            ],
          },
        },
        {
          type: "Feature",
          properties: { subclass: "park" },
          geometry: {
            type: "Polygon",
            coordinates: [
              [
                [0, 0],
                [1, 0],
                [1, 1],
                [0, 0],
              ],
            ],
          },
        },
      ],
      "isom"
    );
    expect(mapped).toHaveLength(1);
    expect(mapped[0]?.symbolId).toBe(85);
  });

  it("maps pitch and track to paved-area omap ids with matching OMS symbols", () => {
    const polygon = {
      type: "Feature" as const,
      properties: { class: "pitch" },
      geometry: {
        type: "Polygon" as const,
        coordinates: [
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 0],
          ],
        ],
      },
    };
    expect(
      mapOfmLandcoverForOmap(
        [
          {
            ...polygon,
            properties: { _ofmSourceLayer: "landuse", class: "pitch" },
          },
        ],
        "issprom"
      )[0]?.symbolId
    ).toBe(105);
    expect(omsSymbolId("issprom", 105)).toBe(103);
    expect(
      mapOfmLandcoverForOmap(
        [
          {
            ...polygon,
            properties: { _ofmSourceLayer: "landuse", class: "track" },
          },
        ],
        "isom"
      )[0]?.symbolId
    ).toBe(112);
    expect(omsSymbolId("isom", 112)).toBe(125);
  });

  it("drops forest when the forest visibility item is off", () => {
    const visibility = defaultFeatureVisibility();
    visibility.groups.forest = false;
    expect(
      mapOfmLandcoverForOmap(
        [
          {
            type: "Feature",
            properties: { class: "wood" },
            geometry: {
              type: "Polygon",
              coordinates: [
                [
                  [0, 0],
                  [1, 0],
                  [1, 1],
                  [0, 0],
                ],
              ],
            },
          },
        ],
        "issprom",
        visibility
      )
    ).toEqual([]);
  });
});
