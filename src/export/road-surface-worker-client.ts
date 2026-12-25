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

type RoadSurfaceWorkerRequest = {
  type: "road";
  id: number;
  options: RoadSurfaceOptions;
};

type RangeBasemapWorkerRequest = {
  type: "range";
  id: number;
  rangeOptions: {
    optbv?: FetchLayerGeoFeaturesOptions;
    road?: RoadSurfaceOptions;
  };
};

type AbortWorkerRequest = { type: "abort"; id: number };

type WorkerRequest =
  | RoadSurfaceWorkerRequest
  | RangeBasemapWorkerRequest
  | AbortWorkerRequest;

export type RangeBasemapWorkerResult = {
  optbvFeatures: GeoFeature[];
  road?: RoadSurfaceResult;
};

type PendingRequest = {
  kind: "road" | "range";
  resolve: (value: RoadSurfaceResult | RangeBasemapWorkerResult) => void;
  reject: (error: Error) => void;
  signal?: AbortSignal;
  onAbort?: () => void;
};

let worker: Worker | null = null;
let nextWorkerRequestId = 0;
const pendingRequests = new Map<number, PendingRequest>();

function rejectAllPending(error: Error): void {
  for (const request of pendingRequests.values()) {
    if (request.signal && request.onAbort) {
      request.signal.removeEventListener("abort", request.onAbort);
    }
    request.reject(error);
  }
  pendingRequests.clear();
}

function getWorker(): Worker {
  if (worker) return worker;

  const instance = new Worker(
    new URL("../road-surface.worker.ts", import.meta.url),
    { type: "module" }
  );
  instance.onmessage = (event: MessageEvent<RoadSurfaceWorkerMessage>) => {
    const request = pendingRequests.get(event.data.id);
    if (!request) return;
    pendingRequests.delete(event.data.id);
    if (request.signal && request.onAbort) {
      request.signal.removeEventListener("abort", request.onAbort);
    }
    if (event.data.error) {
      request.reject(new Error(event.data.error));
    } else if (request.kind === "road" && event.data.result) {
      request.resolve(event.data.result);
    } else if (request.kind === "range" && event.data.rangeResult) {
      request.resolve(event.data.rangeResult);
    } else {
      request.reject(new Error("Worker の応答に生成結果がありません"));
    }
  };
  instance.onerror = (event) => {
    const error = new Error(
      event.message || "舗装区域 Worker の実行に失敗しました"
    );
    if (worker === instance) worker = null;
    instance.terminate();
    rejectAllPending(error);
  };
  instance.onmessageerror = () => {
    const error = new Error("舗装区域 Worker の応答を読み取れませんでした");
    if (worker === instance) worker = null;
    instance.terminate();
    rejectAllPending(error);
  };
  worker = instance;
  return instance;
}

function sendWorkerRequest<
  T extends RoadSurfaceResult | RangeBasemapWorkerResult,
>(
  kind: PendingRequest["kind"],
  request:
    | Omit<RoadSurfaceWorkerRequest, "id">
    | Omit<RangeBasemapWorkerRequest, "id">,
  signal?: AbortSignal
): Promise<T> {
  const requestId = ++nextWorkerRequestId;
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      const error = new Error("舗装区域の生成を中断しました");
      error.name = "AbortError";
      reject(error);
      return;
    }

    const onAbort = signal
      ? () => {
          const pending = pendingRequests.get(requestId);
          if (!pending) return;
          pendingRequests.delete(requestId);
          signal.removeEventListener("abort", onAbort!);
          worker?.postMessage({ type: "abort", id: requestId });
          const error = new Error("舗装区域の生成を中断しました");
          error.name = "AbortError";
          reject(error);
        }
      : undefined;

    pendingRequests.set(requestId, {
      kind,
      resolve: resolve as PendingRequest["resolve"],
      reject,
      signal,
      onAbort,
    });
    if (signal && onAbort) signal.addEventListener("abort", onAbort, { once: true });

    try {
      getWorker().postMessage({ ...request, id: requestId } as WorkerRequest);
    } catch (error) {
      pendingRequests.delete(requestId);
      if (signal && onAbort) signal.removeEventListener("abort", onAbort);
      reject(error instanceof Error ? error : new Error(String(error)));
    }
  });
}

export function runRoadSurfaceWorker(
  options: RoadSurfaceOptions,
  signal?: AbortSignal
): Promise<RoadSurfaceResult> {
  return sendWorkerRequest<RoadSurfaceResult>(
    "road",
    { type: "road", options },
    signal
  );
}

export function runRangeBasemapWorker(
  optbv?: FetchLayerGeoFeaturesOptions,
  road?: RoadSurfaceOptions
): Promise<RangeBasemapWorkerResult> {
  return sendWorkerRequest<RangeBasemapWorkerResult>("range", {
    type: "range",
    rangeOptions: { optbv, road },
  });
}
