import type {
  ArkState,
  ShowbizEconomyState,
  ShowbizFashionWeekAttendance,
  ShowbizFashionWeekCity,
  ShowbizPhonePost,
  ShowbizPhoneState,
  ShowbizWardrobeItem,
  StoryClockState,
} from '../types/ark';
import { getShowbizMcProfile } from './showbizPhone';
import {
  addMinutesToClock,
  clockToEpochMinutes,
  daysInMonth,
  formatDeltaMinutesVi,
  formatStoryClock,
  getStoryClockStamp,
  normalizeStoryClock,
  pad2,
} from './storyClock';

export type FashionWeekSeasonType = 'SS' | 'FW';

export type FashionWeekShowStatus = 'red_carpet' | 'upcoming' | 'ended';

export interface FashionWeekSeasonInfo {
  seasonKey: string;
  seasonType: FashionWeekSeasonType;
  seasonCode: string;
  collectionYear: number;
  eventYear: number;
  eventMonthsLabel: string;
  seasonFullLabel: string;
  shortTabLabel: string;
  /** Alias for collectionYear (backward compatibility) */
  year: number;
}

export interface FashionWeekShowScheduleSlot {
  month: number;
  day: number;
  hour: number;
  minute: number;
  /** Tổng thời lượng sự kiện thực tế (thảm đỏ + show diễn + after-party), từ 120–180 phút */
  durationMinutes: number;
}

export interface FashionWeekShowSchedule {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  durationMinutes: number;
  startClock: StoryClockState;
  endClock: StoryClockState;
  startClockMinutes: number;
  endClockMinutes: number;
  /** Ví dụ: "21/10/2027 · 20:00 (Giờ Paris)" */
  dateTimeLabel: string;
  /** Ví dụ: "21/10/2027 · 20:00" */
  shortDateTime: string;
  timezoneLabel: string;
  status: FashionWeekShowStatus;
  statusLabel: 'Đang mở thảm đỏ' | 'Sắp diễn ra' | 'Đã kết thúc';
  relativeHint: string;
}

export interface FashionWeekClockSyncPlan {
  clockDeltaMinutes: number;
  targetClock: StoryClockState;
  targetShortDateTime: string;
  syncMode: 'jump_to_show' | 'advance_duration';
  syncSummaryLabel: string;
}

export interface FashionWeekVipGuest {
  name: string;
  role: 'Đại sứ toàn cầu' | 'Khách mời VIP' | 'Giám đốc sáng tạo' | 'Nghệ sĩ trình diễn';
  market: 'K-Pop' | 'US-UK' | 'Global' | 'V-Pop' | 'J-Pop';
}

export interface FashionWeekShowItem {
  id: string;
  city: ShowbizFashionWeekCity;
  cityLabel: string;
  fashionWeekName: string;
  houseName: string;
  houseAliases: string[];
  venue: string;
  creativeDirector: string;
  collectionTheme: string;
  highlightNews: string;
  prestigeTier: 'flagship' | 'luxury' | 'avant_garde';
  minInstaFollowers: number;
  mediaHeatGain: number;
  followerGain: number;
  brandValueGainUsd: number;
  bstDemandBoost: number;
  accentGradient: string;
  scheduleSlots: {
    SS: FashionWeekShowScheduleSlot;
    FW: FashionWeekShowScheduleSlot;
  };
  vipGuests: FashionWeekVipGuest[];
}

export interface FashionWeekEligibility {
  unlocked: boolean;
  reasons: string[];
  matchedWardrobeItems: ShowbizWardrobeItem[];
  hasFashionBrandOrBst: boolean;
  hasHouseContract: boolean;
  currentFollowers: number;
  missingHint: string;
}

export const FASHION_WEEK_CITY_META: Record<
  ShowbizFashionWeekCity,
  {
    label: string;
    shortLabel: string;
    fullTitle: string;
    timezoneLabel: string;
    badgeClass: string;
  }
> = {
  paris: {
    label: 'Paris',
    shortLabel: 'PFW',
    fullTitle: 'Paris Fashion Week',
    timezoneLabel: 'Giờ Paris',
    badgeClass: 'bg-amber-500/20 text-amber-200 ring-amber-400/40',
  },
  milan: {
    label: 'Milan',
    shortLabel: 'MFW',
    fullTitle: 'Milan Fashion Week',
    timezoneLabel: 'Giờ Milan',
    badgeClass: 'bg-emerald-500/20 text-emerald-200 ring-emerald-400/40',
  },
  seoul: {
    label: 'Seoul',
    shortLabel: 'SFW',
    fullTitle: 'Seoul Fashion Week',
    timezoneLabel: 'Giờ Seoul',
    badgeClass: 'bg-fuchsia-500/20 text-fuchsia-200 ring-fuchsia-400/40',
  },
  new_york: {
    label: 'New York',
    shortLabel: 'NYFW',
    fullTitle: 'New York Fashion Week',
    timezoneLabel: 'Giờ New York',
    badgeClass: 'bg-sky-500/20 text-sky-200 ring-sky-400/40',
  },
};

function buildFashionWeekSeasonInfo(
  seasonType: FashionWeekSeasonType,
  eventYear: number,
): FashionWeekSeasonInfo {
  if (seasonType === 'FW') {
    const collectionYear = eventYear;
    const seasonCode = `FW ${collectionYear}`;
    const eventMonthsLabel = `Tháng 2–3/${eventYear}`;
    return {
      seasonKey: `FW_${collectionYear}`,
      seasonType: 'FW',
      seasonCode,
      collectionYear,
      eventYear,
      eventMonthsLabel,
      seasonFullLabel: `Thu–Đông ${seasonCode} (${eventMonthsLabel})`,
      shortTabLabel: `${seasonCode} (${eventMonthsLabel})`,
      year: collectionYear,
    };
  }
  const collectionYear = eventYear + 1;
  const seasonCode = `SS ${collectionYear}`;
  const eventMonthsLabel = `Tháng 9–10/${eventYear}`;
  return {
    seasonKey: `SS_${collectionYear}`,
    seasonType: 'SS',
    seasonCode,
    collectionYear,
    eventYear,
    eventMonthsLabel,
    seasonFullLabel: `Xuân–Hè ${seasonCode} (${eventMonthsLabel})`,
    shortTabLabel: `${seasonCode} (${eventMonthsLabel})`,
    year: collectionYear,
  };
}

/**
 * Tự động tính toán Mùa giải hiện tại và Mùa kế tiếp hoàn toàn dựa theo Ngày/Tháng/Năm thực tế của đồng hồ truyện (`storyClock`):
 * - Tháng 1–3 năm Y  → Mùa chính: Thu–Đông FW Y (Tháng 2–3/Y), Mùa kế: Xuân–Hè SS (Y+1) (Tháng 9–10/Y)
 * - Tháng 4–10 năm Y → Mùa chính: Xuân–Hè SS (Y+1) (Tháng 9–10/Y), Mùa kế: Thu–Đông FW (Y+1) (Tháng 2–3/(Y+1))
 * - Tháng 11–12 năm Y → Mùa chính: Thu–Đông FW (Y+1) (Tháng 2–3/(Y+1)), Mùa kế: Xuân–Hè SS (Y+2) (Tháng 9–10/(Y+1))
 */
export function resolveFashionWeekSeasons(
  stateOrClock: ArkState | StoryClockState | null | undefined,
): {
  currentSeason: FashionWeekSeasonInfo;
  nextSeason: FashionWeekSeasonInfo;
  clock: StoryClockState;
} {
  const rawClock =
    stateOrClock && 'memory' in stateOrClock
      ? stateOrClock.memory?.storyClock
      : (stateOrClock as StoryClockState | null | undefined);
  const clock = normalizeStoryClock(rawClock);
  const year = clock.year;
  const month = clock.month;

  if (month >= 1 && month <= 3) {
    return {
      currentSeason: buildFashionWeekSeasonInfo('FW', year),
      nextSeason: buildFashionWeekSeasonInfo('SS', year),
      clock,
    };
  }
  if (month >= 4 && month <= 10) {
    return {
      currentSeason: buildFashionWeekSeasonInfo('SS', year),
      nextSeason: buildFashionWeekSeasonInfo('FW', year + 1),
      clock,
    };
  }
  return {
    currentSeason: buildFashionWeekSeasonInfo('FW', year + 1),
    nextSeason: buildFashionWeekSeasonInfo('SS', year + 1),
    clock,
  };
}

export function resolveFashionWeekSeasonLabel(
  state: ArkState,
): FashionWeekSeasonInfo {
  return resolveFashionWeekSeasons(state).currentSeason;
}

export function resolveFashionWeekShowSchedule(
  show: FashionWeekShowItem,
  season: FashionWeekSeasonInfo,
  rawClock?: StoryClockState | null,
): FashionWeekShowSchedule {
  const clock = normalizeStoryClock(rawClock);
  const slot = show.scheduleSlots[season.seasonType];
  const year = season.eventYear;
  const month = slot.month;
  const day = Math.min(slot.day, daysInMonth(year, month));
  const hour = slot.hour;
  const minute = slot.minute;
  const durationMinutes = slot.durationMinutes;

  const startClock = normalizeStoryClock({
    ...clock,
    year,
    month,
    day,
    hour,
    minute,
  });
  const endClock = addMinutesToClock(startClock, durationMinutes);
  const startClockMinutes = clockToEpochMinutes(startClock);
  const endClockMinutes = startClockMinutes + durationMinutes;
  const currentClockMinutes = clockToEpochMinutes(clock);

  const timezoneLabel =
    FASHION_WEEK_CITY_META[show.city]?.timezoneLabel || `Giờ ${show.cityLabel}`;
  const shortDateTime = `${pad2(day)}/${pad2(month)}/${String(year).padStart(4, '0')} · ${pad2(hour)}:${pad2(minute)}`;
  const dateTimeLabel = `${shortDateTime} (${timezoneLabel})`;

  // Thảm đỏ mở đón khách VIP từ 3 tiếng trước giờ khai mạc đến khi kết thúc show + after-party
  const redCarpetOpenMinutes = startClockMinutes - 180;

  let status: FashionWeekShowStatus;
  let statusLabel: FashionWeekShowSchedule['statusLabel'];
  let relativeHint: string;

  if (currentClockMinutes > endClockMinutes) {
    status = 'ended';
    statusLabel = 'Đã kết thúc';
    const endedDaysAgo = Math.floor(
      (currentClockMinutes - endClockMinutes) / 1440,
    );
    relativeHint =
      endedDaysAgo <= 0
        ? 'Vừa khép lại hôm nay'
        : endedDaysAgo === 1
          ? 'Đã khép lại hôm qua'
          : `Đã khép lại ${endedDaysAgo} ngày trước`;
  } else if (currentClockMinutes >= redCarpetOpenMinutes) {
    status = 'red_carpet';
    statusLabel = 'Đang mở thảm đỏ';
    if (currentClockMinutes < startClockMinutes) {
      const minsLeft = Math.max(1, startClockMinutes - currentClockMinutes);
      relativeHint =
        minsLeft >= 60
          ? `Mở thảm đỏ · Sắp khai mạc sau ${Math.floor(minsLeft / 60)}g${minsLeft % 60 > 0 ? `${minsLeft % 60}p` : ''}`
          : `Mở thảm đỏ · Khai mạc sau ${minsLeft} phút`;
    } else {
      relativeHint = 'Đang diễn ra Front Row & After-party';
    }
  } else {
    status = 'upcoming';
    statusLabel = 'Sắp diễn ra';
    const curDayUtc = Date.UTC(clock.year, clock.month - 1, clock.day);
    const showDayUtc = Date.UTC(year, month - 1, day);
    const diffDays = Math.round((showDayUtc - curDayUtc) / 86_400_000);
    if (diffDays <= 0) {
      const hrsLeft = Math.max(
        1,
        Math.round((startClockMinutes - currentClockMinutes) / 60),
      );
      relativeHint = `Hôm nay · Còn ~${hrsLeft} tiếng`;
    } else if (diffDays === 1) {
      relativeHint = 'Ngày mai';
    } else if (diffDays <= 30) {
      relativeHint = `Còn ${diffDays} ngày`;
    } else {
      const monthsApprox = Math.max(1, Math.round(diffDays / 30));
      relativeHint = `Còn ~${monthsApprox} tháng`;
    }
  }

  return {
    year,
    month,
    day,
    hour,
    minute,
    durationMinutes,
    startClock,
    endClock,
    startClockMinutes,
    endClockMinutes,
    dateTimeLabel,
    shortDateTime,
    timezoneLabel,
    status,
    statusLabel,
    relativeHint,
  };
}

/**
 * Kiểm tra chặt chẽ xem Main đã tham dự show này trong cùng 1 mùa giải chưa (tương thích cả save cũ lẫn mới).
 */
export function hasAttendedFashionWeekShowInSeason(
  attendedList: ShowbizFashionWeekAttendance[] | undefined,
  showId: string,
  season: FashionWeekSeasonInfo,
): boolean {
  if (!Array.isArray(attendedList) || attendedList.length === 0) return false;
  const codePattern = new RegExp(
    `\\b${season.seasonType}\\s*${season.collectionYear}\\b`,
    'i',
  );
  return attendedList.some((item) => {
    if (item.showId !== showId) return false;
    if (item.seasonKey && item.seasonKey === season.seasonKey) return true;
    if (item.seasonLabel === season.seasonFullLabel) return true;
    if (item.seasonLabel && codePattern.test(item.seasonLabel)) return true;
    return false;
  });
}

/**
 * Tính toán đồng bộ đồng hồ truyện khi Main bấm "Nhận lời mời & Tham dự Show":
 * - Nếu đồng hồ hiện tại đang trước giờ khai mạc (> 45 phút): tự động đồng bộ đồng hồ tới đúng ngày & khung giờ diễn ra show.
 * - Nếu đã sát giờ hoặc đang trong khung giờ thảm đỏ/show diễn: cộng thêm đúng thời lượng 2–3 tiếng (120–180 phút) dự show + after-party.
 */
export function computeFashionWeekAttendanceClockSync(
  rawClock: StoryClockState | null | undefined,
  schedule: FashionWeekShowSchedule,
): FashionWeekClockSyncPlan {
  const currentClock = normalizeStoryClock(rawClock);
  const curMin = clockToEpochMinutes(currentClock);
  const startMin = schedule.startClockMinutes;
  const durationMinutes = Math.max(120, Math.min(180, schedule.durationMinutes));

  if (curMin < startMin - 45) {
    const delta = Math.max(1, startMin - curMin);
    const targetClock = addMinutesToClock(currentClock, delta);
    const targetShort = formatStoryClock(targetClock).shortDateTime;
    return {
      clockDeltaMinutes: delta,
      targetClock,
      targetShortDateTime: targetShort,
      syncMode: 'jump_to_show',
      syncSummaryLabel: `Đồng bộ đồng hồ tới đúng giờ show (${targetShort})`,
    };
  }

  // Đang sát giờ khai mạc hoặc đang mở thảm đỏ → cộng 2–3 tiếng dự show + after-party
  const minAfterShow = startMin + durationMinutes;
  const proposedAfterCur = curMin + durationMinutes;
  const targetMin = Math.max(minAfterShow, proposedAfterCur);
  const delta = Math.max(120, targetMin - curMin);
  const targetClock = addMinutesToClock(currentClock, delta);
  const targetShort = formatStoryClock(targetClock).shortDateTime;
  const durText = formatDeltaMinutesVi(delta);
  return {
    clockDeltaMinutes: delta,
    targetClock,
    targetShortDateTime: targetShort,
    syncMode: 'advance_duration',
    syncSummaryLabel: `Cộng ${durText} dự show & after-party (→ ${targetShort})`,
  };
}

export const FASHION_WEEK_SHOWS: FashionWeekShowItem[] = [
  // ================= PARIS FASHION WEEK =================
  {
    id: 'pfw_louis_vuitton',
    city: 'paris',
    cityLabel: 'Paris',
    fashionWeekName: 'Paris Fashion Week',
    houseName: 'Louis Vuitton',
    houseAliases: ['lv', 'louis vuitton', 'louisvuitton'],
    venue: 'Cour Carrée du Louvre · Paris',
    creativeDirector: 'Pharrell Williams & Nicolas Ghesquière',
    collectionTheme: 'Heritage Monogram × High-Luxury Street Tailoring',
    highlightNews:
      'Hàng ghế đầu bùng nổ ống kính truyền thông khi dàn Đại sứ toàn cầu hội tụ tại sân Louvre.',
    prestigeTier: 'flagship',
    minInstaFollowers: 1_200_000,
    mediaHeatGain: 96,
    followerGain: 115_000,
    brandValueGainUsd: 520_000,
    bstDemandBoost: 12,
    accentGradient: 'linear-gradient(135deg, #451a03 0%, #92400e 55%, #111827 100%)',
    scheduleSlots: {
      SS: { month: 10, day: 21, hour: 20, minute: 0, durationMinutes: 180 },
      FW: { month: 3, day: 10, hour: 20, minute: 0, durationMinutes: 180 },
    },
    vipGuests: [
      { name: 'Lisa (BLACKPINK)', role: 'Đại sứ toàn cầu', market: 'K-Pop' },
      { name: 'Felix (Stray Kids)', role: 'Đại sứ toàn cầu', market: 'K-Pop' },
      { name: 'Zendaya', role: 'Đại sứ toàn cầu', market: 'US-UK' },
      { name: 'Pharrell Williams', role: 'Giám đốc sáng tạo', market: 'US-UK' },
    ],
  },
  {
    id: 'pfw_chanel',
    city: 'paris',
    cityLabel: 'Paris',
    fashionWeekName: 'Paris Fashion Week',
    houseName: 'Chanel',
    houseAliases: ['chanel'],
    venue: 'Grand Palais · Paris',
    creativeDirector: 'Studio de Création Chanel',
    collectionTheme: 'Tweed Couture & Modern Parisian Silhouettes',
    highlightNews:
      'Mái vòm kính Grand Palais trở thành tâm điểm tìm kiếm toàn cầu ngay khi các khách mời VIP bước lên thảm đỏ.',
    prestigeTier: 'flagship',
    minInstaFollowers: 1_400_000,
    mediaHeatGain: 98,
    followerGain: 125_000,
    brandValueGainUsd: 580_000,
    bstDemandBoost: 13,
    accentGradient: 'linear-gradient(135deg, #18181b 0%, #3f3f46 55%, #09090b 100%)',
    scheduleSlots: {
      SS: { month: 10, day: 27, hour: 19, minute: 30, durationMinutes: 180 },
      FW: { month: 3, day: 14, hour: 19, minute: 30, durationMinutes: 180 },
    },
    vipGuests: [
      { name: 'Jennie', role: 'Đại sứ toàn cầu', market: 'K-Pop' },
      { name: 'G-Dragon', role: 'Đại sứ toàn cầu', market: 'K-Pop' },
      { name: 'Dua Lipa', role: 'Khách mời VIP', market: 'US-UK' },
      { name: 'Margot Robbie', role: 'Đại sứ toàn cầu', market: 'US-UK' },
    ],
  },
  {
    id: 'pfw_dior',
    city: 'paris',
    cityLabel: 'Paris',
    fashionWeekName: 'Paris Fashion Week',
    houseName: 'Dior',
    houseAliases: ['dior', 'christian dior'],
    venue: 'Jardin des Tuileries · Paris',
    creativeDirector: 'Maria Grazia Chiuri & Kim Jones',
    collectionTheme: 'Architectural Elegance & New Look Revival',
    highlightNews:
      'Hàng nghìn fan vây kín cổng vườn Tuileries chờ khoảnh khắc tương tác giữa các đại sứ Á–Âu tại Front Row.',
    prestigeTier: 'flagship',
    minInstaFollowers: 1_100_000,
    mediaHeatGain: 94,
    followerGain: 105_000,
    brandValueGainUsd: 490_000,
    bstDemandBoost: 11,
    accentGradient: 'linear-gradient(135deg, #1e293b 0%, #475569 55%, #0f172a 100%)',
    scheduleSlots: {
      SS: { month: 10, day: 20, hour: 19, minute: 0, durationMinutes: 180 },
      FW: { month: 3, day: 8, hour: 19, minute: 0, durationMinutes: 180 },
    },
    vipGuests: [
      { name: 'Jisoo', role: 'Đại sứ toàn cầu', market: 'K-Pop' },
      { name: 'Jimin (BTS)', role: 'Đại sứ toàn cầu', market: 'K-Pop' },
      { name: 'Anya Taylor-Joy', role: 'Đại sứ toàn cầu', market: 'US-UK' },
      { name: 'Rihanna', role: 'Khách mời VIP', market: 'US-UK' },
    ],
  },
  {
    id: 'pfw_balenciaga',
    city: 'paris',
    cityLabel: 'Paris',
    fashionWeekName: 'Paris Fashion Week',
    houseName: 'Balenciaga',
    houseAliases: ['balenciaga', 'balenci'],
    venue: 'Hôtel des Invalides · Paris',
    creativeDirector: 'Demna',
    collectionTheme: 'Oversized Brutalist Couture & Cyber Streetwear',
    highlightNews:
      'Show diễn tạo bão bàn luận trên X & Threads với phom dáng phá cách và dàn khách mời toàn rapper, fashion icon đình đám.',
    prestigeTier: 'avant_garde',
    minInstaFollowers: 750_000,
    mediaHeatGain: 92,
    followerGain: 95_000,
    brandValueGainUsd: 440_000,
    bstDemandBoost: 12,
    accentGradient: 'linear-gradient(135deg, #09090b 0%, #27272a 55%, #18181b 100%)',
    scheduleSlots: {
      SS: { month: 10, day: 19, hour: 19, minute: 30, durationMinutes: 150 },
      FW: { month: 3, day: 6, hour: 19, minute: 30, durationMinutes: 150 },
    },
    vipGuests: [
      { name: 'Playboi Carti', role: 'Khách mời VIP', market: 'US-UK' },
      { name: 'Kim Kardashian', role: 'Đại sứ toàn cầu', market: 'US-UK' },
      { name: 'Juyeon (THE BOYZ)', role: 'Khách mời VIP', market: 'K-Pop' },
      { name: 'PP Krit', role: 'Đại sứ toàn cầu', market: 'Global' },
    ],
  },
  {
    id: 'pfw_rick_owens',
    city: 'paris',
    cityLabel: 'Paris',
    fashionWeekName: 'Paris Fashion Week',
    houseName: 'Rick Owens',
    houseAliases: ['rick owens', 'rickowens', 'drkshdw'],
    venue: 'Palais de Tokyo · Paris',
    creativeDirector: 'Rick Owens',
    collectionTheme: 'Dark Brutalism · Monolith Draping & Avant-Garde Boots',
    highlightNews:
      'Sàn diễn Palais de Tokyo rực lửa với âm thanh industrial và giới mộ điệu darkwear toàn cầu tụ hội.',
    prestigeTier: 'avant_garde',
    minInstaFollowers: 420_000,
    mediaHeatGain: 88,
    followerGain: 72_000,
    brandValueGainUsd: 380_000,
    bstDemandBoost: 11,
    accentGradient: 'linear-gradient(135deg, #171717 0%, #404040 50%, #0a0a0a 100%)',
    scheduleSlots: {
      SS: { month: 10, day: 15, hour: 18, minute: 30, durationMinutes: 150 },
      FW: { month: 3, day: 2, hour: 18, minute: 30, durationMinutes: 150 },
    },
    vipGuests: [
      { name: 'A$AP Rocky', role: 'Khách mời VIP', market: 'US-UK' },
      { name: 'Destroy Lonely', role: 'Khách mời VIP', market: 'US-UK' },
      { name: 'Yeonjun (TXT)', role: 'Khách mời VIP', market: 'K-Pop' },
      { name: 'Michèle Lamy', role: 'Giám đốc sáng tạo', market: 'Global' },
    ],
  },
  {
    id: 'pfw_saint_laurent',
    city: 'paris',
    cityLabel: 'Paris',
    fashionWeekName: 'Paris Fashion Week',
    houseName: 'Saint Laurent',
    houseAliases: ['saint laurent', 'ysl', 'saintlaurent'],
    venue: 'Trocadéro · Tháp Eiffel, Paris',
    creativeDirector: 'Anthony Vaccarello',
    collectionTheme: 'Midnight Sharp Tailoring & Rock-Chic Leather',
    highlightNews:
      'Khung cảnh Tháp Eiffel lên đèn phía sau sàn diễn biến bộ ảnh Front Row thành tâm điểm tạp chí Vogue toàn cầu.',
    prestigeTier: 'flagship',
    minInstaFollowers: 950_000,
    mediaHeatGain: 93,
    followerGain: 98_000,
    brandValueGainUsd: 460_000,
    bstDemandBoost: 10,
    accentGradient: 'linear-gradient(135deg, #1c1917 0%, #44403c 55%, #0c0a09 100%)',
    scheduleSlots: {
      SS: { month: 10, day: 24, hour: 20, minute: 30, durationMinutes: 180 },
      FW: { month: 3, day: 12, hour: 20, minute: 30, durationMinutes: 180 },
    },
    vipGuests: [
      { name: 'Rosé', role: 'Đại sứ toàn cầu', market: 'K-Pop' },
      { name: 'Cha Eun-woo', role: 'Đại sứ toàn cầu', market: 'K-Pop' },
      { name: 'Hailey Bieber', role: 'Khách mời VIP', market: 'US-UK' },
      { name: 'Charli XCX', role: 'Khách mời VIP', market: 'US-UK' },
    ],
  },
  {
    id: 'pfw_celine',
    city: 'paris',
    cityLabel: 'Paris',
    fashionWeekName: 'Paris Fashion Week',
    houseName: 'Celine',
    houseAliases: ['celine'],
    venue: 'Maison Celine · Rue Vivienne, Paris',
    creativeDirector: 'Michael Rider',
    collectionTheme: 'Indie Rock Parisian Chic & Slim Tailored Leather',
    highlightNews:
      'Buổi trình diễn riêng tư đẳng cấp tại trụ sở Rue Vivienne với danh sách khách mời cực kỳ chọn lọc.',
    prestigeTier: 'luxury',
    minInstaFollowers: 800_000,
    mediaHeatGain: 89,
    followerGain: 84_000,
    brandValueGainUsd: 410_000,
    bstDemandBoost: 10,
    accentGradient: 'linear-gradient(135deg, #292524 0%, #78716c 55%, #0c0a09 100%)',
    scheduleSlots: {
      SS: { month: 10, day: 17, hour: 19, minute: 0, durationMinutes: 150 },
      FW: { month: 3, day: 4, hour: 19, minute: 0, durationMinutes: 150 },
    },
    vipGuests: [
      { name: 'V (BTS)', role: 'Đại sứ toàn cầu', market: 'K-Pop' },
      { name: 'Suzy', role: 'Đại sứ toàn cầu', market: 'K-Pop' },
      { name: 'Park Bo-gum', role: 'Đại sứ toàn cầu', market: 'K-Pop' },
      { name: 'Kaia Gerber', role: 'Khách mời VIP', market: 'US-UK' },
    ],
  },

  // ================= MILAN FASHION WEEK =================
  {
    id: 'mfw_prada',
    city: 'milan',
    cityLabel: 'Milan',
    fashionWeekName: 'Milan Fashion Week',
    houseName: 'Prada',
    houseAliases: ['prada'],
    venue: 'Fondazione Prada · Milan',
    creativeDirector: 'Miuccia Prada & Raf Simons',
    collectionTheme: 'Intellectual Uniforms & Futuristic Nylon Craft',
    highlightNews:
      'Khoảnh khắc dàn đại sứ K-Pop và sao Hollywood đọ sắc tại Fondazione Prada lập kỷ lục EMV của tuần lễ Milan.',
    prestigeTier: 'flagship',
    minInstaFollowers: 950_000,
    mediaHeatGain: 92,
    followerGain: 96_000,
    brandValueGainUsd: 450_000,
    bstDemandBoost: 11,
    accentGradient: 'linear-gradient(135deg, #064e3b 0%, #1e293b 55%, #020617 100%)',
    scheduleSlots: {
      SS: { month: 9, day: 28, hour: 20, minute: 0, durationMinutes: 180 },
      FW: { month: 2, day: 26, hour: 20, minute: 0, durationMinutes: 180 },
    },
    vipGuests: [
      { name: 'Karina (aespa)', role: 'Đại sứ toàn cầu', market: 'K-Pop' },
      { name: 'Jaehyun (NCT)', role: 'Đại sứ toàn cầu', market: 'K-Pop' },
      { name: 'Troye Sivan', role: 'Khách mời VIP', market: 'US-UK' },
      { name: 'Hunter Schafer', role: 'Đại sứ toàn cầu', market: 'US-UK' },
    ],
  },
  {
    id: 'mfw_gucci',
    city: 'milan',
    cityLabel: 'Milan',
    fashionWeekName: 'Milan Fashion Week',
    houseName: 'Gucci',
    houseAliases: ['gucci'],
    venue: 'Triennale Milano · Milan',
    creativeDirector: 'Gucci Design Studio',
    collectionTheme: 'Italian Rosso Ancora & Heritage Luxury',
    highlightNews:
      'Sắc đỏ rượu vang biểu tượng phủ kín khu Triennale cùng dàn khách mời VIP nổi bật của làng nhạc và điện ảnh.',
    prestigeTier: 'flagship',
    minInstaFollowers: 850_000,
    mediaHeatGain: 90,
    followerGain: 88_000,
    brandValueGainUsd: 420_000,
    bstDemandBoost: 10,
    accentGradient: 'linear-gradient(135deg, #7f1d1d 0%, #14532d 60%, #090d16 100%)',
    scheduleSlots: {
      SS: { month: 9, day: 26, hour: 19, minute: 0, durationMinutes: 150 },
      FW: { month: 2, day: 24, hour: 19, minute: 0, durationMinutes: 150 },
    },
    vipGuests: [
      { name: 'Hanni (NewJeans)', role: 'Đại sứ toàn cầu', market: 'K-Pop' },
      { name: 'Jin (BTS)', role: 'Đại sứ toàn cầu', market: 'K-Pop' },
      { name: 'Sơn Tùng M-TP', role: 'Khách mời VIP', market: 'V-Pop' },
      { name: 'Billie Eilish', role: 'Khách mời VIP', market: 'US-UK' },
    ],
  },
  {
    id: 'mfw_versace',
    city: 'milan',
    cityLabel: 'Milan',
    fashionWeekName: 'Milan Fashion Week',
    houseName: 'Versace',
    houseAliases: ['versace'],
    venue: 'Castello Sforzesco · Milan',
    creativeDirector: 'Donatella Versace',
    collectionTheme: 'Medusa Glamour · Metallic Silk & Baroque Edge',
    highlightNews:
      'After-party náo nhiệt nhất Milan với âm nhạc bùng nổ và những màn lên đồ táo bạo trên hàng ghế đầu.',
    prestigeTier: 'luxury',
    minInstaFollowers: 680_000,
    mediaHeatGain: 87,
    followerGain: 78_000,
    brandValueGainUsd: 360_000,
    bstDemandBoost: 9,
    accentGradient: 'linear-gradient(135deg, #78350f 0%, #b45309 50%, #18181b 100%)',
    scheduleSlots: {
      SS: { month: 9, day: 24, hour: 20, minute: 30, durationMinutes: 180 },
      FW: { month: 2, day: 22, hour: 20, minute: 30, durationMinutes: 180 },
    },
    vipGuests: [
      { name: 'Hyunjin (Stray Kids)', role: 'Đại sứ toàn cầu', market: 'K-Pop' },
      { name: 'Ningning (aespa)', role: 'Đại sứ toàn cầu', market: 'K-Pop' },
      { name: 'Sabrina Carpenter', role: 'Khách mời VIP', market: 'US-UK' },
      { name: 'Channing Tatum', role: 'Khách mời VIP', market: 'US-UK' },
    ],
  },
  {
    id: 'mfw_bottega_veneta',
    city: 'milan',
    cityLabel: 'Milan',
    fashionWeekName: 'Milan Fashion Week',
    houseName: 'Bottega Veneta',
    houseAliases: ['bottega', 'bottega veneta'],
    venue: 'Via Privata Ercole Marelli · Milan',
    creativeDirector: 'Louise Trotter',
    collectionTheme: 'Quiet Luxury · Intrecciato Leather Craftsmanship',
    highlightNews:
      'Không ồn ào logo nhưng luôn sở hữu hàng ghế đầu tinh hoa bậc nhất với giới nghệ sĩ âm nhạc & điện ảnh hạng A.',
    prestigeTier: 'luxury',
    minInstaFollowers: 650_000,
    mediaHeatGain: 86,
    followerGain: 74_000,
    brandValueGainUsd: 370_000,
    bstDemandBoost: 9,
    accentGradient: 'linear-gradient(135deg, #14532d 0%, #166534 55%, #052e16 100%)',
    scheduleSlots: {
      SS: { month: 9, day: 22, hour: 19, minute: 30, durationMinutes: 150 },
      FW: { month: 2, day: 20, hour: 19, minute: 30, durationMinutes: 150 },
    },
    vipGuests: [
      { name: 'RM (BTS)', role: 'Đại sứ toàn cầu', market: 'K-Pop' },
      { name: 'A$AP Rocky', role: 'Đại sứ toàn cầu', market: 'US-UK' },
      { name: 'Kendall Jenner', role: 'Khách mời VIP', market: 'US-UK' },
      { name: 'I.N (Stray Kids)', role: 'Đại sứ toàn cầu', market: 'K-Pop' },
    ],
  },
  {
    id: 'mfw_diesel',
    city: 'milan',
    cityLabel: 'Milan',
    fashionWeekName: 'Milan Fashion Week',
    houseName: 'Diesel',
    houseAliases: ['diesel'],
    venue: 'Allianz Cloud Arena · Milan',
    creativeDirector: 'Glenn Martens',
    collectionTheme: 'Distressed Denim Rave & Y2K Street Energy',
    highlightNews:
      'Sân khấu khổng lồ đậm chất rave thu hút giới trẻ và các nghệ sĩ hip-hop, indie rock quốc tế.',
    prestigeTier: 'avant_garde',
    minInstaFollowers: 320_000,
    mediaHeatGain: 82,
    followerGain: 58_000,
    brandValueGainUsd: 260_000,
    bstDemandBoost: 9,
    accentGradient: 'linear-gradient(135deg, #991b1b 0%, #dc2626 48%, #111827 100%)',
    scheduleSlots: {
      SS: { month: 9, day: 20, hour: 18, minute: 30, durationMinutes: 150 },
      FW: { month: 2, day: 18, hour: 18, minute: 30, durationMinutes: 150 },
    },
    vipGuests: [
      { name: 'Hoshi (SEVENTEEN)', role: 'Đại sứ toàn cầu', market: 'K-Pop' },
      { name: 'Central Cee', role: 'Khách mời VIP', market: 'US-UK' },
      { name: 'Tyla', role: 'Khách mời VIP', market: 'US-UK' },
    ],
  },

  // ================= SEOUL FASHION WEEK =================
  {
    id: 'sfw_gentle_monster',
    city: 'seoul',
    cityLabel: 'Seoul',
    fashionWeekName: 'Seoul Fashion Week',
    houseName: 'Gentle Monster',
    houseAliases: ['gentle monster', 'gentlemonster'],
    venue: 'HAUS DOSAN & DDP · Seoul',
    creativeDirector: 'Hankook Kim',
    collectionTheme: 'Futuristic Eyewear Installation & Avant-Garde Capsule',
    highlightNews:
      'Không gian trình diễn nghệ thuật siêu thực tại Seoul quy tụ loạt idol gen 4, rapper và fashionista châu Á.',
    prestigeTier: 'avant_garde',
    minInstaFollowers: 220_000,
    mediaHeatGain: 84,
    followerGain: 62_000,
    brandValueGainUsd: 280_000,
    bstDemandBoost: 10,
    accentGradient: 'linear-gradient(135deg, #4c1d95 0%, #86198f 55%, #0f172a 100%)',
    scheduleSlots: {
      SS: { month: 10, day: 10, hour: 20, minute: 30, durationMinutes: 150 },
      FW: { month: 3, day: 25, hour: 20, minute: 30, durationMinutes: 150 },
    },
    vipGuests: [
      { name: 'Jennie', role: 'Khách mời VIP', market: 'K-Pop' },
      { name: 'Felix (Stray Kids)', role: 'Khách mời VIP', market: 'K-Pop' },
      { name: 'Karina (aespa)', role: 'Khách mời VIP', market: 'K-Pop' },
    ],
  },
  {
    id: 'sfw_andersson_bell',
    city: 'seoul',
    cityLabel: 'Seoul',
    fashionWeekName: 'Seoul Fashion Week',
    houseName: 'Andersson Bell',
    houseAliases: ['andersson bell', 'anderssonbell'],
    venue: 'Dongdaemun Design Plaza (DDP) · Seoul',
    creativeDirector: 'Dohun Kim',
    collectionTheme: 'Seoul Streetwear × Scandinavian Deconstruction',
    highlightNews:
      'Show diễn đinh tại DDP thu hút giới biên tập viên Vogue Korea, W Korea và dàn nghệ sĩ trẻ đình đám.',
    prestigeTier: 'avant_garde',
    minInstaFollowers: 150_000,
    mediaHeatGain: 78,
    followerGain: 45_000,
    brandValueGainUsd: 210_000,
    bstDemandBoost: 8,
    accentGradient: 'linear-gradient(135deg, #312e81 0%, #4338ca 52%, #090d16 100%)',
    scheduleSlots: {
      SS: { month: 10, day: 6, hour: 19, minute: 0, durationMinutes: 150 },
      FW: { month: 3, day: 20, hour: 19, minute: 0, durationMinutes: 150 },
    },
    vipGuests: [
      { name: 'Minji (NewJeans)', role: 'Khách mời VIP', market: 'K-Pop' },
      { name: 'Jay Park', role: 'Khách mời VIP', market: 'K-Pop' },
      { name: 'Somi', role: 'Khách mời VIP', market: 'K-Pop' },
    ],
  },
  {
    id: 'sfw_wooyoungmi',
    city: 'seoul',
    cityLabel: 'Seoul',
    fashionWeekName: 'Seoul Fashion Week',
    houseName: 'Wooyoungmi',
    houseAliases: ['wooyoungmi'],
    venue: 'Seongsu-dong Culture Space · Seoul',
    creativeDirector: 'Woo Youngmi',
    collectionTheme: 'Modern Korean Tailoring & Architectural Menswear',
    highlightNews:
      'Thương hiệu menswear biểu tượng của Seoul tổ chức show đặc biệt tại Seongsu-dong với hàng ghế đầu toàn sao thực lực.',
    prestigeTier: 'luxury',
    minInstaFollowers: 200_000,
    mediaHeatGain: 80,
    followerGain: 48_000,
    brandValueGainUsd: 240_000,
    bstDemandBoost: 9,
    accentGradient: 'linear-gradient(135deg, #1e293b 0%, #334155 55%, #020617 100%)',
    scheduleSlots: {
      SS: { month: 10, day: 8, hour: 19, minute: 30, durationMinutes: 150 },
      FW: { month: 3, day: 22, hour: 19, minute: 30, durationMinutes: 150 },
    },
    vipGuests: [
      { name: 'Taeyang', role: 'Khách mời VIP', market: 'K-Pop' },
      { name: 'Mingyu (SEVENTEEN)', role: 'Khách mời VIP', market: 'K-Pop' },
      { name: 'Zico', role: 'Nghệ sĩ trình diễn', market: 'K-Pop' },
    ],
  },
  {
    id: 'sfw_hyein_seo',
    city: 'seoul',
    cityLabel: 'Seoul',
    fashionWeekName: 'Seoul Fashion Week',
    houseName: 'Hyein Seo',
    houseAliases: ['hyein seo', 'hyeinseo'],
    venue: 'Hannam-dong Underground Warehouse · Seoul',
    creativeDirector: 'Hyein Seo',
    collectionTheme: 'Cyberpunk Utility & Rebellious Seoul Underground',
    highlightNews:
      'Show underground bùng nổ năng lượng thời trang đường phố, nơi giới stylist và rapper châu Á săn đón từng thiết kế.',
    prestigeTier: 'avant_garde',
    minInstaFollowers: 120_000,
    mediaHeatGain: 76,
    followerGain: 38_000,
    brandValueGainUsd: 185_000,
    bstDemandBoost: 8,
    accentGradient: 'linear-gradient(135deg, #3b0764 0%, #6b21a8 52%, #09090b 100%)',
    scheduleSlots: {
      SS: { month: 10, day: 4, hour: 18, minute: 0, durationMinutes: 120 },
      FW: { month: 3, day: 18, hour: 18, minute: 0, durationMinutes: 120 },
    },
    vipGuests: [
      { name: 'CL', role: 'Khách mời VIP', market: 'K-Pop' },
      { name: 'Wonyoung (IVE)', role: 'Khách mời VIP', market: 'K-Pop' },
      { name: 'BIBI', role: 'Nghệ sĩ trình diễn', market: 'K-Pop' },
    ],
  },

  // ================= NEW YORK FASHION WEEK =================
  {
    id: 'nyfw_chrome_hearts',
    city: 'new_york',
    cityLabel: 'New York',
    fashionWeekName: 'New York Fashion Week',
    houseName: 'Chrome Hearts',
    houseAliases: ['chrome hearts', 'chromehearts', 'ch'],
    venue: 'West Village Private Loft · New York',
    creativeDirector: 'Richard & Laurie Lynn Stark',
    collectionTheme: 'Sterling Silver Cross · Custom Leather & Rock Royalty',
    highlightNews:
      'Buổi trình diễn kín độc quyền tại West Village khiến giới mộ điệu streetwear & hip-hop toàn cầu đứng ngồi không yên.',
    prestigeTier: 'avant_garde',
    minInstaFollowers: 520_000,
    mediaHeatGain: 91,
    followerGain: 86_000,
    brandValueGainUsd: 420_000,
    bstDemandBoost: 12,
    accentGradient: 'linear-gradient(135deg, #09090b 0%, #3f3f46 50%, #1e1b4b 100%)',
    scheduleSlots: {
      SS: { month: 9, day: 16, hour: 21, minute: 0, durationMinutes: 180 },
      FW: { month: 2, day: 13, hour: 21, minute: 0, durationMinutes: 180 },
    },
    vipGuests: [
      { name: 'Travis Scott', role: 'Khách mời VIP', market: 'US-UK' },
      { name: 'Bella Hadid', role: 'Khách mời VIP', market: 'US-UK' },
      { name: 'Drake', role: 'Khách mời VIP', market: 'US-UK' },
      { name: 'G-Dragon', role: 'Khách mời VIP', market: 'K-Pop' },
    ],
  },
  {
    id: 'nyfw_thom_browne',
    city: 'new_york',
    cityLabel: 'New York',
    fashionWeekName: 'New York Fashion Week',
    houseName: 'Thom Browne',
    houseAliases: ['thom browne', 'thombrowne'],
    venue: 'The Shed · Hudson Yards, New York',
    creativeDirector: 'Thom Browne',
    collectionTheme: 'Theatrical Grey Suiting & American Couture',
    highlightNews:
      'Màn dàn dựng mang tính điện ảnh tại The Shed trở thành bài viết được chia sẻ nhiều nhất trên Vogue Runway.',
    prestigeTier: 'luxury',
    minInstaFollowers: 480_000,
    mediaHeatGain: 86,
    followerGain: 70_000,
    brandValueGainUsd: 340_000,
    bstDemandBoost: 9,
    accentGradient: 'linear-gradient(135deg, #1e3a8a 0%, #334155 55%, #0f172a 100%)',
    scheduleSlots: {
      SS: { month: 9, day: 14, hour: 20, minute: 0, durationMinutes: 150 },
      FW: { month: 2, day: 11, hour: 20, minute: 0, durationMinutes: 150 },
    },
    vipGuests: [
      { name: 'Timothée Chalamet', role: 'Khách mời VIP', market: 'US-UK' },
      { name: 'Janet Jackson', role: 'Khách mời VIP', market: 'US-UK' },
      { name: 'Giselle (aespa)', role: 'Khách mời VIP', market: 'K-Pop' },
    ],
  },
  {
    id: 'nyfw_ralph_lauren',
    city: 'new_york',
    cityLabel: 'New York',
    fashionWeekName: 'New York Fashion Week',
    houseName: 'Ralph Lauren',
    houseAliases: ['ralph lauren', 'ralphlauren', 'polo'],
    venue: 'Central Park Conservatory · New York',
    creativeDirector: 'Ralph Lauren',
    collectionTheme: 'Old Money American Elegance & Timeless Equestrian',
    highlightNews:
      'Đêm tiệc thời trang cổ điển giữa lòng New York quy tụ dàn sao điện ảnh và nghệ sĩ K-Pop thanh lịch bậc nhất.',
    prestigeTier: 'luxury',
    minInstaFollowers: 450_000,
    mediaHeatGain: 85,
    followerGain: 68_000,
    brandValueGainUsd: 330_000,
    bstDemandBoost: 9,
    accentGradient: 'linear-gradient(135deg, #0c4a6e 0%, #1e3a8a 55%, #090d16 100%)',
    scheduleSlots: {
      SS: { month: 9, day: 12, hour: 19, minute: 30, durationMinutes: 150 },
      FW: { month: 2, day: 9, hour: 19, minute: 30, durationMinutes: 150 },
    },
    vipGuests: [
      { name: 'Mark (NCT)', role: 'Đại sứ toàn cầu', market: 'K-Pop' },
      { name: 'Winter (aespa)', role: 'Đại sứ toàn cầu', market: 'K-Pop' },
      { name: 'Anne Hathaway', role: 'Khách mời VIP', market: 'US-UK' },
    ],
  },
  {
    id: 'nyfw_fear_of_god',
    city: 'new_york',
    cityLabel: 'New York',
    fashionWeekName: 'New York Fashion Week',
    houseName: 'Fear of God',
    houseAliases: ['fear of god', 'fearofgod', 'essentials'],
    venue: 'SoHo Industrial Gallery · New York',
    creativeDirector: 'Jerry Lorenzo',
    collectionTheme: 'Elevated Luxury Streetwear & Minimalist Drape',
    highlightNews:
      'Cầu nối hoàn hảo giữa âm nhạc đương đại và luxury streetwear thu hút đông đảo nhà sản xuất nhạc và nghệ sĩ trẻ.',
    prestigeTier: 'avant_garde',
    minInstaFollowers: 240_000,
    mediaHeatGain: 82,
    followerGain: 54_000,
    brandValueGainUsd: 270_000,
    bstDemandBoost: 10,
    accentGradient: 'linear-gradient(135deg, #292524 0%, #57534e 52%, #0c0a09 100%)',
    scheduleSlots: {
      SS: { month: 9, day: 10, hour: 19, minute: 0, durationMinutes: 150 },
      FW: { month: 2, day: 7, hour: 19, minute: 0, durationMinutes: 150 },
    },
    vipGuests: [
      { name: 'Justin Bieber', role: 'Khách mời VIP', market: 'US-UK' },
      { name: 'The Weeknd', role: 'Khách mời VIP', market: 'US-UK' },
      { name: 'Jungkook', role: 'Khách mời VIP', market: 'K-Pop' },
    ],
  },
];

function normalizeMatchText(s: string): string {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function resolveMcEffectiveFollowers(
  state: ArkState,
  phone: ShowbizPhoneState,
): number {
  const fromCreator = phone.creatorStats?.instaFollowers || 0;
  const fromOverride = phone.manualStatsOverride?.instaFollowers || 0;
  const fromStarting = state.player?.startingStats?.instaFollowers || 0;
  const ytBoost = Math.round((phone.creatorStats?.youtubeSubscribers || 0) * 0.45);
  const spotifyBoost = Math.round(
    (phone.creatorStats?.spotifyMonthlyListeners || 0) * 0.25,
  );
  return Math.max(fromCreator, fromOverride, fromStarting, ytBoost, spotifyBoost);
}

export function evaluateFashionWeekEligibility(
  show: FashionWeekShowItem,
  state: ArkState,
  phone: ShowbizPhoneState,
  economy?: ShowbizEconomyState,
): FashionWeekEligibility {
  const effectiveEconomy = economy || phone.economy;
  const currentFollowers = resolveMcEffectiveFollowers(state, phone);
  const wardrobe = effectiveEconomy?.wardrobe || [];
  const ventures = effectiveEconomy?.ventures || [];
  const contracts = effectiveEconomy?.contracts || [];

  const aliasList = [show.houseName, ...show.houseAliases].map(normalizeMatchText);

  const matchedWardrobeItems = wardrobe.filter((item) => {
    const hay = normalizeMatchText(`${item.brandName || ''} ${item.name || ''}`);
    return aliasList.some((al) => al && hay.includes(al));
  });

  const hasHouseContract = contracts.some((c) => {
    if (c.status !== 'active' && c.status !== 'completed') return false;
    const hay = normalizeMatchText(
      `${c.partnerName || ''} ${c.roleTitle || ''} ${c.categoryLabel || ''}`,
    );
    return aliasList.some((al) => al && hay.includes(al));
  });

  const fashionVentures = ventures.filter(
    (v) => v.category === 'fashion_brand' || Boolean(v.isCollection),
  );
  const hasFashionCompany =
    Boolean(effectiveEconomy?.companyFounded) &&
    (effectiveEconomy?.companyIndustry === 'fashion_streetwear' ||
      effectiveEconomy?.companyIndustry === 'multi_industry');
  const hasFashionBrandOrBst = fashionVentures.length > 0 || hasFashionCompany;

  const reasons: string[] = [];
  if (hasHouseContract) {
    reasons.push(`Hợp đồng / Đối tác ${show.houseName}`);
  }
  if (matchedWardrobeItems.length > 0) {
    reasons.push(
      `Sở hữu ${matchedWardrobeItems.length} món đồ ${show.houseName} trong Tủ đồ`,
    );
  }
  if (currentFollowers >= show.minInstaFollowers) {
    reasons.push(
      `Đạt danh tiếng Front Row (${(currentFollowers / 1000).toFixed(0)}K+ follow)`,
    );
  }
  if (
    hasFashionBrandOrBst &&
    (show.prestigeTier !== 'flagship' ||
      currentFollowers >= Math.round(show.minInstaFollowers * 0.45))
  ) {
    reasons.push(
      fashionVentures.length > 0
        ? `Chủ sở hữu BST thời trang (${fashionVentures[0].name})`
        : `Founder thương hiệu thời trang (${effectiveEconomy?.companyName || 'Brand riêng'})`,
    );
  }

  const unlocked = reasons.length > 0;
  const reqK =
    show.minInstaFollowers >= 1_000_000
      ? `${(show.minInstaFollowers / 1_000_000).toFixed(1)}M`
      : `${Math.round(show.minInstaFollowers / 1_000)}K`;
  const missingHint = `Cần đạt ${reqK} follow Insta, HOẶC sở hữu trang phục ${show.houseName} trong Tủ đồ, HOẶC ra mắt BST thời trang riêng.`;

  return {
    unlocked,
    reasons,
    matchedWardrobeItems,
    hasFashionBrandOrBst,
    hasHouseContract,
    currentFollowers,
    missingHint,
  };
}

export type FashionWeekAttendanceResult =
  | {
      blocked: true;
      blockReason: string;
    }
  | {
      blocked: false;
      attendanceRecord: ShowbizFashionWeekAttendance;
      mediaPost: ShowbizPhonePost;
      storyBridgePrompt: string;
      clockDeltaMinutes: number;
      targetClock: StoryClockState;
      syncSummaryLabel: string;
      applyPhoneUpdate: (prev: ShowbizPhoneState) => ShowbizPhoneState;
      applyEconomyUpdate: (prev: ShowbizEconomyState) => ShowbizEconomyState;
      bannerMessage: string;
    };

export function buildFashionWeekAttendanceUpdates(params: {
  show: FashionWeekShowItem;
  eligibility: FashionWeekEligibility;
  state: ArkState;
  phone: ShowbizPhoneState;
  economy?: ShowbizEconomyState;
  season?: FashionWeekSeasonInfo;
  schedule?: FashionWeekShowSchedule;
}): FashionWeekAttendanceResult {
  const { show, eligibility, state, phone, economy } = params;
  const currentClock = normalizeStoryClock(state.memory?.storyClock);
  const season = params.season || resolveFashionWeekSeasonLabel(state);
  const schedule =
    params.schedule ||
    resolveFashionWeekShowSchedule(show, season, currentClock);

  // Chặn tuyệt đối tham dự lại cùng 1 show trong cùng 1 mùa giải (chống spam cày chỉ số)
  if (
    hasAttendedFashionWeekShowInSeason(
      phone.attendedFashionWeekShows,
      show.id,
      season,
    )
  ) {
    return {
      blocked: true,
      blockReason: `Bạn đã tham dự Front Row show ${show.houseName} mùa ${season.seasonCode} rồi. Mỗi show chỉ được tham dự tối đa 1 lần trong mùa!`,
    };
  }

  // Không cho tham dự show đã kết thúc trong quá khứ theo đồng hồ truyện
  if (schedule.status === 'ended') {
    return {
      blocked: true,
      blockReason: `Show ${show.houseName} (${schedule.dateTimeLabel}) đã kết thúc theo đồng hồ truyện. Hãy chuyển sang mùa kế tiếp!`,
    };
  }

  const mc = getShowbizMcProfile(state);
  const mcName = mc.officialName || mc.name || 'Wavy';
  const mcHandle = mc.officialHandle || mc.handle || '@wavy';
  const now = Date.now();

  const clockSync = computeFashionWeekAttendanceClockSync(
    currentClock,
    schedule,
  );
  const targetClock = clockSync.targetClock;
  const formattedTargetClock = formatStoryClock(targetClock);
  const targetStamp = getStoryClockStamp(targetClock);
  const endClockStr = formatStoryClock(schedule.endClock).timeStr;

  const effectiveEconomy = economy || phone.economy;
  const equippedItems = (effectiveEconomy?.wardrobe || []).filter((w) => w.equipped);
  const outfitToMention =
    eligibility.matchedWardrobeItems.length > 0
      ? eligibility.matchedWardrobeItems
          .slice(0, 2)
          .map((i) => `${i.name} (${i.brandName})`)
          .join(' phối cùng ')
      : equippedItems.length > 0
        ? equippedItems
            .slice(0, 2)
            .map((i) => `${i.name} (${i.brandName})`)
            .join(' & ')
        : `set đồ thiết kế riêng của nhà mốt ${show.houseName}`;

  const seatLabel = eligibility.hasHouseContract
    ? `Front Row · Khách mời đặc biệt ${show.houseName}`
    : eligibility.hasFashionBrandOrBst
      ? `Front Row · Nghệ sĩ / Founder Thời trang`
      : `Front Row · Khách mời VIP ${show.houseName}`;

  const followerGain = show.followerGain;
  const brandValueGainUsd = show.brandValueGainUsd;
  const mediaHeatGain = show.mediaHeatGain;

  const attendanceRecord: ShowbizFashionWeekAttendance = {
    showId: show.id,
    city: show.city,
    houseName: show.houseName,
    seasonKey: season.seasonKey,
    seasonLabel: season.seasonFullLabel,
    seatLabel,
    showDateTimeLabel: schedule.dateTimeLabel,
    storyDateLabel: formattedTargetClock.shortDateTime,
    mediaHeatGain,
    followerGain,
    brandValueGainUsd,
    attendedAt: now,
  };

  const vipNamesStr = show.vipGuests
    .slice(0, 3)
    .map((g) => `${g.name} (${g.role})`)
    .join(', ');

  const houseTag = show.houseName.replace(/[^a-zA-Z0-9]+/g, '');
  const mcTag = mcName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '')
    .slice(0, 20);

  const mediaPost: ShowbizPhonePost = {
    id: `sb_fw_${show.id}_${season.seasonKey}_${now}`,
    authorId: `media_fw_${show.city}`,
    authorName:
      show.city === 'paris'
        ? 'Vogue France · Runway Dispatch'
        : show.city === 'milan'
          ? 'Vogue Italia · Front Row'
          : show.city === 'seoul'
            ? 'W Korea · Seoul Style'
            : 'Vogue Runway · NYFW',
    authorHandle:
      show.city === 'paris'
        ? '@voguefrance_runway'
        : show.city === 'milan'
          ? '@vogueitalia_fw'
          : show.city === 'seoul'
            ? '@wkorea_fashion'
            : '@voguerunway',
    authorRole: 'Tạp chí Thời trang Quốc tế',
    authorType: 'media',
    verified: true,
    content: `[${show.fashionWeekName} ${season.seasonCode} · ${schedule.dateTimeLabel}] ${mcName} (${mcHandle}) gây bão ống kính khi xuất hiện trên hàng ghế đầu (Front Row) show diễn ${show.houseName} tại ${show.venue} trong ${outfitToMention}. Khoảnh khắc ${mcName} chung khung hình cùng ${vipNamesStr} đang lọt top tìm kiếm toàn cầu!`,
    hashtags: [
      `${show.cityLabel}FashionWeek`,
      houseTag || 'FashionWeek',
      `${mcTag || 'Showbiz'}x${houseTag || 'FW'}`,
      'FrontRow',
    ],
    likes: 18_500 + (now % 24_000),
    shares: 3_400 + (now % 5_200),
    comments: [
      {
        id: `fw_cm_1_${now}`,
        authorId: 'net_fw_1',
        authorName: 'Runway Watcher',
        authorHandle: '@frontrow_lens',
        authorGroup: 'netizen',
        authorBadge: 'Giới mộ điệu',
        text: `Aura của ${mcName} ngồi hàng ghế đầu ${show.houseName} đỉnh thật sự, không hề lép vế khi ngồi cạnh ${show.vipGuests[0]?.name || 'dàn đại sứ toàn cầu'} luôn!`,
        likes: 940 + (now % 420),
        createdAt: now - 30_000,
      },
      {
        id: `fw_cm_2_${now}`,
        authorId: 'net_fw_2',
        authorName: 'HighFashion Edit',
        authorHandle: '@haute_archive',
        authorGroup: 'fan',
        authorBadge: 'Fan thời trang',
        text: `Phối ${outfitToMention} quá hợp vibe ${show.houseName}, dự là giá trị thương hiệu thời trang của ${mcName} sắp tăng vọt sau đêm nay.`,
        likes: 610 + (now % 280),
        createdAt: now - 15_000,
      },
    ],
    createdAt: now,
    storyClockMinutes: targetStamp.clockMinutes,
    storyDateLabel: targetStamp.dateLabel,
    storyDayKey: targetStamp.dayKey,
  };

  const fashionBrandNote = effectiveEconomy?.companyFounded
    ? ` Sự kiện giúp công ty/thương hiệu riêng "${effectiveEconomy.companyName}" của ${mcName} tăng mạnh giá trị thương hiệu và độ nhận diện trong giới thời trang quốc tế.`
    : '';

  const timelineContextLine =
    clockSync.syncMode === 'jump_to_show'
      ? `Lịch show chính thức: ${schedule.dateTimeLabel} (đồng hồ truyện đã tự động đồng bộ đúng khung giờ khai mạc ${formattedTargetClock.shortDateTime}; toàn bộ thảm đỏ, show diễn & after-party dự kiến kéo dài đến ~${endClockStr}).`
      : `Lịch show chính thức: ${schedule.dateTimeLabel} (đồng hồ truyện đã đồng bộ qua khung giờ dự show Front Row & after-party đến ${formattedTargetClock.shortDateTime}).`;

  const storyBridgePrompt = [
    `[SỰ KIỆN THỜI TRANG QUỐC TẾ — ${show.fashionWeekName.toUpperCase()} · ${season.seasonFullLabel.toUpperCase()}]`,
    timelineContextLine,
    `Nhân vật chính ${mcName} (${mcHandle}) chính thức nhận lời mời VIP (${seatLabel}) và xuất hiện tại hàng ghế đầu (Front Row) show diễn của nhà mốt ${show.houseName} tại ${show.venue} (BST: "${show.collectionTheme}", giám đốc sáng tạo: ${show.creativeDirector}).`,
    `Trang phục ${mcName} diện đến show: ${outfitToMention}.`,
    `Dàn sao quốc tế / Đại sứ cùng góp mặt trên hàng ghế đầu: ${vipNamesStr}.`,
    `Không khí hiện trường: Hàng trăm ống kính paparazzi, báo chí thời trang quốc tế (Vogue, Elle, Harper's Bazaar, W) đồng loạt chĩa về khu vực thảm đỏ và hàng ghế đầu khi ${mcName} bước vào và chào hỏi dàn nghệ sĩ quốc tế.${fashionBrandNote}`,
    `YÊU CẦU DIỄN BIẾN CHÍNH VĂN: Bám sát đúng mốc thời gian ${formattedTargetClock.shortDateTime} (${schedule.dateTimeLabel}). Miêu tả sống động cảnh ${mcName} bước xuống xe, chụp ảnh trước photo-wall ${show.houseName}, ngồi hàng ghế đầu Front Row tương tác tự nhiên với ${show.vipGuests[0]?.name || 'khách mời VIP'} và ${show.vipGuests[1]?.name || 'dàn sao quốc tế'}, cùng hiệu ứng truyền thông bùng nổ và không khí after-party sau show diễn.`,
  ].join('\n');

  const applyPhoneUpdate = (prev: ShowbizPhoneState): ShowbizPhoneState => {
    const existingAttended = prev.attendedFashionWeekShows || [];
    // Bảo vệ lớp 2: tuyệt đối không cộng chỉ số lần 2 nếu thao tác bấm đúp xảy ra
    if (hasAttendedFashionWeekShowInSeason(existingAttended, show.id, season)) {
      return prev;
    }

    const nextAttended = [attendanceRecord, ...existingAttended].slice(0, 60);

    const prevStats = prev.creatorStats;
    const nextCreatorStats = prevStats
      ? {
          ...prevStats,
          instaFollowers: Math.max(0, (prevStats.instaFollowers || 0) + followerGain),
          updatedAt: now,
        }
      : {
          instaFollowers: Math.max(
            followerGain,
            eligibility.currentFollowers + followerGain,
          ),
          youtubeSubscribers: 0,
          updatedAt: now,
        };

    const nextPosts = [mediaPost, ...(prev.posts || [])].slice(0, 120);

    return {
      ...prev,
      attendedFashionWeekShows: nextAttended,
      creatorStats: nextCreatorStats,
      posts: nextPosts,
      stateRevision: (prev.stateRevision || 0) + 1,
    };
  };

  const applyEconomyUpdate = (prev: ShowbizEconomyState): ShowbizEconomyState => {
    const isFashionFirm =
      prev.companyIndustry === 'fashion_streetwear' ||
      prev.companyIndustry === 'multi_industry';
    const valBoost = prev.companyFounded
      ? isFashionFirm
        ? brandValueGainUsd
        : Math.round(brandValueGainUsd * 0.45)
      : 0;

    const nextVentures = (prev.ventures || []).map((v) => {
      if (v.category !== 'fashion_brand' && !v.isCollection) return v;
      const curDemand = typeof v.aiDemandScore === 'number' ? v.aiDemandScore : 68;
      const boostedDemand = Math.min(99, curDemand + show.bstDemandBoost);
      return {
        ...v,
        aiDemandScore: boostedDemand,
        aiProjectionNote: `Hiệu ứng Front Row ${show.houseName} (${show.fashionWeekName} ${season.seasonCode}) đẩy mạnh sức mua & độ hot thương hiệu.`,
      };
    });

    return {
      ...prev,
      ...(prev.companyFounded
        ? {
            companyPrivateValuationUsd: Math.max(
              prev.companyPrivateValuationUsd ||
                prev.companyCharterCapitalUsd ||
                500_000,
              (prev.companyPrivateValuationUsd ||
                prev.companyCharterCapitalUsd ||
                500_000) + valBoost,
            ),
          }
        : {}),
      ventures: nextVentures,
    };
  };

  const bannerMessage = `Đã tham dự Front Row ${show.houseName} (${schedule.dateTimeLabel})! +${(followerGain / 1000).toFixed(0)}K follow · ${clockSync.syncSummaryLabel}.`;

  return {
    blocked: false,
    attendanceRecord,
    mediaPost,
    storyBridgePrompt,
    clockDeltaMinutes: clockSync.clockDeltaMinutes,
    targetClock,
    syncSummaryLabel: clockSync.syncSummaryLabel,
    applyPhoneUpdate,
    applyEconomyUpdate,
    bannerMessage,
  };
}
