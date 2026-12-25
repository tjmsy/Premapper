import mlcontour from "maplibre-contour-formlines";

export type DemCatalogId =
  | "gsj-mixed"
  | "gsi-dem1a"
  | "gsi-dem5a"
  | "gsi-dem5b"
  | "gsi-dem5c"
  | "mapterhorn";

export type DemCatalogEntry = {
  id: DemCatalogId;
  label: string;
  attributionLabel: string;
  attributionUrl: string;
  url: string;
  encoding: "terrarium" | "gsi";
  maxzoom: number;
  /** Sparse tilesets (e.g. Mapterhorn) may 404 at high zoom outside coverage. */
  sparse?: boolean;
};

export const DEM_CATALOG: DemCatalogEntry[] = [
  {
    id: "gsj-mixed",
    label: "産総研 シームレス標高（統合DEM）",
    attributionLabel: "産総研シームレス標高タイル 統合DEM",
    attributionUrl: "https://tiles.gsj.jp/tiles/elev2/index.html#h_mixed",
    url: "https://tiles.gsj.jp/tiles/elev2/mixed/{z}/{x}/{y}.webp",
    encoding: "gsi",
    maxzoom: 18,
    sparse: true,
  },
  {
    id: "gsi-dem1a",
    label: "国土地理院 DEM1A（基盤地図情報）",
    attributionLabel:
      "国土地理院 標高タイル（基盤地図情報数値標高モデル DEM1A）",
    attributionUrl: "https://maps.gsi.go.jp/development/ichiran.html#dem",
    url: "https://cyberjapandata.gsi.go.jp/xyz/dem1a_png/{z}/{x}/{y}.png",
    encoding: "gsi",
    maxzoom: 17,
    sparse: true,
  },
  {
    id: "gsi-dem5a",
    label: "国土地理院 DEM5A（基盤地図情報）",
    attributionLabel:
      "国土地理院 標高タイル（基盤地図情報数値標高モデル DEM5A）",
    attributionUrl: "https://maps.gsi.go.jp/development/ichiran.html#dem",
    url: "https://cyberjapandata.gsi.go.jp/xyz/dem5a_png/{z}/{x}/{y}.png",
    encoding: "gsi",
    maxzoom: 15,
    sparse: true,
  },
  {
    id: "gsi-dem5b",
    label: "国土地理院 DEM5B（基盤地図情報）",
    attributionLabel:
      "国土地理院 標高タイル（基盤地図情報数値標高モデル DEM5B）",
    attributionUrl: "https://maps.gsi.go.jp/development/ichiran.html#dem",
    url: "https://cyberjapandata.gsi.go.jp/xyz/dem5b_png/{z}/{x}/{y}.png",
    encoding: "gsi",
    maxzoom: 15,
    sparse: true,
  },
  {
    id: "gsi-dem5c",
    label: "国土地理院 DEM5C（基盤地図情報）",
    attributionLabel:
      "国土地理院 標高タイル（基盤地図情報数値標高モデル DEM5C）",
    attributionUrl: "https://maps.gsi.go.jp/development/ichiran.html#dem",
    url: "https://cyberjapandata.gsi.go.jp/xyz/dem5c_png/{z}/{x}/{y}.png",
    encoding: "gsi",
    maxzoom: 15,
    sparse: true,
  },
  {
    id: "mapterhorn",
    label: "Mapterhorn",
    attributionLabel: "Mapterhorn",
    attributionUrl: "https://mapterhorn.com/attribution/",
    url: "https://tiles.mapterhorn.com/{z}/{x}/{y}.webp",
    encoding: "terrarium",
    maxzoom: 16,
    sparse: true,
  },
];

export const DEFAULT_DEM_CATALOG_ID: DemCatalogId = "gsj-mixed";

const catalogById = new Map(DEM_CATALOG.map((entry) => [entry.id, entry]));

export function demCatalogEntry(id: DemCatalogId): DemCatalogEntry {
  const entry = catalogById.get(id);
  if (!entry) {
    throw new Error(`Unknown DEM catalog id: ${id}`);
  }
  return entry;
}

export function demAttributionHtml(entry: DemCatalogEntry): string {
  return `<a href='${entry.attributionUrl}' target='_blank'>${entry.attributionLabel}</a>`;
}

export type DemSourcesBundle = {
  entry: DemCatalogEntry;
  source: InstanceType<typeof mlcontour.DemSource>;
};

type MaplibreProtocolHost = Pick<typeof import("maplibre-gl"), "addProtocol">;

export function createDemSources(
  maplibregl: MaplibreProtocolHost,
  ids: DemCatalogId[] = DEM_CATALOG.map((entry) => entry.id)
): Map<DemCatalogId, DemSourcesBundle> {
  const bundles = new Map<DemCatalogId, DemSourcesBundle>();
  for (const id of ids) {
    const entry = demCatalogEntry(id);
    const source = new mlcontour.DemSource({
      url: entry.url,
      encoding: entry.encoding,
      maxzoom: entry.maxzoom,
      sparse: entry.sparse ?? false,
      id: `dem-${id}`,
    });
    source.setupMaplibre(maplibregl);
    bundles.set(id, { entry, source });
  }
  return bundles;
}

/** Contour vector source maxzoom: allow modest overzoom past native DEM tiles. */
export function contourSourceMaxZoom(entry: DemCatalogEntry): number {
  return Math.min(18, entry.maxzoom + 2);
}
