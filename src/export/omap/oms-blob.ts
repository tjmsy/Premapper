import { strToU8, zipSync } from "fflate";

export const OMS_MIMETYPE = "application/vnd.omap-studio.oms+zip";

export function omsBlob(xml: string): Blob {
  const timestamp = new Date().toISOString();
  const app = { app: "Premapper", appVersion: "0.1.0" };
  const manifest = {
    format: "oms",
    formatVersion: "6.0",
    createdAt: timestamp,
    modifiedAt: timestamp,
    createdBy: app,
    modifiedBy: app,
    map: { format: "omap", path: "map.omap" },
  };
  const zip = zipSync({
    mimetype: [strToU8(OMS_MIMETYPE), { level: 0 }],
    "manifest.json": strToU8(JSON.stringify(manifest, null, 2)),
    "map.omap": strToU8(xml),
  });
  return new Blob([new Uint8Array(zip).buffer], { type: OMS_MIMETYPE });
}
