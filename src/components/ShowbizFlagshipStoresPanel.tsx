import React, { useMemo } from 'react';
import {
  ArrowUpRight,
  Building2,
  Check,
  MapPin,
  Package,
  RefreshCw,
  Sparkles,
  Store,
  TrendingUp,
  Users,
} from 'lucide-react';
import type {
  ArkState,
  ShowbizBankAccountMode,
  ShowbizEconomyState,
  ShowbizFlagshipCityId,
  ShowbizFlagshipStore,
  ShowbizPhonePost,
  ShowbizPhoneState,
} from '../types/ark';
import { formatUsd } from '../utils/showbizEconomy';
import {
  SHOWBIZ_FLAGSHIP_LOCATIONS,
  SHOWBIZ_FLAGSHIP_TIERS,
  buildFlagshipVipEventPayload,
  estimateFlagshipDailyRevenue,
  getFlagshipAutoDistributedCoreItems,
  getFlagshipLocationSpec,
  getFlagshipUpgradeCostUsd,
  openShowbizFlagshipStore,
  resolveFlagshipBrandName,
  resolveFlagshipVipGuestList,
  settleFlagshipStoresByStoryClock,
  upgradeShowbizFlagshipStore,
} from '../utils/showbizFlagshipStores';
import { createDefaultStoryClock, getStoryClockStamp } from '../utils/storyClock';

interface ShowbizFlagshipStoresPanelProps {
  state: ArkState;
  phone: ShowbizPhoneState;
  economy: ShowbizEconomyState;
  accountMode: ShowbizBankAccountMode;
  onUpdateEconomy: (
    updater: (prev: ShowbizEconomyState) => ShowbizEconomyState,
  ) => void;
  onBridgeToStory: (storyPrompt: string) => void;
  onPublishShowcasePost?: (post: ShowbizPhonePost) => Promise<void> | void;
  onShowBanner?: (text: string, type?: 'info' | 'err') => void;
}

export const ShowbizFlagshipStoresPanel: React.FC<ShowbizFlagshipStoresPanelProps> =
  React.memo(
    ({
      state,
      phone,
      economy,
      accountMode,
      onUpdateEconomy,
      onBridgeToStory,
      onPublishShowcasePost,
      onShowBanner,
    }) => {
      const ownedStores = economy.flagshipStores || [];
      const ownedByCity = useMemo(() => {
        const map = new Map<ShowbizFlagshipCityId, ShowbizFlagshipStore>();
        for (const s of ownedStores) {
          map.set(s.cityId, s);
        }
        return map;
      }, [ownedStores]);

      const brandName = useMemo(
        () => resolveFlagshipBrandName(state, economy),
        [state, economy],
      );

      const clockStamp = useMemo(
        () => getStoryClockStamp(state.memory?.storyClock || createDefaultStoryClock()),
        [state.memory?.storyClock],
      );

      const payAccount: ShowbizBankAccountMode =
        accountMode === 'company' && economy.companyFounded ? 'company' : 'personal';
      const activeBalanceUsd =
        payAccount === 'company' ? economy.companyBalanceUsd : economy.personalBalanceUsd;
      const payAccountLabel =
        payAccount === 'company'
          ? `Quỹ ${economy.companyName || 'Công ty'}`
          : 'Tài khoản Cá nhân';

      const coreGrDist = useMemo(
        () => getFlagshipAutoDistributedCoreItems(economy),
        [economy],
      );

      const summary = useMemo(() => {
        let totalDailyRevUsd = 0;
        let totalBrandValuationUsd = 0;
        let totalCumRevenueUsd = 0;
        let hasUnsettledToday = false;

        for (const store of ownedStores) {
          const est = estimateFlagshipDailyRevenue(store, economy, phone);
          totalDailyRevUsd += est.dailyRevenueUsd;
          totalBrandValuationUsd += store.brandValuationUsd;
          totalCumRevenueUsd += store.totalRevenueUsd;
          if (store.lastSettledStoryDayKey !== clockStamp.dayKey) {
            hasUnsettledToday = true;
          }
        }
        return {
          totalDailyRevUsd,
          totalBrandValuationUsd,
          totalCumRevenueUsd,
          hasUnsettledToday,
        };
      }, [ownedStores, economy, phone, clockStamp.dayKey]);

      const handleOpenStore = (cityId: ShowbizFlagshipCityId) => {
        const res = openShowbizFlagshipStore(
          state,
          phone,
          economy,
          cityId,
          payAccount,
        );
        if (!res.ok) {
          onShowBanner?.(res.error, 'err');
          return;
        }
        onUpdateEconomy(() => res.nextEconomy);
        onShowBanner?.(
          `Đã mở Flagship ${res.store.brandName} tại ${res.store.districtLabel} (${res.store.cityLabel})! Bạn có thể bấm "Tổ chức Tiệc Khai trương VIP" để đưa vào truyện.`,
          'info',
        );
      };

      const handleUpgradeStore = (store: ShowbizFlagshipStore) => {
        const res = upgradeShowbizFlagshipStore(economy, store.id, payAccount);
        if (!res.ok) {
          onShowBanner?.(res.error, 'err');
          return;
        }
        onUpdateEconomy(() => res.nextEconomy);
        onShowBanner?.(
          `Đã nâng cấp Flagship ${store.districtLabel} lên ${res.nextTierName}! Giá trị thương hiệu & doanh thu ngày đã tăng mạnh.`,
          'info',
        );
      };

      const handleSettleToday = () => {
        const res = settleFlagshipStoresByStoryClock(
          state,
          phone,
          economy,
          clockStamp.dayKey,
          clockStamp.dateLabel,
        );
        if (res.settledStoresCount === 0 || res.totalRevenueUsd <= 0) {
          onShowBanner?.(
            `Chuỗi Flagship đã chốt doanh thu cho ngày truyện ${clockStamp.dateLabel}. Hãy chuyển sang ngày truyện mới để nhận doanh thu tiếp theo.`,
            'info',
          );
          return;
        }
        onUpdateEconomy(() => res.nextEconomy);
        onShowBanner?.(
          `Đã giải ngân +${formatUsd(res.totalRevenueUsd)} doanh thu bán lẻ từ ${res.settledStoresCount} cửa hàng Flagship (${clockStamp.dateLabel}).`,
          'info',
        );
      };

      const handleHostVipEvent = (store: ShowbizFlagshipStore) => {
        const res = buildFlagshipVipEventPayload({
          state,
          phone,
          economy,
          store,
        });
        if (!res.ok) {
          onShowBanner?.(res.error, 'err');
          return;
        }
        onUpdateEconomy(() => res.nextEconomy);
        if (onPublishShowcasePost) {
          void onPublishShowcasePost(res.socialPost);
        }
        onBridgeToStory(res.storyPrompt);
        onShowBanner?.(
          res.mode === 'grand_opening'
            ? `Đã đưa Tiệc Khai trương VIP tại ${store.districtLabel} vào mạch truyện (${res.guestNames.slice(0, 3).join(', ')} tham dự)!`
            : `Đã đưa Đêm tiệc Ra mắt BST VIP tại ${store.districtLabel} vào mạch truyện!`,
          'info',
        );
      };

      return (
        <div className="space-y-3">
          {/* 1. COMPACT FLAGSHIP PORTFOLIO HEADER */}
          <section className="rounded-2xl bg-[#0b1222] p-3 ring-1 ring-inset ring-white/[0.08]">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-amber-200/85">
                  <Store className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <span className="truncate">
                    Chuỗi Cửa hàng Flagship · {brandName}
                  </span>
                </div>
                <div className="mt-0.5 text-sm font-bold text-white tabular-nums">
                  {ownedStores.length}/{SHOWBIZ_FLAGSHIP_LOCATIONS.length} kinh đô thời trang
                </div>
                <div className="mt-0.5 text-[10.5px] text-slate-400">
                  Thanh toán hiện tại: <strong className="text-slate-200">{payAccountLabel}</strong> ({formatUsd(activeBalanceUsd, { compact: true })})
                </div>
              </div>

              {ownedStores.length > 0 && (
                <button
                  type="button"
                  onClick={handleSettleToday}
                  className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[10.5px] font-semibold whitespace-nowrap transition-colors ${
                    summary.hasUnsettledToday
                      ? 'bg-emerald-500/22 text-emerald-100 ring-1 ring-inset ring-emerald-400/40 hover:bg-emerald-500/32'
                      : 'bg-white/[0.05] text-slate-300 ring-1 ring-inset ring-white/[0.08] hover:bg-white/[0.08]'
                  }`}
                >
                  <RefreshCw className="h-3 w-3 shrink-0" />
                  <span>
                    {summary.hasUnsettledToday
                      ? 'Chốt doanh thu ngày'
                      : `Đã chốt ${clockStamp.dateLabel}`}
                  </span>
                </button>
              )}
            </div>

            <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-xl bg-[#070c18] p-2.5 ring-1 ring-inset ring-white/[0.06]">
              <div className="min-w-0">
                <div className="truncate text-[10px] text-slate-400">
                  Doanh thu/ngày
                </div>
                <div className="truncate text-xs font-bold text-emerald-300 tabular-nums">
                  +{formatUsd(summary.totalDailyRevUsd, { compact: true })}
                </div>
              </div>
              <div className="min-w-0">
                <div className="truncate text-[10px] text-slate-400">
                  Định giá Thương hiệu
                </div>
                <div className="truncate text-xs font-bold text-amber-200 tabular-nums">
                  {formatUsd(summary.totalBrandValuationUsd, { compact: true })}
                </div>
              </div>
              <div className="min-w-0">
                <div className="truncate text-[10px] text-slate-400">
                  Tổng bán lẻ đã thu
                </div>
                <div className="truncate text-xs font-bold text-sky-200 tabular-nums">
                  {formatUsd(summary.totalCumRevenueUsd, { compact: true })}
                </div>
              </div>
            </div>
          </section>

          {/* 1B. AUTO-DISTRIBUTED CORE / GR INVENTORY ACROSS ALL FLAGSHIP STORES */}
          {(ownedStores.length > 0 || coreGrDist.items.length > 0) && (
            <section className="space-y-2 rounded-2xl bg-[#0b1526] p-3 ring-1 ring-inset ring-emerald-400/22">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-200">
                    <Package className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                    <span>Phân phối tự động Bản Thương Mại (Core / GR) toàn chuỗi</span>
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400">
                    {ownedStores.length > 0
                      ? `Tự động lên kệ đồng bộ tại ${ownedStores.length} cửa hàng (${ownedStores.map((s) => s.cityLabel).join(', ')})`
                      : 'Mở cửa hàng Flagship đầu tiên để tự động lên kệ toàn bộ mẫu Core / GR'}
                  </div>
                </div>
                <span className="shrink-0 rounded-lg bg-emerald-500/18 px-2 py-1 text-[10px] font-bold text-emerald-200 ring-1 ring-inset ring-emerald-400/35 tabular-nums">
                  {coreGrDist.coreGrBonusPct > 0
                    ? `+${coreGrDist.coreGrBonusPct}% bán lẻ/ngày`
                    : 'Chưa có hàng Core GR'}
                </span>
              </div>

              {coreGrDist.items.length > 0 ? (
                <>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-300 tabular-nums">
                    <span>
                      Đang lên kệ:{' '}
                      <strong className="text-white">{coreGrDist.inStockCount} mẫu Core GR</strong>
                    </span>
                    <span>·</span>
                    <span>
                      Tổng tồn kho chuỗi:{' '}
                      <strong className="text-sky-200">
                        {coreGrDist.totalAvailableUnits.toLocaleString('en-US')} sp
                      </strong>
                    </span>
                    {coreGrDist.restockedCount > 0 && (
                      <>
                        <span>·</span>
                        <span className="text-emerald-300">
                          {coreGrDist.restockedCount} mẫu đã Restock hàng loạt
                        </span>
                      </>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {coreGrDist.items.slice(0, 8).map((cItem) => (
                      <div
                        key={`${cItem.ventureId}_${cItem.itemId}`}
                        className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-[#111e35] px-2 py-1 text-[10px] ring-1 ring-inset ring-white/[0.08]"
                      >
                        <span className="max-w-[140px] truncate font-semibold text-slate-100">
                          {cItem.name}
                        </span>
                        <span
                          className={`shrink-0 font-bold tabular-nums ${
                            cItem.availableQty > 0 ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {cItem.availableQty > 0
                            ? `${cItem.availableQty.toLocaleString('en-US')} sp`
                            : 'Hết hàng'}
                        </span>
                        {cItem.restockCount > 0 && (
                          <span className="shrink-0 rounded bg-sky-500/20 px-1 py-0.5 text-[8.5px] font-bold text-sky-200">
                            Đợt {cItem.restockCount + 1}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="text-[10px] text-slate-400">
                  Mọi mẫu Bản Core (GR) bạn tạo hoặc Restock hàng loạt trong mục Dự án sẽ tự động phủ kệ toàn bộ chuỗi Flagship để cộng hưởng doanh thu ngày.
                </div>
              )}
            </section>
          )}

          {/* 2. OWNED FLAGSHIP STORES (OPERATIONS, UPGRADES & GRAND OPENING VIP) */}
          {ownedStores.length > 0 && (
            <div className="space-y-2.5">
              <div className="px-0.5 text-[11px] font-bold text-slate-200">
                Cửa hàng đang vận hành ({ownedStores.length})
              </div>
              {ownedStores.map((store) => {
                const loc = getFlagshipLocationSpec(store.cityId);
                const tier = SHOWBIZ_FLAGSHIP_TIERS[store.level];
                const est = estimateFlagshipDailyRevenue(store, economy, phone);
                const nextLevel = store.level < 3 ? ((store.level + 1) as 2 | 3) : null;
                const nextTier = nextLevel ? SHOWBIZ_FLAGSHIP_TIERS[nextLevel] : null;
                const upgradeCostUsd = nextLevel
                  ? getFlagshipUpgradeCostUsd(store.cityId, nextLevel)
                  : 0;
                const canAffordUpgrade = nextLevel ? activeBalanceUsd >= upgradeCostUsd : false;
                const hostedToday = store.lastVipEventDayKey === clockStamp.dayKey;
                const guestPreview = resolveFlagshipVipGuestList(
                  state,
                  phone,
                  store.cityId,
                );

                return (
                  <article
                    key={store.id}
                    className="space-y-2.5 rounded-2xl bg-[#0e1628] p-3 ring-1 ring-inset ring-amber-400/22"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                          <span className="truncate">{store.districtLabel}</span>
                        </div>
                        <div className="mt-0.5 text-[10.5px] text-slate-400">
                          {store.cityLabel} · {tier.name} (Cấp {store.level}/3)
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-xs font-bold text-emerald-300 tabular-nums">
                          +{formatUsd(est.dailyRevenueUsd, { compact: true })}/ngày
                        </div>
                        <div className="text-[10px] text-slate-400 tabular-nums">
                          Định giá {formatUsd(store.brandValuationUsd, { compact: true })}
                        </div>
                      </div>
                    </div>

                    {/* Active Multiplier & Driver Breakdown */}
                    <div className="rounded-xl bg-[#080e1c] px-2.5 py-2 text-[10.5px] text-slate-300 ring-1 ring-inset ring-white/[0.05]">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span>
                          {est.driverNotes.length > 0
                            ? est.driverNotes.join(' · ')
                            : 'Ra mắt BST hoặc dự Fashion Week để nhân mạnh doanh thu ngày'}
                        </span>
                        <span className="font-semibold text-slate-200 tabular-nums">
                          Đã thu {formatUsd(store.totalRevenueUsd, { compact: true })}
                        </span>
                      </div>
                      {est.coreGrSkuCount > 0 && (
                        <div className="mt-1 flex items-center gap-1.5 text-[10px] text-emerald-300 tabular-nums">
                          <Package className="h-3 w-3 shrink-0" />
                          <span className="truncate">
                            Đang lên kệ đồng bộ {est.coreGrSkuCount} mẫu Core GR (
                            {est.coreGrAvailableUnits.toLocaleString('en-US')} sp · +{est.coreGrBonusPct}%/ngày)
                          </span>
                        </div>
                      )}
                      <div className="mt-1 flex items-center gap-1.5 text-[10px] text-slate-400">
                        <Users className="h-3 w-3 shrink-0 text-sky-300" />
                        <span className="truncate">
                          Khách mời VIP {loc.cityLabel}:{' '}
                          <span className="text-slate-200">
                            {guestPreview.allGuests.slice(0, 4).join(', ')}
                          </span>
                        </span>
                      </div>
                    </div>

                    {/* Action Buttons: Upgrade & Grand Opening / VIP BST Event */}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {nextLevel && nextTier ? (
                        <button
                          type="button"
                          onClick={() => handleUpgradeStore(store)}
                          disabled={!canAffordUpgrade}
                          className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 text-[11px] font-semibold transition-colors ${
                            canAffordUpgrade
                              ? 'bg-indigo-500/22 text-indigo-100 ring-1 ring-inset ring-indigo-400/40 hover:bg-indigo-500/32'
                              : 'cursor-not-allowed bg-white/[0.04] text-slate-500 ring-1 ring-inset ring-white/[0.06]'
                          }`}
                        >
                          <TrendingUp className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">
                            Lên Cấp {nextLevel} · {formatUsd(upgradeCostUsd, { compact: true })}
                          </span>
                        </button>
                      ) : (
                        <div className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-emerald-500/12 px-3 text-[11px] font-semibold text-emerald-200 ring-1 ring-inset ring-emerald-400/25">
                          <Check className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">Đạt đỉnh Cấp 3/3 · Café VIP</span>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => handleHostVipEvent(store)}
                        disabled={hostedToday}
                        className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 text-[11px] font-bold transition-colors ${
                          hostedToday
                            ? 'cursor-not-allowed bg-white/[0.04] text-slate-400 ring-1 ring-inset ring-white/[0.06]'
                            : 'bg-amber-500/24 text-amber-50 ring-1 ring-inset ring-amber-400/45 hover:bg-amber-500/34'
                        }`}
                      >
                        <Sparkles className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">
                          {hostedToday
                            ? `Đã tổ chức tiệc (${clockStamp.dateLabel})`
                            : store.grandOpeningHosted
                              ? 'Ra mắt BST VIP (Đưa vào truyện)'
                              : 'Tiệc Khai trương VIP (Đưa vào truyện)'}
                        </span>
                      </button>
                    </div>
                    {nextTier && (
                      <div className="text-[10px] text-slate-400">
                        Nâng cấp tiếp theo: <strong className="text-slate-300">{nextTier.name}</strong> — {nextTier.description}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {/* 3. GOLDEN LOCATIONS CATALOG (5 FASHION CAPITALS) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="text-[11px] font-bold text-slate-200">
                Vị trí Vàng toàn cầu (Mở chuỗi Flagship)
              </div>
              <span className="text-[10px] text-slate-400">
                Tự cộng vào IPO & Tài sản ròng
              </span>
            </div>

            {SHOWBIZ_FLAGSHIP_LOCATIONS.map((loc) => {
              const owned = ownedByCity.get(loc.cityId);
              const previewEst = estimateFlagshipDailyRevenue(
                { cityId: loc.cityId, level: 1 },
                economy,
                phone,
              );
              const canAfford = activeBalanceUsd >= loc.openCostUsd;

              return (
                <div
                  key={loc.cityId}
                  className={`rounded-2xl p-3 ring-1 ring-inset ${
                    owned
                      ? 'bg-[#0a1222]/85 ring-emerald-400/22'
                      : 'bg-[#0d1527] ring-white/[0.08]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-100">
                        <Building2 className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                        <span className="truncate">{loc.districtLabel}</span>
                      </div>
                      <div className="mt-0.5 text-[10.5px] text-slate-400">
                        {loc.cityLabel}, {loc.countryLabel} · {loc.tagline}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="text-xs font-bold text-amber-200 tabular-nums">
                        {formatUsd(loc.openCostUsd)}
                      </div>
                      <div className="text-[10px] text-slate-400">Chi phí mở</div>
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2 text-[10.5px]">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-300 tabular-nums">
                      <span>
                        Dự kiến:{' '}
                        <strong className="text-emerald-300">
                          +{formatUsd(previewEst.dailyRevenueUsd, { compact: true })}/ngày
                        </strong>
                      </span>
                      <span aria-hidden="true" className="text-slate-600">
                        ·
                      </span>
                      <span>
                        Định giá:{' '}
                        <strong className="text-indigo-200">
                          +{formatUsd(loc.baseBrandValuationUsd, { compact: true })}
                        </strong>
                      </span>
                    </div>

                    {owned ? (
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-emerald-300 whitespace-nowrap">
                        <Check className="h-3.5 w-3.5 shrink-0" />
                        <span>Đã sở hữu · Cấp {owned.level}/3</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleOpenStore(loc.cityId)}
                        disabled={!canAfford}
                        className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-[11px] font-bold whitespace-nowrap transition-colors ${
                          canAfford
                            ? 'bg-emerald-500/24 text-emerald-50 ring-1 ring-inset ring-emerald-400/45 hover:bg-emerald-500/34'
                            : 'cursor-not-allowed bg-white/[0.04] text-slate-500 ring-1 ring-inset ring-white/[0.06]'
                        }`}
                      >
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {canAfford
                            ? 'Mở cửa hàng'
                            : `Thiếu ${formatUsd(loc.openCostUsd - activeBalanceUsd, { compact: true })}`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    },
  );

ShowbizFlagshipStoresPanel.displayName = 'ShowbizFlagshipStoresPanel';
