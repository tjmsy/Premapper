/** 地図回転角（MapLibre bearing ＝ Mapper grivation）の入力・表示 */
export function formatMapRotationDeg(deg: number): string {
  const rounded = Math.round(deg * 100) / 100;
  return String(rounded);
}

export function parseMapRotationDeg(text: string): number | null {
  const trimmed = text.trim().replace(/°/g, "").replace(/,/g, "");
  if (trimmed === "") return 0;
  const value = Number(trimmed);
  if (!Number.isFinite(value)) return null;
  return value;
}
