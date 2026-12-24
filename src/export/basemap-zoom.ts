import type { MapSpecificationId } from "../map-specification";

/** OMAP ベース地物（OPTBV・OFM 植生等）のプレビュー・出力に使う最小ズーム */
export const MIN_OMAP_OPTBV_ZOOM = 15;

/** ISOM プレビューは OPTBV と同じく z14 から出す */
export function previewMinZoomForSpecification(
  specification: MapSpecificationId
): number {
  return specification === "isom" ? 14 : MIN_OMAP_OPTBV_ZOOM;
}
