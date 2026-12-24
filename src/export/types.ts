export type ExportKind =
  "contours" | "index-contours" | "formlines" | "paved-area" | "road-edges";

export type ExportLayerSpec = {
  source: string;
  sourceLayer?: string;
  basename: string;
  label: string;
};

export const exportLayers: Record<ExportKind, ExportLayerSpec> = {
  contours: {
    source: "contours",
    sourceLayer: "contours",
    basename: "contours",
    label: "等高線（主曲線）",
  },
  "index-contours": {
    source: "contours",
    sourceLayer: "contours",
    basename: "index-contours",
    label: "等高線（計曲線）",
  },
  formlines: {
    source: "contours",
    sourceLayer: "formlines",
    basename: "form-lines",
    label: "等高線（補助曲線）",
  },
  "paved-area": {
    source: "paved-area",
    basename: "paved-area",
    label: "舗装区域",
  },
  "road-edges": {
    source: "road-edges",
    basename: "paved-area-bounding-line",
    label: "道路縁",
  },
};

export const exportKinds = Object.keys(exportLayers) as ExportKind[];
