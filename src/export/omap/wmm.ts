import geomagnetism from "geomagnetism";

/** WMM による偏角（東偏を正、度） */
export function wmmDeclinationEastDeg(
  lat: number,
  lon: number,
  at: Date
): number {
  return geomagnetism.model(at).point([lat, lon]).decl;
}
