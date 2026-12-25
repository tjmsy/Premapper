import {
  fetchLayerGeoFeatures,
  generateRoadSurface,
  type FetchLayerGeoFeaturesOptions,
  type GeoFeature,
  type RoadSurfaceOptions,
  type RoadSurfaceResult,
} from "optbv-roadpolylgon";

type GenerationRequest = {
  id: number;
  options?: RoadSurfaceOptions;
  rangeOptions?: {
    optbv?: FetchLayerGeoFeaturesOptions;
    road?: RoadSurfaceOptions;
  };
};

type GenerationResponse = {
  id: number;
  result?: RoadSurfaceResult;
  rangeResult?: { optbvFeatures: GeoFeature[]; road?: RoadSurfaceResult };
  error?: string;
};

self.onmessage = (event: MessageEvent<GenerationRequest>) => {
  const { id, options } = event.data;
  if (event.data.rangeOptions) {
    const { optbv, road } = event.data.rangeOptions;
    void Promise.all([
      optbv ? fetchLayerGeoFeatures(optbv) : Promise.resolve(undefined),
      road ? generateRoadSurface(road) : Promise.resolve(undefined),
    ]).then(
      ([optbvResult, roadResult]) => {
        const response: GenerationResponse = {
          id,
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
        const response: GenerationResponse = {
          id,
          error: error instanceof Error ? error.message : String(error),
        };
        self.postMessage(response);
      }
    );
    return;
  }
  if (!options) {
    self.postMessage({ id, error: "舗装区域の生成条件がありません" });
    return;
  }
  void generateRoadSurface(options).then(
    (result) => {
      const response: GenerationResponse = { id, result };
      self.postMessage(response);
    },
    (error: unknown) => {
      const response: GenerationResponse = {
        id,
        error: error instanceof Error ? error.message : String(error),
      };
      self.postMessage(response);
    }
  );
};
