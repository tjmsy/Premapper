import { afterEach, describe, expect, it, vi } from "vitest";
import {
  lookupMunicipalityCode,
  planeRectangularEpsgForLocation,
  resolvePlaneRectangularEpsg,
} from "./zone";

describe("planeRectangularEpsgForLocation", () => {
  it("uses prefecture areas for mainland points", () => {
    expect(planeRectangularEpsgForLocation(139.76712, 35.68124, "13101")).toBe(
      6677
    );
    expect(planeRectangularEpsgForLocation(138.3822, 35.8782, "19209")).toBe(
      6676
    );
    expect(planeRectangularEpsgForLocation(129.87, 32.75, "42201")).toBe(6669);
    expect(planeRectangularEpsgForLocation(130.4, 33.59, "40130")).toBe(6670);
  });

  it("keeps Izu islands in zone IX", () => {
    expect(planeRectangularEpsgForLocation(139.79, 33.11, "13401")).toBe(6677);
  });

  it("splits Kagoshima zone I by the official island bounds", () => {
    expect(planeRectangularEpsgForLocation(129.85, 31.85, "46215")).toBe(6669);
    expect(planeRectangularEpsgForLocation(129.91, 30.83, "46303")).toBe(6669);
    expect(planeRectangularEpsgForLocation(130.42, 30.81, "46303")).toBe(6670);
    expect(planeRectangularEpsgForLocation(130.997, 30.732, "46213")).toBe(
      6670
    );
    expect(planeRectangularEpsgForLocation(128.42, 27.04, "46535")).toBe(6669);
    expect(planeRectangularEpsgForLocation(130.56, 31.6, "46201")).toBe(6670);
  });

  it("splits Hokkaido by official municipality areas", () => {
    expect(planeRectangularEpsgForLocation(141.35, 43.06, "01101")).toBe(6680);
    expect(planeRectangularEpsgForLocation(140.73, 41.77, "01202")).toBe(6679);
    expect(planeRectangularEpsgForLocation(140.99, 43.19, "01203")).toBe(6679);
    expect(planeRectangularEpsgForLocation(140.86, 42.47, "01233")).toBe(6679);
    expect(planeRectangularEpsgForLocation(140.97, 42.32, "01205")).toBe(6680);
    expect(planeRectangularEpsgForLocation(143.2, 42.92, "01207")).toBe(6681);
    expect(planeRectangularEpsgForLocation(144.27, 44.02, "01211")).toBe(6681);
    expect(planeRectangularEpsgForLocation(143.35, 44.36, "01219")).toBe(6680);
  });

  it("splits Tokyo islands and Okinawa by the official longitude bounds", () => {
    expect(planeRectangularEpsgForLocation(142.19, 27.09, "13421")).toBe(6682);
    expect(planeRectangularEpsgForLocation(136.08, 20.42)).toBe(6686);
    expect(planeRectangularEpsgForLocation(153.98, 24.29, "13421")).toBe(6687);
    expect(planeRectangularEpsgForLocation(127.68, 26.21, "47201")).toBe(6683);
    expect(planeRectangularEpsgForLocation(123.75, 24.34, "47381")).toBe(6684);
    expect(planeRectangularEpsgForLocation(131.23, 25.83, "47357")).toBe(6685);
    expect(planeRectangularEpsgForLocation(127.97, 27.04, "47359")).toBe(6683);
  });

  it("returns null when the official area cannot be determined", () => {
    expect(planeRectangularEpsgForLocation(139.5, 35.0)).toBeNull();
  });
});

describe("lookupMunicipalityCode", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reads muniCd from the GSI reverse geocoder", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ results: { muniCd: "19209" } }),
      })
    );
    await expect(lookupMunicipalityCode(138.3822, 35.8782)).resolves.toBe(
      "19209"
    );
  });

  it("returns null when the reverse geocoder has no municipality", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({}),
      })
    );
    await expect(lookupMunicipalityCode(139.5, 35.0)).resolves.toBeNull();
  });
});

describe("resolvePlaneRectangularEpsg", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("skips the reverse geocoder when geographic rules already decide the zone", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(resolvePlaneRectangularEpsg(136.08, 20.42)).resolves.toBe(
      6686
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("uses the reverse geocoder for mainland prefecture areas", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ results: { muniCd: "19209" } }),
      })
    );
    await expect(resolvePlaneRectangularEpsg(138.3822, 35.8782)).resolves.toBe(
      6676
    );
  });
});
