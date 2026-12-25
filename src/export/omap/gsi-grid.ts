import { publicAssetUrl } from "../../public-asset-url";

export const GSI_DECLINATION_GRID_URL = publicAssetUrl(
  "assets/gsi-declination-2020.txt"
);

export type GsiDeclinationGridPoint = {
  lat: number;
  lon: number;
  /** 真北基準・西偏を正（度） */
  westDeg: number;
};

export type GsiDeclinationGrid = {
  points: GsiDeclinationGridPoint[];
  latitudes: number[];
  longitudes: number[];
  lookup: Map<string, number>;
};

function gridKey(lat: number, lon: number): string {
  return `${lat},${lon}`;
}

/** 偏角一覧 txt の 1 行（度・分表記は数値抽出で解釈） */
export function parseGsiDeclinationGridLine(
  line: string
): GsiDeclinationGridPoint | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("gsigeomag")) return null;
  const nums = trimmed.match(/\d+(?:\.\d+)?/g);
  if (!nums || nums.length < 4) return null;
  const lat = Number(nums[0]);
  const lon = Number(nums[1]);
  const deg = Number(nums[2]);
  const min = Number(nums[3]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { lat, lon, westDeg: deg + min / 60 };
}

export function buildGsiDeclinationGrid(text: string): GsiDeclinationGrid {
  const points: GsiDeclinationGridPoint[] = [];
  for (const line of text.split(/\r?\n/)) {
    const point = parseGsiDeclinationGridLine(line);
    if (point) points.push(point);
  }
  if (points.length === 0) {
    throw new Error("偏角一覧から有効な地点を読み込めませんでした");
  }
  const latSet = new Set<number>();
  const lonSet = new Set<number>();
  const lookup = new Map<string, number>();
  for (const p of points) {
    latSet.add(p.lat);
    lonSet.add(p.lon);
    lookup.set(gridKey(p.lat, p.lon), p.westDeg);
  }
  const latitudes = [...latSet].sort((a, b) => a - b);
  const longitudes = [...lonSet].sort((a, b) => a - b);
  return { points, latitudes, longitudes, lookup };
}

function findBracket(sorted: number[], value: number): [number, number] | null {
  if (sorted.length < 2) return null;
  if (value < sorted[0] || value > sorted[sorted.length - 1]) return null;
  let lo = 0;
  let hi = sorted.length - 1;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (sorted[mid] <= value) lo = mid;
    else hi = mid;
  }
  return [sorted[lo], sorted[hi]];
}

function bilinearWestDeg(
  grid: GsiDeclinationGrid,
  lat: number,
  lon: number,
  lat0: number,
  lat1: number,
  lon0: number,
  lon1: number
): number | null {
  const q11 = grid.lookup.get(gridKey(lat0, lon0));
  const q12 = grid.lookup.get(gridKey(lat0, lon1));
  const q21 = grid.lookup.get(gridKey(lat1, lon0));
  const q22 = grid.lookup.get(gridKey(lat1, lon1));
  if (
    q11 === undefined ||
    q12 === undefined ||
    q21 === undefined ||
    q22 === undefined
  ) {
    return null;
  }
  const tLat = lat1 === lat0 ? 0 : (lat - lat0) / (lat1 - lat0);
  const tLon = lon1 === lon0 ? 0 : (lon - lon0) / (lon1 - lon0);
  const top = q11 + (q12 - q11) * tLon;
  const bottom = q21 + (q22 - q21) * tLon;
  return top + (bottom - top) * tLat;
}

function nearestWestDeg(
  grid: GsiDeclinationGrid,
  lat: number,
  lon: number
): number {
  let bestDist = Infinity;
  let west = grid.points[0]!.westDeg;
  for (const p of grid.points) {
    const dist = (p.lat - lat) ** 2 + (p.lon - lon) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      west = p.westDeg;
    }
  }
  return west;
}

/** 一覧グリッドから偏角（西偏を正、度）を双一次内挿 */
export function gsiDeclination2020WestDegFromGrid(
  grid: GsiDeclinationGrid,
  lat: number,
  lon: number
): number {
  const direct = grid.lookup.get(gridKey(lat, lon));
  if (direct !== undefined) return direct;

  const latPair = findBracket(grid.latitudes, lat);
  const lonPair = findBracket(grid.longitudes, lon);
  if (latPair && lonPair) {
    const [lat0, lat1] = latPair;
    const [lon0, lon1] = lonPair;
    const interpolated = bilinearWestDeg(
      grid,
      lat,
      lon,
      lat0,
      lat1,
      lon0,
      lon1
    );
    if (interpolated !== null) return interpolated;
  }

  if (!latPair || !lonPair) {
    throw new Error(
      `偏角一覧の範囲外です（北緯20°–50°、東経120°–154°付近）: ${lat}, ${lon}`
    );
  }
  return nearestWestDeg(grid, lat, lon);
}

const loadPromises = new Map<string, Promise<GsiDeclinationGrid>>();

export function loadGsiDeclinationGrid(
  url: string = GSI_DECLINATION_GRID_URL
): Promise<GsiDeclinationGrid> {
  let loadPromise = loadPromises.get(url);
  if (!loadPromise) {
    loadPromise = (async () => {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(
          `偏角一覧の取得に失敗しました: HTTP ${response.status}`
        );
      }
      return buildGsiDeclinationGrid(await response.text());
    })();
    loadPromises.set(url, loadPromise);
    void loadPromise.catch(() => {
      if (loadPromises.get(url) === loadPromise) loadPromises.delete(url);
    });
  }
  return loadPromise;
}

/** テスト用: 読み込みキャッシュをクリア */
export function resetGsiDeclinationGridCache(): void {
  loadPromises.clear();
}
