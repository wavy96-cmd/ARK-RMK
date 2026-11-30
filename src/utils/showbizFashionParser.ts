import type {
  ShowbizFashionEditionTier,
  ShowbizFashionProductType,
  ShowbizVentureProductItem,
} from '../types/ark';
import {
  CUSTOM_FASHION_SILHOUETTES,
  getCustomSilhouettesForDomain,
  type CustomSilhouetteOption,
  type VentureFashionDomain,
} from './showbizFashionStudio';
import { SHOWBIZ_FASHION_LINE_LABELS } from './showbizEconomy';

export interface ParsedFashionItemFromAi {
  name: string;
  productType: ShowbizFashionProductType;
  silhouetteId: string;
  subStyle: string;
  editionTier: ShowbizFashionEditionTier;
  unitPriceUsd: number;
  unitCostUsd: number;
  batchQty: number;
  colorPattern: string;
  material: string;
  styleVibe: string;
  keyDetails: string;
  conceptNote: string;
}

export interface ParsedBstFromAi {
  format: 'json' | 'markdown_table' | 'structured_text' | 'empty';
  bstName?: string;
  dropCode?: string;
  fashionLine?: ShowbizFashionProductType;
  colors?: string;
  style?: string;
  details?: string;
  lore?: string;
  marketingCostUsd?: number;
  operatingCostPerCycleUsd?: number;
  maxUnitsCap?: number;
  items: ParsedFashionItemFromAi[];
}

export interface BalancedBstBudget {
  prodCost: number;
  totalBatch: number;
  marketingCostUsd: number;
  operatingCostPerCycleUsd: number;
  maxSlots: number;
  maxUnitsCap: number;
}

export function computeBalancedBstBudget(
  items: Pick<ShowbizVentureProductItem, 'unitCostUsd' | 'batchQty'>[],
): BalancedBstBudget {
  const prodCost = items.reduce(
    (sum, it) => sum + Math.max(0, Number(it.unitCostUsd) || 0) * Math.max(0, Math.round(Number(it.batchQty) || 0)),
    0,
  );
  const totalBatch = items.reduce(
    (sum, it) => sum + Math.max(0, Math.round(Number(it.batchQty) || 0)),
    0,
  );
  const skuCount = Math.max(1, items.length);

  // Marketing ~15%–18% of production cost, rounded cleanly to $500 steps
  const rawMarketing = Math.max(2_500, Math.min(350_000, prodCost * 0.16));
  const marketingCostUsd = Math.round(rawMarketing / 500) * 500;

  // Operating per cycle scaled by SKU count + batch volume
  const rawOperating = Math.max(500, skuCount * 220 + totalBatch * 0.35 + prodCost * 0.015);
  const operatingCostPerCycleUsd = Math.round(rawOperating / 50) * 50;

  const maxSlots = Math.max(8, Math.min(24, Math.max(skuCount + 4, 12)));
  const maxUnitsCap = Math.max(
    1_000,
    Math.min(100_000, Math.ceil(Math.max(totalBatch * 1.4, totalBatch + 500) / 500) * 500),
  );

  return {
    prodCost: Number(prodCost.toFixed(2)),
    totalBatch,
    marketingCostUsd,
    operatingCostPerCycleUsd,
    maxSlots,
    maxUnitsCap,
  };
}

// ============================================================================
// NUMBER & FIELD HELPERS FOR SMART PASTE PARSER
// ============================================================================

function stripMarkdownDecor(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#+\s*/, '')
    .replace(/^[-*•–—]\s*/, '')
    .trim();
}

export function parseSmartNumber(raw: unknown): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw;
  }
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw.trim();
  if (!cleaned) return undefined;

  // Handle shorthand like "5k", "1.5k", "10K"
  const kMatch = cleaned.match(/(\d+(?:[.,]\d+)?)\s*k\b/i);
  if (kMatch) {
    const num = Number(kMatch[1].replace(',', '.'));
    if (Number.isFinite(num)) return Math.round(num * 1000);
  }

  // Extract first numeric token
  const tokenMatch = cleaned.match(/-?\d[\d.,\s]*/);
  if (!tokenMatch) return undefined;
  let token = tokenMatch[0].replace(/\s+/g, '');

  const dotCount = (token.match(/\./g) || []).length;
  const commaCount = (token.match(/,/g) || []).length;

  if (dotCount > 0 && commaCount > 0) {
    // Whichever appears last is decimal separator
    if (token.lastIndexOf('.') > token.lastIndexOf(',')) {
      token = token.replace(/,/g, '');
    } else {
      token = token.replace(/\./g, '').replace(',', '.');
    }
  } else if (dotCount > 1) {
    // e.g. 1.000.000
    token = token.replace(/\./g, '');
  } else if (commaCount > 1) {
    // e.g. 1,000,000
    token = token.replace(/,/g, '');
  } else if (dotCount === 1) {
    // Distinguish 5.000 (thousand sep) vs 29.99 (decimal)
    const parts = token.split('.');
    if (parts[1].length === 3 && parts[0].length >= 1) {
      token = parts.join('');
    }
  } else if (commaCount === 1) {
    const parts = token.split(',');
    if (parts[1].length === 3 && parts[0].length >= 1) {
      token = parts.join('');
    } else {
      token = token.replace(',', '.');
    }
  }

  const parsed = Number(token);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function inferEditionTier(rawText: string): ShowbizFashionEditionTier {
  const lower = rawText.toLowerCase();
  if (/(collab|hợp tác|hop tac|special edition|\bx\s+[a-z]|ft\.)/.test(lower)) {
    return 'collab';
  }
  if (/(limited|giới hạn|gioi han|numbered|đánh số|danh so|collector|vip|runway|exclusive|độc bản|doc ban|hiếm)/.test(lower)) {
    return 'limited';
  }
  return 'gr';
}

function inferProductTypeAndSilhouette(
  hintText: string,
  defaultDomain?: VentureFashionDomain,
  defaultProductType?: ShowbizFashionProductType,
): { productType: ShowbizFashionProductType; silhouette: CustomSilhouetteOption } {
  const lower = hintText.toLowerCase();
  const domainPool =
    defaultDomain && defaultDomain !== 'all'
      ? getCustomSilhouettesForDomain(defaultDomain)
      : CUSTOM_FASHION_SILHOUETTES;

  // Try direct silhouette match in full list first unless domain strictly locks shoes/accessories
  const matchFromPool = (pool: CustomSilhouetteOption[]): CustomSilhouetteOption | undefined => {
    if (/(slide|dép|dep|mule|sandal)/.test(lower)) {
      return pool.find((s) => s.id === 'sil_slides_mule');
    }
    if (/(loafer|derby|giày lười|giay luoi|oxford)/.test(lower)) {
      return pool.find((s) => s.id === 'sil_loafer_derby');
    }
    if (/(boot|chelsea|combat)/.test(lower)) {
      return pool.find((s) => s.id === 'sil_chelsea_boots');
    }
    if (/(trail|tech.?runner|vent|trek|outdoor sneaker)/.test(lower)) {
      return pool.find((s) => s.id === 'sil_tech_trail') || pool.find((s) => s.id === 'sil_chunky_runner');
    }
    if (/(runner|chunky|dad shoe|running)/.test(lower)) {
      return pool.find((s) => s.id === 'sil_chunky_runner');
    }
    if (/(high.?top|cổ cao|co cao|basketball|hi-top)/.test(lower)) {
      return pool.find((s) => s.id === 'sil_sneaker_high');
    }
    if (/(sneaker|low.?top|court|trainer|giày|giay|footwear)/.test(lower)) {
      return pool.find((s) => s.id === 'sil_sneaker_low');
    }
    if (/(trench|jacket|bomber|blazer|coat|biker|varsity|áo khoác|ao khoac|outerwear|shell|parka|puffer|windbreaker)/.test(lower)) {
      return pool.find((s) => s.id === 'sil_jacket');
    }
    if (/(shirt|sơ mi|so mi|cuban|polo|blouse)/.test(lower)) {
      return pool.find((s) => s.id === 'sil_shirt');
    }
    if (/(hoodie|tee|t-shirt|áo thun|ao thun|sweatshirt|sweater|knit|thermal|longsleeve|tank|top|áo|ao\b)/.test(lower)) {
      return pool.find((s) => s.id === 'sil_hoodie_tee');
    }
    if (/(denim|jean|cargo|pressure|jogger|parachute|work pant)/.test(lower)) {
      return pool.find((s) => s.id === 'sil_denim_cargo');
    }
    if (/(trouser|pant|quần|quan|slack|tailored|short)/.test(lower)) {
      return pool.find((s) => s.id === 'sil_trousers');
    }
    if (/(dress|đầm|dam|váy|vay|set|tracksuit|suit|lookbook|outfit)/.test(lower)) {
      return pool.find((s) => s.id === 'sil_dress_set');
    }
    if (/(bag|túi|tui|crossbody|tote|clutch|backpack|balo|duffle)/.test(lower)) {
      return pool.find((s) => s.id === 'sil_bag');
    }
    if (/(shade|sunglass|eyewear|kính|kinh|gọng)/.test(lower)) {
      return pool.find((s) => s.id === 'sil_eyewear');
    }
    if (/(chain|ring|necklace|bracelet|jewelry|trang sức|dây chuyền|nhẫn|bông tai)/.test(lower)) {
      return pool.find((s) => s.id === 'sil_jewelry');
    }
    if (/(cap|beanie|hat|mũ|nón|wallet|ví|belt|thắt lưng|scarf|phụ kiện)/.test(lower)) {
      return pool.find((s) => s.id === 'sil_accessory');
    }
    return undefined;
  };

  const matched =
    matchFromPool(domainPool) ||
    (defaultDomain === 'all' || !defaultDomain ? matchFromPool(CUSTOM_FASHION_SILHOUETTES) : undefined) ||
    domainPool.find((s) => s.productType === defaultProductType) ||
    domainPool[0] ||
    CUSTOM_FASHION_SILHOUETTES[0];

  const resolvedType: ShowbizFashionProductType =
    defaultDomain === 'shoes'
      ? 'shoes'
      : defaultDomain === 'accessories'
        ? 'accessories'
        : matched.productType;

  return { productType: resolvedType, silhouette: matched };
}

function finalizeParsedItem(
  partial: Partial<ParsedFashionItemFromAi> & { rawHint?: string },
  options?: {
    defaultDomain?: VentureFashionDomain;
    defaultProductType?: ShowbizFashionProductType;
    brandName?: string;
    index?: number;
  },
): ParsedFashionItemFromAi | null {
  const cleanName = stripMarkdownDecor(partial.name || '');
  if (!cleanName && !partial.subStyle && !partial.colorPattern && !partial.unitPriceUsd) {
    return null;
  }

  const hint = [
    cleanName,
    partial.subStyle || '',
    partial.productType || '',
    partial.material || '',
    partial.rawHint || '',
  ].join(' ');

  const { productType, silhouette } = inferProductTypeAndSilhouette(
    hint,
    options?.defaultDomain,
    partial.productType || options?.defaultProductType,
  );

  const midCost = Math.round((silhouette.benchmarkCost[0] + silhouette.benchmarkCost[1]) / 2);
  const midPrice = Math.round((silhouette.benchmarkPrice[0] + silhouette.benchmarkPrice[1]) / 2);

  let unitPriceUsd =
    typeof partial.unitPriceUsd === 'number' && partial.unitPriceUsd > 0
      ? Math.round(partial.unitPriceUsd)
      : 0;
  let unitCostUsd =
    typeof partial.unitCostUsd === 'number' && partial.unitCostUsd > 0
      ? Math.round(partial.unitCostUsd)
      : 0;

  if (unitPriceUsd > 0 && unitCostUsd <= 0) {
    unitCostUsd = Math.max(8, Math.round(unitPriceUsd * 0.29));
  } else if (unitCostUsd > 0 && unitPriceUsd <= 0) {
    unitPriceUsd = Math.max(unitCostUsd + 15, Math.round(unitCostUsd * 3.2));
  } else if (unitPriceUsd <= 0 && unitCostUsd <= 0) {
    unitPriceUsd = midPrice;
    unitCostUsd = midCost;
  }

  const editionTier: ShowbizFashionEditionTier =
    partial.editionTier || inferEditionTier(`${cleanName} ${partial.rawHint || ''}`);

  const defaultQty =
    editionTier === 'collab'
      ? 150
      : editionTier === 'limited'
        ? 200
        : silhouette.suggestedQty;

  const batchQty =
    typeof partial.batchQty === 'number' && partial.batchQty >= 1
      ? Math.round(partial.batchQty)
      : defaultQty;

  const fallbackName = `${options?.brandName || 'Wavy'} ${partial.subStyle || silhouette.subStyle} 0${(options?.index || 0) + 1}`;

  return {
    name: (cleanName || fallbackName).slice(0, 90),
    productType,
    silhouetteId: silhouette.id,
    subStyle: stripMarkdownDecor(partial.subStyle || '') || silhouette.subStyle,
    editionTier,
    unitPriceUsd,
    unitCostUsd,
    batchQty,
    colorPattern: stripMarkdownDecor(partial.colorPattern || ''),
    material: stripMarkdownDecor(partial.material || ''),
    styleVibe: stripMarkdownDecor(partial.styleVibe || '') || 'Street-Luxury / West Coast',
    keyDetails: stripMarkdownDecor(partial.keyDetails || ''),
    conceptNote: stripMarkdownDecor(partial.conceptNote || ''),
  };
}

function pickKey(obj: Record<string, unknown>, keys: string[]): unknown {
  const entries = Object.entries(obj);
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') return obj[k];
  }
  const normalizedMap = new Map(
    entries.map(([k, v]) => [k.toLowerCase().replace(/[^a-z0-9\u00c0-\u1ef9]/g, ''), v]),
  );
  for (const k of keys) {
    const norm = k.toLowerCase().replace(/[^a-z0-9\u00c0-\u1ef9]/g, '');
    const found = normalizedMap.get(norm);
    if (found !== undefined && found !== null && found !== '') return found;
  }
  return undefined;
}

function normalizeJsonItem(
  raw: Record<string, unknown>,
  options?: {
    defaultDomain?: VentureFashionDomain;
    defaultProductType?: ShowbizFashionProductType;
    brandName?: string;
    index?: number;
  },
): ParsedFashionItemFromAi | null {
  const nameVal = pickKey(raw, [
    'name',
    'title',
    'productName',
    'itemName',
    'ten',
    'tensp',
    'tensanpham',
    'tên',
    'tênsp',
    'tênsảnphẩm',
    'mẫu',
    'mau',
  ]);
  const priceVal = pickKey(raw, [
    'unitPriceUsd',
    'price',
    'retailPrice',
    'retailPriceUsd',
    'priceUsd',
    'gia',
    'giaban',
    'giabanle',
    'giá',
    'giábán',
    'giábánlẻ',
  ]);
  const costVal = pickKey(raw, [
    'unitCostUsd',
    'cost',
    'productionCost',
    'costUsd',
    'von',
    'vonsx',
    'giavon',
    'vốn',
    'vốnsx',
    'giávốn',
  ]);
  const qtyVal = pickKey(raw, [
    'batchQty',
    'qty',
    'quantity',
    'stock',
    'units',
    'sl',
    'sllo',
    'soluong',
    'sốlượng',
    'sllô',
  ]);
  const tierVal = pickKey(raw, [
    'editionTier',
    'tier',
    'edition',
    'phanhang',
    'phânhạng',
    'phienban',
    'phiênbản',
  ]);
  const colorVal = pickKey(raw, [
    'colorPattern',
    'color',
    'colors',
    'colorway',
    'mauSac',
    'phoiMau',
    'màusắc',
    'phốimàu',
    'bảngmàu',
  ]);
  const matVal = pickKey(raw, [
    'material',
    'materials',
    'fabric',
    'upper',
    'chatLieu',
    'chấtliệu',
  ]);
  const detailVal = pickKey(raw, [
    'keyDetails',
    'details',
    'highlights',
    'features',
    'chiTiet',
    'chiTietNoiBat',
    'chitiết',
    'chitiếtnổibật',
  ]);
  const conceptVal = pickKey(raw, [
    'conceptNote',
    'description',
    'concept',
    'lookbook',
    'story',
    'lore',
    'note',
    'moTa',
    'môtả',
    'môtảlookbook',
  ]);
  const subStyleVal = pickKey(raw, [
    'subStyle',
    'silhouette',
    'styleType',
    'kieuPhom',
    'phom',
    'kiểuphom',
    'phomdáng',
  ]);
  const vibeVal = pickKey(raw, [
    'styleVibe',
    'vibe',
    'aesthetic',
    'phongCach',
    'phongcách',
  ]);
  const typeVal = pickKey(raw, ['productType', 'category', 'type', 'loai', 'loại']);

  const tierStr = typeof tierVal === 'string' ? tierVal : '';
  return finalizeParsedItem(
    {
      name: typeof nameVal === 'string' ? nameVal : '',
      unitPriceUsd: parseSmartNumber(priceVal),
      unitCostUsd: parseSmartNumber(costVal),
      batchQty: parseSmartNumber(qtyVal),
      editionTier: tierStr ? inferEditionTier(tierStr) : undefined,
      colorPattern: typeof colorVal === 'string' ? colorVal : '',
      material: typeof matVal === 'string' ? matVal : '',
      keyDetails: typeof detailVal === 'string' ? detailVal : '',
      conceptNote: typeof conceptVal === 'string' ? conceptVal : '',
      subStyle: typeof subStyleVal === 'string' ? subStyleVal : '',
      styleVibe: typeof vibeVal === 'string' ? vibeVal : '',
      rawHint: `${typeof typeVal === 'string' ? typeVal : ''} ${tierStr}`,
    },
    options,
  );
}

function tryParseJsonBlock(
  rawText: string,
  options?: {
    defaultDomain?: VentureFashionDomain;
    defaultProductType?: ShowbizFashionProductType;
    brandName?: string;
  },
): ParsedBstFromAi | null {
  const fencedMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates: string[] = [];
  if (fencedMatch?.[1]) candidates.push(fencedMatch[1].trim());
  const trimmed = rawText.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    candidates.push(trimmed);
  } else {
    const firstBrace = trimmed.indexOf('{');
    const firstBracket = trimmed.indexOf('[');
    const start =
      firstBrace >= 0 && firstBracket >= 0
        ? Math.min(firstBrace, firstBracket)
        : Math.max(firstBrace, firstBracket);
    if (start >= 0) {
      const endChar = trimmed[start] === '[' ? ']' : '}';
      const end = trimmed.lastIndexOf(endChar);
      if (end > start) {
        candidates.push(trimmed.slice(start, end + 1));
      }
    }
  }

  for (const cand of candidates) {
    try {
      const parsed = JSON.parse(cand);
      if (Array.isArray(parsed)) {
        const items = parsed
          .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
          .map((obj, idx) => normalizeJsonItem(obj, { ...options, index: idx }))
          .filter((x): x is ParsedFashionItemFromAi => Boolean(x));
        if (items.length > 0) {
          return { format: 'json', items };
        }
      } else if (parsed && typeof parsed === 'object') {
        const root = parsed as Record<string, unknown>;
        const rawList = pickKey(root, [
          'items',
          'products',
          'pieces',
          'skus',
          'sanPham',
          'sảnphẩm',
          'danhSach',
          'mau',
        ]);
        const bstName = pickKey(root, ['bstName', 'collectionName', 'collection', 'tenBst', 'tênbst', 'projectName']);
        const dropCode = pickKey(root, ['dropCode', 'code', 'maBst', 'mãbst', 'maDot']);
        const colors = pickKey(root, ['palette', 'colorPalette', 'colors', 'bangMau', 'bảngmàu']);
        const style = pickKey(root, ['style', 'aesthetic', 'phongCach', 'phongcách']);
        const details = pickKey(root, ['signatureDetails', 'keyDetails', 'chiTiet', 'đặctrưng']);
        const lore = pickKey(root, ['lore', 'story', 'theme', 'concept', 'lookbookNote', 'cauChuyen', 'chủđề']);
        const marketingCostUsd = parseSmartNumber(pickKey(root, ['marketingCostUsd', 'marketing', 'nganSachMarketing']));
        const operatingCostPerCycleUsd = parseSmartNumber(pickKey(root, ['operatingCostPerCycleUsd', 'operating', 'vanHanh']));
        const maxUnitsCap = parseSmartNumber(pickKey(root, ['maxUnitsCap', 'maxUnits', 'tranSanLuong']));

        if (Array.isArray(rawList)) {
          const items = rawList
            .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
            .map((obj, idx) => normalizeJsonItem(obj, { ...options, index: idx }))
            .filter((x): x is ParsedFashionItemFromAi => Boolean(x));
          if (items.length > 0 || bstName || lore) {
            return {
              format: 'json',
              bstName: typeof bstName === 'string' ? bstName : undefined,
              dropCode: typeof dropCode === 'string' ? dropCode : undefined,
              colors: typeof colors === 'string' ? colors : undefined,
              style: typeof style === 'string' ? style : undefined,
              details: typeof details === 'string' ? details : undefined,
              lore: typeof lore === 'string' ? lore : undefined,
              marketingCostUsd,
              operatingCostPerCycleUsd,
              maxUnitsCap,
              items,
            };
          }
        } else {
          // Single item object
          const single = normalizeJsonItem(root, { ...options, index: 0 });
          if (single) {
            return {
              format: 'json',
              bstName: typeof bstName === 'string' ? bstName : undefined,
              dropCode: typeof dropCode === 'string' ? dropCode : undefined,
              lore: typeof lore === 'string' ? lore : undefined,
              items: [single],
            };
          }
        }
      }
    } catch {
      // Fall through to table / text parser
    }
  }
  return null;
}

function tryParseMarkdownTable(
  rawText: string,
  options?: {
    defaultDomain?: VentureFashionDomain;
    defaultProductType?: ShowbizFashionProductType;
    brandName?: string;
  },
): ParsedBstFromAi | null {
  const lines = rawText.split(/\r?\n/);
  const tableLines = lines.filter((l) => l.trim().includes('|') && l.trim().split('|').length >= 3);
  if (tableLines.length < 3) return null;

  const sepIdx = tableLines.findIndex((l) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(l));
  if (sepIdx < 1) return null;

  const splitRow = (row: string) =>
    row
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((cell) => stripMarkdownDecor(cell));

  const headers = splitRow(tableLines[sepIdx - 1]).map((h) => h.toLowerCase());
  const dataRows = tableLines.slice(sepIdx + 1).map(splitRow);

  const items: ParsedFashionItemFromAi[] = [];
  for (let rIdx = 0; rIdx < dataRows.length; rIdx++) {
    const cells = dataRows[rIdx];
    if (cells.every((c) => !c)) continue;
    const partial: Partial<ParsedFashionItemFromAi> & { rawHint?: string } = {};

    headers.forEach((h, i) => {
      const val = cells[i] || '';
      if (!val) return;
      if (/(tên|ten|name|sản phẩm|san pham|mẫu|mau|product|item)/.test(h) && !/(màu|color)/.test(h)) {
        partial.name = val;
      } else if (/(phom|silhouette|loại|loai|kiểu|kieu|category|type)/.test(h)) {
        partial.subStyle = val;
      } else if (/(vốn|von|cost)/.test(h)) {
        partial.unitCostUsd = parseSmartNumber(val);
      } else if (/(giá|gia|price|retail)/.test(h)) {
        partial.unitPriceUsd = parseSmartNumber(val);
      } else if (/(sl|số lượng|so luong|qty|quantity|lô|batch)/.test(h)) {
        partial.batchQty = parseSmartNumber(val);
      } else if (/(phân hạng|phan hang|tier|edition|phiên bản|phien ban|hạng)/.test(h)) {
        partial.editionTier = inferEditionTier(val);
      } else if (/(màu|mau|color|phối màu|phoi mau)/.test(h)) {
        partial.colorPattern = val;
      } else if (/(chất liệu|chat lieu|material|vải|vai|da|đế)/.test(h)) {
        partial.material = val;
      } else if (/(chi tiết|chi tiet|detail|nổi bật|noi bat)/.test(h)) {
        partial.keyDetails = val;
      } else if (/(mô tả|mo ta|lookbook|concept|story|ghi chú|note|desc)/.test(h)) {
        partial.conceptNote = val;
      } else if (/(vibe|phong cách|phong cach|style)/.test(h)) {
        partial.styleVibe = val;
      }
    });

    const finalized = finalizeParsedItem(partial, { ...options, index: rIdx });
    if (finalized) items.push(finalized);
  }

  if (items.length === 0) return null;

  // Also check top lines outside the table for BST name / dropCode / lore
  const nonTableText = lines.filter((l) => !l.trim().includes('|')).join('\n');
  const headerMeta = extractBstMetaFromLines(nonTableText.split(/\r?\n/));

  return {
    format: 'markdown_table',
    ...headerMeta,
    items,
  };
}

function extractBstMetaFromLines(lines: string[]): Omit<ParsedBstFromAi, 'format' | 'items'> {
  const meta: Omit<ParsedBstFromAi, 'format' | 'items'> = {};
  for (const rawLine of lines) {
    const line = stripMarkdownDecor(rawLine);
    if (!line) continue;
    const kv = line.match(/^([^:]{2,42})\s*:\s*(.+)$/);
    if (!kv) continue;
    const key = kv[1].trim().toLowerCase();
    const val = kv[2].trim();
    if (!val) continue;

    if (/(tên bst|ten bst|tên bộ sưu tập|tên dự án|ten du an|collection name|bst name)/.test(key)) {
      meta.bstName = val;
    } else if (/(mã bst|ma bst|mã đợt|ma dot|drop code|mã dự án)/.test(key)) {
      meta.dropCode = val;
    } else if (/(bảng màu chủ đạo|bang mau|bảng màu bst|color palette|palette)/.test(key)) {
      meta.colors = val;
    } else if (/(phong cách bst|chủ đề phong cách|style bst|aesthetic)/.test(key)) {
      meta.style = val;
    } else if (/(chi tiết đặc trưng bst|signature details)/.test(key)) {
      meta.details = val;
    } else if (/(lore|câu chuyện|cau chuyen|chủ đề|chu de|concept bst|tuyên ngôn|manifesto|mô tả bst)/.test(key)) {
      meta.lore = meta.lore ? `${meta.lore} ${val}` : val;
    } else if (/(ngân sách marketing|marketing|mkt)/.test(key)) {
      meta.marketingCostUsd = parseSmartNumber(val);
    } else if (/(vận hành|van hanh|operating)/.test(key)) {
      meta.operatingCostPerCycleUsd = parseSmartNumber(val);
    } else if (/(trần sản lượng|tran san luong|max units)/.test(key)) {
      meta.maxUnitsCap = parseSmartNumber(val);
    }
  }
  return meta;
}

function parseSingleTextBlockToItem(
  blockLines: string[],
  options?: {
    defaultDomain?: VentureFashionDomain;
    defaultProductType?: ShowbizFashionProductType;
    brandName?: string;
    index?: number;
  },
): ParsedFashionItemFromAi | null {
  const partial: Partial<ParsedFashionItemFromAi> & { rawHint?: string } = {};
  const extraNotes: string[] = [];

  for (let i = 0; i < blockLines.length; i++) {
    const rawLine = blockLines[i].trim();
    if (!rawLine) continue;
    const clean = stripMarkdownDecor(rawLine);
    if (!clean) continue;

    // Detect inline pipe / middot specs on a single line (e.g. "Giá bán: $240 | Vốn SX: $68 | SL: 500 | Limited")
    const segments = clean.includes(' | ')
      ? clean.split(/\s*\|\s*/)
      : clean.includes(' · ') && /(giá|vốn|sl|price|cost|qty|limited|core)/i.test(clean)
        ? clean.split(/\s*·\s*/)
        : [clean];

    for (const seg of segments) {
      const s = stripMarkdownDecor(seg);
      if (!s) continue;

      // Heading line like "1. Wavy Trench Shell Coat — Triple Black ($340)" or "Mẫu 1: Wavy Panda Low"
      if (i === 0 && segments.length === 1) {
        const numberedHeading = s.match(
          /^(?:(?:mẫu|mau|sản phẩm|san pham|sp|item|look)\s*#?\d+\s*[:.)-]?\s*|\d+\s*[.):-]\s*)(.+)$/i,
        );
        if (numberedHeading) {
          const rest = numberedHeading[1].trim();
          // Don't swallow if it's purely "Tên SP: ..."
          if (!/^(?:tên|ten|name|sản phẩm)\s*:/i.test(rest)) {
            const inlinePrice = rest.match(/\$(\d[\d.,]*)/);
            if (inlinePrice && !partial.unitPriceUsd) {
              partial.unitPriceUsd = parseSmartNumber(inlinePrice[1]);
            }
            partial.name = rest.replace(/\s*\(\$?\d[\d.,]*[^)]*\)\s*$/, '').trim();
            continue;
          }
        }
      }

      const kv = s.match(/^([^:]{1,42})\s*:\s*(.+)$/);
      if (kv) {
        const key = kv[1].trim().toLowerCase();
        const val = kv[2].trim();
        if (!val) continue;

        if (/(tên sp|ten sp|tên sản phẩm|ten san pham|tên mẫu|ten mau|product name|^tên$|^name$|^title$|^mẫu$|^sản phẩm$)/.test(key)) {
          partial.name = val;
        } else if (/(kiểu phom|kieu phom|phom dáng|phom dang|phom|silhouette|loại|loai|danh mục|category|substyle)/.test(key)) {
          partial.subStyle = val;
        } else if (/(giá vốn|gia von|vốn sx|von sx|vốn|von|cost|cogs)/.test(key)) {
          partial.unitCostUsd = parseSmartNumber(val);
        } else if (/(giá bán|gia ban|giá lẻ|gia le|giá đề xuất|price|retail|^giá$|^gia$)/.test(key)) {
          partial.unitPriceUsd = parseSmartNumber(val);
        } else if (/(số lượng|so luong|sl lô|sl lo|^sl$|qty|quantity|batch|lô sx|đợt đầu|tồn kho)/.test(key)) {
          partial.batchQty = parseSmartNumber(val);
        } else if (/(phân hạng|phan hang|phiên bản|phien ban|hạng|tier|edition)/.test(key)) {
          partial.editionTier = inferEditionTier(val);
        } else if (/(phối màu|phoi mau|màu sắc|mau sac|bảng màu|bang mau|colorway|color|^màu$)/.test(key)) {
          partial.colorPattern = val;
        } else if (/(chất liệu|chat lieu|vật liệu|vat lieu|thân giày|đế giày|vải|material|fabric|upper|sole)/.test(key)) {
          partial.material = partial.material ? `${partial.material} + ${val}` : val;
        } else if (/(phong cách|phong cach|vibe|style|aesthetic)/.test(key)) {
          partial.styleVibe = val;
        } else if (/(chi tiết|chi tiet|điểm nhấn|diem nhan|nổi bật|noi bat|detail|highlight|feature)/.test(key)) {
          partial.keyDetails = partial.keyDetails ? `${partial.keyDetails}; ${val}` : val;
        } else if (/(mô tả|mo ta|lookbook|câu chuyện|cau chuyen|ý tưởng|y tuong|concept|lore|description|story|ghi chú|note)/.test(key)) {
          partial.conceptNote = partial.conceptNote ? `${partial.conceptNote} ${val}` : val;
        } else {
          // Unrecognized key: keep as hint/note
          extraNotes.push(`${kv[1].trim()}: ${val}`);
        }
      } else {
        // Standalone token (e.g. "Limited", "$280", "500 sp", or title line)
        if (/^(?:bản\s*)?(limited|giới hạn|collab|core|gr|thương mại)/i.test(s)) {
          partial.editionTier = inferEditionTier(s);
        } else if (/^\$\s*\d/.test(s) && !partial.unitPriceUsd) {
          partial.unitPriceUsd = parseSmartNumber(s);
        } else if (i === 0 && !partial.name && s.length <= 90) {
          partial.name = s;
        } else {
          extraNotes.push(s);
        }
      }
    }
  }

  if (!partial.conceptNote && extraNotes.length > 0) {
    partial.conceptNote = extraNotes.join(' · ');
  }
  partial.rawHint = blockLines.join(' ');

  return finalizeParsedItem(partial, options);
}

export function parseAiFashionInput(
  rawText: string,
  options?: {
    defaultDomain?: VentureFashionDomain;
    defaultProductType?: ShowbizFashionProductType;
    brandName?: string;
  },
): ParsedBstFromAi {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { format: 'empty', items: [] };
  }

  // 1. Try JSON first
  const jsonResult = tryParseJsonBlock(trimmed, options);
  if (jsonResult && (jsonResult.items.length > 0 || jsonResult.bstName)) {
    return jsonResult;
  }

  // 2. Try Markdown Table
  const tableResult = tryParseMarkdownTable(trimmed, options);
  if (tableResult && tableResult.items.length > 0) {
    return tableResult;
  }

  // 3. Structured Text / Multi-item Gemini output
  const lines = trimmed.split(/\r?\n/);
  const bstMetaLines: string[] = [];
  const itemBlocks: string[][] = [];
  let currentBlock: string[] = [];

  const isItemStartLine = (rawLine: string, blockHasContent: boolean): boolean => {
    const clean = stripMarkdownDecor(rawLine);
    if (!clean) return false;
    if (/^---+$/.test(clean) || /^===+$/.test(clean)) return true;
    // Numbered item header: "1. ...", "2) ...", "Mẫu 1:", "Sản phẩm 2:", "SP 1:", "Look 1:"
    if (
      /^(?:(?:mẫu|mau|sản phẩm|san pham|sp|item|look)\s*#?\d+\b|\d+\s*[.)]\s+\S)/i.test(clean) &&
      !/^(?:phần|khối|bước|ngân sách|tổng|note|lưu ý)/i.test(clean)
    ) {
      return true;
    }
    // Repeated "Tên SP:" / "Tên sản phẩm:" starts a new item if current block already has a name
    if (
      blockHasContent &&
      /^(?:tên sp|ten sp|tên sản phẩm|ten san pham|tên mẫu|ten mau|product name|name)\s*:/i.test(clean)
    ) {
      return true;
    }
    return false;
  };

  const isPureBstHeaderLine = (rawLine: string): boolean => {
    const clean = stripMarkdownDecor(rawLine);
    return /^(?:tên bst|ten bst|tên bộ sưu tập|tên dự án|mã bst|ma bst|mã đợt|bảng màu chủ đạo|bảng màu bst|phong cách bst|chủ đề|lore|câu chuyện bst|concept bst|ngân sách marketing|chi phí vận hành|trần sản lượng)\s*:/i.test(
      clean,
    );
  };

  for (const rawLine of lines) {
    const clean = stripMarkdownDecor(rawLine);
    if (!clean) {
      // Blank line separates blocks only if we already have multi-field content and next is distinct
      continue;
    }

    if (itemBlocks.length === 0 && currentBlock.length === 0 && isPureBstHeaderLine(rawLine)) {
      bstMetaLines.push(rawLine);
      continue;
    }

    if (/^---+$/.test(clean) || /^===+$/.test(clean)) {
      if (currentBlock.length > 0) {
        itemBlocks.push(currentBlock);
        currentBlock = [];
      }
      continue;
    }

    if (isPureBstHeaderLine(rawLine) && currentBlock.length === 0) {
      bstMetaLines.push(rawLine);
      continue;
    }

    if (isItemStartLine(rawLine, currentBlock.length > 0)) {
      if (currentBlock.length > 0) {
        itemBlocks.push(currentBlock);
      }
      currentBlock = [rawLine];
    } else {
      currentBlock.push(rawLine);
    }
  }
  if (currentBlock.length > 0) {
    itemBlocks.push(currentBlock);
  }

  const bstMeta = extractBstMetaFromLines([...bstMetaLines, ...lines.slice(0, 10)]);

  // Filter out pure BST meta blocks that aren't actual products
  const parsedItems = itemBlocks
    .filter((blk) => {
      const joined = blk.map(stripMarkdownDecor).join(' ').toLowerCase();
      if (blk.length === 1 && isPureBstHeaderLine(blk[0])) return false;
      if (/^(?:tổng kết|summary|ngân sách|ghi chú chung)\b/.test(joined)) return false;
      return true;
    })
    .map((blk, idx) => parseSingleTextBlockToItem(blk, { ...options, index: idx }))
    .filter((x): x is ParsedFashionItemFromAi => Boolean(x));

  // Infer collection fashionLine if all items belong to same type
  let inferredLine: ShowbizFashionProductType | undefined;
  if (parsedItems.length > 0) {
    const types = new Set(parsedItems.map((it) => it.productType));
    if (types.size === 1) {
      inferredLine = Array.from(types)[0];
    } else if (Array.from(types).every((t) => t === 'tops' || t === 'bottoms_set')) {
      inferredLine = 'bottoms_set';
    } else {
      inferredLine = 'custom';
    }
  }

  return {
    format: 'structured_text',
    ...bstMeta,
    fashionLine: inferredLine,
    items: parsedItems,
  };
}

export function parsedItemToVentureProductItem(
  parsed: ParsedFashionItemFromAi,
  extra?: {
    storyDateLabel?: string;
    fashionHouseId?: string;
    fashionHouseName?: string;
    origin?: 'quick_catalog' | 'custom_design' | 'manual';
  },
): ShowbizVentureProductItem {
  return {
    id: `vitem_ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: parsed.name,
    productType: parsed.productType,
    subStyle: parsed.subStyle,
    editionTier: parsed.editionTier,
    unitPriceUsd: parsed.unitPriceUsd,
    unitCostUsd: parsed.unitCostUsd,
    batchQty: parsed.batchQty,
    soldQty: 0,
    origin: extra?.origin || 'custom_design',
    material: parsed.material || undefined,
    colorPattern: parsed.colorPattern || undefined,
    styleVibe: parsed.styleVibe || undefined,
    conceptNote: parsed.conceptNote || undefined,
    releasedStoryDate: extra?.storyDateLabel,
    fashionHouseId: extra?.fashionHouseId,
    fashionHouseName: extra?.fashionHouseName,
    imageMeta: {
      objectType: `${SHOWBIZ_FASHION_LINE_LABELS[parsed.productType]} (${parsed.subStyle})`,
      ...(parsed.colorPattern ? { colors: parsed.colorPattern } : {}),
      styleOrMaterial: [parsed.material, parsed.styleVibe].filter(Boolean).join(' · ') || undefined,
      ...(parsed.keyDetails ? { keyDetails: parsed.keyDetails } : {}),
      ...(parsed.conceptNote ? { caption: parsed.conceptNote } : {}),
    },
  };
}

// ============================================================================
// COORDINATED OUTFIT / LOOKBOOK SET GENERATOR (3-4 MATCHED PIECES)
// ============================================================================

export interface OutfitLookbookTheme {
  id: string;
  label: string;
  shortTag: string;
  colorway: string;
  styleVibe: string;
  lore: string;
  pieces: {
    jacket: {
      nameSuffix: string;
      subStyle: string;
      material: string;
      details: string;
      unitCostUsd: number;
      unitPriceUsd: number;
    };
    tee: {
      nameSuffix: string;
      subStyle: string;
      material: string;
      details: string;
      unitCostUsd: number;
      unitPriceUsd: number;
    };
    pants: {
      nameSuffix: string;
      subStyle: string;
      material: string;
      details: string;
      unitCostUsd: number;
      unitPriceUsd: number;
    };
    shoes: {
      nameSuffix: string;
      subStyle: string;
      material: string;
      details: string;
      unitCostUsd: number;
      unitPriceUsd: number;
    };
  };
}

export const OUTFIT_LOOKBOOK_THEMES: OutfitLookbookTheme[] = [
  {
    id: 'storm_trench_vent',
    label: 'Trench · Riptide · Pressure · Thermal/Vent',
    shortTag: 'Storm Tech-Luxe',
    colorway: 'Storm Slate / Matte Obsidian / Ash Silver',
    styleVibe: 'Tech-Luxury / Storm Archive',
    lore: 'Bộ Lookbook kỹ thuật cao lấy cảm hứng từ áp suất khí động học và cấu trúc áo khoác Trench chống bão — 4 món đồng bộ phom dáng từ đầu đến chân.',
    pieces: {
      jacket: {
        nameSuffix: 'Trench Storm Shell Coat',
        subStyle: 'Technical Trench Coat',
        material: 'Vải 3 lớp Gore-Tech chống nước mờ + Đường ép seam nhiệt',
        details: 'Cổ cao chắn gió, khóa kéo rãnh đôi chống nước, đai eo tháo rời',
        unitCostUsd: 92,
        unitPriceUsd: 360,
      },
      tee: {
        nameSuffix: 'Riptide Thermal/Vent Boxy Tee',
        subStyle: 'Thermal / Vent Knit Tee',
        material: 'Cotton Compact 380gsm phối lưới thoát khí Thermal-Vent sau lưng',
        details: 'Cổ bo dày 3cm, đường cắt raglan tôn vai, logo ép nhiệt phản quang',
        unitCostUsd: 30,
        unitPriceUsd: 125,
      },
      pants: {
        nameSuffix: 'Pressure Articulated Cargo Pants',
        subStyle: 'Technical Cargo Trousers',
        material: 'Nylon Ripstop Nhật co giãn 4 chiều phủ chống bám nước DWR',
        details: 'Đầu gối cắt 3D xếp ly, dây rút ống giày ẩn, túi hộp nam châm',
        unitCostUsd: 52,
        unitPriceUsd: 215,
      },
      shoes: {
        nameSuffix: 'Vent Carbon Trail Runner',
        subStyle: 'Technical Trail Sneaker',
        material: 'Lưới kỹ thuật thoáng khí (Engineered Mesh & Ripstop) + Đế Vibram dày',
        details: 'Khung gót carbon đúc nổi, rãnh thoát khí Vent hai bên thân giày',
        unitCostUsd: 68,
        unitPriceUsd: 265,
      },
    },
  },
  {
    id: 'panda',
    label: 'Panda (Đen / Trắng tương phản)',
    shortTag: 'Panda Monochrome',
    colorway: 'Panda White / Obsidian Black',
    styleVibe: 'Street-Luxury / West Coast',
    lore: 'Bộ Lookbook tương phản Đen-Trắng kinh điển chuẩn streetstyle LA & Seoul, cực ăn ảnh khi nghệ sĩ diện cả set ở hậu trường lẫn sân bay.',
    pieces: {
      jacket: {
        nameSuffix: 'Panda Contrast Varsity Jacket',
        subStyle: 'Varsity Bomber Jacket',
        material: 'Dạ Wool 600gsm đen tuyền phối tay da bê trắng kem',
        details: 'Logo chenille thêu nổi ngực trái, bo gân sọc trắng đen sắc nét',
        unitCostUsd: 78,
        unitPriceUsd: 295,
      },
      tee: {
        nameSuffix: 'Panda Heavyweight 500gsm Boxy Tee',
        subStyle: 'Boxy Oversized Tee',
        material: 'Cotton Heavyweight 500gsm dệt khít đứng phom',
        details: 'In nổi chữ ký mặt lưng, tag kim loại đen mờ sau cổ',
        unitCostUsd: 24,
        unitPriceUsd: 95,
      },
      pants: {
        nameSuffix: 'Panda Contrast-Stitch Wide Trousers',
        subStyle: 'Tailored Wide Trousers',
        material: 'Len Twill dày pha Cotton đứng ống, chỉ nổi trắng tương phản',
        details: '2 ly trước sâu, ống suông phủ mũi giày, khóa cài ẩn',
        unitCostUsd: 46,
        unitPriceUsd: 185,
      },
      shoes: {
        nameSuffix: 'Panda Court Low Sneaker',
        subStyle: 'Low-Top Court Sneaker',
        material: 'Da bê Ý Full-Grain (Italian Calfskin) + Đế cao su lưu hóa',
        details: 'Mảng màu đen-trắng sắc nét, dây sáp bản to, chữ ký dập gót',
        unitCostUsd: 54,
        unitPriceUsd: 210,
      },
    },
  },
  {
    id: 'triple_black',
    label: 'Triple Black (Obsidian Toàn Đen)',
    shortTag: 'Dark Luxury',
    colorway: 'Triple Black / Matte Obsidian',
    styleVibe: 'Dark Luxury / Avant-Garde',
    lore: 'Set đồ toàn đen sắc lạnh chuẩn phong thái ngôi sao đêm diễn và paparazzi, tập trung vào tương phản bề mặt giữa da lì, cotton nặng và kim loại gunmetal.',
    pieces: {
      jacket: {
        nameSuffix: 'Obsidian Cropped Leather Moto',
        subStyle: 'Cropped Leather Biker',
        material: 'Da cừu Ý hạt mịn (Full-Grain Lambskin) đen mờ',
        details: 'Khóa kéo gunmetal rãnh đôi, lót lụa monogram chìm toàn thân',
        unitCostUsd: 94,
        unitPriceUsd: 375,
      },
      tee: {
        nameSuffix: 'Obsidian Washed Studio Tee',
        subStyle: 'Acid-Wash Oversized Tee',
        material: 'Cotton French Terry 420gsm nhuộm pigment đen khói',
        details: 'Vai rớt rộng, đường may ngược raw-edge dọc sống lưng',
        unitCostUsd: 26,
        unitPriceUsd: 105,
      },
      pants: {
        nameSuffix: 'Obsidian Waxed Selvedge Denim',
        subStyle: 'Wide-Leg Selvedge Denim',
        material: 'Denim Selvedge Nhật 14oz phủ sáp đen bóng nhẹ',
        details: 'Đinh tán đen khắc ký hiệu thương hiệu, phom ống suông stacked',
        unitCostUsd: 48,
        unitPriceUsd: 195,
      },
      shoes: {
        nameSuffix: 'Triple Black Carbon Chunky Runner',
        subStyle: 'Chunky Dad Runner',
        material: 'Da lộn đen Nubuck + Sợi Carbon thật + Đế cao su Vibram đen',
        details: 'Phản quang 3M ẩn dưới lưới, hộp nam châm đen nhám',
        unitCostUsd: 66,
        unitPriceUsd: 260,
      },
    },
  },
  {
    id: 'sail_grey',
    label: 'Sail / Grey (Trắng Kem / Xám Khói)',
    shortTag: 'Quiet Luxury',
    colorway: 'Sail Cream / Heather Smoke Grey',
    styleVibe: 'Quiet Luxury / Parisian Minimalist',
    lore: 'Bảng màu Kem Sail & Xám khói tinh tế đậm chất Old Money hiện đại, dễ phối layer từ phòng thu đến thảm đỏ ban ngày.',
    pieces: {
      jacket: {
        nameSuffix: 'Sail Cashmere Boxy Overcoat',
        subStyle: 'Cropped Wool Blazer / Coat',
        material: 'Len Cashmere pha Merino 550gsm mềm mịn giữ phom',
        details: 'Ve áo bản rộng, cúc sừng thật khắc chìm, túi ẩn tinh gọn',
        unitCostUsd: 86,
        unitPriceUsd: 340,
      },
      tee: {
        nameSuffix: 'Sail Mercerized Essential Tee',
        subStyle: 'Tailored Heavy Tee',
        material: 'Cotton Supima Mercerized 340gsm mịn bóng nhẹ',
        details: 'Cổ tròn ôm chuẩn, thêu tone-on-tone cùng màu trước ngực',
        unitCostUsd: 24,
        unitPriceUsd: 98,
      },
      pants: {
        nameSuffix: 'Smoke Grey Double-Pleat Trousers',
        subStyle: 'Tailored Wide Trousers',
        material: 'Len Flannel xám khói Ý đứng dáng không nhăn',
        details: '2 ly sâu cổ điển, lưng thun ẩn bên trong cho cảm giác thoải mái',
        unitCostUsd: 48,
        unitPriceUsd: 190,
      },
      shoes: {
        nameSuffix: 'Sail / Grey Suede Court Low',
        subStyle: 'Low-Top Court Sneaker',
        material: 'Da lộn cao cấp (Nubuck / Suede) xám khói + Đế Sail vintage',
        details: 'Đường khâu tay mũi giày, lót da Nappa kem êm chân',
        unitCostUsd: 56,
        unitPriceUsd: 220,
      },
    },
  },
];

export function buildLookbookOutfitSet(params: {
  themeId: string;
  customColorway?: string;
  brandName: string;
  includeShoes: boolean;
  editionTier: ShowbizFashionEditionTier;
  baseQty?: number;
  storyDateLabel?: string;
  fashionHouseId?: string;
  fashionHouseName?: string;
}): {
  setLabel: string;
  colorway: string;
  styleVibe: string;
  lore: string;
  items: ShowbizVentureProductItem[];
} {
  const theme =
    OUTFIT_LOOKBOOK_THEMES.find((t) => t.id === params.themeId) || OUTFIT_LOOKBOOK_THEMES[0];
  const brand = params.brandName.trim() || 'Wavy';
  const colorway = params.customColorway?.trim() || theme.colorway;
  const tier = params.editionTier;
  const defaultQty =
    typeof params.baseQty === 'number' && params.baseQty >= 1
      ? Math.round(params.baseQty)
      : tier === 'limited'
        ? 200
        : tier === 'collab'
          ? 150
          : 400;

  const pieceSpecs: Array<{
    productType: ShowbizFashionProductType;
    spec: OutfitLookbookTheme['pieces']['jacket'];
    qtyMultiplier: number;
  }> = [
    { productType: 'tops', spec: theme.pieces.jacket, qtyMultiplier: 0.75 },
    { productType: 'tops', spec: theme.pieces.tee, qtyMultiplier: 1.25 },
    { productType: 'bottoms_set', spec: theme.pieces.pants, qtyMultiplier: 1.0 },
    ...(params.includeShoes
      ? [{ productType: 'shoes' as const, spec: theme.pieces.shoes, qtyMultiplier: 0.9 }]
      : []),
  ];

  const stamp = Date.now();
  const items: ShowbizVentureProductItem[] = pieceSpecs.map(({ productType, spec, qtyMultiplier }, idx) => {
    const qty = Math.max(20, Math.round((defaultQty * qtyMultiplier) / 10) * 10);
    const tierPriceBoost = tier === 'limited' ? 1.15 : tier === 'collab' ? 1.25 : 1;
    const unitPriceUsd = Math.round((spec.unitPriceUsd * tierPriceBoost) / 5) * 5;
    const unitCostUsd = Math.round(spec.unitCostUsd * (tier === 'gr' ? 1 : 1.08));
    const lookbookTag = `Full Lookbook [${theme.shortTag} · ${colorway}]`;

    return {
      id: `vitem_set_${stamp}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
      name: `${brand} ${spec.nameSuffix}`,
      productType,
      subStyle: spec.subStyle,
      editionTier: tier,
      unitPriceUsd,
      unitCostUsd,
      batchQty: qty,
      soldQty: 0,
      origin: 'custom_design',
      material: spec.material,
      colorPattern: colorway,
      styleVibe: theme.styleVibe,
      conceptNote: `${lookbookTag} — ${theme.lore}`,
      releasedStoryDate: params.storyDateLabel,
      fashionHouseId: params.fashionHouseId,
      fashionHouseName: params.fashionHouseName,
      imageMeta: {
        objectType: `${SHOWBIZ_FASHION_LINE_LABELS[productType]} (${spec.subStyle})`,
        colors: colorway,
        styleOrMaterial: `${spec.material} · ${theme.styleVibe}`,
        keyDetails: spec.details,
        caption: `${lookbookTag} — ${theme.lore}`,
      },
    };
  });

  return {
    setLabel: theme.label,
    colorway,
    styleVibe: theme.styleVibe,
    lore: theme.lore,
    items,
  };
}
