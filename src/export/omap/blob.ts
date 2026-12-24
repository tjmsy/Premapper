export function omapBlob(xml: string): Blob {
  return new Blob([xml], { type: "application/xml;charset=utf-8" });
}
