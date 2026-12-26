import "./style.css";
import {
  MAP_SPECIFICATIONS,
  type MapExportFormat,
  type MapSpecificationId,
} from "./map-specification";
import "maplibre-gl/dist/maplibre-gl.css";
import * as maplibregl from "maplibre-gl";
import { setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import {
  GSI_OPTIMAL_BVMAP_PMTILES,
  type RoadSurfaceOptions,
  type RoadSurfaceResult,
} from "optbv-roadpolylgon";
import {
  cachedTileReader,
  pmtilesTileReader,
  registerMvtUnderzoomProtocol,
} from "ml-mvt-underzoom";
import { Protocol, PMTiles } from "pmtiles";
import { planeRectangularLabel, type PlaneRectangularEpsg } from "./export/crs";
import { downloadBlob } from "./export/download";
import { reprojectFeatures } from "./export/reproject";
import { runRoadSurfaceWorker } from "./export/road-surface-worker-client";
import type { Feature } from "geojson";
import { collectBasemapFeatures } from "./export/omap/collect-basemap";
import { collectRangeBasemap } from "./export/omap/collect-range-basemap";
import {
  fetchOmapContourFeaturesByKind,
  replaceContourFeaturesInBasemap,
} from "./export/omap/fetch-omap-contours";
import type { FeaturesByKind } from "./export/omap/build";
import {
  collectOfmLandcoverFromMap,
  collectOfmParkFromMap,
} from "./export/ofm/collect-ofm-landcover";
import {
  collectOptbvBasemapFeaturesFromMap,
  MIN_OMAP_OPTBV_ZOOM,
  OPTBV_BASEMAP_SOURCE_ID,
  OPTBV_BLDA_UNDERZOOM_SOURCE_ID,
  viewBboxesFromMapBounds,
} from "./export/omap/collect-optbv-basemap";
import { mergeBasemapOmapFeatures } from "./export/omap/basemap-omap-features";
import {
  backgroundFeatureFromBounds,
  backgroundFeatureFromExtent,
} from "./export/omap/background-extent";
import {
  fetchMapTemplateXml,
  templateUrlForFormat,
} from "./export/omap/fetch-template";
import { omsSymbolCatalogFromTemplate } from "./export/omap/oms-symbols";
import { OPTBV_FETCH_ZOOM } from "./export/omap/optbv-layers";
import { omapBlob } from "./export/omap/blob";
import { omsBlob } from "./export/omap/oms-blob";
import { buildBasemapOmapXml } from "./export/omap/build";
import {
  DEFAULT_MAP_MAGNETIC_DECLINATION_SOURCE,
  magneticDeclinationSourceNote,
  type MagneticDeclinationOptions,
  type MagneticDeclinationSourceId,
} from "./export/omap/declination-source";
import { loadGsiDeclinationGrid } from "./export/omap/gsi-grid";
import {
  computeOmapMagnetic,
  ensureZoneProj4ForEpsg,
  mapperGridConvergenceDeg,
  roundMapperAngleDeg,
} from "./export/omap/magnetic";
import { projectedMagneticNorthLinesFromExtent } from "./export/omap/north-lines";
import { formatMapRotationDeg, parseMapRotationDeg } from "./map-rotation";
import {
  MAGNETIC_NORTH_LINE_LAYER_ID,
  MAGNETIC_NORTH_LINE_SOURCE_ID,
  EMPTY_MAGNETIC_NORTH_LINES,
  magneticNorthLinesFromExtent,
} from "./magnetic-north-lines";
import {
  applyPaperSize,
  clampExportExtent,
  exportExtentFromMap,
  extentBbox,
  extentMatchesPaperSize,
  paperSizeIds,
  rotateExtent,
  type ExportExtent,
  type ExtentBbox,
  type LngLat,
  type PaperOrientation,
  type PaperSizeId,
} from "./export-extent";
import {
  createMapToolsPanel,
  updateFeatureVisibilityOmsLabels,
} from "./map-tools-panel";
import {
  applyFeatureVisibility,
  defaultFeatureVisibility,
  filterBasemapFeaturesByKind,
  isFeatureVisibilityConditionId,
  isFeatureVisibilityId,
  type FeatureVisibilityState,
} from "./feature-visibility";
import { ExportExtentOverlay } from "./export-extent-overlay";
import {
  planeRectangularZoneByEpsg,
  resolvePlaneRectangularEpsg,
} from "./export/zone";
import {
  addOfmLandcoverPreviewLayers,
  applyOfmLandcoverPreviewSpecification,
} from "./map-style/ofm-landcover-preview";
import {
  addHighwayCrossImage,
  addIsspromBasemapLayers,
  applyBasemapSpecification,
  highwayPreviewLayers,
  isomRoadLayers,
  CONTOUR_INSERT_BEFORE_LAYER_ID,
  CONTOUR_LINE_LAYER_ID,
  contourLineLayer,
  FORM_LINE_LAYER_ID,
  formLineLayer,
  INDEX_CONTOUR_LINE_LAYER_ID,
  indexContourLineLayer,
  OPTBV_BLDA_UNDERZOOM_PROTOCOL,
  optbvBldAUnderzoomVectorSource,
  optbvVectorSource,
} from "./map-style/issprom-preview";
import {
  contourSourceMaxZoom,
  createDemSources,
  DEFAULT_DEM_CATALOG_ID,
  demAttributionHtml,
  type DemCatalogId,
} from "./dem-sources";
import {
  magneticDeclinationAttributionLink,
  optimalBvmapAttributionHtml,
} from "./map-attributions";

setWorkerUrl(workerUrl);

const optimalBvmapPmtiles = new PMTiles(GSI_OPTIMAL_BVMAP_PMTILES);
maplibregl.addProtocol("pmtiles", new Protocol().tile);

registerMvtUnderzoomProtocol(maplibregl, {
  protocol: OPTBV_BLDA_UNDERZOOM_PROTOCOL,
  sourceZoom: OPTBV_FETCH_ZOOM,
  readTile: cachedTileReader(pmtilesTileReader(optimalBvmapPmtiles)),
  sourceLayers: ["BldA"],
  dissolveSeams: true,
  dissolveSeamsLayers: ["BldA"],
});

const app = document.querySelector<HTMLDivElement>("#app")!;
app.innerHTML = `
  <main class="map-shell">
    <div id="map" aria-label="地図"></div>
  </main>
`;
const mapShell = document.querySelector<HTMLElement>(".map-shell")!;
const panel = createMapToolsPanel();
app.prepend(panel.root);

const demSources = createDemSources(maplibregl);
let activeDemCatalogId: DemCatalogId = DEFAULT_DEM_CATALOG_ID;
let activeDem = demSources.get(activeDemCatalogId)!;

function setActiveDemCatalog(id: DemCatalogId): void {
  const bundle = demSources.get(id);
  if (!bundle) return;
  activeDemCatalogId = id;
  activeDem = bundle;
}

const map = new maplibregl.Map({
  container: "map",
  style: "https://tiles.openfreemap.org/styles/positron",
  center: [139.61992, 36.74819],
  zoom: 15,
  minZoom: 5,
  maxZoom: 18,
  maxPitch: 0,
  maxBounds: [
    [122, 20],
    [154.2, 46],
  ],
  hash: true,
  attributionControl: { compact: false },
});
map.setBearing(0);

map.addControl(
  new maplibregl.NavigationControl({ showCompass: true }),
  "top-right"
);
map.dragRotate.disable();
map.touchZoomRotate.disableRotation();
map.addControl(new maplibregl.ScaleControl({ unit: "metric" }));

const generationMessage = panel.generationMessage;
const generationStatus = panel.generationStatus;
const exportSaveHint = panel.exportSaveHint;
const MIN_ROAD_GENERATION_ZOOM = MIN_OMAP_OPTBV_ZOOM;
const demSourceSelect = panel.demSource;
const demAttributionLink = panel.demAttribution;
const magneticAttributionLink = panel.magneticAttribution;
const declinationSourceSelect = panel.declinationSource;
const intervalSelect = panel.contourInterval;
const contourExportZoomSelect = panel.contourExportZoom;
const steepnessInput = panel.steepness;
const steepnessValue = panel.steepnessValue;
let contourInterval = Number(intervalSelect.value);
let contourExportZoom = Number(contourExportZoomSelect.value);
let formlineSteepness = Number(steepnessInput.value);
let mapLoaded = false;
let mapSpecification: MapSpecificationId = "isom";
function currentMapSpecification() {
  return MAP_SPECIFICATIONS[mapSpecification];
}
let featureVisibility: FeatureVisibilityState = defaultFeatureVisibility();

function readFeatureVisibilityFromPanel(): FeatureVisibilityState {
  const next = defaultFeatureVisibility();
  for (const input of panel.featureVisibilityToggles) {
    const groupId = input.dataset.featureId;
    if (isFeatureVisibilityId(groupId)) {
      next.groups[groupId] = input.checked;
      continue;
    }
    const conditionId = input.dataset.conditionId;
    if (isFeatureVisibilityConditionId(conditionId)) {
      next.conditions[conditionId] = input.checked;
    }
  }
  return next;
}

function syncFeatureVisibilityPreview(): void {
  if (!mapLoaded) return;
  applyFeatureVisibility(map, featureVisibility, mapSpecification);
}

const omsSymbolCatalogs = new Map<
  MapSpecificationId,
  ReturnType<typeof omsSymbolCatalogFromTemplate>
>();

async function syncFeatureVisibilityOmsLabels(): Promise<void> {
  const specification = mapSpecification;
  try {
    let catalog = omsSymbolCatalogs.get(specification);
    if (!catalog) {
      const xml = await fetchMapTemplateXml(
        MAP_SPECIFICATIONS[specification].omsTemplateUrl
      );
      catalog = omsSymbolCatalogFromTemplate(xml);
      omsSymbolCatalogs.set(specification, catalog);
    }
    if (specification !== mapSpecification) return;
    updateFeatureVisibilityOmsLabels(panel.root, specification, catalog);
  } catch (error) {
    if (specification !== mapSpecification) return;
    const detail = error instanceof Error ? error.message : String(error);
    setGenerationStatus(
      `OMS 記号名を読み込めませんでした（${detail}）`,
      "error"
    );
  }
}
void syncFeatureVisibilityOmsLabels();
let steepnessTimer: ReturnType<typeof setTimeout> | null = null;
type GenerationStatusKind = "normal" | "error" | "working";
let roadPreviewStatusVisible = false;
let exportInProgress = false;
let operationStatusTimer: ReturnType<typeof setTimeout> | null = null;
let lastOperationStatus: { message: string; kind: GenerationStatusKind } = {
  message: "",
  kind: "normal",
};

function setGenerationStatus(
  message: string,
  kind: GenerationStatusKind = "normal",
  roadPreview = false
): void {
  if (!roadPreview) {
    if (operationStatusTimer) clearTimeout(operationStatusTimer);
    operationStatusTimer = null;
    lastOperationStatus = { message, kind };
    if (kind === "normal" && message) {
      operationStatusTimer = setTimeout(clearCompletedOperationStatus, 5000);
    }
  }
  renderGenerationStatus(message, kind, roadPreview);
}

function renderGenerationStatus(
  message: string,
  kind: GenerationStatusKind,
  roadPreview: boolean
): void {
  generationMessage.textContent = message;
  generationStatus.dataset.state = kind;
  roadPreviewStatusVisible = roadPreview;
  syncGenerationStatusVisibility();
}

function clearCompletedOperationStatus(): void {
  if (
    lastOperationStatus.kind === "working" ||
    (lastOperationStatus.kind === "normal" && !lastOperationStatus.message)
  ) {
    return;
  }
  if (operationStatusTimer) clearTimeout(operationStatusTimer);
  operationStatusTimer = null;
  lastOperationStatus = { message: "", kind: "normal" };
  if (!roadPreviewStatusVisible) {
    renderGenerationStatus("", "normal", false);
  }
}

panel.root.addEventListener("input", clearCompletedOperationStatus, true);
panel.root.addEventListener("change", clearCompletedOperationStatus, true);
panel.root.addEventListener(
  "click",
  (event) => {
    if (
      event.target instanceof Element &&
      event.target.closest("button, summary")
    ) {
      clearCompletedOperationStatus();
    }
  },
  true
);

function syncGenerationStatusVisibility(): void {
  generationMessage.hidden =
    !generationMessage.textContent ||
    (!exportSaveHint.hidden &&
      generationStatus.dataset.state !== "working" &&
      generationStatus.dataset.state !== "error");
  generationStatus.hidden = generationMessage.hidden && exportSaveHint.hidden;
}

function setPreviewStatus(
  message: string,
  kind: "working" | "error",
  roadPreview = false
): void {
  if (
    !exportInProgress &&
    (generationStatus.dataset.state !== "working" || roadPreviewStatusVisible)
  ) {
    setGenerationStatus(message, kind, roadPreview);
  }
}

function clearRoadPreviewStatus(): void {
  if (roadPreviewStatusVisible)
    renderGenerationStatus(
      lastOperationStatus.message,
      lastOperationStatus.kind,
      false
    );
}

function selectedDeclinationSource(): MagneticDeclinationSourceId {
  const value = declinationSourceSelect.value;
  if (value === "gsi-grid" || value === "gsi-2020" || value === "wmm")
    return value;
  return DEFAULT_MAP_MAGNETIC_DECLINATION_SOURCE;
}

function updatePanelAttributionUi(): void {
  const { entry } = activeDem;
  demAttributionLink.href = entry.attributionUrl;
  demAttributionLink.textContent = entry.attributionLabel;

  const magnetic = magneticDeclinationAttributionLink(
    selectedDeclinationSource()
  );
  magneticAttributionLink.href = magnetic.url;
  magneticAttributionLink.textContent = magnetic.label;
}

function addContourLayers(): void {
  if (map.getLayer(FORM_LINE_LAYER_ID)) map.removeLayer(FORM_LINE_LAYER_ID);
  if (map.getLayer(INDEX_CONTOUR_LINE_LAYER_ID)) {
    map.removeLayer(INDEX_CONTOUR_LINE_LAYER_ID);
  }
  if (map.getLayer(CONTOUR_LINE_LAYER_ID)) {
    map.removeLayer(CONTOUR_LINE_LAYER_ID);
  }
  if (map.getSource("contours")) map.removeSource("contours");

  const { entry, source: demSource } = activeDem;
  map.addSource("contours", {
    type: "vector",
    tiles: [
      demSource.contourProtocolUrl({
        thresholds: { 11: [contourInterval, contourInterval * 5] },
        formlines: contourInterval !== 10,
        formlineSteepness,
      }),
    ],
    minzoom: 11,
    maxzoom: contourSourceMaxZoom(entry),
    attribution: demAttributionHtml(entry),
  });
  map.addLayer(contourLineLayer(), CONTOUR_INSERT_BEFORE_LAYER_ID);
  map.addLayer(indexContourLineLayer(), CONTOUR_INSERT_BEFORE_LAYER_ID);
  map.addLayer(formLineLayer(), CONTOUR_INSERT_BEFORE_LAYER_ID);
  applyBasemapSpecification(map, mapSpecification);
  syncFeatureVisibilityPreview();
}

function updateFormlineControlUi(): void {
  const enabled = contourInterval !== 10;
  steepnessInput.disabled = !enabled;
  steepnessInput
    .closest(".steepness-control")
    ?.classList.toggle("is-disabled", !enabled);
}

demSourceSelect.addEventListener("change", () => {
  const id = demSourceSelect.value as DemCatalogId;
  setActiveDemCatalog(id);
  updatePanelAttributionUi();
  if (!mapLoaded) return;
  addContourLayers();
  setGenerationStatus(
    `標高データを「${activeDem.entry.label}」に切り替えました`
  );
});

intervalSelect.addEventListener("change", () => {
  contourInterval = Number(intervalSelect.value);
  updateFormlineControlUi();
  if (!mapLoaded) return;
  addContourLayers();
  setGenerationStatus(`等高線間隔を ${contourInterval} m に変更しました`);
});

contourExportZoomSelect.addEventListener("change", () => {
  contourExportZoom = Number(contourExportZoomSelect.value);
});

function syncFeatureVisibilityConditionControls(): void {
  for (const input of panel.featureVisibilityToggles) {
    const groupId = input.dataset.featureId;
    if (!isFeatureVisibilityId(groupId)) continue;
    const item = input.closest(".feature-visibility-item");
    if (!item) continue;
    for (const condition of item.querySelectorAll<HTMLInputElement>(
      "input[data-condition-id]"
    )) {
      condition.disabled = !input.checked;
    }
  }
}

for (const input of panel.featureVisibilityToggles) {
  input.addEventListener("change", () => {
    featureVisibility = readFeatureVisibilityFromPanel();
    syncFeatureVisibilityConditionControls();
    syncFeatureVisibilityPreview();
  });
}
syncFeatureVisibilityConditionControls();

function formatSteepness(value: number): string {
  return value.toFixed(2);
}

function applyFormlineSteepness(): void {
  steepnessTimer = null;
  if (!mapLoaded) return;
  addContourLayers();
  setGenerationStatus(
    `補助曲線の出やすさ（formlineSteepness）を ${formatSteepness(formlineSteepness)} に変更しました`
  );
}

steepnessInput.addEventListener("input", () => {
  formlineSteepness = Number(steepnessInput.value);
  const label = formatSteepness(formlineSteepness);
  steepnessValue.textContent = label;
  steepnessInput.setAttribute("aria-valuenow", label);
  if (steepnessTimer) clearTimeout(steepnessTimer);
  steepnessTimer = setTimeout(applyFormlineSteepness, 400);
});
updateFormlineControlUi();

map.on("load", () => {
  map.addSource("paved-area", {
    type: "geojson",
    data: { type: "FeatureCollection", features: [] },
    attribution: optimalBvmapAttributionHtml(),
  });
  map.addSource("road-edges", {
    type: "geojson",
    data: { type: "FeatureCollection", features: [] },
    attribution: optimalBvmapAttributionHtml(),
  });
  map.addSource(OPTBV_BASEMAP_SOURCE_ID, optbvVectorSource(14));
  map.addSource(
    OPTBV_BLDA_UNDERZOOM_SOURCE_ID,
    optbvBldAUnderzoomVectorSource()
  );
  map.addSource(MAGNETIC_NORTH_LINE_SOURCE_ID, {
    type: "geojson",
    data: EMPTY_MAGNETIC_NORTH_LINES,
  });
  addOfmLandcoverPreviewLayers(map, undefined, mapSpecification);
  addIsspromBasemapLayers(map);
  addHighwayCrossImage(map);
  for (const layer of [...isomRoadLayers(), ...highwayPreviewLayers()])
    map.addLayer(layer, MAGNETIC_NORTH_LINE_LAYER_ID);

  mapLoaded = true;
  updatePanelAttributionUi();
  addContourLayers();
  applyBasemapSpecification(map, mapSpecification);
  syncFeatureVisibilityPreview();
  scheduleMagneticNorthLinesUpdate();
  scheduleRoadSurfaceGeneration();
  syncExportSaveAvailability();
});

let roadGenerationAbort: AbortController | null = null;
let generationTimer: ReturnType<typeof setTimeout> | null = null;
let generationId = 0;
let roadPreviewCoverage: ExtentBbox | null = null;

function scheduleRoadSurfaceGeneration(): void {
  roadPreviewCoverage = null;
  if (generationTimer) clearTimeout(generationTimer);
  roadGenerationAbort?.abort();
  roadGenerationAbort = null;
  generationId++;
  if (!currentMapSpecification().roadSurface) {
    clearRoadPreviewStatus();
    return;
  }
  if (map.getZoom() < MIN_ROAD_GENERATION_ZOOM) {
    const source = map.getSource("paved-area") as
      maplibregl.GeoJSONSource | undefined;
    source?.setData({ type: "FeatureCollection", features: [] });
    const edges = map.getSource("road-edges") as
      maplibregl.GeoJSONSource | undefined;
    edges?.setData({ type: "FeatureCollection", features: [] });
    clearRoadPreviewStatus();
    return;
  }

  setPreviewStatus("舗装区域を生成する準備中…", "working", true);
  generationTimer = setTimeout(() => {
    generationTimer = null;
    generateRoadSurfaceForView();
  }, 350);
}

function generateRoadSurfaceForView(): void {
  const source = map.getSource("paved-area") as
    maplibregl.GeoJSONSource | undefined;
  if (!source) {
    clearRoadPreviewStatus();
    return;
  }

  const bounds = map.getBounds();
  const { bbox, clipToBbox } = viewBboxesFromMapBounds(bounds);
  const options: RoadSurfaceOptions = {
    bbox,
    clipToBbox: [...clipToBbox],
    pmtilesUrl: GSI_OPTIMAL_BVMAP_PMTILES,
    // The optimized basemap's source features are stored at z16 even when
    // the display zoom is 15. Keep fetch zoom independent from map zoom.
    zoom: OPTBV_FETCH_ZOOM,
    includeArtifacts: false,
    includeInputEdges: true,
  };

  roadGenerationAbort?.abort();
  const abort = new AbortController();
  roadGenerationAbort = abort;
  const requestId = ++generationId;
  setPreviewStatus("舗装区域を生成しています…", "working", true);

  const roadPromise: Promise<{
    result?: RoadSurfaceResult;
    error?: string;
  }> = runRoadSurfaceWorker(options, abort.signal)
    .then((result) => ({ result }))
    .catch((error: unknown) => ({
      result: undefined,
      error: error instanceof Error ? error.message : String(error),
    }))
    .finally(() => {
      if (roadGenerationAbort === abort) roadGenerationAbort = null;
    });

  void roadPromise.then((road) => {
    if (requestId !== generationId) return;

    if (road.error) {
      console.error("Paved area generation failed", road.error);
      setPreviewStatus(
        `舗装区域の生成に失敗しました: ${road.error}`,
        "error",
        true
      );
      return;
    }

    if (!road.result) {
      console.warn("Paved area generation returned no result");
      setPreviewStatus("舗装区域の生成結果がありません", "error", true);
      return;
    }

    source.setData({
      type: "FeatureCollection",
      features: road.result.features,
    });
    roadPreviewCoverage = {
      west: clipToBbox[0],
      south: clipToBbox[1],
      east: clipToBbox[2],
      north: clipToBbox[3],
    };
    const edges = map.getSource("road-edges") as
      maplibregl.GeoJSONSource | undefined;
    const edgeData = road.result.artifacts["input-rd-edg"];
    edges?.setData(edgeData);
    const surfaceCount = road.result.features.length;
    const inputEdgeCount = road.result.meta.edgeCount;
    const returnedEdgeCount = edgeData.features.length;
    const problems: string[] = [];
    if (inputEdgeCount > 0 && surfaceCount === 0) {
      problems.push(
        `道路縁 ${inputEdgeCount} 本が入力されましたが、舗装区域を生成できませんでした`
      );
    }
    if (inputEdgeCount > 0 && returnedEdgeCount === 0) {
      problems.push("道路生成ライブラリから道路縁が返されませんでした");
    } else if (returnedEdgeCount > 0 && returnedEdgeCount < inputEdgeCount) {
      problems.push("道路生成ライブラリから返された道路縁が一部不足しています");
    }
    if (inputEdgeCount > 0 && !road.result.meta.ok)
      problems.push("品質に疑いあり");
    if (problems.length > 0) {
      const message = `舗装区域 ${surfaceCount} 件（${problems.join("。")}）`;
      console.warn(message);
      setPreviewStatus(message, "error", true);
    } else {
      clearRoadPreviewStatus();
    }
  });
}

let magneticNorthLinesTimer: ReturnType<typeof setTimeout> | null = null;
let magneticNorthLinesEnabled = true;
let magneticNorthLinesViewCacheKey = "";

const magneticNorthLinesToggle = panel.magneticNorthToggle;

function setMagneticNorthLinesLayerShown(show: boolean): void {
  if (!map.getLayer(MAGNETIC_NORTH_LINE_LAYER_ID)) return;
  if (!magneticNorthLinesEnabled || exportExtent === null) {
    map.setLayoutProperty(MAGNETIC_NORTH_LINE_LAYER_ID, "visibility", "none");
    return;
  }
  map.setLayoutProperty(
    MAGNETIC_NORTH_LINE_LAYER_ID,
    "visibility",
    show ? "visible" : "none"
  );
}

magneticNorthLinesToggle.addEventListener("change", () => {
  magneticNorthLinesEnabled = magneticNorthLinesToggle.checked;
  magneticNorthLinesViewCacheKey = "";
  setMagneticNorthLinesLayerShown(magneticNorthLinesEnabled);
  scheduleMagneticNorthLinesUpdate();
});

declinationSourceSelect.addEventListener("change", () => {
  updatePanelAttributionUi();
});

function updateMagneticNorthLines(): void {
  magneticNorthLinesTimer = null;
  if (!mapLoaded) return;
  const source = map.getSource(MAGNETIC_NORTH_LINE_SOURCE_ID) as
    maplibregl.GeoJSONSource | undefined;
  if (!source) return;
  if (!magneticNorthLinesEnabled || exportExtent === null) {
    magneticNorthLinesViewCacheKey = "";
    source.setData(EMPTY_MAGNETIC_NORTH_LINES);
    setMagneticNorthLinesLayerShown(false);
    return;
  }

  const extent = exportExtent;
  const viewKey = [
    extent.center.lng.toFixed(7),
    extent.center.lat.toFixed(7),
    extent.widthM.toFixed(2),
    extent.heightM.toFixed(2),
    extent.rotationDeg.toFixed(3),
    (extent.convergenceDeg ?? 0).toFixed(4),
  ].join("|");
  if (viewKey !== magneticNorthLinesViewCacheKey) {
    magneticNorthLinesViewCacheKey = viewKey;
    source.setData(
      magneticNorthLinesFromExtent(
        extent,
        currentMapSpecification().magneticNorthLineSpacingM
      )
    );
  }
  setMagneticNorthLinesLayerShown(true);
}

function scheduleMagneticNorthLinesUpdate(): void {
  if (magneticNorthLinesTimer) clearTimeout(magneticNorthLinesTimer);
  magneticNorthLinesTimer = setTimeout(updateMagneticNorthLines, 450);
}

map.on("moveend", scheduleRoadSurfaceGeneration);
map.on("moveend", () => {
  scheduleMagneticNorthLinesUpdate();
});

map.on("error", (event) => {
  const message = event.error.message;
  if (
    /networkerror|failed to fetch|fetch resource|network request failed/i.test(
      message
    )
  ) {
    console.warn("Transient map tile network error", event.error);
    return;
  }
  console.error("Map data error", event.error);
  setPreviewStatus(`地図データの読み込みに失敗しました: ${message}`, "error");
});

const exportCrsValue = panel.exportCrsValue;
const exportCrsHint = panel.exportCrsHint;
const extentRotationInput = panel.exportRotation;
const exportRotationControl = panel.exportRotationControl;
const extentRotationHint = panel.exportRotationHint;
const declinationSourceControl = panel.declinationSourceControl;
const extentRotationActions = panel.rotationActions;
const magneticNorthControl = panel.magneticNorthControl;
const magneticNorthHint = panel.magneticNorthHint;
const applyDeclinationButton = panel.applyDeclinationButton;
const resetExtentRotationButton = panel.resetRotationButton;
const exportSaveButton = panel.exportSaveButton;
const exportExtentToggle = panel.exportExtentToggle;
const exportPaperSizeSelect = panel.paperSize;
const exportPaperOrientationControl = panel.paperOrientationControl;
const exportPaperOrientationSelect = panel.paperOrientation;

let exportExtent: ExportExtent | null = null;
let omapExportOrientationNoteDetail: string | undefined;
const exportExtentOverlay = new ExportExtentOverlay(
  map,
  mapShell,
  (extent) => {
    clearCompletedOperationStatus();
    updateExportExtent(extent, {
      clearOrientationNote: true,
      syncPaperSize: true,
    });
  },
  () => currentMapSpecification().scale
);

let autoZoneRequest = 0;
let autoZoneAbort: AbortController | null = null;
let autoZoneTimer: ReturnType<typeof setTimeout> | null = null;
let autoZoneCenter: LngLat | null = null;
let autoZoneLookup: Promise<PlaneRectangularEpsg | null> | null = null;
let autoZoneEpsg: PlaneRectangularEpsg | null | undefined;

function exportZoomRestriction(
  specification: MapSpecificationId,
  extent: ExportExtent | null,
  zoom: number
): string | null {
  const minZoom = specification === "isom" ? 14 : MIN_OMAP_OPTBV_ZOOM;
  return !extent && zoom < minZoom
    ? `地図データを出力するには、ズーム${minZoom}以上に拡大するか、「範囲選択」で出力範囲を指定してください。`
    : null;
}

function exportUnavailableReason(): string | null {
  const zoomRestriction = exportZoomRestriction(
    mapSpecification,
    exportExtent,
    map.getZoom()
  );
  if (zoomRestriction) return zoomRestriction;
  if (!mapLoaded) return "地図データを読み込んでいます…";
  if (!exportExtent && map.isMoving()) return "地図を移動しています…";
  if (autoZoneEpsg === undefined) return "出力CRSを判定しています…";
  if (autoZoneEpsg === null)
    return "出力CRSを判定できません。出力する地図の位置を確認してください。";
  return null;
}

function syncExportSaveAvailability(): void {
  const reason = exportInProgress ? null : exportUnavailableReason();
  exportSaveButton.disabled = exportInProgress || reason !== null;
  exportSaveButton.setAttribute("aria-busy", String(exportInProgress));
  exportSaveButton.title = reason ?? "";
  exportSaveHint.hidden = reason === null;
  if (exportSaveHint.textContent !== (reason ?? "")) {
    exportSaveHint.textContent = reason ?? "";
  }
  syncGenerationStatusVisibility();
}

function withExtentConvergence(extent: ExportExtent): ExportExtent {
  if (!autoZoneEpsg) {
    return extent.convergenceDeg === undefined
      ? { ...extent, convergenceDeg: 0 }
      : extent;
  }
  const convergenceDeg = mapperGridConvergenceDeg(
    extent.center.lat,
    extent.center.lng,
    ensureZoneProj4ForEpsg(autoZoneEpsg)
  );
  if (extent.convergenceDeg === convergenceDeg) return extent;
  return { ...extent, convergenceDeg };
}

function isCurrentExportExtent(extent: ExportExtent): boolean {
  return (
    exportExtent !== null &&
    exportExtent.center.lng === extent.center.lng &&
    exportExtent.center.lat === extent.center.lat
  );
}

function applyExportExtentConvergence(): void {
  if (!exportExtent) return;
  const next = withExtentConvergence(exportExtent);
  if (next === exportExtent) return;
  exportExtent = next;
  exportExtentOverlay.setExtent(next);
  magneticNorthLinesViewCacheKey = "";
  scheduleMagneticNorthLinesUpdate();
}

function updateExportExtent(
  extent: ExportExtent | null,
  options: { clearOrientationNote?: boolean; syncPaperSize?: boolean } = {}
): void {
  exportExtent = extent ? withExtentConvergence(extent) : null;
  if (options.clearOrientationNote) omapExportOrientationNoteDetail = undefined;
  if (options.syncPaperSize) syncPaperSizeFromExtent();
  exportExtentOverlay.setExtent(exportExtent);
  syncExportExtentControls();
  magneticNorthLinesViewCacheKey = "";
  scheduleMagneticNorthLinesUpdate();
  scheduleAutoZoneLookup();
}

function selectedPaperSize(): PaperSizeId | null {
  const value = exportPaperSizeSelect.value;
  return paperSizeIds.includes(value as PaperSizeId)
    ? (value as PaperSizeId)
    : null;
}

function selectedPaperOrientation(): PaperOrientation {
  return exportPaperOrientationSelect.value === "landscape"
    ? "landscape"
    : "portrait";
}

function syncPaperOrientationVisibility(): void {
  exportPaperOrientationControl.hidden = selectedPaperSize() === null;
}

function syncPaperSizeFromExtent(): void {
  const sizeId = selectedPaperSize();
  if (!exportExtent || !sizeId) return;
  if (
    extentMatchesPaperSize(
      exportExtent,
      sizeId,
      selectedPaperOrientation(),
      1,
      currentMapSpecification().scale
    )
  ) {
    return;
  }
  exportPaperSizeSelect.value = "free";
  syncPaperOrientationVisibility();
}

function applySelectedPaperSizeToExtent(): void {
  const sizeId = selectedPaperSize();
  syncPaperOrientationVisibility();
  if (!exportExtent || !sizeId) return;
  updateExportExtent(
    applyPaperSize(
      exportExtent,
      sizeId,
      selectedPaperOrientation(),
      currentMapSpecification().scale
    )
  );
}

function extentForCurrentView(): ExportExtent {
  const fromMap = exportExtentFromMap(map, currentMapSpecification().scale);
  const sizeId = selectedPaperSize();
  if (!sizeId) return fromMap;
  return applyPaperSize(
    fromMap,
    sizeId,
    selectedPaperOrientation(),
    currentMapSpecification().scale
  );
}

function syncExportExtentControls(): void {
  const hasExtent = exportExtent !== null;
  exportRotationControl.hidden = !hasExtent;
  extentRotationHint.hidden = !hasExtent;
  declinationSourceControl.hidden = !hasExtent;
  extentRotationActions.hidden = !hasExtent;
  magneticNorthControl.hidden = !hasExtent;
  magneticNorthHint.hidden = !hasExtent;
  magneticNorthHint.textContent = `出力範囲の上方向を磁北と仮定し、地上${currentMapSpecification().magneticNorthLineSpacingM} m間隔で線を引きます。プレビューを隠しても出力には含まれます。`;
  if (exportExtent)
    extentRotationInput.value = formatMapRotationDeg(exportExtent.rotationDeg);
}

function setExportExtentActive(active: boolean): void {
  updateExportExtent(active ? extentForCurrentView() : null, {
    clearOrientationNote: true,
  });
  exportExtentToggle.setAttribute("aria-pressed", String(active));
  exportExtentToggle.textContent = active ? "範囲選択を解除" : "範囲選択";
}

async function rotateExtentFromDeclination(
  extent: ExportExtent,
  fitMapToExtent = false
): Promise<void> {
  try {
    const epsg = await resolveAutoZone();
    if (!isCurrentExportExtent(extent)) return;
    if (!epsg) {
      setGenerationStatus(
        "範囲中心の平面直角系を判定できません。範囲を移動してください",
        "error"
      );
      return;
    }
    const source = selectedDeclinationSource();
    const magneticOptions: MagneticDeclinationOptions = { source };
    if (source === "gsi-grid") {
      setGenerationStatus("偏角一覧を読み込んでいます…", "working");
      magneticOptions.gsiGrid = await loadGsiDeclinationGrid();
    }
    if (!isCurrentExportExtent(extent)) return;
    const { grivationDeg } = computeOmapMagnetic(
      extent.center.lat,
      extent.center.lng,
      epsg,
      magneticOptions
    );
    const rotatedExtent = rotateExtent(extent, grivationDeg);
    updateExportExtent(rotatedExtent);
    omapExportOrientationNoteDetail = magneticDeclinationSourceNote(
      source,
      magneticOptions.at
    );
    if (fitMapToExtent && exportExtent) {
      const bounds = extentBbox(exportExtent, 0.04);
      map.fitBounds(
        [
          [bounds.west, bounds.south],
          [bounds.east, bounds.north],
        ],
        {
          padding: 32,
          duration: 350,
        }
      );
    }
    setGenerationStatus(
      `磁北に合わせて出力範囲の回転を ${formatMapRotationDeg(grivationDeg)}° に設定しました`
    );
  } catch (error) {
    console.error("Declination rotation failed", error);
    setGenerationStatus(
      error instanceof Error
        ? error.message
        : "磁北に合わせるための回転に失敗しました",
      "error"
    );
  }
}

exportExtentToggle.addEventListener("click", () => {
  setExportExtentActive(exportExtent === null);
  if (exportExtent) void rotateExtentFromDeclination(exportExtent, true);
});

panel.mapSpecification.addEventListener("change", () => {
  mapSpecification =
    panel.mapSpecification.value === "isom" ? "isom" : "issprom";
  if (exportExtent && selectedPaperSize()) applySelectedPaperSizeToExtent();
  else if (exportExtent)
    updateExportExtent(
      clampExportExtent(exportExtent, currentMapSpecification().scale)
    );
  else syncExportExtentControls();
  scheduleAutoZoneLookup();
  void syncFeatureVisibilityOmsLabels();
  if (mapLoaded) {
    applyBasemapSpecification(map, mapSpecification);
    applyOfmLandcoverPreviewSpecification(map, mapSpecification);
    syncFeatureVisibilityPreview();
    scheduleRoadSurfaceGeneration();
    magneticNorthLinesViewCacheKey = "";
    scheduleMagneticNorthLinesUpdate();
  }
});

exportPaperSizeSelect.addEventListener("change", () => {
  applySelectedPaperSizeToExtent();
});

exportPaperOrientationSelect.addEventListener("change", () => {
  applySelectedPaperSizeToExtent();
});

function cancelAutoZoneLookup(): void {
  if (autoZoneTimer) clearTimeout(autoZoneTimer);
  autoZoneTimer = null;
  autoZoneRequest++;
  autoZoneAbort?.abort();
  autoZoneAbort = null;
  autoZoneLookup = null;
}

function scheduleAutoZoneLookup(): void {
  const center = exportExtent?.center ?? map.getCenter();
  if (
    autoZoneCenter === null ||
    autoZoneCenter.lng !== center.lng ||
    autoZoneCenter.lat !== center.lat
  ) {
    cancelAutoZoneLookup();
    autoZoneCenter = { lng: center.lng, lat: center.lat };
    autoZoneEpsg = undefined;
    autoZoneTimer = setTimeout(() => {
      void resolveAutoZone();
    }, 200);
  }
  syncAutoZoneUi();
}

function syncAutoZoneUi(): void {
  const centerLabel = exportExtent ? "範囲中心" : "表示中心";
  const zone = autoZoneEpsg
    ? planeRectangularZoneByEpsg(autoZoneEpsg)
    : undefined;
  const value =
    autoZoneEpsg === undefined
      ? "判定中…"
      : zone
        ? planeRectangularLabel(zone)
        : "判定不可";
  const hint =
    autoZoneEpsg === null
      ? `${centerLabel}の位置を確認してください。`
      : `${centerLabel}から自動判定します。`;
  if (exportCrsValue.textContent !== value) exportCrsValue.textContent = value;
  if (exportCrsHint.textContent !== hint) exportCrsHint.textContent = hint;
  syncExportSaveAvailability();
}

function resolveAutoZone(): Promise<PlaneRectangularEpsg | null> {
  if (autoZoneEpsg !== undefined) return Promise.resolve(autoZoneEpsg);
  if (autoZoneLookup) return autoZoneLookup;
  if (autoZoneTimer) clearTimeout(autoZoneTimer);
  autoZoneTimer = null;
  if (!autoZoneCenter) return Promise.resolve(null);
  autoZoneLookup = updateAutoZone(autoZoneCenter);
  return autoZoneLookup;
}

async function updateAutoZone(
  center: LngLat
): Promise<PlaneRectangularEpsg | null> {
  const requestId = ++autoZoneRequest;
  autoZoneAbort?.abort();
  const abort = new AbortController();
  autoZoneAbort = abort;
  try {
    const epsg = await resolvePlaneRectangularEpsg(
      center.lng,
      center.lat,
      abort.signal
    );
    if (requestId !== autoZoneRequest) return null;
    const zone = epsg ? planeRectangularZoneByEpsg(epsg) : undefined;
    autoZoneEpsg = zone?.epsg ?? null;
    syncAutoZoneUi();
    applyExportExtentConvergence();
    return autoZoneEpsg;
  } catch (error) {
    if (abort.signal.aborted || requestId !== autoZoneRequest) {
      return null;
    }
    console.error("Plane-rectangular zone lookup failed", error);
    autoZoneEpsg = null;
    syncAutoZoneUi();
    applyExportExtentConvergence();
    return null;
  }
}

function commitExportRotationFromInput(): boolean {
  if (!exportExtent) return false;
  const parsed = parseMapRotationDeg(extentRotationInput.value);
  if (parsed === null) {
    setGenerationStatus("範囲の回転角を数値で入力してください", "error");
    return false;
  }
  updateExportExtent(rotateExtent(exportExtent, parsed), {
    clearOrientationNote: true,
  });
  return true;
}

extentRotationInput.addEventListener("change", () => {
  commitExportRotationFromInput();
});

extentRotationInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    commitExportRotationFromInput();
    extentRotationInput.blur();
  }
});

resetExtentRotationButton.addEventListener("click", () => {
  if (!exportExtent) return;
  updateExportExtent(rotateExtent(exportExtent, 0), {
    clearOrientationNote: true,
  });
  setGenerationStatus("出力範囲をグリッド北に向けました");
});

applyDeclinationButton.addEventListener("click", () => {
  if (exportExtent) void rotateExtentFromDeclination(exportExtent);
});
map.on("zoom", syncExportSaveAvailability);
map.on("movestart", (event) => {
  if (event.originalEvent) clearCompletedOperationStatus();
  if (!exportExtent) syncExportSaveAvailability();
});
map.on("moveend", () => {
  scheduleAutoZoneLookup();
});
scheduleAutoZoneLookup();

exportSaveButton.addEventListener("click", async () => {
  if (exportInProgress || exportUnavailableReason()) return;
  const exportFile = await panel.requestExportFilename(
    `basemap-${mapSpecification}-${currentMapSpecification().scale}`
  );
  const epsg = autoZoneEpsg;
  if (
    exportFile === null ||
    exportInProgress ||
    !epsg ||
    exportUnavailableReason()
  )
    return;
  exportInProgress = true;
  syncExportSaveAvailability();
  panel.mapSpecification.disabled = true;
  setGenerationStatus("出力の準備をしています…", "working");
  try {
    await saveOmapBasemap(exportFile.filename, exportFile.format, epsg);
  } catch (error) {
    console.error("OMap export failed", error);
    setGenerationStatus(
      error instanceof Error ? error.message : "地図の出力に失敗しました",
      "error"
    );
  } finally {
    exportInProgress = false;
    syncExportSaveAvailability();
    panel.mapSpecification.disabled = false;
  }
});

async function saveOmapBasemap(
  filename: string,
  format: MapExportFormat,
  epsg: PlaneRectangularEpsg
): Promise<void> {
  const specification = mapSpecification;
  const config = MAP_SPECIFICATIONS[specification];
  const extent = exportExtent
    ? {
        ...exportExtent,
        convergenceDeg: mapperGridConvergenceDeg(
          exportExtent.center.lat,
          exportExtent.center.lng,
          ensureZoneProj4ForEpsg(epsg)
        ),
      }
    : null;
  const center = extent?.center ?? map.getCenter();
  const noteDetail = omapExportOrientationNoteDetail;
  const zoomRestriction = exportZoomRestriction(
    specification,
    extent,
    map.getZoom()
  );
  if (zoomRestriction) {
    setGenerationStatus(zoomRestriction);
    return;
  }

  // Template download does not depend on map data, so overlap it with collection.
  const templatePromise = fetchMapTemplateXml(
    templateUrlForFormat(format, config)
  ).then(
    (xml) => ({ ok: true as const, xml }),
    (error: unknown) => ({ ok: false as const, error })
  );

  let featuresByKindCollected: FeaturesByKind;
  let optbvRaw: Feature[];
  let ofmLandcoverRaw: Feature[];
  let ofmParkRaw: Feature[];
  if (extent) {
    setGenerationStatus("出力範囲のデータを取得しています…", "working");
    const rangeCollected = await collectRangeBasemap(
      map,
      extent,
      activeDem.source,
      {
        contourInterval,
        formlineSteepness,
        zoom: contourExportZoom,
      },
      specification,
      roadPreviewCoverage
    );
    if (!rangeCollected.ok) {
      setGenerationStatus(rangeCollected.message, "error");
      return;
    }
    featuresByKindCollected = rangeCollected.featuresByKind;
    optbvRaw = rangeCollected.optbvFeatures;
    ofmLandcoverRaw = rangeCollected.ofmLandcoverFeatures;
    ofmParkRaw = rangeCollected.ofmParkFeatures;
  } else {
    const collected = await collectBasemapFeatures(map, specification);
    if (!collected.ok) {
      setGenerationStatus(collected.message);
      return;
    }
    const [west, south, east, north] = viewBboxesFromMapBounds(
      map.getBounds()
    ).bbox;
    const contourByKind = await fetchOmapContourFeaturesByKind(
      activeDem.source,
      { west, south, east, north },
      {
        contourInterval,
        formlineSteepness,
        zoom: contourExportZoom,
      }
    );
    const merged = replaceContourFeaturesInBasemap(
      collected.featuresByKind,
      collected.totalFeatures,
      contourByKind
    );
    featuresByKindCollected = merged.featuresByKind;
    optbvRaw = await collectOptbvBasemapFeaturesFromMap(map);
    ofmLandcoverRaw = collectOfmLandcoverFromMap(map);
    ofmParkRaw = collectOfmParkFromMap(map);
  }

  const visibleBasemap = filterBasemapFeaturesByKind(
    featuresByKindCollected,
    featureVisibility
  );
  featuresByKindCollected = visibleBasemap.featuresByKind;
  const totalFeatures = visibleBasemap.totalFeatures;

  if (
    optbvRaw.length === 0 &&
    ofmLandcoverRaw.length === 0 &&
    totalFeatures === 0
  ) {
    setGenerationStatus(
      exportExtent
        ? "出力範囲にベース地物がありません"
        : "ベース地物がありません。表示範囲の読み込み完了後にもう一度出力してください"
    );
    return;
  }

  setGenerationStatus(`ベース地図を .${format} に変換しています…`, "working");

  const templateResult = await templatePromise;
  if (!templateResult.ok) {
    console.error("OMap template fetch failed", templateResult.error);
    setGenerationStatus("シンボル雛形の読み込みに失敗しました");
    return;
  }
  const templateXml = templateResult.xml;

  const featuresByKind = Object.fromEntries(
    Object.entries(featuresByKindCollected).map(([kind, features]) => [
      kind,
      reprojectFeatures(features, epsg),
    ])
  ) as FeaturesByKind;

  const backgroundRaw = extent
    ? backgroundFeatureFromExtent(extent)
    : backgroundFeatureFromBounds({
        west: map.getBounds().getWest(),
        south: map.getBounds().getSouth(),
        east: map.getBounds().getEast(),
        north: map.getBounds().getNorth(),
      });
  const optbvForBuild = mergeBasemapOmapFeatures(
    reprojectFeatures(optbvRaw, epsg),
    reprojectFeatures(ofmLandcoverRaw, epsg),
    specification,
    {
      background: reprojectFeatures([backgroundRaw], epsg)[0],
      parks: reprojectFeatures(ofmParkRaw, epsg),
      visibility: featureVisibility,
    }
  );
  const optbvCount = optbvForBuild.length;

  const magneticNorthLinesProjected = extent
    ? projectedMagneticNorthLinesFromExtent(
        extent,
        epsg,
        roundMapperAngleDeg(extent.rotationDeg),
        config.magneticNorthLineSpacingM
      )
    : [];

  let xml: string;
  try {
    const grivationDeg = extent?.rotationDeg ?? 0;
    xml = buildBasemapOmapXml(
      templateXml,
      featuresByKind,
      epsg,
      {
        lon: center.lng,
        lat: center.lat,
      },
      {
        specification,
        format,
        orientation: {
          grivationDeg,
          noteDetail,
        },
        magneticNorthLines:
          magneticNorthLinesProjected.length > 0
            ? magneticNorthLinesProjected
            : undefined,
      },
      optbvForBuild
    );
  } catch (error) {
    console.error("OMap build failed", error);
    setGenerationStatus(
      error instanceof Error ? error.message : "地図の生成に失敗しました"
    );
    return;
  }

  downloadBlob(format === "oms" ? omsBlob(xml) : omapBlob(xml), filename);
  const northLineCount = magneticNorthLinesProjected.length;
  const totalObjects = totalFeatures + optbvCount + northLineCount;
  const northNote = northLineCount > 0 ? `、磁北線 ${northLineCount} 本` : "";
  setGenerationStatus(
    `${filename} を出力しました（地物 ${totalObjects} 件、うち OPTBV ${optbvCount} 件${northNote}）`
  );
}

window.addEventListener("beforeunload", () => {
  if (generationTimer) clearTimeout(generationTimer);
  if (steepnessTimer) clearTimeout(steepnessTimer);
  if (magneticNorthLinesTimer) clearTimeout(magneticNorthLinesTimer);
  if (operationStatusTimer) clearTimeout(operationStatusTimer);
  cancelAutoZoneLookup();
  roadGenerationAbort?.abort();
  exportExtentOverlay.destroy();
});
