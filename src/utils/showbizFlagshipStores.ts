import type {
  ArkState,
  ShowbizBankAccountMode,
  ShowbizBankTransaction,
  ShowbizEconomyState,
  ShowbizFashionWeekCity,
  ShowbizFlagshipCityId,
  ShowbizFlagshipLevel,
  ShowbizFlagshipStore,
  ShowbizPhonePost,
  ShowbizPhoneState,
} from '../types/ark';
import { getVerifiedCelebrityFollowersForStory } from './showbizCelebrityFollowers';
import { formatUsd } from './showbizEconomy';
import { getShowbizMcProfile } from './showbizPhone';
import { createDefaultStoryClock, getStoryClockStamp } from './storyClock';

export interface FlagshipLocationSpec {
  cityId: ShowbizFlagshipCityId;
  districtLabel: string;
  cityLabel: string;
  countryLabel: string;
  tagline: string;
  openCostUsd: number;
  baseDailyRevenueUsd: number;
  baseBrandValuationUsd: number;
  matchingFashionWeekCity?: ShowbizFashionWeekCity;
  architectureVibe: string;
  localVipGuests: string[];
  localPressOutlets: string[];
  sceneHashtags: string[];
}

export interface FlagshipTierSpec {
  level: ShowbizFlagshipLevel;
  name: string;
  shortName: string;
  description: string;
  upgradeCostRatio: number; // relative to location.openCostUsd
  revenueMultiplier: number;
  valuationMultiplier: number;
}

export const SHOWBIZ_FLAGSHIP_TIERS: Record<ShowbizFlagshipLevel, FlagshipTierSpec> = {
  1: {
    level: 1,
    name: 'Boutique Tiêu chuẩn',
    shortName: 'Cấp 1 · Boutique',
    description:
      'Không gian trưng bày tối giản chuẩn nhà mốt, phòng thử đồ riêng và khu trưng bày BST theo mùa.',
    upgradeCostRatio: 0,
    revenueMultiplier: 1.0,
    valuationMultiplier: 1.0,
  },
  2: {
    level: 2,
    name: 'Flagship 2 Tầng Triển lãm Nghệ thuật',
    shortName: 'Cấp 2 · Flagship 2 Tầng',
    description:
      'Mở rộng thông tầng với phòng triển lãm nghệ thuật đương đại, tác phẩm sắp đặt độc bản và khu khách hàng VIC.',
    upgradeCostRatio: 0.6,
    revenueMultiplier: 1.68,
    valuationMultiplier: 1.85,
  },
  3: {
    level: 3,
    name: 'Tổ hợp Thời trang & Café VIP',
    shortName: 'Cấp 3 · Tổ hợp & Café VIP',
    description:
      'Biểu tượng kiến trúc của cả khu phố với lounge Café/Champagne VIP trên sân thượng, studio bespoke và sảnh tiệc riêng.',
    upgradeCostRatio: 1.1,
    revenueMultiplier: 2.65,
    valuationMultiplier: 3.1,
  },
};

export const SHOWBIZ_FLAGSHIP_LOCATIONS: FlagshipLocationSpec[] = [
  {
    cityId: 'rodeo_la',
    districtLabel: 'Rodeo Drive, Beverly Hills',
    cityLabel: 'Los Angeles',
    countryLabel: 'Mỹ',
    tagline: 'Nằm ngay sát mặt tiền Louis Vuitton & Gucci',
    openCostUsd: 2_500_000,
    baseDailyRevenueUsd: 28_500,
    baseBrandValuationUsd: 3_400_000,
    architectureVibe:
      'mặt tiền đá travertine trắng nguyên khối, cửa kính kịch trần đón nắng Beverly Hills',
    localVipGuests: [
      'Zack Bia',
      'Travis Scott',
      'Kendall Jenner',
      'Tyler, The Creator',
      'Hailey Bieber',
      'Metro Boomin',
    ],
    localPressOutlets: ['WWD', 'Complex', 'Vogue US', 'GQ'],
    sceneHashtags: ['RodeoDrive', 'BeverlyHills', 'LAFashion'],
  },
  {
    cityId: 'soho_ny',
    districtLabel: 'SoHo, Manhattan',
    cityLabel: 'New York',
    countryLabel: 'Mỹ',
    tagline: 'Trung tâm streetwear & nghệ thuật đương đại',
    openCostUsd: 2_000_000,
    baseDailyRevenueUsd: 24_000,
    baseBrandValuationUsd: 2_800_000,
    matchingFashionWeekCity: 'new_york',
    architectureVibe:
      'tòa nhà gang đúc cổ điển SoHo cải tạo phong cách industrial-luxury cùng ánh sáng gallery',
    localVipGuests: [
      'A$AP Rocky',
      'Bella Hadid',
      'Ice Spice',
      'Gigi Hadid',
      'Central Cee',
      'Zack Bia',
    ],
    localPressOutlets: ['Hypebeast', 'Highsnobiety', 'New York Magazine', 'Vogue'],
    sceneHashtags: ['SoHoNYC', 'Manhattan', 'NYStreetwear'],
  },
  {
    cityId: 'montaigne_paris',
    districtLabel: 'Le Marais / Avenue Montaigne',
    cityLabel: 'Paris',
    countryLabel: 'Pháp',
    tagline: 'Khẳng định vị thế High-Fashion quốc tế',
    openCostUsd: 3_500_000,
    baseDailyRevenueUsd: 42_500,
    baseBrandValuationUsd: 5_200_000,
    matchingFashionWeekCity: 'paris',
    architectureVibe:
      'kiến trúc Haussmann cổ điển pha thép đen và đá cẩm thạch đen chuẩn nhà mốt Paris',
    localVipGuests: [
      'Pharrell Williams',
      'Timothée Chalamet',
      'Bella Hadid',
      'Rihanna',
      'Aya Nakamura',
      'Giám đốc Thời trang Vogue Paris',
    ],
    localPressOutlets: ['Vogue France', 'Elle Paris', 'Business of Fashion', 'W Magazine'],
    sceneHashtags: ['ParisFlagship', 'AvenueMontaigne', 'HighFashion'],
  },
  {
    cityId: 'hannam_seoul',
    districtLabel: 'Hannam-dong / Apgujeong',
    cityLabel: 'Seoul',
    countryLabel: 'Hàn Quốc',
    tagline: 'Thu hút cực mạnh tệp khách hàng K-Pop & sao Hàn',
    openCostUsd: 1_800_000,
    baseDailyRevenueUsd: 22_500,
    baseBrandValuationUsd: 2_600_000,
    matchingFashionWeekCity: 'seoul',
    architectureVibe:
      'khối bê tông kiến trúc tối giản kiểu Seoul kết hợp sân vườn nội khu và phòng VIP kín đáo cho nghệ sĩ',
    localVipGuests: [
      'G-Dragon',
      'Jennie (BLACKPINK)',
      'Rosé (BLACKPINK)',
      'Jungkook (BTS)',
      'Wonyoung (IVE)',
      'Cha Eun-woo',
    ],
    localPressOutlets: ['Vogue Korea', 'W Korea', 'Dazed Korea', 'Dispatch'],
    sceneHashtags: ['HannamDong', 'SeoulFlagship', 'KFashion'],
  },
  {
    cityId: 'aoyama_tokyo',
    districtLabel: 'Aoyama / Shibuya',
    cityLabel: 'Tokyo',
    countryLabel: 'Nhật Bản',
    tagline: 'Thánh địa thời trang đường phố châu Á',
    openCostUsd: 2_200_000,
    baseDailyRevenueUsd: 27_000,
    baseBrandValuationUsd: 3_200_000,
    architectureVibe:
      'kiến trúc kính và gỗ tuyết tùng Nhật Bản đương đại, đậm tinh thần thủ công Aoyama',
    localVipGuests: [
      'Nigo',
      'Hiroshi Fujiwara',
      'Verdy',
      'Kiko Mizuhara',
      'Yoon Ahn (AMBUSH)',
      'Nana Komatsu',
    ],
    localPressOutlets: ['Vogue Japan', 'Hypebeast JP', 'POPEYE', 'WWD Japan'],
    sceneHashtags: ['AoyamaTokyo', 'Shibuya', 'TokyoStreetwear'],
  },
];

export function getFlagshipLocationSpec(
  cityId: ShowbizFlagshipCityId,
): FlagshipLocationSpec {
  return (
    SHOWBIZ_FLAGSHIP_LOCATIONS.find((loc) => loc.cityId === cityId) ||
    SHOWBIZ_FLAGSHIP_LOCATIONS[0]
  );
}

export function getFlagshipUpgradeCostUsd(
  cityId: ShowbizFlagshipCityId,
  nextLevel: 2 | 3,
): number {
  const loc = getFlagshipLocationSpec(cityId);
  const tier = SHOWBIZ_FLAGSHIP_TIERS[nextLevel];
  return Math.round(loc.openCostUsd * tier.upgradeCostRatio);
}

export function computeFlagshipStoreValuationUsd(
  cityId: ShowbizFlagshipCityId,
  level: ShowbizFlagshipLevel,
  vipEventsCount = 0,
): number {
  const loc = getFlagshipLocationSpec(cityId);
  const tier = SHOWBIZ_FLAGSHIP_TIERS[level];
  const eventHalo = Math.min(1_200_000, Math.max(0, vipEventsCount) * 220_000);
  return Math.round(loc.baseBrandValuationUsd * tier.valuationMultiplier + eventHalo);
}

export interface FlagshipCoreGrStockItem {
  ventureId: string;
  ventureName: string;
  dropCode?: string;
  itemId: string;
  name: string;
  subStyle?: string;
  unitPriceUsd: number;
  batchQty: number;
  soldQty: number;
  availableQty: number;
  restockCount: number;
  imageData?: string;
}

export interface FlagshipCoreGrDistributionSummary {
  items: FlagshipCoreGrStockItem[];
  inStockCount: number;
  totalAvailableUnits: number;
  totalBatchUnits: number;
  restockedCount: number;
  coreGrBonusPct: number;
}

/**
 * Tự động quét & phân phối toàn bộ các mẫu thuộc Bản Thương Mại (Core / GR) từ mọi BST thời trang đang hoạt động
 * lên kệ của tất cả Cửa hàng Flagship đang sở hữu, tự động cộng hưởng tăng doanh thu bán lẻ hàng ngày.
 */
export function getFlagshipAutoDistributedCoreItems(
  economy: ShowbizEconomyState,
): FlagshipCoreGrDistributionSummary {
  const items: FlagshipCoreGrStockItem[] = [];
  let inStockCount = 0;
  let totalAvailableUnits = 0;
  let totalBatchUnits = 0;
  let restockedCount = 0;

  for (const v of economy.ventures || []) {
    if (v.status === 'exited' || !Array.isArray(v.items) || v.items.length === 0) continue;
    for (const it of v.items) {
      if ((it.editionTier || 'gr') !== 'gr') continue;
      const availableQty = Math.max(0, it.batchQty - it.soldQty);
      const rCount = it.restockCount || 0;
      items.push({
        ventureId: v.id,
        ventureName: v.name,
        dropCode: v.dropCode,
        itemId: it.id,
        name: it.name,
        subStyle: it.subStyle,
        unitPriceUsd: it.unitPriceUsd,
        batchQty: it.batchQty,
        soldQty: it.soldQty,
        availableQty,
        restockCount: rCount,
        imageData: it.imageData || v.coverImageData,
      });
      if (availableQty > 0) {
        inStockCount += 1;
        totalAvailableUnits += availableQty;
      }
      totalBatchUnits += it.batchQty;
      if (rCount > 0) restockedCount += 1;
    }
  }

  // Mỗi mẫu Core GR còn hàng trên kệ tăng +6% (tối đa +36%) + chiều sâu kho hàng loạt (+4% mỗi 2.500 sp tồn kho, tối đa +34%) => tối đa +70% doanh thu bán lẻ/ngày
  const skuPct = Math.min(36, inStockCount * 6);
  const volumePct =
    totalAvailableUnits > 0
      ? Math.min(34, Math.max(2, Math.floor(totalAvailableUnits / 2_500) * 4 + (totalAvailableUnits >= 500 ? 4 : 0)))
      : 0;
  const coreGrBonusPct = inStockCount > 0 ? Math.min(70, skuPct + volumePct) : 0;

  return {
    items,
    inStockCount,
    totalAvailableUnits,
    totalBatchUnits,
    restockedCount,
    coreGrBonusPct,
  };
}

export interface FlagshipRevenueEstimate {
  dailyRevenueUsd: number;
  baseUsd: number;
  bstBonusPct: number;
  coreGrBonusPct: number;
  coreGrSkuCount: number;
  coreGrAvailableUnits: number;
  fashionWeekBonusPct: number;
  fameBonusPct: number;
  totalMultiplier: number;
  driverNotes: string[];
}

export function estimateFlagshipDailyRevenue(
  storeOrCity: ShowbizFlagshipStore | { cityId: ShowbizFlagshipCityId; level: ShowbizFlagshipLevel; vipEventsCount?: number },
  economy: ShowbizEconomyState,
  phone: ShowbizPhoneState | undefined,
): FlagshipRevenueEstimate {
  const loc = getFlagshipLocationSpec(storeOrCity.cityId);
  const tier = SHOWBIZ_FLAGSHIP_TIERS[storeOrCity.level];
  const baseUsd = Math.round(loc.baseDailyRevenueUsd * tier.revenueMultiplier);

  // 1. Hệ số từ BST quần áo / giày / phụ kiện Main đã phát hành
  const fashionVentures = (economy.ventures || []).filter(
    (v) => v.category === 'fashion_brand' || v.isCollection,
  );
  const publishedShopItems = (economy.publishedFashionShopProducts || []).length;
  const soldOutBstCount = fashionVentures.filter((v) => v.soldOut).length;
  const bstCount = fashionVentures.length + (publishedShopItems > 0 ? 1 : 0);
  const bstBonusPct = Math.min(
    90,
    bstCount * 18 + soldOutBstCount * 16 + Math.min(15, publishedShopItems * 3),
  );

  // 2. Hệ số từ sự kiện Fashion Week đã tham dự
  const attendedFw = phone?.attendedFashionWeekShows || [];
  const sameCityFw = loc.matchingFashionWeekCity
    ? attendedFw.some((s) => s.city === loc.matchingFashionWeekCity)
    : false;
  const fashionWeekBonusPct =
    attendedFw.length === 0
      ? 0
      : sameCityFw
        ? Math.min(50, 32 + (attendedFw.length - 1) * 6)
        : Math.min(35, 18 + (attendedFw.length - 1) * 5);

  // 3. Hệ số sức hút thương hiệu từ Follower & Tiệc VIP tại cửa hàng
  const followers = phone?.creatorStats?.instaFollowers || 0;
  const followerPct =
    followers >= 20_000_000
      ? 24
      : followers >= 5_000_000
        ? 16
        : followers >= 1_000_000
          ? 10
          : followers >= 200_000
            ? 5
            : 0;
  const vipPct = Math.min(18, Math.max(0, storeOrCity.vipEventsCount || 0) * 6);
  const fameBonusPct = followerPct + vipPct;

  const coreGrDist = getFlagshipAutoDistributedCoreItems(economy);
  const coreGrBonusPct = coreGrDist.coreGrBonusPct;

  const totalMultiplier = Number(
    (1 + (bstBonusPct + coreGrBonusPct + fashionWeekBonusPct + fameBonusPct) / 100).toFixed(2),
  );
  const dailyRevenueUsd = Math.round(baseUsd * totalMultiplier);

  const driverNotes: string[] = [];
  if (coreGrBonusPct > 0) {
    driverNotes.push(
      `Kệ Core GR (${coreGrDist.inStockCount} mẫu · ${coreGrDist.totalAvailableUnits.toLocaleString('en-US')} sp) +${coreGrBonusPct}%`,
    );
  }
  if (bstBonusPct > 0) driverNotes.push(`BST thời trang +${bstBonusPct}%`);
  if (fashionWeekBonusPct > 0)
    driverNotes.push(
      sameCityFw
        ? `Hiệu ứng Fashion Week bản địa +${fashionWeekBonusPct}%`
        : `Hiệu ứng Fashion Week +${fashionWeekBonusPct}%`,
    );
  if (fameBonusPct > 0) driverNotes.push(`Độ phủ sóng & VIP +${fameBonusPct}%`);

  return {
    dailyRevenueUsd,
    baseUsd,
    bstBonusPct,
    coreGrBonusPct,
    coreGrSkuCount: coreGrDist.inStockCount,
    coreGrAvailableUnits: coreGrDist.totalAvailableUnits,
    fashionWeekBonusPct,
    fameBonusPct,
    totalMultiplier,
    driverNotes,
  };
}

export function resolveFlagshipBrandName(
  state: ArkState,
  economy: ShowbizEconomyState,
): string {
  const fashionVenture = (economy.ventures || []).find(
    (v) => (v.category === 'fashion_brand' || v.isCollection) && v.name?.trim(),
  );
  if (economy.companyFounded && economy.companyName?.trim()) {
    return economy.companyName.trim();
  }
  if (fashionVenture?.name?.trim()) {
    return fashionVenture.name.trim();
  }
  const mc = getShowbizMcProfile(state);
  return `${mc.name || 'Wavy'} Atelier`;
}

function daysBetweenDayKeys(prevKey: string | undefined, nextKey: string): number {
  if (!prevKey || prevKey === nextKey) return 0;
  const p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(prevKey);
  const n = /^(\d{4})-(\d{2})-(\d{2})$/.exec(nextKey);
  if (!p || !n) return 1;
  const prevUtc = Date.UTC(Number(p[1]), Number(p[2]) - 1, Number(p[3]));
  const nextUtc = Date.UTC(Number(n[1]), Number(n[2]) - 1, Number(n[3]));
  const diff = Math.round((nextUtc - prevUtc) / (24 * 60 * 60 * 1000));
  if (diff <= 0) return 0;
  return Math.min(14, diff);
}

export function openShowbizFlagshipStore(
  state: ArkState,
  phone: ShowbizPhoneState,
  economy: ShowbizEconomyState,
  cityId: ShowbizFlagshipCityId,
  account: ShowbizBankAccountMode,
): { ok: true; nextEconomy: ShowbizEconomyState; store: ShowbizFlagshipStore } | { ok: false; error: string } {
  const loc = getFlagshipLocationSpec(cityId);
  const existing = economy.flagshipStores || [];
  if (existing.some((s) => s.cityId === cityId)) {
    return {
      ok: false,
      error: `Bạn đã sở hữu Flagship Store tại ${loc.districtLabel} (${loc.cityLabel}).`,
    };
  }

  const payAccount: ShowbizBankAccountMode =
    account === 'company' && economy.companyFounded ? 'company' : 'personal';
  const available =
    payAccount === 'company' ? economy.companyBalanceUsd : economy.personalBalanceUsd;
  if (available < loc.openCostUsd) {
    const accLabel = payAccount === 'company' ? 'Quỹ Công ty' : 'Tài khoản Cá nhân';
    return {
      ok: false,
      error: `${accLabel} không đủ ${formatUsd(loc.openCostUsd)} để mở Flagship tại ${loc.districtLabel} (hiện có ${formatUsd(available)}).`,
    };
  }

  const clock = state.memory?.storyClock || createDefaultStoryClock();
  const stamp = getStoryClockStamp(clock);
  const now = Date.now();
  const brandName = resolveFlagshipBrandName(state, economy);
  const initialValuation = computeFlagshipStoreValuationUsd(cityId, 1, 0);

  const newStore: ShowbizFlagshipStore = {
    id: `flagship_${cityId}_${now.toString(36)}`,
    cityId,
    brandName,
    districtLabel: loc.districtLabel,
    cityLabel: loc.cityLabel,
    level: 1,
    investedUsd: loc.openCostUsd,
    brandValuationUsd: initialValuation,
    totalRevenueUsd: 0,
    daysOperated: 0,
    lastSettledStoryDayKey: stamp.dayKey,
    openedStoryDateLabel: stamp.dateLabel,
    grandOpeningHosted: false,
    vipEventsCount: 0,
    account: payAccount,
    openedAt: now,
  };

  const tx: ShowbizBankTransaction = {
    id: `tx_flagship_open_${cityId}_${now.toString(36)}`,
    account: payAccount,
    type: 'business_invest',
    title: `Mở Cửa hàng Flagship · ${loc.districtLabel} (${loc.cityLabel})`,
    amountUsd: -loc.openCostUsd,
    note: `${brandName} · Cấp 1 (Boutique Tiêu chuẩn) · Định giá thương hiệu +${formatUsd(initialValuation, { compact: true })}`,
    createdAt: now,
  };

  const nextPrivateValuation = economy.companyFounded
    ? Math.round(
        Math.max(
          economy.companyPrivateValuationUsd || economy.companyCharterCapitalUsd || 500_000,
          (economy.companyPrivateValuationUsd || economy.companyCharterCapitalUsd || 500_000) +
            Math.round(initialValuation * 0.85),
        ),
      )
    : economy.companyPrivateValuationUsd;

  const nextEconomy: ShowbizEconomyState = {
    ...economy,
    personalBalanceUsd:
      payAccount === 'personal'
        ? Number((economy.personalBalanceUsd - loc.openCostUsd).toFixed(2))
        : economy.personalBalanceUsd,
    companyBalanceUsd:
      payAccount === 'company'
        ? Number((economy.companyBalanceUsd - loc.openCostUsd).toFixed(2))
        : economy.companyBalanceUsd,
    ...(economy.companyFounded
      ? { companyPrivateValuationUsd: nextPrivateValuation }
      : {}),
    flagshipStores: [newStore, ...existing],
    transactions: [tx, ...(economy.transactions || [])].slice(0, 120),
  };

  return { ok: true, nextEconomy, store: newStore };
}

export function upgradeShowbizFlagshipStore(
  economy: ShowbizEconomyState,
  storeId: string,
  account: ShowbizBankAccountMode,
): { ok: true; nextEconomy: ShowbizEconomyState; store: ShowbizFlagshipStore; nextTierName: string } | { ok: false; error: string } {
  const existing = economy.flagshipStores || [];
  const target = existing.find((s) => s.id === storeId);
  if (!target) {
    return { ok: false, error: 'Không tìm thấy cửa hàng Flagship cần nâng cấp.' };
  }
  if (target.level >= 3) {
    return { ok: false, error: 'Cửa hàng này đã đạt cấp độ tối đa (Tổ hợp Thời trang & Café VIP).' };
  }

  const nextLevel = (target.level + 1) as 2 | 3;
  const costUsd = getFlagshipUpgradeCostUsd(target.cityId, nextLevel);
  const payAccount: ShowbizBankAccountMode =
    account === 'company' && economy.companyFounded ? 'company' : 'personal';
  const available =
    payAccount === 'company' ? economy.companyBalanceUsd : economy.personalBalanceUsd;
  if (available < costUsd) {
    const accLabel = payAccount === 'company' ? 'Quỹ Công ty' : 'Tài khoản Cá nhân';
    return {
      ok: false,
      error: `${accLabel} cần ${formatUsd(costUsd)} để nâng cấp lên ${SHOWBIZ_FLAGSHIP_TIERS[nextLevel].name} (hiện có ${formatUsd(available)}).`,
    };
  }

  const nextTier = SHOWBIZ_FLAGSHIP_TIERS[nextLevel];
  const nextValuation = computeFlagshipStoreValuationUsd(
    target.cityId,
    nextLevel,
    target.vipEventsCount || 0,
  );
  const valuationDelta = Math.max(0, nextValuation - target.brandValuationUsd);
  const now = Date.now();

  const updatedStore: ShowbizFlagshipStore = {
    ...target,
    level: nextLevel,
    investedUsd: target.investedUsd + costUsd,
    brandValuationUsd: nextValuation,
  };

  const tx: ShowbizBankTransaction = {
    id: `tx_flagship_upg_${target.cityId}_lv${nextLevel}_${now.toString(36)}`,
    account: payAccount,
    type: 'business_invest',
    title: `Nâng cấp Flagship ${target.districtLabel} -> ${nextTier.name}`,
    amountUsd: -costUsd,
    note: `Cấp ${nextLevel}/3 · Định giá thương hiệu +${formatUsd(valuationDelta, { compact: true })}`,
    createdAt: now,
  };

  const nextPrivateValuation = economy.companyFounded
    ? Math.round(
        Math.max(
          economy.companyPrivateValuationUsd || economy.companyCharterCapitalUsd || 500_000,
          (economy.companyPrivateValuationUsd || economy.companyCharterCapitalUsd || 500_000) +
            Math.round(valuationDelta * 0.9),
        ),
      )
    : economy.companyPrivateValuationUsd;

  const nextEconomy: ShowbizEconomyState = {
    ...economy,
    personalBalanceUsd:
      payAccount === 'personal'
        ? Number((economy.personalBalanceUsd - costUsd).toFixed(2))
        : economy.personalBalanceUsd,
    companyBalanceUsd:
      payAccount === 'company'
        ? Number((economy.companyBalanceUsd - costUsd).toFixed(2))
        : economy.companyBalanceUsd,
    ...(economy.companyFounded
      ? { companyPrivateValuationUsd: nextPrivateValuation }
      : {}),
    flagshipStores: existing.map((s) => (s.id === storeId ? updatedStore : s)),
    transactions: [tx, ...(economy.transactions || [])].slice(0, 120),
  };

  return {
    ok: true,
    nextEconomy,
    store: updatedStore,
    nextTierName: nextTier.name,
  };
}

/**
 * Chốt doanh thu bán lẻ thụ động hàng ngày của chuỗi Cửa hàng Flagship theo đồng hồ truyện (`storyClock`).
 */
export function settleFlagshipStoresByStoryClock(
  state: ArkState,
  phone: ShowbizPhoneState | undefined,
  economy: ShowbizEconomyState,
  dayKeyOverride?: string,
  dateLabelOverride?: string,
): {
  nextEconomy: ShowbizEconomyState;
  settledStoresCount: number;
  totalRevenueUsd: number;
} {
  const stores = economy.flagshipStores || [];
  if (stores.length === 0) {
    return { nextEconomy: economy, settledStoresCount: 0, totalRevenueUsd: 0 };
  }

  const clock = state.memory?.storyClock || createDefaultStoryClock();
  const stamp = getStoryClockStamp(clock);
  const targetDayKey = dayKeyOverride || stamp.dayKey;
  const targetDateLabel = dateLabelOverride || stamp.dateLabel;

  let settledStoresCount = 0;
  let totalRevenueUsd = 0;
  let personalAdd = 0;
  let companyAdd = 0;

  const updatedStores = stores.map((store) => {
    const elapsedDays = daysBetweenDayKeys(store.lastSettledStoryDayKey, targetDayKey);
    if (elapsedDays <= 0) return store;

    const est = estimateFlagshipDailyRevenue(store, economy, phone);
    // Biến động bán lẻ thực tế nhẹ +/-6% theo ngày truyện (deterministic theo dayKey + cityId)
    const hashSeed = `${targetDayKey}_${store.cityId}`
      .split('')
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const variance = 0.94 + ((hashSeed % 13) / 100);
    const dailyNet = Math.round(est.dailyRevenueUsd * variance);
    const periodRevenue = dailyNet * elapsedDays;

    settledStoresCount += 1;
    totalRevenueUsd += periodRevenue;

    const creditCompany = economy.companyFounded && store.account === 'company';
    if (creditCompany) {
      companyAdd += periodRevenue;
    } else {
      personalAdd += periodRevenue;
    }

    return {
      ...store,
      totalRevenueUsd: Number((store.totalRevenueUsd + periodRevenue).toFixed(2)),
      daysOperated: (store.daysOperated || 0) + elapsedDays,
      lastSettledStoryDayKey: targetDayKey,
      lastDailyRevenueUsd: dailyNet,
    };
  });

  if (settledStoresCount === 0 || totalRevenueUsd <= 0) {
    return { nextEconomy: economy, settledStoresCount: 0, totalRevenueUsd: 0 };
  }

  const now = Date.now();
  const coreDist = getFlagshipAutoDistributedCoreItems(economy);
  const coreNoteSuffix =
    coreDist.inStockCount > 0
      ? ` · Đồng bộ ${coreDist.inStockCount} mẫu Core GR (+${coreDist.coreGrBonusPct}%)`
      : '';
  const newTxs: ShowbizBankTransaction[] = [];
  if (companyAdd > 0) {
    newTxs.push({
      id: `tx_flagship_rev_co_${targetDayKey}_${now.toString(36)}`,
      account: 'company',
      type: 'business_profit',
      title: `Doanh thu chuỗi Flagship (${settledStoresCount} cửa hàng · ${targetDateLabel})`,
      amountUsd: companyAdd,
      note: `Doanh thu bán lẻ tại ${updatedStores.map((s) => s.cityLabel).slice(0, 3).join(', ')}${coreNoteSuffix}`.slice(
        0,
        140,
      ),
      createdAt: now,
    });
  }
  if (personalAdd > 0) {
    newTxs.push({
      id: `tx_flagship_rev_per_${targetDayKey}_${now.toString(36)}`,
      account: 'personal',
      type: 'business_profit',
      title: `Doanh thu chuỗi Flagship (${settledStoresCount} cửa hàng · ${targetDateLabel})`,
      amountUsd: personalAdd,
      note: `Doanh thu bán lẻ tại ${updatedStores.map((s) => s.cityLabel).slice(0, 3).join(', ')}${coreNoteSuffix}`.slice(
        0,
        140,
      ),
      createdAt: now,
    });
  }

  const nextEconomy: ShowbizEconomyState = {
    ...economy,
    personalBalanceUsd: Number((economy.personalBalanceUsd + personalAdd).toFixed(2)),
    companyBalanceUsd: Number((economy.companyBalanceUsd + companyAdd).toFixed(2)),
    flagshipStores: updatedStores,
    transactions: [...newTxs, ...(economy.transactions || [])].slice(0, 120),
  };

  return { nextEconomy, settledStoresCount, totalRevenueUsd };
}

export interface FlagshipVipGuestSummary {
  innerCircleGuests: string[];
  localSceneGuests: string[];
  allGuests: string[];
}

/**
 * Chọn lọc dàn khách mời VIP thực tế cho Tiệc Khai trương / Ra mắt BST tại Flagship:
 * - Ưu tiên nghệ sĩ thực sự đang follow Main & liên hệ thân thiết trong truyện
 * - Bổ sung dàn sao bản địa đúng khu vực (VD: Rodeo Drive -> Zack Bia, nghệ sĩ LA; Hannam-dong -> sao Hàn/K-Pop)
 */
export function resolveFlagshipVipGuestList(
  state: ArkState,
  phone: ShowbizPhoneState,
  cityId: ShowbizFlagshipCityId,
): FlagshipVipGuestSummary {
  const loc = getFlagshipLocationSpec(cityId);
  const mc = getShowbizMcProfile(state);
  const mcLower = (mc.name || '').toLowerCase();

  const innerCircle: string[] = [];
  const seen = new Set<string>();
  const addUnique = (arr: string[], rawName: string, limit: number) => {
    const clean = (rawName || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (key === mcLower || seen.has(key) || arr.length >= limit) return;
    seen.add(key);
    arr.push(clean);
  };

  // 1. Các ngôi sao THỰC SỰ đang follow Main trên MXH
  const verifiedFollowers = getVerifiedCelebrityFollowersForStory(state, phone);
  for (const f of verifiedFollowers) {
    addUnique(innerCircle, f.name, 3);
  }

  // 2. Liên hệ thân thiết / nghệ sĩ đã trao đổi DM trong Điện thoại Showbiz
  for (const c of phone.contacts || []) {
    if (c.contactChannel === 'fan' || c.contactChannel === 'stranger') continue;
    if ((phone.dmThreads?.[c.id] || []).length > 0 || c.verified) {
      addUnique(innerCircle, c.name, 4);
    }
  }

  // 3. Dàn sao bản địa & giới thời trang đặc trưng của từng kinh đô
  const localScene: string[] = [];
  for (const localName of loc.localVipGuests) {
    addUnique(localScene, localName, 4);
  }

  const allGuests = [...innerCircle.slice(0, 3), ...localScene].slice(0, 6);
  return {
    innerCircleGuests: innerCircle.slice(0, 3),
    localSceneGuests: localScene.slice(0, 4),
    allGuests,
  };
}

export function buildFlagshipVipEventPayload(params: {
  state: ArkState;
  phone: ShowbizPhoneState;
  economy: ShowbizEconomyState;
  store: ShowbizFlagshipStore;
}): {
  ok: true;
  mode: 'grand_opening' | 'bst_launch';
  storyPrompt: string;
  socialPost: ShowbizPhonePost;
  nextEconomy: ShowbizEconomyState;
  guestNames: string[];
} | { ok: false; error: string } {
  const { state, phone, economy, store } = params;
  const clock = state.memory?.storyClock || createDefaultStoryClock();
  const stamp = getStoryClockStamp(clock);

  if (store.lastVipEventDayKey === stamp.dayKey) {
    return {
      ok: false,
      error: `Cửa hàng ${store.districtLabel} đã tổ chức tiệc VIP trong ngày ${stamp.dateLabel}. Hãy chuyển sang ngày truyện mới để tổ chức sự kiện tiếp theo.`,
    };
  }

  const loc = getFlagshipLocationSpec(store.cityId);
  const tier = SHOWBIZ_FLAGSHIP_TIERS[store.level];
  const mc = getShowbizMcProfile(state);
  const mcName = mc.name || 'Wavy';
  const mcHandle = mc.handle || '@wavy';
  const mode: 'grand_opening' | 'bst_launch' = store.grandOpeningHosted
    ? 'bst_launch'
    : 'grand_opening';

  const guestInfo = resolveFlagshipVipGuestList(state, phone, store.cityId);
  const fashionVentures = (economy.ventures || []).filter(
    (v) => v.category === 'fashion_brand' || v.isCollection,
  );
  const featuredBstName =
    fashionVentures[0]?.name || `${store.brandName} Capsule Collection`;

  const innerLine =
    guestInfo.innerCircleGuests.length > 0
      ? `Nghệ sĩ thân thiết / Sao đang Follow ${mcName} tới chúc mừng: ${guestInfo.innerCircleGuests.join(', ')}.`
      : '';
  const localLine = `Khách mời VIP bản địa & giới thời trang ${loc.cityLabel} tới check-in: ${guestInfo.localSceneGuests.join(', ')}.`;

  const eventTitle =
    mode === 'grand_opening'
      ? `TIỆC KHAI TRƯƠNG VIP FLAGSHIP STORE — ${store.brandName.toUpperCase()} TẠI ${loc.districtLabel.toUpperCase()} (${loc.cityLabel.toUpperCase()})`
      : `ĐÊM TIỆC VIP RA MẮT BST "${featuredBstName.toUpperCase()}" TẠI FLAGSHIP ${loc.districtLabel.toUpperCase()}`;

  const storyPrompt = [
    `[${eventTitle}]`,
    `Thời gian truyện: ${stamp.dateLabel}.`,
    `Địa điểm: Cửa hàng Flagship ${store.brandName} (${tier.name}) tọa lạc tại ${loc.districtLabel}, ${loc.cityLabel} — ${loc.tagline}, thiết kế ${loc.architectureVibe}.`,
    mode === 'grand_opening'
      ? `${mcName} (${mcHandle}) chính thức chủ trì lễ cắt băng khánh thành và tiệc champagne riêng tư khai trương cửa hàng Flagship mới của thương hiệu ${store.brandName}.`
      : `${mcName} (${mcHandle}) tổ chức đêm tiệc VIP private showcase ra mắt bộ sưu tập "${featuredBstName}" ngay trong không gian ${tier.name} tại ${loc.districtLabel}.`,
    innerLine,
    localLine,
    `Truyền thông tác nghiệp bên ngoài thảm đỏ: ${loc.localPressOutlets.join(', ')} cùng đám đông fan xếp hàng kín góc phố ${loc.districtLabel}.`,
    `YÊU CẦU DIỄN BIẾN CHÍNH VĂN: Miêu tả chân thực không khí sang trọng của buổi lễ cắt băng / after-party tại ${loc.cityLabel}, cách ${mcName} đón tiếp và trò chuyện tự nhiên với các khách mời VIP (${guestInfo.allGuests.slice(0, 4).join(', ')}), khách hàng xếp hàng mua BST "${featuredBstName}" và làn sóng check-in bùng nổ trên mạng xã hội.`,
  ]
    .filter(Boolean)
    .join('\n');

  const now = Date.now();
  const socialPost: ShowbizPhonePost = {
    id: `post_flagship_vip_${store.cityId}_${now.toString(36)}`,
    authorId: 'mc',
    authorName: mcName,
    authorHandle: mcHandle,
    authorRole: `Founder · ${store.brandName}`,
    verified: true,
    isMc: true,
    content:
      mode === 'grand_opening'
        ? `Chính thức cắt băng khai trương ${store.brandName} Flagship tại ${loc.districtLabel}, ${loc.cityLabel} (${tier.name}). Cảm ơn ${guestInfo.allGuests.slice(0, 3).join(', ')} cùng tất cả anh em đã ghé chung vui đêm nay.`
        : `Private Showcase "${featuredBstName}" tại ${store.brandName} ${loc.districtLabel}, ${loc.cityLabel}. Chật kín khách mời VIP và hàng dài fan từ chiều.`,
    hashtags: [...loc.sceneHashtags, 'FlagshipOpening', store.brandName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 18) || 'ShowbizBrand'],
    likes: Math.max(48_000, Math.round((phone.creatorStats?.instaFollowers || 120_000) * 0.14)),
    likedByMc: true,
    comments: [],
    createdAt: now,
    storyClockMinutes: stamp.clockMinutes,
    storyDayKey: stamp.dayKey,
    storyDateLabel: stamp.dateLabel,
    locationTag: `${loc.districtLabel}, ${loc.cityLabel}`,
  };

  const nextVipCount = (store.vipEventsCount || 0) + 1;
  const nextValuation = computeFlagshipStoreValuationUsd(
    store.cityId,
    store.level,
    nextVipCount,
  );
  const valBoost = Math.max(0, nextValuation - store.brandValuationUsd);

  const updatedStore: ShowbizFlagshipStore = {
    ...store,
    grandOpeningHosted: true,
    lastVipEventDayKey: stamp.dayKey,
    vipEventsCount: nextVipCount,
    brandValuationUsd: nextValuation,
  };

  const nextEconomy: ShowbizEconomyState = {
    ...economy,
    ...(economy.companyFounded && valBoost > 0
      ? {
          companyPrivateValuationUsd: Math.round(
            (economy.companyPrivateValuationUsd || economy.companyCharterCapitalUsd || 500_000) +
              valBoost,
          ),
        }
      : {}),
    flagshipStores: (economy.flagshipStores || []).map((s) =>
      s.id === store.id ? updatedStore : s,
    ),
  };

  return {
    ok: true,
    mode,
    storyPrompt,
    socialPost,
    nextEconomy,
    guestNames: guestInfo.allGuests,
  };
}
