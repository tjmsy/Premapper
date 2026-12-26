import type { MapSpecificationId } from "../../map-specification";

/** OMAP テンプレートの symbol id → OMS テンプレートの symbol id。
 * コードが同じでも意味が異なる舗装区域等は地物の種類から対応付ける。
 * 末尾の追加記号は OMS の面のみ・道路幅のカスタム定義。
 */
export const OMS_SYMBOL_BY_OMAP_ID: Record<
  MapSpecificationId,
  Readonly<Record<number, number>>
> = {
  isom: {
    0: 0, // 主曲線
    2: 4, // 計曲線
    4: 8, // 補助曲線
    6: 12, // 土がけ
    9: 14, // 土がけ（短線）104.2（OMAP の 104.3 tag と同一用途）
    23: 33, // 通行不能ながけ
    27: 37, // 通行不能ながけ（短線）
    31: 45, // 岩がけ（短線付き）
    51: 67, // 砂地
    55: 71, // 渡れない水域（面）
    58: 72, // 渡れない水域（外郭線）
    60: 209, // 浅い水域（面のみ）
    61: 76, // 浅い水域（外郭線）
    66: 81, // 小さな水路
    67: 82, // 細い水路
    69: 84, // 渡れない湿地（面）
    78: 93, // 水系の特徴物
    117: 130, // 道路
    120: 133, // 小径
    127: 140, // 線路
    128: 141, // 送電線
    132: 144, // 橋・トンネル
    142: 155, // 立入禁止区域
    143: 156, // 立入禁止区域の境界
    146: 157, // 建物
    152: 210, // 天蓋（面のみ）
    156: 166, // 高い塔
    160: 170, // 線状特徴物
    164: 174, // 階段
    166: 176, // 磁北線（黒）
    191: 211, // 広い道路 3–5.5m
    192: 212, // 広い道路 5.5–13m
    193: 213, // 広い道路 13–19.5m
    196: 216, // 広い道路 19.5m以上
    197: 217, // 高速道路 3m未満
    198: 218, // 高速道路 3–5.5m
    199: 219, // 高速道路 5.5–13m
    200: 220, // 高速道路 13–19.5m
    201: 221, // 高速道路 19.5m以上
    79: 94, // 401 開けた土地
    80: 96, // 402
    81: 97, // 402.1
    82: 98, // 403 開けた荒地
    85: 101, // 405 林
    89: 106, // 408 植生 歩行
    99: 113, // 412 耕作地
    100: 113, // 412.1
    101: 114, // 413 果樹園
    103: 117, // 414 ブドウ園
    43: 59, // 208 岩塊地
    52: 68, // 214 岩地
    112: 125, // 501 舗装区域（面）
    194: 214, // 800 Background
    195: 215, // 801 Park
  },
  issprom: {
    0: 0, // 主曲線
    2: 2, // 計曲線
    5: 4, // 補助曲線
    7: 6, // 土がけ
    9: 8, // 土がけ（タグ）
    22: 25, // 通行不能ながけ
    25: 27, // 通行不能ながけ（短線）
    32: 31, // 通行可能な岩がけ（短線相当）
    51: 46, // 砂地
    54: 49, // 通行不能の水域（面）
    57: 50, // 水域の外郭線
    59: 54, // 浅い水域（面）
    60: 55, // 浅い水域の外郭線
    62: 57, // 小さな水路
    63: 58, // 細い水路
    65: 60, // 通行不能の湿地（面）
    74: 69, // 水系の特徴物
    105: 103, // 501.1 舗装区域・交通少ない（下の茶色）— OMAP 501.5 面
    108: 113, // 舗装区域の縁
    122: 122, // 小径
    125: 125, // 鉄道
    126: 126, // 路面軌道
    127: 127, // 送電線
    130: 130, // 橋またはトンネルの入口
    139: 153, // 立入禁止区域
    140: 154, // 立入禁止区域の境界
    143: 204, // 建物（面のみ）
    146: 205, // 天蓋（面のみ）
    149: 162, // 高い塔
    153: 166, // 線状特徴物
    157: 170, // 階段
    162: 175, // 磁北線（黒）
    75: 70, // 401 開けた土地
    77: 73, // 402.1 灌木のまばら
    78: 74, // 403 開けた荒地
    81: 77, // 405 林
    86: 82, // 408 植生 歩行
    93: 91, // 412 耕作地
    94: 91, // 412.1
    95: 92, // 413 果樹園
    97: 95, // 414 ブドウ園
    43: 41, // 208 岩塊地
    52: 47, // 214 岩地
    185: 206, // 800 Background
    186: 207, // 801 Park
    187: 208, // 広い道路 3–5.5m
    188: 209, // 広い道路 5.5–13m
    189: 210, // 広い道路 13–19.5m
    190: 211, // 広い道路 19.5m以上
    191: 212, // 高速道路 3m未満
    192: 213, // 高速道路 3–5.5m
    193: 214, // 高速道路 5.5–13m
    194: 215, // 高速道路 13–19.5m
    195: 216, // 高速道路 19.5m以上
  },
};

export function omsSymbolId(
  specification: MapSpecificationId,
  omapId: number
): number {
  const id = OMS_SYMBOL_BY_OMAP_ID[specification][omapId];
  if (id === undefined) {
    throw new Error(
      `OMS の対応記号がありません（${specification}: ${omapId}）`
    );
  }
  return id;
}

export type OmsSymbolLabel = {
  code: string;
  name: string;
};

export function omsSymbolCatalogFromTemplate(
  templateXml: string
): ReadonlyMap<number, OmsSymbolLabel> {
  const catalog = new Map<number, OmsSymbolLabel>();
  for (const [, attributes] of templateXml.matchAll(/<symbol\b([^>]*)>/g)) {
    const id = Number(attributes.match(/\bid="([0-9]+)"/)?.[1]);
    const code = attributes.match(/\bcode="([^"]+)"/)?.[1];
    const name = attributes.match(/\bname="([^"]*)"/)?.[1]?.trim();
    if (!Number.isSafeInteger(id) || !code || name == null) continue;
    catalog.set(id, { code, name });
  }
  if (catalog.size === 0) {
    throw new Error("OMS テンプレートに記号がありません");
  }
  return catalog;
}

export type OmsSymbolKind = {
  type: number;
  area: boolean;
};

function topLevelSymbolXml(templateXml: string, id: number): string | null {
  const start = templateXml.search(
    new RegExp(`<symbol\\b[^>]*\\bid="${id}"[^>]*>`)
  );
  if (start < 0) return null;
  let depth = 0;
  const tag = /<\/?symbol\b[^>]*>/g;
  tag.lastIndex = start;
  for (let match = tag.exec(templateXml); match; match = tag.exec(templateXml)) {
    depth += match[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return templateXml.slice(start, match.index + match[0].length);
  }
  return null;
}

function combinedSymbolIsArea(
  xml: string,
  types: ReadonlyMap<number, number>,
  areaById: Map<number, boolean>
): boolean {
  if (xml.includes("<area_symbol")) return true;
  for (const [, partId] of xml.matchAll(/<part\b[^>]*\bsymbol="([0-9]+)"/g)) {
    const id = Number(partId);
    if (areaById.get(id) === true || types.get(id) === 4) return true;
  }
  return false;
}

export function omsSymbolTypes(
  templateXml: string,
  specification: MapSpecificationId
): ReadonlyMap<number, OmsSymbolKind> {
  const types = new Map<number, number>();
  for (const [, attributes] of templateXml.matchAll(/<symbol\b([^>]*)>/g)) {
    const type = Number(attributes.match(/\btype="([0-9]+)"/)?.[1]);
    const id = Number(attributes.match(/\bid="([0-9]+)"/)?.[1]);
    if (!Number.isSafeInteger(type) || !Number.isSafeInteger(id)) continue;
    types.set(id, type);
  }
  if (types.size === 0) {
    throw new Error(`OMS テンプレートに記号がありません（${specification}）`);
  }
  const areaById = new Map<number, boolean>();
  for (const [id, type] of types) {
    areaById.set(id, type === 4);
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (const [id, type] of types) {
      if (type !== 16 || areaById.get(id)) continue;
      const xml = topLevelSymbolXml(templateXml, id);
      if (xml && combinedSymbolIsArea(xml, types, areaById)) {
        areaById.set(id, true);
        changed = true;
      }
    }
  }
  const kinds = new Map<number, OmsSymbolKind>();
  for (const [id, type] of types) {
    kinds.set(id, { type, area: areaById.get(id) === true });
  }
  return kinds;
}

export function isOmsAreaSymbol(
  symbolTypes: ReadonlyMap<number, OmsSymbolKind>,
  specification: MapSpecificationId,
  symbolId: number
): boolean {
  const kind = symbolTypes.get(symbolId);
  if (kind === undefined) {
    throw new Error(
      `OMS テンプレートに記号がありません（${specification}: ${symbolId}）`
    );
  }
  return kind.area;
}
