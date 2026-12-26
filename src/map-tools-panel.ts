import { paperSizeIds } from "./export-extent";
import { DEFAULT_DEM_CATALOG_ID, DEM_CATALOG } from "./dem-sources";
import { OPTBV_FETCH_ZOOM } from "./export/omap/optbv-layers";
import {
  DEFAULT_MAP_MAGNETIC_DECLINATION_SOURCE,
  magneticDeclinationSourceLabels,
} from "./export/omap/declination-source";
import {
  magneticDeclinationAttributionLink,
  OPENSTREETMAP_OPENFREEMAP_ATTRIBUTION,
} from "./map-attributions";
import {
  DEFAULT_EXPORT_CONTOUR_ZOOM,
  exportContourZoomLevels,
} from "./export/contour-tiles";
import type { MapExportFormat, MapSpecificationId } from "./map-specification";
import {
  FEATURE_VISIBILITY_SOURCES,
  featureVisibilityClassificationsForSource,
  featureVisibilityHasNestedConditions,
  isFeatureVisibilityId,
  omsSymbolsForFeatureVisibility,
} from "./feature-visibility";
import type { OmsSymbolLabel } from "./export/omap/oms-symbols";

export function updateFeatureVisibilityOmsLabels(
  root: ParentNode,
  specification: MapSpecificationId,
  catalog: ReadonlyMap<number, OmsSymbolLabel>
): void {
  for (const element of root.querySelectorAll<HTMLElement>(
    "[data-feature-oms]"
  )) {
    const id = element.dataset.featureOms;
    if (!isFeatureVisibilityId(id)) continue;
    element.textContent = omsSymbolsForFeatureVisibility(
      id,
      specification,
      catalog
    )
      .map((symbol) => `${symbol.code} ${symbol.name}`)
      .join("\n");
  }
}

function requiredElement<T extends Element>(
  root: ParentNode,
  selector: string
): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Map tools panel is missing ${selector}`);
  return element;
}

export type MapToolsPanelElements = {
  root: HTMLElement;
  collapseToggle: HTMLButtonElement;
  generationMessage: HTMLElement;
  generationStatus: HTMLElement;
  mapSpecification: HTMLSelectElement;
  demSource: HTMLSelectElement;
  demAttribution: HTMLAnchorElement;
  magneticAttribution: HTMLAnchorElement;
  declinationSource: HTMLSelectElement;
  contourInterval: HTMLSelectElement;
  contourExportZoom: HTMLSelectElement;
  steepness: HTMLInputElement;
  steepnessValue: HTMLElement;
  magneticNorthToggle: HTMLInputElement;
  exportCrsValue: HTMLElement;
  exportCrsHint: HTMLElement;
  exportRotation: HTMLInputElement;
  exportRotationControl: HTMLElement;
  exportRotationHint: HTMLElement;
  declinationSourceControl: HTMLElement;
  rotationActions: HTMLElement;
  magneticNorthControl: HTMLElement;
  magneticNorthHint: HTMLElement;
  applyDeclinationButton: HTMLButtonElement;
  resetRotationButton: HTMLButtonElement;
  exportSaveButton: HTMLButtonElement;
  exportSaveHint: HTMLElement;
  requestExportFilename: (
    defaultName: string
  ) => Promise<{ filename: string; format: MapExportFormat } | null>;
  exportExtentToggle: HTMLButtonElement;
  paperSize: HTMLSelectElement;
  paperOrientationControl: HTMLLabelElement;
  paperOrientation: HTMLSelectElement;
  featureVisibilityToggles: HTMLInputElement[];
};

export function createMapToolsPanel(): MapToolsPanelElements {
  const root = document.createElement("aside");
  root.className = "map-tools";
  root.setAttribute("aria-label", "地図ツール");
  const magneticAttribution = magneticDeclinationAttributionLink(
    DEFAULT_MAP_MAGNETIC_DECLINATION_SOURCE
  );
  root.innerHTML = `
    <div class="tools-content" id="tools-content">
      <details class="settings-section" open>
        <summary>地図・表示設定</summary>
        <div class="section-content">
          <label class="interval-control field-full" for="map-specification">
            <span>地図図式</span>
            <select id="map-specification">
              <option value="issprom">ISSprOM 2019（1:4000）</option>
              <option value="isom" selected>ISOM 2017-2（1:10000）</option>
            </select>
          </label>
          <label class="interval-control field-full" for="dem-source">
            <span>標高データ</span>
            <select id="dem-source">
              ${DEM_CATALOG.map(
                (entry) =>
                  `<option value="${entry.id}"${entry.id === DEFAULT_DEM_CATALOG_ID ? " selected" : ""}>${entry.label}</option>`
              ).join("")}
            </select>
          </label>
          <label class="interval-control" for="contour-interval">
            <span>等高線間隔</span>
            <select id="contour-interval">
              <option value="1">1 m</option>
              <option value="2">2 m</option>
              <option value="2.5">2.5 m</option>
              <option value="5" selected>5 m</option>
              <option value="10">10 m</option>
            </select>
          </label>
          <label class="interval-control steepness-control" for="formline-steepness">
            <span>補助曲線の出やすさ（formlineSteepness）</span>
            <span class="steepness-value" id="formline-steepness-value">0.16</span>
            <input id="formline-steepness" type="range" min="0.01" max="1.00" step="0.01" value="0.16" aria-valuemin="0.01" aria-valuemax="1.00" aria-valuenow="0.16" />
          </label>
          <details class="feature-visibility-settings">
            <summary>表示する地物の詳細設定</summary>
            <div class="feature-visibility-groups">
              ${FEATURE_VISIBILITY_SOURCES.map(
                (source) => `
              <fieldset class="feature-visibility-group">
                <legend>${source.label}</legend>
                ${featureVisibilityClassificationsForSource(source.id)
                  .map(
                    (group) => `
                <div class="feature-visibility-class">
                  <p class="feature-visibility-class-label">${group.classification.label}</p>
                  ${group.items
                    .map((item) => {
                      const nested = featureVisibilityHasNestedConditions(item);
                      return `
                  <div class="feature-visibility-item">
                  <label class="feature-visibility-toggle">
                    <input type="checkbox" data-feature-id="${item.id}" checked />
                    <span class="feature-visibility-text">
                      ${
                        nested
                          ? ""
                          : `<span class="feature-visibility-source">${item.label}</span>`
                      }
                      <span class="feature-visibility-oms" data-feature-oms="${item.id}">${item.isomCode}</span>
                    </span>
                  </label>
                  ${
                    nested
                      ? `<div class="feature-visibility-conditions">${item.conditions
                          .map(
                            (condition) => `
                    <label class="feature-visibility-toggle feature-visibility-condition">
                      <input type="checkbox" data-condition-id="${condition.id}" checked />
                      <span class="feature-visibility-source">${condition.label}</span>
                    </label>`
                          )
                          .join("")}</div>`
                      : ""
                  }
                  </div>`;
                    })
                    .join("")}
                </div>`
                  )
                  .join("")}
              </fieldset>`
              ).join("")}
            </div>
          </details>
        </div>
      </details>
      <details class="settings-section" open>
        <summary>出力設定</summary>
        <div class="section-content">
          <fieldset class="export-range-settings">
            <legend>範囲・用紙・向き</legend>
            <button type="button" id="export-extent-toggle" class="export-extent-toggle" aria-pressed="false">範囲選択</button>
            <label class="export-control" for="export-paper-size">
              <span>用紙サイズ</span>
              <select id="export-paper-size">
                <option value="free">カスタム</option>
                ${paperSizeIds
                  .map(
                    (id) =>
                      `<option value="${id}"${id === "A4" ? " selected" : ""}>${id}</option>`
                  )
                  .join("")}
              </select>
            </label>
            <label class="export-control" id="export-paper-orientation-control" for="export-paper-orientation" hidden>
              <span>用紙の向き</span>
              <select id="export-paper-orientation">
                <option value="portrait">縦</option>
                <option value="landscape" selected>横</option>
              </select>
            </label>
            <label class="export-control" id="export-rotation-control" for="export-rotation-deg" hidden>
              <span>範囲の回転（°）</span>
              <input id="export-rotation-deg" class="extent-rotation-input" type="text" inputmode="decimal" value="0" autocomplete="off" spellcheck="false" />
            </label>
            <p class="extent-rotation-hint" id="extent-rotation-hint" hidden>時計回りが正です。出力地図の向きと範囲に反映します。</p>
            <label class="export-control field-full" id="declination-source-control" for="declination-source" hidden>
              <span>磁北の取得方法</span>
              <select id="declination-source">
                ${Object.entries(magneticDeclinationSourceLabels)
                  .map(
                    ([id, label]) =>
                      `<option value="${id}"${id === DEFAULT_MAP_MAGNETIC_DECLINATION_SOURCE ? " selected" : ""}>${label}</option>`
                  )
                  .join("")}
              </select>
            </label>
            <div class="extent-rotation-actions" id="extent-rotation-actions" hidden>
              <button type="button" id="apply-declination-rotation">磁北を取得して回転</button>
              <button type="button" id="reset-extent-rotation">グリッド北に向ける</button>
            </div>
            <label class="export-control magnetic-north-toggle" id="magnetic-north-control" for="magnetic-north-lines-toggle" hidden>
              <span>磁北線をプレビュー</span>
              <input id="magnetic-north-lines-toggle" type="checkbox" checked />
            </label>
            <p class="extent-rotation-hint" id="magnetic-north-hint" hidden></p>
          </fieldset>
          <label class="export-control" for="contour-export-zoom">
            <span>等高線取得ズーム</span>
            <select id="contour-export-zoom" title="地図出力時に等高線タイルを取得するズーム">
              ${exportContourZoomLevels()
                .map(
                  (zoom) =>
                    `<option value="${zoom}"${zoom === DEFAULT_EXPORT_CONTOUR_ZOOM ? " selected" : ""}>${zoom}</option>`
                )
                .join("")}
            </select>
          </label>
          <div class="export-control">
            <span>地物取得ズーム</span>
            <span class="export-setting-value">${OPTBV_FETCH_ZOOM}（固定）</span>
          </div>
          <p class="extent-rotation-hint field-full">取得ズームはプレビューの表示ズームには連動しません。</p>
          <div class="export-control">
            <span>出力CRS</span>
            <span class="export-setting-value" id="export-crs-value" role="status" aria-describedby="export-crs-hint">判定中…</span>
          </div>
          <p class="extent-rotation-hint field-full" id="export-crs-hint">表示中心から自動判定します。</p>
        </div>
      </details>
      <details class="settings-section" open>
        <summary>データの出典</summary>
        <div class="section-content download-attributions">
          <div id="osm-attribution-row"><span>植生・公園</span><a id="osm-attribution-link" href="${OPENSTREETMAP_OPENFREEMAP_ATTRIBUTION.url}" target="_blank" rel="noopener noreferrer">${OPENSTREETMAP_OPENFREEMAP_ATTRIBUTION.label}</a></div>
          <div id="dem-attribution-row"><span>等高線・補助曲線</span><a id="dem-attribution-link" href="https://tiles.gsj.jp/tiles/elev2/index.html#h_mixed" target="_blank" rel="noopener noreferrer">産総研シームレス標高タイル 統合DEM</a></div>
          <div id="optbv-attribution-row"><span>舗装区域・道路縁・ベース地物</span><a id="optbv-attribution-link" href="https://github.com/gsi-cyberjapan/optimal_bvmap" target="_blank" rel="noopener noreferrer">国土地理院 最適化ベクトルタイル</a></div>
          <div id="magnetic-attribution-row"><span>磁北線・偏角参照</span><a id="magnetic-attribution-link" href="${magneticAttribution.url}" target="_blank" rel="noopener noreferrer">${magneticAttribution.label}</a></div>
        </div>
      </details>
    </div>
    <footer class="tools-footer" id="tools-footer">
      <div class="generation-status" id="generation-status" role="status" aria-live="polite" hidden>
        <span class="status-dot"></span>
        <div class="generation-status-messages">
          <span id="generation-message" hidden></span>
          <span id="export-save-hint" hidden></span>
        </div>
      </div>
      <button type="button" id="export-save" aria-describedby="generation-status" disabled>地図を出力</button>
      <button id="tools-toggle" class="tools-toggle" type="button" aria-expanded="true" aria-controls="tools-content generation-status export-save" aria-label="パネルを折り畳む" title="パネルを折り畳む">
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M9 4v16" />
          <path class="tools-toggle-chevron" d="m16 9-3 3 3 3" />
        </svg>
      </button>
    </footer>
    <dialog class="export-filename-dialog" id="export-filename-dialog" aria-labelledby="export-filename-title">
      <form method="dialog">
        <h2 id="export-filename-title">地図を出力</h2>
        <div class="export-filename-field">
          <label for="export-filename">ファイル名</label>
          <div class="export-filename-input-row">
            <input id="export-filename" type="text" required autofocus autocomplete="off" spellcheck="false" aria-describedby="export-filename-extension export-filename-note" />
            <span id="export-filename-extension">.oms</span>
          </div>
          <p class="export-filename-note" id="export-filename-note"><a href="https://omap.studio/" target="_blank" rel="noopener noreferrer">Omap Studio</a> で開ける .oms として出力します。</p>
        </div>
        <div class="export-filename-actions">
          <button id="export-filename-cancel" type="button">キャンセル</button>
          <button class="export-filename-confirm" type="submit" value="save">出力</button>
        </div>
      </form>
    </dialog>
  `;

  const collapseToggle = requiredElement<HTMLButtonElement>(
    root,
    "#tools-toggle"
  );
  collapseToggle.addEventListener("click", () => {
    const expanded = collapseToggle.getAttribute("aria-expanded") === "true";
    collapseToggle.setAttribute("aria-expanded", String(!expanded));
    collapseToggle.setAttribute(
      "aria-label",
      expanded ? "パネルを展開" : "パネルを折り畳む"
    );
    collapseToggle.title = expanded ? "パネルを展開" : "パネルを折り畳む";
    root.classList.toggle("is-collapsed", expanded);
  });

  const filenameDialog = requiredElement<HTMLDialogElement>(
    root,
    "#export-filename-dialog"
  );
  const filenameInput = requiredElement<HTMLInputElement>(
    filenameDialog,
    "#export-filename"
  );
  requiredElement<HTMLButtonElement>(
    filenameDialog,
    "#export-filename-cancel"
  ).addEventListener("click", () => filenameDialog.close("cancel"));
  filenameInput.addEventListener("input", () =>
    filenameInput.setCustomValidity("")
  );
  requiredElement<HTMLFormElement>(filenameDialog, "form").addEventListener(
    "submit",
    (event) => {
      const name = filenameInput.value
        .trim()
        .replace(/\.oms$/i, "")
        .trim();
      if (!name || /[<>:"/\\|?*]/.test(name) || name.endsWith(".")) {
        event.preventDefault();
        filenameInput.setCustomValidity("有効なファイル名を入力してください。");
        filenameInput.reportValidity();
        return;
      }
      filenameInput.value = name;
    }
  );

  function requestExportFilename(
    defaultName: string
  ): Promise<{ filename: string; format: MapExportFormat } | null> {
    filenameInput.value = defaultName;
    filenameInput.setCustomValidity("");
    filenameDialog.returnValue = "";
    return new Promise((resolve) => {
      filenameDialog.addEventListener(
        "close",
        () =>
          resolve(
            filenameDialog.returnValue === "save"
              ? {
                  filename: `${filenameInput.value}.oms`,
                  format: "oms",
                }
              : null
          ),
        { once: true }
      );
      filenameDialog.showModal();
      filenameInput.select();
    });
  }

  return {
    root,
    collapseToggle,
    generationMessage: requiredElement(root, "#generation-message"),
    generationStatus: requiredElement(root, "#generation-status"),
    mapSpecification: requiredElement(root, "#map-specification"),
    demSource: requiredElement(root, "#dem-source"),
    demAttribution: requiredElement(root, "#dem-attribution-link"),
    magneticAttribution: requiredElement(root, "#magnetic-attribution-link"),
    declinationSource: requiredElement(root, "#declination-source"),
    contourInterval: requiredElement(root, "#contour-interval"),
    contourExportZoom: requiredElement(root, "#contour-export-zoom"),
    steepness: requiredElement(root, "#formline-steepness"),
    steepnessValue: requiredElement(root, "#formline-steepness-value"),
    magneticNorthToggle: requiredElement(root, "#magnetic-north-lines-toggle"),
    exportCrsValue: requiredElement(root, "#export-crs-value"),
    exportCrsHint: requiredElement(root, "#export-crs-hint"),
    exportRotation: requiredElement(root, "#export-rotation-deg"),
    exportRotationControl: requiredElement(root, "#export-rotation-control"),
    exportRotationHint: requiredElement(root, "#extent-rotation-hint"),
    declinationSourceControl: requiredElement(
      root,
      "#declination-source-control"
    ),
    rotationActions: requiredElement(root, "#extent-rotation-actions"),
    magneticNorthControl: requiredElement(root, "#magnetic-north-control"),
    magneticNorthHint: requiredElement(root, "#magnetic-north-hint"),
    applyDeclinationButton: requiredElement(
      root,
      "#apply-declination-rotation"
    ),
    resetRotationButton: requiredElement(root, "#reset-extent-rotation"),
    exportSaveButton: requiredElement(root, "#export-save"),
    exportSaveHint: requiredElement(root, "#export-save-hint"),
    requestExportFilename,
    exportExtentToggle: requiredElement(root, "#export-extent-toggle"),
    paperSize: requiredElement(root, "#export-paper-size"),
    paperOrientationControl: requiredElement(
      root,
      "#export-paper-orientation-control"
    ),
    paperOrientation: requiredElement(root, "#export-paper-orientation"),
    featureVisibilityToggles: [
      ...root.querySelectorAll<HTMLInputElement>(
        ".feature-visibility-toggle input[data-feature-id], .feature-visibility-toggle input[data-condition-id]"
      ),
    ],
  };
}
