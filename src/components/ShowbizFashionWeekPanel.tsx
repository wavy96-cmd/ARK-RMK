import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  Flame,
  Lock,
  MapPin,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  ArkState,
  ShowbizEconomyState,
  ShowbizFashionWeekCity,
  ShowbizPhoneState,
} from '../types/ark';
import {
  buildFashionWeekAttendanceUpdates,
  computeFashionWeekAttendanceClockSync,
  evaluateFashionWeekEligibility,
  FASHION_WEEK_CITY_META,
  FASHION_WEEK_SHOWS,
  hasAttendedFashionWeekShowInSeason,
  resolveFashionWeekSeasons,
  resolveFashionWeekShowSchedule,
  resolveMcEffectiveFollowers,
  type FashionWeekShowItem,
  type FashionWeekShowSchedule,
  type FashionWeekShowStatus,
} from '../utils/showbizFashionWeek';
import { formatCompactMediaCount } from '../utils/showbizMediaEngine';
import { formatStoryClock } from '../utils/storyClock';

type CityFilter = 'all' | ShowbizFashionWeekCity;
type SeasonTab = 'current' | 'next';

const PAGE_SIZE = 6;

const STATUS_SORT_ORDER: Record<FashionWeekShowStatus, number> = {
  red_carpet: 0,
  upcoming: 1,
  ended: 2,
};

interface ShowbizFashionWeekPanelProps {
  state: ArkState;
  phone: ShowbizPhoneState;
  economy?: ShowbizEconomyState;
  onUpdatePhone: (
    updater: (prev: ShowbizPhoneState) => ShowbizPhoneState,
  ) => void;
  onUpdateEconomy?: (
    updater: (prev: ShowbizEconomyState) => ShowbizEconomyState,
  ) => void;
  onBridgeToStory: (
    storyPrompt: string,
    options?: { autoSend?: boolean },
  ) => void;
  onShowBanner?: (text: string, type?: 'info' | 'err') => void;
  onAdvancePhoneClock?: (deltaMinutes: number, reason: string) => void;
  onAdvanceStoryClock?: (
    deltaMinutes: number,
    reason: string,
  ) => { prevLabel: string; nextLabel: string } | null;
}

export const ShowbizFashionWeekPanel: React.FC<ShowbizFashionWeekPanelProps> =
  React.memo(
    ({
      state,
      phone,
      economy,
      onUpdatePhone,
      onUpdateEconomy,
      onBridgeToStory,
      onShowBanner,
      onAdvancePhoneClock,
      onAdvanceStoryClock,
    }) => {
      const [cityFilter, setCityFilter] = useState<CityFilter>('all');
      const [seasonTab, setSeasonTab] = useState<SeasonTab>('current');
      const [searchQuery, setSearchQuery] = useState('');
      const [page, setPage] = useState(1);
      // Guard chống bấm đúp nhanh liên tiếp trong cùng frame
      const submittingLocksRef = useRef<Set<string>>(new Set());

      const { currentSeason, nextSeason, clock } = useMemo(
        () => resolveFashionWeekSeasons(state),
        [state.memory?.storyClock],
      );

      // Tự động reset về mùa hiện tại nếu đồng hồ truyện chuyển sang chu kỳ mùa mới
      useEffect(() => {
        setSeasonTab('current');
      }, [currentSeason.seasonKey]);

      const activeSeason = seasonTab === 'next' ? nextSeason : currentSeason;
      const formattedStoryClock = useMemo(
        () => formatStoryClock(clock),
        [clock],
      );

      const effectiveEconomy = economy || phone.economy;
      const currentFollowers = useMemo(
        () => resolveMcEffectiveFollowers(state, phone),
        [state, phone],
      );

      const evaluatedShows = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const items = FASHION_WEEK_SHOWS.filter((show) => {
          if (cityFilter !== 'all' && show.city !== cityFilter) return false;
          if (!q) return true;
          const hay = [
            show.houseName,
            ...show.houseAliases,
            show.cityLabel,
            show.fashionWeekName,
            show.venue,
            show.creativeDirector,
            show.collectionTheme,
            ...show.vipGuests.map((g) => `${g.name} ${g.role} ${g.market}`),
          ]
            .join(' ')
            .toLowerCase();
          return hay.includes(q);
        }).map((show) => {
          const schedule = resolveFashionWeekShowSchedule(
            show,
            activeSeason,
            clock,
          );
          const eligibility = evaluateFashionWeekEligibility(
            show,
            state,
            phone,
            effectiveEconomy,
          );
          const attended = hasAttendedFashionWeekShowInSeason(
            phone.attendedFashionWeekShows,
            show.id,
            activeSeason,
          );
          const clockSyncPlan =
            schedule.status !== 'ended' && !attended
              ? computeFashionWeekAttendanceClockSync(clock, schedule)
              : null;
          return {
            show,
            schedule,
            eligibility,
            attended,
            clockSyncPlan,
          };
        });

        // Ưu tiên: Đang mở thảm đỏ -> Sắp diễn ra (gần nhất trước) -> Đã kết thúc (mới kết thúc trước)
        return items.sort((a, b) => {
          const orderDiff =
            STATUS_SORT_ORDER[a.schedule.status] -
            STATUS_SORT_ORDER[b.schedule.status];
          if (orderDiff !== 0) return orderDiff;
          if (a.schedule.status === 'ended') {
            return b.schedule.startClockMinutes - a.schedule.startClockMinutes;
          }
          return a.schedule.startClockMinutes - b.schedule.startClockMinutes;
        });
      }, [
        activeSeason,
        cityFilter,
        clock,
        effectiveEconomy,
        phone,
        searchQuery,
        state,
      ]);

      const statsSummary = useMemo(() => {
        let unlocked = 0;
        let redCarpet = 0;
        let activeOrUpcoming = 0;
        for (const item of evaluatedShows) {
          if (item.eligibility.unlocked) unlocked += 1;
          if (item.schedule.status === 'red_carpet') redCarpet += 1;
          if (item.schedule.status !== 'ended') activeOrUpcoming += 1;
        }
        return { unlocked, redCarpet, activeOrUpcoming };
      }, [evaluatedShows]);

      const allCurrentSeasonEnded = useMemo(() => {
        if (seasonTab !== 'current') return false;
        return FASHION_WEEK_SHOWS.every(
          (show) =>
            resolveFashionWeekShowSchedule(show, currentSeason, clock).status ===
            'ended',
        );
      }, [clock, currentSeason, seasonTab]);

      const totalPages = Math.max(
        1,
        Math.ceil(evaluatedShows.length / PAGE_SIZE),
      );
      const safePage = Math.min(Math.max(1, page), totalPages);

      useEffect(() => {
        setPage(1);
      }, [cityFilter, searchQuery, seasonTab]);

      const handleAttendShow = (
        show: FashionWeekShowItem,
        schedule: FashionWeekShowSchedule,
      ) => {
        const lockKey = `${show.id}__${activeSeason.seasonKey}`;
        if (submittingLocksRef.current.has(lockKey)) return;

        if (
          hasAttendedFashionWeekShowInSeason(
            phone.attendedFashionWeekShows,
            show.id,
            activeSeason,
          )
        ) {
          onShowBanner?.(
            `Bạn đã tham dự Front Row show ${show.houseName} (${activeSeason.seasonCode}) rồi. Mỗi show chỉ được tham dự tối đa 1 lần trong mùa.`,
            'err',
          );
          return;
        }

        if (schedule.status === 'ended') {
          onShowBanner?.(
            `Show ${show.houseName} (${schedule.dateTimeLabel}) đã kết thúc theo đồng hồ truyện.`,
            'err',
          );
          return;
        }

        const eligibility = evaluateFashionWeekEligibility(
          show,
          state,
          phone,
          effectiveEconomy,
        );
        if (!eligibility.unlocked) {
          onShowBanner?.(eligibility.missingHint, 'err');
          return;
        }

        const updates = buildFashionWeekAttendanceUpdates({
          show,
          eligibility,
          state,
          phone,
          economy: effectiveEconomy,
          season: activeSeason,
          schedule,
        });

        if (updates.blocked) {
          onShowBanner?.(updates.blockReason, 'err');
          return;
        }

        submittingLocksRef.current.add(lockKey);

        onUpdatePhone(updates.applyPhoneUpdate);
        if (onUpdateEconomy) {
          onUpdateEconomy(updates.applyEconomyUpdate);
        }

        const clockReason = `Tham dự Front Row ${show.houseName} (${show.fashionWeekName} ${activeSeason.seasonCode} · ${schedule.dateTimeLabel})`;
        if (onAdvanceStoryClock) {
          onAdvanceStoryClock(updates.clockDeltaMinutes, clockReason);
        } else {
          onAdvancePhoneClock?.(updates.clockDeltaMinutes, clockReason);
        }

        onShowBanner?.(updates.bannerMessage, 'info');
        onBridgeToStory(updates.storyBridgePrompt, { autoSend: true });
      };

      const pagedShows = useMemo(() => {
        const start = (safePage - 1) * PAGE_SIZE;
        return evaluatedShows.slice(start, start + PAGE_SIZE);
      }, [evaluatedShows, safePage]);

      return (
        <div className="space-y-2.5">
          {/* Compact Mobile Header Banner */}
          <div className="rounded-2xl border border-amber-400/25 bg-gradient-to-br from-[#171226] via-[#101829] to-[#0b1220] p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Crown className="h-4 w-4 shrink-0 text-amber-300" />
                  <h4 className="truncate text-[13px] font-bold text-white">
                    Fashion Week · {activeSeason.seasonFullLabel}
                  </h4>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-slate-300">
                  <span className="inline-flex items-center gap-1 text-amber-200/90 tabular-nums">
                    <Clock className="h-3 w-3 shrink-0" />
                    <span>Đồng hồ truyện: {formattedStoryClock.shortDateTime}</span>
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold tabular-nums">
                {statsSummary.redCarpet > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-rose-500/22 px-2 py-1 text-rose-100 ring-1 ring-inset ring-rose-400/45">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" />
                    <span>{statsSummary.redCarpet} đang mở thảm đỏ</span>
                  </span>
                )}
                <span className="rounded-lg bg-amber-500/18 px-2 py-1 text-amber-200 ring-1 ring-inset ring-amber-400/35">
                  {statsSummary.unlocked}/{evaluatedShows.length} thiệp mời mở
                </span>
                <span className="rounded-lg bg-white/[0.06] px-2 py-1 text-slate-200 ring-1 ring-inset ring-white/[0.1]">
                  {formatCompactMediaCount(currentFollowers)} follow
                </span>
              </div>
            </div>

            {/* Season Switcher (Dynamic from storyClock) */}
            <div className="mt-2.5 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setSeasonTab('current')}
                className={`min-h-[32px] truncate rounded-xl px-2.5 text-[10.5px] font-semibold transition-colors ${
                  seasonTab === 'current'
                    ? 'bg-amber-500/24 text-amber-100 ring-1 ring-inset ring-amber-400/50'
                    : 'bg-white/[0.04] text-slate-400 ring-1 ring-inset ring-white/[0.06] hover:bg-white/[0.08] hover:text-slate-200'
                }`}
              >
                Mùa hiện tại: {currentSeason.shortTabLabel}
              </button>
              <button
                type="button"
                onClick={() => setSeasonTab('next')}
                className={`min-h-[32px] truncate rounded-xl px-2.5 text-[10.5px] font-semibold transition-colors ${
                  seasonTab === 'next'
                    ? 'bg-sky-500/24 text-sky-100 ring-1 ring-inset ring-sky-400/50'
                    : 'bg-white/[0.04] text-slate-400 ring-1 ring-inset ring-white/[0.06] hover:bg-white/[0.08] hover:text-slate-200'
                }`}
              >
                Mùa tới: {nextSeason.shortTabLabel}
              </button>
            </div>

            {allCurrentSeasonEnded && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-sky-500/12 px-2.5 py-2 text-[10.5px] text-sky-100 ring-1 ring-inset ring-sky-400/30">
                <span>
                  Lịch mùa {currentSeason.seasonCode} ({currentSeason.eventMonthsLabel}) đã kết thúc.
                </span>
                <button
                  type="button"
                  onClick={() => setSeasonTab('next')}
                  className="rounded-lg bg-sky-500/28 px-2 py-1 font-bold text-white hover:bg-sky-500/40"
                >
                  Xem {nextSeason.seasonCode}
                </button>
              </div>
            )}

            {/* City Filter Tabs */}
            <div className="mt-2 flex flex-wrap items-center gap-1">
              {(
                [
                  ['all', 'Tất cả'],
                  ['paris', 'Paris'],
                  ['milan', 'Milan'],
                  ['seoul', 'Seoul'],
                  ['new_york', 'New York'],
                ] as const
              ).map(([cKey, cLabel]) => (
                <button
                  key={cKey}
                  type="button"
                  onClick={() => setCityFilter(cKey)}
                  className={`min-h-[30px] rounded-lg px-2.5 text-[11px] font-semibold transition-colors ${
                    cityFilter === cKey
                      ? 'bg-amber-500/24 text-amber-100 ring-1 ring-inset ring-amber-400/45'
                      : 'bg-white/[0.04] text-slate-400 hover:bg-white/[0.09] hover:text-slate-200'
                  }`}
                >
                  {cLabel}
                </button>
              ))}
            </div>

            {/* Instant Search by Star or Fashion House */}
            <div className="relative mt-2">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm sao (Jennie, Lisa, A$AP Rocky...) hoặc nhà mốt (LV, Balenciaga, Rick Owens...)"
                aria-label="Tìm show Fashion Week theo tên sao hoặc nhà mốt"
                className="min-h-[34px] w-full rounded-xl bg-[#0a101d] pr-7 pl-8 text-[11.5px] text-slate-100 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.08] focus:outline-none focus:ring-amber-400/50"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Xóa tìm kiếm Fashion Week"
                  className="absolute top-1/2 right-1.5 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Shows List (Strictly 6 per page for smooth mobile performance) */}
          {pagedShows.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-[#101829] p-5 text-center text-xs text-slate-400">
              Không tìm thấy show Fashion Week nào khớp với từ khóa &ldquo;{searchQuery}&rdquo;.
            </div>
          ) : (
            <div className="space-y-2">
              {pagedShows.map(
                ({ show, schedule, eligibility, attended, clockSyncPlan }) => {
                  const cityMeta = FASHION_WEEK_CITY_META[show.city];
                  const isEnded = schedule.status === 'ended';
                  const isRedCarpet = schedule.status === 'red_carpet';

                  const statusBadgeClass = isRedCarpet
                    ? 'bg-rose-500/24 text-rose-100 ring-rose-400/50'
                    : isEnded
                      ? 'bg-slate-600/30 text-slate-400 ring-white/[0.1]'
                      : 'bg-sky-500/20 text-sky-200 ring-sky-400/40';

                  return (
                    <article
                      key={`${show.id}_${activeSeason.seasonKey}`}
                      className={`rounded-2xl border p-3 transition-colors ${
                        attended
                          ? 'border-slate-500/35 bg-[#101722]'
                          : isRedCarpet
                            ? 'border-rose-400/40 bg-[#171426]'
                            : isEnded
                              ? 'border-white/[0.06] bg-[#0c121e] opacity-80'
                              : eligibility.unlocked
                                ? 'border-amber-400/25 bg-[#101829]'
                                : 'border-white/[0.07] bg-[#0e1524]'
                      }`}
                    >
                      {/* Top Header Row */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[9.5px] font-bold ring-1 ring-inset ${cityMeta.badgeClass}`}
                            >
                              {cityMeta.shortLabel}
                            </span>
                            <h5 className="text-[13px] font-bold text-white">
                              {show.houseName}
                            </h5>
                            <span className="text-[10.5px] font-medium text-slate-400">
                              · {activeSeason.seasonCode}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9.5px] font-bold ring-1 ring-inset ${statusBadgeClass}`}
                            >
                              {isRedCarpet && (
                                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" />
                              )}
                              <span>{schedule.statusLabel}</span>
                            </span>
                            {attended && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/18 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-200 ring-1 ring-inset ring-emerald-400/35">
                                <CheckCircle2 className="h-2.5 w-2.5" />
                                <span>Đã dự</span>
                              </span>
                            )}
                          </div>

                          {/* Exact Scheduled Date/Time & Venue */}
                          <div className="mt-1.5 space-y-0.5 text-[10.5px]">
                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-amber-100/95 tabular-nums">
                              <Calendar className="h-3 w-3 shrink-0 text-amber-300/90" />
                              <span className="font-semibold">
                                {schedule.dateTimeLabel}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                · {schedule.relativeHint}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-400">
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3 w-3 shrink-0 text-slate-500" />
                                <span>{show.venue}</span>
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="shrink-0 text-right text-[10px] font-semibold text-amber-200/90 tabular-nums">
                          <div className="inline-flex items-center gap-0.5">
                            <Flame className="h-3 w-3 text-rose-400" />
                            <span>+{formatCompactMediaCount(show.followerGain)}</span>
                          </div>
                          <div className="text-[9.5px] text-emerald-300/90">
                            +${Math.round(show.brandValueGainUsd / 1000)}K Brand
                          </div>
                        </div>
                      </div>

                      {/* Collection Theme & News Snippet */}
                      <p className="mt-1.5 text-[11px] font-semibold text-amber-100/90">
                        BST: {show.collectionTheme}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                        {show.highlightNews}
                      </p>

                      {/* VIP Front Row & Ambassadors Roster */}
                      <div className="mt-2 space-y-1">
                        <div className="text-[10px] font-semibold text-slate-400">
                          Đại sứ &amp; Khách mời VIP Front Row:
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {show.vipGuests.map((guest) => (
                            <span
                              key={`${show.id}_${guest.name}`}
                              className="inline-flex items-center gap-1 rounded-md bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-slate-200 ring-1 ring-inset ring-white/[0.07]"
                            >
                              <span className="font-semibold text-white">
                                {guest.name}
                              </span>
                              <span className="text-[9px] text-amber-300/90">
                                ·{' '}
                                {guest.role === 'Đại sứ toàn cầu'
                                  ? 'Đại sứ'
                                  : guest.role}
                              </span>
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Eligibility & Anti-Spam Action Footer */}
                      <div className="mt-2.5 border-t border-white/[0.06] pt-2">
                        {attended ? (
                          <button
                            type="button"
                            disabled
                            aria-disabled="true"
                            className="flex min-h-[38px] w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-xl bg-slate-700/50 px-3 text-[11.5px] font-bold text-slate-300 ring-1 ring-inset ring-white/[0.1]"
                          >
                            <span>✓ Đã tham dự Front Row</span>
                          </button>
                        ) : isEnded ? (
                          <button
                            type="button"
                            disabled
                            aria-disabled="true"
                            className="flex min-h-[36px] w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-xl bg-slate-800/65 px-3 text-[11px] font-semibold text-slate-500 ring-1 ring-inset ring-white/[0.06]"
                          >
                            <Clock className="h-3.5 w-3.5 shrink-0" />
                            <span>Đã kết thúc · Hẹn mùa sau</span>
                          </button>
                        ) : eligibility.unlocked ? (
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-1 text-[10px]">
                              <span className="inline-flex items-center gap-1 text-emerald-300">
                                <Sparkles className="h-3 w-3 shrink-0" />
                                <span>
                                  Mở khóa thiệp mời: {eligibility.reasons[0]}
                                </span>
                              </span>
                            </div>
                            {clockSyncPlan && (
                              <div className="inline-flex items-center gap-1 text-[10px] text-slate-400 tabular-nums">
                                <Clock className="h-3 w-3 shrink-0 text-amber-300/80" />
                                <span>{clockSyncPlan.syncSummaryLabel}</span>
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => handleAttendShow(show, schedule)}
                              className={`flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl px-3 text-[11.5px] font-bold transition-colors ${
                                isRedCarpet
                                  ? 'bg-gradient-to-r from-rose-500/35 to-amber-500/35 text-amber-50 ring-1 ring-inset ring-rose-400/55 hover:from-rose-500/45 hover:to-amber-500/45'
                                  : 'bg-gradient-to-r from-amber-500/30 to-rose-500/30 text-amber-50 ring-1 ring-inset ring-amber-400/50 hover:from-amber-500/40 hover:to-rose-500/40'
                              }`}
                            >
                              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                              <span>
                                Nhận lời mời &amp; Tham dự Show (Đưa vào truyện)
                              </span>
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-start gap-1.5 rounded-xl bg-black/25 px-2.5 py-2 text-[10.5px] text-slate-400 ring-1 ring-inset ring-white/[0.05]">
                            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                            <span>{eligibility.missingHint}</span>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                },
              )}
            </div>
          )}

          {/* Compact Mobile Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#101829] px-3 py-2 text-[11px]">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-white/[0.06] px-2.5 font-semibold text-slate-200 ring-1 ring-inset ring-white/[0.08] hover:bg-white/[0.12] disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Trước</span>
              </button>
              <span className="font-semibold text-slate-300 tabular-nums">
                Trang {safePage} / {totalPages} ({evaluatedShows.length} show)
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-white/[0.06] px-2.5 font-semibold text-slate-200 ring-1 ring-inset ring-white/[0.08] hover:bg-white/[0.12] disabled:opacity-40"
              >
                <span>Sau</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      );
    },
  );
