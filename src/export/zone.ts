import { planeRectangularZones, type PlaneRectangularEpsg } from "./crs";

const GSI_REVERSE_GEOCODER =
  "https://mreversegeocoder.gsi.go.jp/reverse-geocoder/LonLatToAddress";

const prefectureEpsg: Record<string, PlaneRectangularEpsg> = {
  "02": 6678,
  "03": 6678,
  "04": 6678,
  "05": 6678,
  "06": 6678,
  "07": 6677,
  "08": 6677,
  "09": 6677,
  "10": 6677,
  "11": 6677,
  "12": 6677,
  "13": 6677,
  "14": 6677,
  "15": 6676,
  "16": 6675,
  "17": 6675,
  "18": 6674,
  "19": 6676,
  "20": 6676,
  "21": 6675,
  "22": 6676,
  "23": 6675,
  "24": 6674,
  "25": 6674,
  "26": 6674,
  "27": 6674,
  "28": 6673,
  "29": 6674,
  "30": 6674,
  "31": 6673,
  "32": 6671,
  "33": 6673,
  "34": 6671,
  "35": 6671,
  "36": 6672,
  "37": 6672,
  "38": 6672,
  "39": 6672,
  "40": 6670,
  "41": 6670,
  "42": 6669,
  "43": 6670,
  "44": 6670,
  "45": 6670,
  "46": 6670,
};

const hokkaidoXi = new Set([
  "01202",
  "01203",
  "01233",
  "01236",
  "01331",
  "01332",
  "01333",
  "01334",
  "01337",
  "01343",
  "01345",
  "01346",
  "01347",
  "01361",
  "01362",
  "01363",
  "01364",
  "01367",
  "01370",
  "01371",
  "01391",
  "01392",
  "01393",
  "01394",
  "01395",
  "01396",
  "01397",
  "01398",
  "01399",
  "01400",
  "01401",
  "01402",
  "01403",
  "01404",
  "01405",
  "01406",
  "01407",
  "01408",
  "01409",
  "01571",
  "01575",
  "01584",
]);

const hokkaidoXiii = new Set([
  "01206",
  "01207",
  "01208",
  "01211",
  "01223",
  "01543",
  "01544",
  "01545",
  "01546",
  "01547",
  "01549",
  "01550",
  "01552",
  "01564",
  "01631",
  "01632",
  "01633",
  "01634",
  "01635",
  "01636",
  "01637",
  "01638",
  "01639",
  "01641",
  "01642",
  "01643",
  "01644",
  "01645",
  "01646",
  "01647",
  "01648",
  "01649",
  "01661",
  "01662",
  "01663",
  "01664",
  "01665",
  "01667",
  "01668",
  "01691",
  "01692",
  "01693",
  "01694",
  "01695",
  "01696",
  "01697",
  "01698",
  "01699",
  "01700",
]);

function normalizeMuniCd(muniCd: string): string {
  return muniCd.padStart(5, "0");
}

function tokyoIslandEpsg(
  lon: number,
  lat: number
): PlaneRectangularEpsg | null {
  if (lat >= 28) return null;
  if (lon > 143) return 6687;
  if (lon >= 140.5) return 6682;
  if (lon >= 132) return 6686;
  return null;
}

function isKagoshimaZoneI(lon: number, lat: number): boolean {
  if (lat < 27 || lat > 32 || lon < 128.3) return false;
  const east = lat <= 28.7 ? 130 + 13 / 60 : 130;
  return lon <= east;
}

function okinawaEpsg(lon: number): PlaneRectangularEpsg {
  if (lon < 126) return 6684;
  if (lon > 130) return 6685;
  return 6683;
}

function hokkaidoEpsg(muniCd: string): PlaneRectangularEpsg {
  if (hokkaidoXi.has(muniCd)) return 6679;
  if (hokkaidoXiii.has(muniCd)) return 6681;
  return 6680;
}

export function planeRectangularEpsgForLocation(
  lon: number,
  lat: number,
  muniCd?: string | null
): PlaneRectangularEpsg | null {
  const tokyoIsland = tokyoIslandEpsg(lon, lat);
  if (tokyoIsland) return tokyoIsland;
  if (isKagoshimaZoneI(lon, lat)) return 6669;

  const code = muniCd ? normalizeMuniCd(muniCd) : null;
  const prefecture = code?.slice(0, 2) ?? null;

  if (prefecture === "47") return okinawaEpsg(lon);
  if (!prefecture && lat < 28.2 && lon >= 122 && lon < 132) {
    return okinawaEpsg(lon);
  }
  if (!code || !prefecture) return null;
  if (prefecture === "01") return hokkaidoEpsg(code);
  return prefectureEpsg[prefecture] ?? null;
}

export function planeRectangularZoneByEpsg(epsg: PlaneRectangularEpsg) {
  return planeRectangularZones.find((zone) => zone.epsg === epsg);
}

export async function lookupMunicipalityCode(
  lon: number,
  lat: number,
  signal?: AbortSignal
): Promise<string | null> {
  const url = `${GSI_REVERSE_GEOCODER}?lat=${lat}&lon=${lon}`;
  try {
    const response = await fetch(url, { signal });
    if (!response.ok) return null;
    const body = (await response.json()) as {
      results?: { muniCd?: string };
    };
    const muniCd = body.results?.muniCd;
    return muniCd ? normalizeMuniCd(muniCd) : null;
  } catch (error) {
    if (signal?.aborted) throw error;
    return null;
  }
}

export async function resolvePlaneRectangularEpsg(
  lon: number,
  lat: number,
  signal?: AbortSignal
): Promise<PlaneRectangularEpsg | null> {
  const geographic = planeRectangularEpsgForLocation(lon, lat);
  if (geographic) return geographic;
  const muniCd = await lookupMunicipalityCode(lon, lat, signal);
  return planeRectangularEpsgForLocation(lon, lat, muniCd);
}
