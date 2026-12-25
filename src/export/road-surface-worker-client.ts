import type {
  FetchLayerGeoFeaturesOptions,
  GeoFeature,
  RoadSurfaceOptions,
  RoadSurfaceResult,
} from "optbv-roadpolylgon";

export type RoadSurfaceWorkerMessage = {
  id: number;
  result?: RoadSurfaceResult;
  rangeResult?: { optbvFeatures: GeoFeature[]; road?: RoadSurfaceResult };
  error?: string;
};

export type RangeBasemapWorkerResult = {
  optbvFeatures: GeoFeature[];
  road?: RoadSurfaceResult;
};

export function runRoadSurfaceWorker(
  options: RoadSurfaceOptions,
  requestId = 1,
  signal?: AbortSignal
): Promise<RoadSurfaceResult> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL("../road-surface.worker.ts", import.meta.url),
      { type: "module" }
    );
    let settled = false;
    const finish = () => {
      if (settled) return false;
      settled = true;
      signal?.removeEventListener("abort", onAbort);
      worker.terminate();
      return true;
    };
    const onAbort = () => {
      if (!finish()) return;
      const error = new Error("舗装区域の生成を中断しました");
      error.name = "AbortError";
      reject(error);
    };

    worker.onmessage = (event: MessageEvent<RoadSurfaceWorkerMessage>) => {
      if (event.data.id !== requestId) {
        if (finish()) reject(new Error("舗装区域 Worker の応答 ID が不正です"));
        return;
      }
      if (!finish()) return;
      if (event.data.error || !event.data.result) {
        reject(new Error(event.data.error ?? "舗装区域の生成結果がありません"));
        return;
      }
      resolve(event.data.result);
    };
    worker.onerror = (event) => {
      if (finish()) {
        reject(new Error(event.message || "舗装区域の生成に失敗しました"));
      }
    };
    signal?.addEventListener("abort", onAbort, { once: true });
    if (signal?.aborted) {
      onAbort();
      return;
    }
    try {
      worker.postMessage({ id: requestId, options });
    } catch (error) {
      if (finish()) reject(error);
    }
  });
}

export function runRangeBasemapWorker(
  optbv?: FetchLayerGeoFeaturesOptions,
  road?: RoadSurfaceOptions,
  requestId = 1
): Promise<RangeBasemapWorkerResult> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL("../road-surface.worker.ts", import.meta.url),
      { type: "module" }
    );
    worker.onmessage = (event: MessageEvent<RoadSurfaceWorkerMessage>) => {
      if (event.data.id !== requestId) {
        worker.terminate();
        reject(new Error("舗装区域 Worker の応答 ID が不正です"));
        return;
      }
      worker.terminate();
      if (event.data.error || !event.data.rangeResult) {
        reject(
          new Error(event.data.error ?? "範囲データの取得結果がありません")
        );
        return;
      }
      resolve(event.data.rangeResult);
    };
    worker.onerror = (event) => {
      worker.terminate();
      reject(new Error(event.message || "範囲データを取得できませんでした"));
    };
    worker.postMessage({ id: requestId, rangeOptions: { optbv, road } });
  });
}
