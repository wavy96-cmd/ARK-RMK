import type {
  ArkState,
  ShowbizBankTransaction,
  ShowbizEconomyState,
  ShowbizNetWorthSnapshot,
  ShowbizPhoneState,
} from '../types/ark';
import { computeShowbizNetWorthSummary, formatUsd } from './showbizEconomy';
import {
  createDefaultStoryClock,
  daysInMonth,
  getStoryClockStamp,
} from './storyClock';

export type NetWorthTimeRange = '7d' | '30d' | 'all';

export type AssetBucketKey =
  | 'cash'
  | 'crypto'
  | 'companyEquity'
  | 'lifestyleAssets';

export interface ShowbizAssetAllocationBucket {
  key: AssetBucketKey;
  label: string;
  shortLabel: string;
  valueUsd: number;
  sharePct: number;
  detailNote: string;
  pnlPct?: number;
  pnlUsd?: number;
  colorHex: string;
  barClass: string;
  textClass: string;
}

export interface ShowbizAssetAllocationSummary {
  totalNetWorthUsd: number;
  cashUsd: number;
  personalCashUsd: number;
  companyCashUsd: number;
  cryptoUsd: number;
  cryptoCostUsd: number;
  cryptoPnlUsd: number;
  cryptoPnlPct: number;
  cryptoCount: number;
  stockUsd: number;
  stockCostUsd: number;
  stockPnlUsd: number;
  stockPnlPct: number;
  founderEquityUsd: number;
  otherVentureEquityUsd: number;
  fashionBrandEquityUsd: number;
  companyEquityUsd: number;
  garageUsd: number;
  wardrobeUsd: number;
  realEstateUsd: number;
  equipmentUsd: number;
  lifestyleAssetsUsd: number;
  buckets: ShowbizAssetAllocationBucket[];
  topDriverKey: AssetBucketKey;
  topDriverLabel: string;
  topDriverReason: string;
}

export interface ShowbizForbesTier {
  id: string;
  rankIndex: number;
  title: string;
  minUsd: number;
  maxUsd: number | null;
  benchmarkPeerName: string;
  benchmarkPeerRole: string;
  benchmarkUsd: number;
}

export interface ShowbizForbesLadderEntry {
  id: string;
  rankLabel: string;
  name: string;
  role: string;
  netWorthUsd: number;
  isMc: boolean;
}

export interface ShowbizWealthRankReport {
  currentTier: ShowbizForbesTier;
  nextTier: ShowbizForbesTier | null;
  progressPct: number;
  remainingToNextUsd: number;
  ladder: ShowbizForbesLadderEntry[];
  analystNote: string;
}

export interface ResolvedNetWorthPoint extends ShowbizNetWorthSnapshot {
  shortDateLabel: string;
  deltaFromPrevUsd: number;
  deltaFromPrevPct: number;
}

const MAX_NET_WORTH_HISTORY = 180;

const SHOWBIZ_FORBES_TIERS: ShowbizForbesTier[] = [
  {
    id: 'indie_rookie',
    rankIndex: 1,
    title: 'Tân binh độc lập',
    minUsd: 0,
    maxUsd: 100_000,
    benchmarkPeerName: 'Nghệ sĩ Indie Phòng thu',
    benchmarkPeerRole: 'Underground · Tự phát hành',
    benchmarkUsd: 45_000,
  },
  {
    id: 'rising_artist',
    rankIndex: 2,
    title: 'Nghệ sĩ đang lên',
    minUsd: 100_000,
    maxUsd: 500_000,
    benchmarkPeerName: 'Ngôi sao Viral Streaming',
    benchmarkPeerRole: 'Top 50 Spotify · Club Tour',
    benchmarkUsd: 280_000,
  },
  {
    id: 'chart_headliner',
    rankIndex: 3,
    title: 'Ngôi sao Bảng xếp hạng',
    minUsd: 500_000,
    maxUsd: 2_000_000,
    benchmarkPeerName: 'Hitmaker Billboard Top 20',
    benchmarkPeerRole: 'Hợp đồng nhãn hàng · Touring',
    benchmarkUsd: 1_250_000,
  },
  {
    id: 'west_coast_millionaire',
    rankIndex: 4,
    title: 'Triệu phú Bờ Tây',
    minUsd: 2_000_000,
    maxUsd: 10_000_000,
    benchmarkPeerName: 'Triệu phú Hip-Hop Bờ Tây',
    benchmarkPeerRole: 'Biệt thự LA · Siêu xe & Brand riêng',
    benchmarkUsd: 5_800_000,
  },
  {
    id: 'multi_hyphenate_icon',
    rankIndex: 5,
    title: 'Biểu tượng Đa ngành',
    minUsd: 10_000_000,
    maxUsd: 50_000_000,
    benchmarkPeerName: 'Đại sứ Toàn cầu & Chủ Hãng đĩa',
    benchmarkPeerRole: 'Front Row Paris · Định giá Hãng riêng',
    benchmarkUsd: 28_000_000,
  },
  {
    id: 'music_fashion_tycoon',
    rankIndex: 6,
    title: 'Tài phiệt Âm nhạc & Thời trang',
    minUsd: 50_000_000,
    maxUsd: 250_000_000,
    benchmarkPeerName: 'Chủ Đế chế Streetwear & Label',
    benchmarkPeerRole: 'Chuỗi BST Sold Out · Danh mục Đầu tư',
    benchmarkUsd: 140_000_000,
  },
  {
    id: 'entertainment_mogul',
    rankIndex: 7,
    title: 'Ông trùm Giải trí',
    minUsd: 250_000_000,
    maxUsd: 1_000_000_000,
    benchmarkPeerName: 'Ông trùm Giải trí Hollywood',
    benchmarkPeerRole: 'Tập đoàn IPO · Master Catalog Toàn cầu',
    benchmarkUsd: 520_000_000,
  },
  {
    id: 'forbes_billionaire',
    rankIndex: 8,
    title: 'Tỷ phú Showbiz Toàn cầu',
    minUsd: 1_000_000_000,
    maxUsd: null,
    benchmarkPeerName: 'Tỷ phú Forbes Showbiz',
    benchmarkPeerRole: 'Đế chế Media, Thời trang & Công nghệ',
    benchmarkUsd: 1_450_000_000,
  },
];

function pad2(n: number): string {
  return String(Math.trunc(n)).padStart(2, '0');
}

function parseDayKey(dayKey: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((dayKey || '').trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (!Number.isFinite(year) || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  return { year, month, day };
}

export function shiftStoryCalendarDate(
  year: number,
  month: number,
  day: number,
  deltaDays: number,
): {
  year: number;
  month: number;
  day: number;
  dayKey: string;
  dateLabel: string;
  shortDateLabel: string;
} {
  let y = Math.trunc(year);
  let m = Math.trunc(month);
  let d = Math.trunc(day) + Math.trunc(deltaDays);

  while (d > daysInMonth(y, m)) {
    d -= daysInMonth(y, m);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  while (d < 1) {
    m -= 1;
    if (m < 1) {
      m = 12;
      y = Math.max(1, y - 1);
    }
    d += daysInMonth(y, m);
  }

  return {
    year: y,
    month: m,
    day: d,
    dayKey: `${String(y).padStart(4, '0')}-${pad2(m)}-${pad2(d)}`,
    dateLabel: `${pad2(d)}/${pad2(m)}/${y}`,
    shortDateLabel: `${pad2(d)}/${pad2(m)}`,
  };
}

export function formatShortStoryDate(dayKey: string, fallbackDateLabel?: string): string {
  const parsed = parseDayKey(dayKey);
  if (parsed) {
    return `${pad2(parsed.day)}/${pad2(parsed.month)}`;
  }
  const clean = (fallbackDateLabel || '').trim();
  if (clean.length >= 5) return clean.slice(0, 5);
  return dayKey.slice(-5);
}

function getSafeStoryClockStamp(state: ArkState) {
  const clock = state.memory?.storyClock || createDefaultStoryClock();
  return {
    clock,
    stamp: getStoryClockStamp(clock),
  };
}

export function computeShowbizAssetAllocation(
  economy: ShowbizEconomyState,
): ShowbizAssetAllocationSummary {
  const summary = computeShowbizNetWorthSummary(economy);
  const assetById = new Map((economy.marketAssets || []).map((a) => [a.id, a]));

  let cryptoUsd = 0;
  let cryptoCostUsd = 0;
  let cryptoCount = 0;
  let stockUsd = 0;
  let stockCostUsd = 0;
  let stockCount = 0;

  for (const h of economy.holdings || []) {
    if (h.quantity <= 0) continue;
    const asset = assetById.get(h.assetId);
    const px = asset ? asset.priceUsd : h.avgCostUsd;
    const val = h.quantity * px;
    const cost = h.quantity * h.avgCostUsd;
    if (asset?.kind === 'crypto') {
      cryptoUsd += val;
      cryptoCostUsd += cost;
      cryptoCount += 1;
    } else {
      stockUsd += val;
      stockCostUsd += cost;
      stockCount += 1;
    }
  }

  cryptoUsd = Number(cryptoUsd.toFixed(2));
  cryptoCostUsd = Number(cryptoCostUsd.toFixed(2));
  const cryptoPnlUsd = Number((cryptoUsd - cryptoCostUsd).toFixed(2));
  const cryptoPnlPct =
    cryptoCostUsd > 0 ? Number(((cryptoPnlUsd / cryptoCostUsd) * 100).toFixed(1)) : 0;

  stockUsd = Number(stockUsd.toFixed(2));
  stockCostUsd = Number(stockCostUsd.toFixed(2));
  const stockPnlUsd = Number((stockUsd - stockCostUsd).toFixed(2));
  const stockPnlPct =
    stockCostUsd > 0 ? Number(((stockPnlUsd / stockCostUsd) * 100).toFixed(1)) : 0;

  let fashionBrandEquityUsd = 0;
  let otherVentureEquityUsd = 0;
  for (const v of economy.ventures || []) {
    if (v.status === 'exited') continue;
    if (v.category === 'fashion_brand' || v.isCollection) {
      fashionBrandEquityUsd += v.valuationUsd;
    } else {
      otherVentureEquityUsd += v.valuationUsd;
    }
  }
  fashionBrandEquityUsd = Number(fashionBrandEquityUsd.toFixed(2));
  otherVentureEquityUsd = Number(otherVentureEquityUsd.toFixed(2));

  const cashUsd = summary.cashUsd;
  const companyEquityUsd = Number(
    (summary.founderEquityValueUsd + stockUsd + otherVentureEquityUsd).toFixed(2),
  );
  const lifestyleAssetsUsd = Number(
    (
      summary.garageValueUsd +
      summary.wardrobeValueUsd +
      summary.realEstateValueUsd +
      summary.equipmentValueUsd +
      summary.flagshipValueUsd +
      fashionBrandEquityUsd
    ).toFixed(2),
  );

  // Total exact parity with computeShowbizNetWorthSummary
  const totalNetWorthUsd = Number(
    Math.max(
      0,
      cashUsd + cryptoUsd + companyEquityUsd + lifestyleAssetsUsd,
    ).toFixed(2),
  );
  const denom = Math.max(1, totalNetWorthUsd);

  const shareOf = (v: number) =>
    totalNetWorthUsd > 0 ? Number(((Math.max(0, v) / denom) * 100).toFixed(1)) : 0;

  const garageCount = (economy.garage || []).length;
  const wardrobeCount = (economy.wardrobe || []).length;
  const realEstateCount = (economy.realEstate || []).length;
  const flagshipCount = (economy.flagshipStores || []).length;

  const lifestyleParts: string[] = [];
  if (flagshipCount > 0) lifestyleParts.push(`${flagshipCount} Flagship`);
  if (garageCount > 0) lifestyleParts.push(`${garageCount} xe`);
  if (wardrobeCount > 0) lifestyleParts.push(`${wardrobeCount} tủ đồ`);
  if (realEstateCount > 0) lifestyleParts.push(`${realEstateCount} BĐS`);
  if (fashionBrandEquityUsd > 0) lifestyleParts.push('BST thương hiệu');

  const companyParts: string[] = [];
  if (economy.companyFounded) {
    companyParts.push(
      economy.companyIsPublicListed
        ? `IPO ${economy.companyTicker || ''}`.trim()
        : `${economy.companyFounderEquityPct ?? 100}% cổ phần tư nhân`,
    );
  }
  if (stockCount > 0) companyParts.push(`${stockCount} mã cổ phiếu`);
  if (otherVentureEquityUsd > 0) companyParts.push('Dự án KD');

  const buckets: ShowbizAssetAllocationBucket[] = [
    {
      key: 'cash',
      label: 'Tiền mặt Ngân hàng',
      shortLabel: 'Tiền mặt',
      valueUsd: cashUsd,
      sharePct: shareOf(cashUsd),
      detailNote:
        economy.companyBalanceUsd > 0
          ? `Cá nhân ${formatUsd(economy.personalBalanceUsd, { compact: true })} · Quỹ Cty ${formatUsd(economy.companyBalanceUsd, { compact: true })}`
          : 'Thanh khoản sẵn sàng giải ngân',
      colorHex: '#10b981',
      barClass: 'bg-emerald-400',
      textClass: 'text-emerald-300',
    },
    {
      key: 'crypto',
      label: 'Danh mục Coin AI',
      shortLabel: 'Coin AI',
      valueUsd: cryptoUsd,
      sharePct: shareOf(cryptoUsd),
      detailNote:
        cryptoCount > 0
          ? `${cryptoCount} mã · ${cryptoPnlUsd >= 0 ? 'Lãi' : 'Lỗ'} ${cryptoPnlPct >= 0 ? '+' : ''}${cryptoPnlPct}%`
          : 'Chưa mở vị thế Coin AI',
      pnlPct: cryptoCount > 0 ? cryptoPnlPct : undefined,
      pnlUsd: cryptoCount > 0 ? cryptoPnlUsd : undefined,
      colorHex: '#38bdf8',
      barClass: 'bg-sky-400',
      textClass: 'text-sky-300',
    },
    {
      key: 'companyEquity',
      label: 'Cổ phần Công ty / IPO',
      shortLabel: 'Công ty·IPO',
      valueUsd: companyEquityUsd,
      sharePct: shareOf(companyEquityUsd),
      detailNote:
        companyParts.length > 0
          ? companyParts.join(' · ')
          : 'Chưa lập công ty / nắm giữ cổ phiếu',
      pnlPct: stockCount > 0 ? stockPnlPct : undefined,
      pnlUsd: stockCount > 0 ? stockPnlUsd : undefined,
      colorHex: '#818cf8',
      barClass: 'bg-indigo-400',
      textClass: 'text-indigo-300',
    },
    {
      key: 'lifestyleAssets',
      label: 'Siêu xe / Tủ đồ & Thương hiệu',
      shortLabel: 'Xe·Tủ đồ',
      valueUsd: lifestyleAssetsUsd,
      sharePct: shareOf(lifestyleAssetsUsd),
      detailNote:
        lifestyleParts.length > 0
          ? lifestyleParts.join(' · ')
          : 'Chưa sở hữu xe, BĐS hay BST',
      colorHex: '#fbbf24',
      barClass: 'bg-amber-400',
      textClass: 'text-amber-300',
    },
  ];

  // Determine strongest growth/wealth driver
  let topDriverKey: AssetBucketKey = 'cash';
  let topDriverLabel = 'Tiền mặt Ngân hàng';
  let topDriverReason = 'Dòng tiền mặt đang đóng vai trò nền tảng chính.';

  if (cryptoUsd > 0 && cryptoPnlPct >= 8 && cryptoPnlUsd > 0) {
    topDriverKey = 'crypto';
    topDriverLabel = 'Danh mục Coin AI';
    topDriverReason = `Đang sinh lời mạnh nhất (+${cryptoPnlPct}% · +${formatUsd(cryptoPnlUsd, { compact: true })}).`;
  } else if (stockUsd > 0 && stockPnlPct >= 8 && stockPnlUsd > 0) {
    topDriverKey = 'companyEquity';
    topDriverLabel = 'Cổ phần Công ty / IPO';
    topDriverReason = `Cổ phiếu & cổ phần tăng trưởng dẫn đầu (+${stockPnlPct}% · +${formatUsd(stockPnlUsd, { compact: true })}).`;
  } else {
    const sorted = [...buckets].sort((a, b) => b.valueUsd - a.valueUsd);
    const lead = sorted[0];
    if (lead && lead.valueUsd > 0) {
      topDriverKey = lead.key;
      topDriverLabel = lead.label;
      if (lead.key === 'companyEquity') {
        topDriverReason = `Chiếm ${lead.sharePct}% tài sản ròng — động lực định giá dài hạn lớn nhất.`;
      } else if (lead.key === 'lifestyleAssets') {
        topDriverReason = `Chiếm ${lead.sharePct}% tài sản ròng — khẳng định vị thế & sức hút thương hiệu.`;
      } else if (lead.key === 'crypto') {
        topDriverReason = `Chiếm ${lead.sharePct}% tài sản ròng — đòn bẩy sinh lời biến động cao.`;
      } else {
        topDriverReason = `Chiếm ${lead.sharePct}% tài sản ròng — nguồn thanh khoản dồi dào sẵn sàng đầu tư.`;
      }
    }
  }

  return {
    totalNetWorthUsd,
    cashUsd,
    personalCashUsd: economy.personalBalanceUsd,
    companyCashUsd: economy.companyBalanceUsd,
    cryptoUsd,
    cryptoCostUsd,
    cryptoPnlUsd,
    cryptoPnlPct,
    cryptoCount,
    stockUsd,
    stockCostUsd,
    stockPnlUsd,
    stockPnlPct,
    founderEquityUsd: summary.founderEquityValueUsd,
    otherVentureEquityUsd,
    fashionBrandEquityUsd,
    companyEquityUsd,
    garageUsd: summary.garageValueUsd,
    wardrobeUsd: summary.wardrobeValueUsd,
    realEstateUsd: summary.realEstateValueUsd,
    equipmentUsd: summary.equipmentValueUsd,
    lifestyleAssetsUsd,
    buckets,
    topDriverKey,
    topDriverLabel,
    topDriverReason,
  };
}

export function classifyTransactionEventLabel(
  tx: ShowbizBankTransaction | undefined,
): string {
  if (!tx) return '';
  const text = `${tx.title || ''} ${tx.note || ''}`.toLowerCase();
  if (/(?:flagship|khai\s*trương\s*cửa\s*hàng|rodeo\s*drive|soho|montaigne|hannam|aoyama)/i.test(text)) {
    return tx.amountUsd >= 0
      ? 'Doanh thu chuỗi cửa hàng Flagship'
      : 'Mở rộng & Nâng cấp Cửa hàng Flagship';
  }
  if (
    /(?:fashion\s*week|front\s*row|runway|paris\s*fashion|milan\s*fashion|seoul\s*fashion|nyfw)/i.test(
      text,
    )
  ) {
    return 'Thù lao & hiệu ứng Fashion Week';
  }
  if (
    /(?:bản\s*quyền|royalty|spotify|billboard|phát\s*hành|stream|album|single|ep|youtube|nhạc|music)/i.test(
      text,
    )
  ) {
    return 'Doanh thu phát hành nhạc';
  }
  if (
    /(?:coin|crypto|btc|eth|sol|fet|tao|rndr|wld|near|aiai|token|depin)/i.test(
      text,
    )
  ) {
    return tx.type === 'trade_sell' || tx.amountUsd > 0
      ? 'Chốt lời đầu tư Coin AI'
      : 'Mua tích lũy Coin AI';
  }
  if (/(?:ipo|lên\s*sàn|cổ\s*tức|gọi\s*vốn|series\s*[ab]|seed\s*round)/i.test(text)) {
    return 'Định giá Công ty / IPO & Gọi vốn';
  }
  if (tx.type === 'trade_sell' || tx.type === 'trade_buy') {
    return tx.type === 'trade_sell'
      ? 'Chốt lời danh mục đầu tư'
      : 'Phân bổ vốn đầu tư thị trường';
  }
  if (/(?:xe|garage|ferrari|lamborghini|porsche|rolls|maybach|g63|mclaren|bugatti|siêu\s*xe)/i.test(text)) {
    return 'Bổ sung Siêu xe vào Garage';
  }
  if (/(?:bđs|bất\s*động\s*sản|biệt\s*thự|penthouse|villa|beverly|mansion|nhà|căn\s*hộ)/i.test(text)) {
    return 'Giao dịch Bất động sản cao cấp';
  }
  if (/(?:tủ\s*đồ|wardrobe|nhà\s*mốt|rick\s*owens|balenciaga|dior|chanel|louis\s*vuitton|chrome\s*hearts|rolex|patek|ap\s)/i.test(text)) {
    return 'Sắm tủ đồ & Phụ kiện xa xỉ';
  }
  if (/(?:bst|bộ\s*sưu\s*tập|sold\s*out|cháy\s*hàng|thương\s*hiệu|dự\s*án)/i.test(text)) {
    return tx.amountUsd >= 0
      ? 'Doanh thu BST & Dự án thương hiệu'
      : 'Đầu tư ra mắt BST mới';
  }
  if (/(?:hợp\s*đồng|contract|đại\s*sứ|nhãn\s*hàng|brand|quảng\s*cáo|catse|cát-xê|show)/i.test(text)) {
    return 'Giải ngân Hợp đồng & Cát-xê';
  }
  if (/(?:studio|micro|mixer|mastering|thiết\s*bị|phòng\s*thu)/i.test(text)) {
    return 'Nâng cấp Phòng thu Studio';
  }
  if (tx.title && tx.title.trim().length > 0) {
    return tx.title.trim().slice(0, 68);
  }
  return tx.amountUsd >= 0 ? 'Dòng tiền thu nhập mới' : 'Chi tiêu & tái đầu tư';
}

export function inferHighlightEventForSnapshot(
  prevEco: ShowbizEconomyState | undefined,
  nextEco: ShowbizEconomyState,
  phone?: ShowbizPhoneState,
  explicitEvent?: string,
): string | undefined {
  if (explicitEvent && explicitEvent.trim()) {
    return explicitEvent.trim().slice(0, 80);
  }

  const nextTx0 = nextEco.transactions?.[0];
  const prevTx0Id = prevEco?.transactions?.[0]?.id;
  if (nextTx0 && nextTx0.id !== prevTx0Id) {
    return classifyTransactionEventLabel(nextTx0);
  }

  if (prevEco) {
    if (!prevEco.companyIsPublicListed && nextEco.companyIsPublicListed) {
      return `IPO thành công ${nextEco.companyTicker || nextEco.companyName}`;
    }
    const prevVal = Number(prevEco.companyPrivateValuationUsd || 0);
    const nextVal = Number(nextEco.companyPrivateValuationUsd || 0);
    if (nextVal - prevVal >= 5_000) {
      const latestFw = phone?.attendedFashionWeekShows?.[0];
      if (latestFw && Date.now() - (latestFw.attendedAt || 0) < 90_000) {
        return `Hiệu ứng Front Row ${latestFw.houseName}`;
      }
      return 'Tăng định giá Công ty & Thương hiệu';
    }

    const prevAlloc = computeShowbizAssetAllocation(prevEco);
    const nextAlloc = computeShowbizAssetAllocation(nextEco);
    const cryptoDelta = nextAlloc.cryptoUsd - prevAlloc.cryptoUsd;
    if (Math.abs(cryptoDelta) >= Math.max(500, prevAlloc.cryptoUsd * 0.03)) {
      return cryptoDelta > 0
        ? 'Lãi biến động danh mục Coin AI'
        : 'Điều chỉnh thị trường Coin AI';
    }
    if ((nextEco.garage?.length || 0) > (prevEco.garage?.length || 0)) {
      return 'Bổ sung Siêu xe vào Garage';
    }
    if ((nextEco.realEstate?.length || 0) > (prevEco.realEstate?.length || 0)) {
      return 'Sở hữu Bất động sản mới';
    }
    if ((nextEco.wardrobe?.length || 0) > (prevEco.wardrobe?.length || 0)) {
      return 'Cập nhật Tủ đồ nhà mốt';
    }
  }

  return undefined;
}

/**
 * Nội suy chuỗi lịch sử tài sản ròng hợp lý (8 điểm ngày truyện) từ sao kê,
 * danh mục đầu tư, sản phẩm nhạc & sự kiện Fashion Week sẵn có trong save cũ
 * để biểu đồ hiển thị đẹp và giàu dữ liệu ngay lập tức.
 */
export function buildInterpolatedNetWorthHistory(
  state: ArkState,
  economy: ShowbizEconomyState,
  phone?: ShowbizPhoneState,
): ShowbizNetWorthSnapshot[] {
  const { stamp } = getSafeStoryClockStamp(state);
  const parsedToday = parseDayKey(stamp.dayKey) || {
    year: 2025,
    month: 6,
    day: 15,
  };
  const nowAlloc = computeShowbizAssetAllocation(economy);
  const nowTotal = Math.max(0, nowAlloc.totalNetWorthUsd);

  // Số ngày lịch sử nội suy (8 ngày -> đủ cho bộ lọc 7 ngày & 30 ngày đẹp mắt)
  const totalPoints = 8;
  const txs = (economy.transactions || []).slice(0, 24);

  // Tập hợp các mốc sự kiện thực từ save để gắn lên đúng các ngày biến động
  const eventPool: Array<{ label: string; impactUsd: number }> = [];
  for (const tx of txs) {
    const label = classifyTransactionEventLabel(tx);
    if (!label) continue;
    // Mua tài sản (xe/BĐS/coin) đổi tiền mặt -> tài sản nên chỉ phản ánh delta thực vừa phải
    const isAssetSwap =
      tx.type === 'trade_buy' ||
      tx.type === 'business_invest' ||
      /(?:xe|bất\s*động\s*sản|tủ\s*đồ|studio)/i.test(label);
    const effectiveImpact = isAssetSwap
      ? Math.round(Math.abs(tx.amountUsd) * 0.14)
      : Math.round(tx.amountUsd);
    eventPool.push({ label, impactUsd: effectiveImpact });
  }

  if ((phone?.attendedFashionWeekShows || []).length > 0) {
    const fw = phone!.attendedFashionWeekShows![0];
    eventPool.push({
      label: `Thù lao & hiệu ứng ${fw.houseName} Fashion Week`,
      impactUsd: Math.max(25_000, fw.brandValueGainUsd || 45_000),
    });
  }
  if ((phone?.musicReleases || []).length > 0) {
    const rel = phone!.musicReleases![0];
    eventPool.push({
      label: `Doanh thu phát hành "${rel.title.slice(0, 28)}"`,
      impactUsd: Math.max(8_000, Math.round(nowTotal * 0.05)),
    });
  }
  if (nowAlloc.cryptoUsd > 0) {
    eventPool.push({
      label:
        nowAlloc.cryptoPnlUsd >= 0
          ? 'Lãi đầu tư Coin AI'
          : 'Biến động danh mục Coin AI',
      impactUsd: Math.round(nowAlloc.cryptoPnlUsd || nowAlloc.cryptoUsd * 0.08),
    });
  }

  // Tính mức nền khởi điểm hợp lý 7 ngày trước dựa trên tổng biến động ròng thực tế
  const sumPositiveFlow = eventPool
    .filter((e) => e.impactUsd > 0)
    .slice(0, 6)
    .reduce((acc, e) => acc + e.impactUsd, 0);

  const boundedGrowth =
    nowTotal > 0
      ? Math.min(nowTotal * 0.34, Math.max(nowTotal * 0.06, sumPositiveFlow * 0.55))
      : 0;
  const startTotal = Math.max(
    nowTotal > 0 ? Math.min(nowTotal, Math.max(500, nowTotal - boundedGrowth)) : 0,
    0,
  );

  // Độ dốc nhẹ từ lịch sử giá thị trường Coin AI / Cổ phiếu (nếu có)
  const cryptoSlope: number[] = [];
  const primaryHolding = (economy.holdings || [])[0];
  const primaryMarket = primaryHolding
    ? (economy.marketAssets || []).find((a) => a.id === primaryHolding.assetId)
    : undefined;
  if (primaryMarket && Array.isArray(primaryMarket.history) && primaryMarket.history.length >= 4) {
    const hist = primaryMarket.history.slice(-totalPoints);
    const lastPx = hist[hist.length - 1] || 1;
    for (const px of hist) {
      cryptoSlope.push(lastPx > 0 ? px / lastPx : 1);
    }
  }

  // Phân bổ sự kiện duy nhất lên các điểm ngày nổi bật (tránh lặp tên sự kiện)
  const usedLabels = new Set<string>();
  const uniqueEvents = eventPool.filter((ev) => {
    const k = ev.label.toLowerCase();
    if (usedLabels.has(k)) return false;
    usedLabels.add(k);
    return true;
  });

  const snapshots: ShowbizNetWorthSnapshot[] = [];
  const baseTs = Date.now();

  for (let i = 0; i < totalPoints; i += 1) {
    const daysAgo = totalPoints - 1 - i;
    const dInfo = shiftStoryCalendarDate(
      parsedToday.year,
      parsedToday.month,
      parsedToday.day,
      -daysAgo,
    );
    const isLast = i === totalPoints - 1;
    const progress = totalPoints > 1 ? i / (totalPoints - 1) : 1;

    // Đường cong mượt tự nhiên có nhịp điều chỉnh nhỏ thực tế (không thẳng tắp giả tạo)
    const easedProgress = Math.pow(progress, 0.88);
    const wave =
      isLast || i === 0
        ? 0
        : Math.sin(i * 1.45) * Math.max(0, nowTotal - startTotal) * 0.085;
    const slopeFactor =
      cryptoSlope.length === totalPoints && nowAlloc.cryptoUsd > 0
        ? 1 + (cryptoSlope[i] - 1) * (nowAlloc.cryptoUsd / Math.max(1, nowTotal)) * 0.45
        : 1;

    const pointTotal = isLast
      ? nowTotal
      : Number(
          Math.max(
            0,
            (startTotal + (nowTotal - startTotal) * easedProgress + wave) * slopeFactor,
          ).toFixed(2),
        );

    const ratio = nowTotal > 0 ? pointTotal / nowTotal : 1;
    const cashPt = isLast
      ? nowAlloc.cashUsd
      : Number((nowAlloc.cashUsd * ratio).toFixed(2));
    const cryptoPt = isLast
      ? nowAlloc.cryptoUsd
      : Number((nowAlloc.cryptoUsd * ratio).toFixed(2));
    const companyPt = isLast
      ? nowAlloc.companyEquityUsd
      : Number((nowAlloc.companyEquityUsd * ratio).toFixed(2));
    const lifestylePt = isLast
      ? nowAlloc.lifestyleAssetsUsd
      : Number(
          Math.max(0, pointTotal - cashPt - cryptoPt - companyPt).toFixed(2),
        );

    let highlightEvent: string | undefined;
    if (i === 0) {
      highlightEvent = 'Mốc ghi nhận tài sản khởi điểm';
    } else if (isLast && uniqueEvents[0]) {
      highlightEvent = uniqueEvents[0].label;
    } else if (i === totalPoints - 3 && uniqueEvents[1]) {
      highlightEvent = uniqueEvents[1].label;
    } else if (i === totalPoints - 5 && uniqueEvents[2]) {
      highlightEvent = uniqueEvents[2].label;
    } else if (i === 2 && uniqueEvents[3]) {
      highlightEvent = uniqueEvents[3].label;
    }

    snapshots.push({
      dayKey: dInfo.dayKey,
      dateLabel: dInfo.dateLabel,
      storyClockMinutes: Math.max(0, stamp.clockMinutes - daysAgo * 24 * 60),
      totalNetWorthUsd: pointTotal,
      cashUsd: cashPt,
      cryptoUsd: cryptoPt,
      companyEquityUsd: companyPt,
      lifestyleAssetsUsd: lifestylePt,
      ...(highlightEvent ? { highlightEvent } : {}),
      interpolated: !isLast,
      updatedAt: baseTs - daysAgo * 60_000,
    });
  }

  return snapshots;
}

/**
 * Tự động ghi nhận snapshot tài sản ròng theo ngày đồng hồ truyện (`storyClock`).
 * Giữ nguyên tham chiếu `economy` nếu không có biến động để tránh re-render thừa.
 */
export function recordNetWorthSnapshot(
  state: ArkState,
  economy: ShowbizEconomyState,
  options?: {
    prevEconomy?: ShowbizEconomyState;
    phone?: ShowbizPhoneState;
    eventNote?: string;
    force?: boolean;
  },
): ShowbizEconomyState {
  const { stamp } = getSafeStoryClockStamp(state);
  const alloc = computeShowbizAssetAllocation(economy);
  const existing = Array.isArray(economy.netWorthHistory)
    ? economy.netWorthHistory
    : [];

  // Bootstrap lịch sử nếu save chưa có đủ dữ liệu biểu đồ
  let history: ShowbizNetWorthSnapshot[] =
    existing.length >= 2
      ? [...existing]
      : buildInterpolatedNetWorthHistory(state, economy, options?.phone);

  const inferredEvent = inferHighlightEventForSnapshot(
    options?.prevEconomy,
    economy,
    options?.phone,
    options?.eventNote,
  );

  const existingIdx = history.findIndex((s) => s.dayKey === stamp.dayKey);
  const prevEntry = existingIdx >= 0 ? history[existingIdx] : undefined;

  // Kiểm tra xem có thay đổi thực sự không để tránh ghi đè vô ích
  if (
    !options?.force &&
    existing.length >= 2 &&
    prevEntry &&
    !prevEntry.interpolated &&
    Math.abs(prevEntry.totalNetWorthUsd - alloc.totalNetWorthUsd) < 1 &&
    Math.abs(prevEntry.cashUsd - alloc.cashUsd) < 1 &&
    Math.abs(prevEntry.cryptoUsd - alloc.cryptoUsd) < 1 &&
    Math.abs(prevEntry.companyEquityUsd - alloc.companyEquityUsd) < 1 &&
    (!inferredEvent || prevEntry.highlightEvent === inferredEvent)
  ) {
    return economy;
  }

  const mergedEvent =
    inferredEvent ||
    (prevEntry?.highlightEvent &&
    prevEntry.highlightEvent !== 'Mốc ghi nhận tài sản khởi điểm'
      ? prevEntry.highlightEvent
      : undefined);

  const nextEntry: ShowbizNetWorthSnapshot = {
    dayKey: stamp.dayKey,
    dateLabel: stamp.dateLabel,
    storyClockMinutes: stamp.clockMinutes,
    totalNetWorthUsd: alloc.totalNetWorthUsd,
    cashUsd: alloc.cashUsd,
    cryptoUsd: alloc.cryptoUsd,
    companyEquityUsd: alloc.companyEquityUsd,
    lifestyleAssetsUsd: alloc.lifestyleAssetsUsd,
    ...(mergedEvent ? { highlightEvent: mergedEvent } : {}),
    interpolated: false,
    updatedAt: Date.now(),
  };

  if (existingIdx >= 0) {
    history[existingIdx] = nextEntry;
  } else {
    history.push(nextEntry);
  }

  // Deduplicate theo dayKey và sắp xếp tăng dần theo ngày truyện
  const byDay = new Map<string, ShowbizNetWorthSnapshot>();
  for (const item of history) {
    if (!item || !item.dayKey) continue;
    const prev = byDay.get(item.dayKey);
    if (!prev || (!item.interpolated && prev.interpolated) || item.updatedAt >= prev.updatedAt) {
      byDay.set(item.dayKey, item);
    }
  }

  const sorted = Array.from(byDay.values())
    .sort((a, b) => a.dayKey.localeCompare(b.dayKey))
    .slice(-MAX_NET_WORTH_HISTORY);

  return {
    ...economy,
    netWorthHistory: sorted,
  };
}

/**
 * Selector thuần (không mutate state) dùng để render Biểu đồ Đường Tài sản Ròng tức thì (0ms).
 * Luôn đồng bộ điểm cuối cùng bên phải với số dư thực tế ngay lúc này.
 */
export function getResolvedNetWorthSeries(
  state: ArkState,
  economy: ShowbizEconomyState,
  phone: ShowbizPhoneState | undefined,
  range: NetWorthTimeRange,
): ResolvedNetWorthPoint[] {
  const { stamp } = getSafeStoryClockStamp(state);
  const liveAlloc = computeShowbizAssetAllocation(economy);
  const rawHistory =
    Array.isArray(economy.netWorthHistory) && economy.netWorthHistory.length >= 2
      ? economy.netWorthHistory
      : buildInterpolatedNetWorthHistory(state, economy, phone);

  const byDay = new Map<string, ShowbizNetWorthSnapshot>();
  for (const item of rawHistory) {
    if (item && item.dayKey) {
      byDay.set(item.dayKey, item);
    }
  }

  const existingToday = byDay.get(stamp.dayKey);
  const fallbackEvent =
    existingToday?.highlightEvent ||
    classifyTransactionEventLabel(economy.transactions?.[0]) ||
    undefined;

  byDay.set(stamp.dayKey, {
    dayKey: stamp.dayKey,
    dateLabel: stamp.dateLabel,
    storyClockMinutes: stamp.clockMinutes,
    totalNetWorthUsd: liveAlloc.totalNetWorthUsd,
    cashUsd: liveAlloc.cashUsd,
    cryptoUsd: liveAlloc.cryptoUsd,
    companyEquityUsd: liveAlloc.companyEquityUsd,
    lifestyleAssetsUsd: liveAlloc.lifestyleAssetsUsd,
    ...(fallbackEvent ? { highlightEvent: fallbackEvent } : {}),
    interpolated: false,
    updatedAt: existingToday?.updatedAt || Date.now(),
  });

  const sortedAll = Array.from(byDay.values()).sort((a, b) =>
    a.dayKey.localeCompare(b.dayKey),
  );

  let sliced = sortedAll;
  if (range === '7d') {
    sliced = sortedAll.slice(-7);
  } else if (range === '30d') {
    sliced = sortedAll.slice(-30);
  }

  return sliced.map((item, idx) => {
    const prev = idx > 0 ? sliced[idx - 1] : null;
    const deltaFromPrevUsd = prev
      ? Number((item.totalNetWorthUsd - prev.totalNetWorthUsd).toFixed(2))
      : 0;
    const deltaFromPrevPct =
      prev && prev.totalNetWorthUsd > 0
        ? Number(((deltaFromPrevUsd / prev.totalNetWorthUsd) * 100).toFixed(2))
        : 0;
    return {
      ...item,
      shortDateLabel: formatShortStoryDate(item.dayKey, item.dateLabel),
      deltaFromPrevUsd,
      deltaFromPrevPct,
    };
  });
}

export function evaluateShowbizWealthRank(
  allocation: ShowbizAssetAllocationSummary,
  economy: ShowbizEconomyState,
  mcName: string,
): ShowbizWealthRankReport {
  const total = Math.max(0, allocation.totalNetWorthUsd);
  let tierIdx = 0;
  for (let i = 0; i < SHOWBIZ_FORBES_TIERS.length; i += 1) {
    const t = SHOWBIZ_FORBES_TIERS[i];
    if (total >= t.minUsd && (t.maxUsd === null || total < t.maxUsd)) {
      tierIdx = i;
      break;
    }
  }

  const currentTier = SHOWBIZ_FORBES_TIERS[tierIdx];
  const nextTier =
    tierIdx + 1 < SHOWBIZ_FORBES_TIERS.length
      ? SHOWBIZ_FORBES_TIERS[tierIdx + 1]
      : null;

  const progressPct = nextTier
    ? Math.max(
        2,
        Math.min(
          100,
          Math.round(
            ((total - currentTier.minUsd) /
              Math.max(1, nextTier.minUsd - currentTier.minUsd)) *
              100,
          ),
        ),
      )
    : 100;

  const remainingToNextUsd = nextTier
    ? Math.max(0, Number((nextTier.minUsd - total).toFixed(2)))
    : 0;

  // Xây dựng thang xếp hạng 3 bậc gọn gàng đặt Main ở giữa người trên & người dưới
  const aboveTier = nextTier || currentTier;
  const belowTier =
    tierIdx > 0 ? SHOWBIZ_FORBES_TIERS[tierIdx - 1] : null;

  const ladder: ShowbizForbesLadderEntry[] = [];
  if (nextTier) {
    ladder.push({
      id: `peer_above_${aboveTier.id}`,
      rankLabel: `Hạng ${aboveTier.rankIndex}/8`,
      name: aboveTier.benchmarkPeerName,
      role: aboveTier.benchmarkPeerRole,
      netWorthUsd: aboveTier.minUsd,
      isMc: false,
    });
  } else {
    ladder.push({
      id: 'peer_global_apex',
      rankLabel: 'Đỉnh Forbes',
      name: 'Top 10 Tỷ phú Giải trí Toàn cầu',
      role: 'Tập đoàn Đa quốc gia · Master Catalog',
      netWorthUsd: Math.max(2_500_000_000, Math.round(total * 1.4)),
      isMc: false,
    });
  }

  const mcRole = economy.companyFounded
    ? `Founder ${economy.companyName}${economy.companyIsPublicListed ? ` (${economy.companyTicker || 'IPO'})` : ''}`
    : `${currentTier.title} · Showbiz`;

  ladder.push({
    id: 'mc_rank_row',
    rankLabel: `Hạng ${currentTier.rankIndex}/8`,
    name: mcName || 'Wavy',
    role: mcRole,
    netWorthUsd: total,
    isMc: true,
  });

  if (belowTier) {
    ladder.push({
      id: `peer_below_${belowTier.id}`,
      rankLabel: `Hạng ${belowTier.rankIndex}/8`,
      name: belowTier.benchmarkPeerName,
      role: belowTier.benchmarkPeerRole,
      netWorthUsd: belowTier.benchmarkUsd,
      isMc: false,
    });
  } else {
    ladder.push({
      id: 'peer_entry',
      rankLabel: 'Mốc khởi đầu',
      name: 'Mặt bằng Tân binh Indie',
      role: 'Chưa có hợp đồng & tài sản lớn',
      netWorthUsd: 12_000,
      isMc: false,
    });
  }

  // Nhận xét thực tế từ giới tài chính (Forbes Showbiz) dựa trên cơ cấu tài sản thật
  const cashShare = allocation.buckets.find((b) => b.key === 'cash')?.sharePct || 0;
  const cryptoShare = allocation.buckets.find((b) => b.key === 'crypto')?.sharePct || 0;
  const companyShare =
    allocation.buckets.find((b) => b.key === 'companyEquity')?.sharePct || 0;
  const lifestyleShare =
    allocation.buckets.find((b) => b.key === 'lifestyleAssets')?.sharePct || 0;

  let analystNote = '';
  if (total >= 250_000_000) {
    analystNote = `Giới phân tích Phố Wall đánh giá ${mcName} đã vượt xa mô hình nghệ sĩ thuần cát-xê, vận hành hệ sinh thái tài sản ngang tầm các đế chế giải trí hàng đầu.`;
  } else if (companyShare >= 40 && economy.companyFounded) {
    analystNote = economy.companyIsPublicListed
      ? `Forbes Showbiz ghi nhận giá trị cổ phiếu ${economy.companyTicker || economy.companyName} đang là đòn bẩy cốt lõi đưa ${mcName} vào nhóm nghệ sĩ sở hữu vốn hóa thực.`
      : `Cổ phần sáng lập tại ${economy.companyName} chiếm ${companyShare}% tổng tài sản — giới đầu tư dự báo định giá sẽ bứt phá mạnh nếu chuẩn bị tốt lộ trình IPO.`;
  } else if (cryptoShare >= 22 && allocation.cryptoPnlUsd > 0) {
    analystNote = `Danh mục Coin AI đang mang lại suất sinh lời vượt trội (+${allocation.cryptoPnlPct}%), giúp tốc độ tích lũy tài sản của ${mcName} bỏ xa mặt bằng nghệ sĩ cùng thế hệ.`;
  } else if (lifestyleShare >= 45) {
    analystNote = `Tỷ trọng tài sản hữu hình & thương hiệu (${lifestyleShare}%) củng cố hình ảnh ngôi sao hạng A; giới tài chính khuyến nghị duy trì thêm dòng tiền đầu tư sinh lời đều.`;
  } else if (cashShare >= 70 && total >= 150_000) {
    analystNote = `Thanh khoản tiền mặt dồi dào (${cashShare}%) tạo lợi thế an toàn cao; đây là thời điểm lý tưởng để phân bổ vào Coin AI, cổ phần công ty hoặc ra mắt BST riêng.`;
  } else if (total < 100_000) {
    analystNote = `Giai đoạn tích lũy nền tảng: mỗi bản phát hành nhạc chất lượng, hợp đồng quảng cáo hoặc giao dịch Coin AI đúng nhịp sẽ nhanh chóng nâng hạng tài sản cho ${mcName}.`;
  } else {
    analystNote = `Cơ cấu tài sản cân bằng giữa dòng tiền và tài sản tăng trưởng giúp ${mcName} giữ vị thế vững vàng ở nhóm "${currentTier.title}".`;
  }

  return {
    currentTier,
    nextTier,
    progressPct,
    remainingToNextUsd,
    ladder,
    analystNote,
  };
}
