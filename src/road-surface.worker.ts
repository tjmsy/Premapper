import {
  fetchLayerGeoFeatures,
  generateRoadSurface,
  type FetchLayerGeoFeaturesOptions,
  type GeoFeature,
  type RoadSurfaceOptions,
  type RoadSurfaceResult,
} from "optbv-roadpolylgon";

type WorkerRequest =
  | { type: "road"; id: number; options: RoadSurfaceOptions }
  | {
      type: "range";
      id: number;
      rangeOptions: {
        optbv?: FetchLayerGeoFeaturesOptions;
        road?: RoadSurfaceOptions;
      };
    }
  | { type: "abort"; id: number };

type WorkerResponse = {
  id: number;
  result?: RoadSurfaceResult;
  rangeResult?: { optbvFeatures: GeoFeature[]; road?: RoadSurfaceResult };
  error?: string;
};

const activeRequests = new Map<number, AbortController>();

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function postError(id: number, error: unknown): void {
  self.postMessage({ id, error: errorMessage(error) } satisfies WorkerResponse);
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  if (request.type === "abort") {
    activeRequests.get(request.id)?.abort();
    return;
  }

  const abort = new AbortController();
  activeRequests.set(request.id, abort);
  if (request.type === "road") {
    void generateRoadSurface({
      ...request.options,
      signal: abort.signal,
    }).then(
      (result) => {
        if (!abort.signal.aborted) {
          self.postMessage({ id: request.id, result } satisfies WorkerResponse);
        }
      },
      (error: unknown) => {
        if (!abort.signal.aborted) postError(request.id, error);
      }
    ).finally(() => {
      if (activeRequests.get(request.id) === abort) {
        activeRequests.delete(request.id);
      }
    });
    return;
  }

  const { optbv, road } = request.rangeOptions;
  void Promise.all([
    optbv ? fetchLayerGeoFeatures(optbv) : Promise.resolve(undefined),
    road
      ? generateRoadSurface({ ...road, signal: abort.signal })
      : Promise.resolve(undefined),
  ]).then(
    ([optbvResult, roadResult]) => {
      if (abort.signal.aborted) return;
      const response: WorkerResponse = {
        id: request.id,
        rangeResult: {
          optbvFeatures: optbvResult
            ? Object.values(optbvResult.layers).flat()
            : [],
          road: roadResult,
        },
      };
      self.postMessage(response);
    },
    (error: unknown) => {
      if (!abort.signal.aborted) postError(request.id, error);
    }
  ).finally(() => {
    if (activeRequests.get(request.id) === abort) {
      activeRequests.delete(request.id);
    }
  });
};
