import type { MapExportFormat } from "../../map-specification";

export async function fetchMapTemplateXml(
  templateUrl: string
): Promise<string> {
  const response = await fetch(templateUrl);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return response.text();
}

export function templateUrlForFormat(
  format: MapExportFormat,
  options: { templateUrl: string; omsTemplateUrl: string }
): string {
  return format === "oms" ? options.omsTemplateUrl : options.templateUrl;
}
