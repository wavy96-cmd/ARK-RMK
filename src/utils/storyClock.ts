import type { StoryClockState, Turn } from '../types/ark';
import { splitNarrativeAndMeta } from './saveParser';

const DEFAULT_STORY_YEAR = 2025;
const DEFAULT_STORY_MONTH = 6;
const DEFAULT_STORY_DAY = 15;
const DEFAULT_STORY_HOUR = 20;
const DEFAULT_STORY_MINUTE = 0;

const VI_WEEKDAYS = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
] as const;

const EN_MONTH_MAP: Record<string, number> = {
  january: 1,
  jan: 1,
  february: 2,
  feb: 2,
  march: 3,
  mar: 3,
  april: 4,
  apr: 4,
  may: 5,
  june: 6,
  jun: 6,
  july: 7,
  jul: 7,
  august: 8,
  aug: 8,
  september: 9,
  sept: 9,
  sep: 9,
  october: 10,
  oct: 10,
  november: 11,
  nov: 11,
  december: 12,
  dec: 12,
};

const VI_NUMBER_WORDS: Record<string, number> = {
  một: 1,
  mot: 1,
  hai: 2,
  ba: 3,
  bốn: 4,
  bon: 4,
  tư: 4,
  năm: 5,
  nam: 5,
  sáu: 6,
  sau: 6,
  bảy: 7,
  bay: 7,
  tám: 8,
  tam: 8,
  chín: 9,
  chin: 9,
  mười: 10,
  muoi: 10,
  'mười hai': 12,
  'mười lăm': 15,
  'hai mươi': 20,
  'ba mươi': 30,
  'bốn lăm': 45,
  'bốn mươi lăm': 45,
  vài: 3,
  vai: 3,
  'một vài': 3,
  nửa: 0.5,
  nua: 0.5,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  few: 3,
  several: 4,
  half: 0.5,
};

export function isLeapYear(year: number): boolean {
  const y = Math.trunc(year);
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  const m = Math.min(12, Math.max(1, Math.trunc(month)));
  if (m === 2) return isLeapYear(year) ? 29 : 28;
  if (m === 4 || m === 6 || m === 9 || m === 11) return 30;
  return 31;
}

export function createDefaultStoryClock(
  overrides?: Partial<Pick<StoryClockState, 'enabled' | 'autoAdvance'>>,
): StoryClockState {
  // Never reads computer/browser wall-clock (new Date()) for story date/time
  return {
    enabled: overrides?.enabled ?? true,
    autoAdvance: overrides?.autoAdvance ?? true,
    initialized: false,
    year: DEFAULT_STORY_YEAR,
    month: DEFAULT_STORY_MONTH,
    day: DEFAULT_STORY_DAY,
    hour: DEFAULT_STORY_HOUR,
    minute: DEFAULT_STORY_MINUTE,
  };
}

export function normalizeStoryClock(raw: unknown): StoryClockState {
  const base = createDefaultStoryClock();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;

  const rawYear =
    typeof r.year === 'number' && Number.isFinite(r.year)
      ? Math.trunc(r.year)
      : base.year;
  const year = Math.min(9999, Math.max(1, rawYear));

  const rawMonth =
    typeof r.month === 'number' && Number.isFinite(r.month)
      ? Math.trunc(r.month)
      : base.month;
  const month = Math.min(12, Math.max(1, rawMonth));

  const maxDay = daysInMonth(year, month);
  const rawDay =
    typeof r.day === 'number' && Number.isFinite(r.day)
      ? Math.trunc(r.day)
      : base.day;
  const day = Math.min(maxDay, Math.max(1, rawDay));

  const rawHour =
    typeof r.hour === 'number' && Number.isFinite(r.hour)
      ? Math.trunc(r.hour)
      : base.hour;
  const hour = ((rawHour % 24) + 24) % 24;

  const rawMinute =
    typeof r.minute === 'number' && Number.isFinite(r.minute)
      ? Math.trunc(r.minute)
      : base.minute;
  const minute = ((rawMinute % 60) + 60) % 60;

  return {
    enabled: typeof r.enabled === 'boolean' ? r.enabled : base.enabled,
    autoAdvance:
      typeof r.autoAdvance === 'boolean' ? r.autoAdvance : base.autoAdvance,
    initialized:
      typeof r.initialized === 'boolean' ? r.initialized : false,
    year,
    month,
    day,
    hour,
    minute,
    ...(typeof r.eraLabel === 'string' && r.eraLabel.trim()
      ? { eraLabel: r.eraLabel.trim() }
      : {}),
    ...(typeof r.lastDeltaMinutes === 'number' &&
    Number.isFinite(r.lastDeltaMinutes)
      ? { lastDeltaMinutes: Math.max(0, Math.round(r.lastDeltaMinutes)) }
      : {}),
    ...(typeof r.lastAdvanceReason === 'string' && r.lastAdvanceReason.trim()
      ? { lastAdvanceReason: r.lastAdvanceReason.trim() }
      : {}),
    ...(typeof r.lastTurnIndex === 'number' && Number.isFinite(r.lastTurnIndex)
      ? { lastTurnIndex: Math.trunc(r.lastTurnIndex) }
      : {}),
    ...(typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt)
      ? { updatedAt: r.updatedAt }
      : {}),
  };
}

export function getVietnameseWeekday(
  year: number,
  month: number,
  day: number,
): string {
  const safeYear = Math.min(9999, Math.max(1, Math.trunc(year)));
  const safeMonth = Math.min(12, Math.max(1, Math.trunc(month)));
  const safeDay = Math.min(
    daysInMonth(safeYear, safeMonth),
    Math.max(1, Math.trunc(day)),
  );
  const utcDate = new Date(Date.UTC(2000, safeMonth - 1, safeDay));
  utcDate.setUTCFullYear(safeYear);
  return VI_WEEKDAYS[utcDate.getUTCDay()] || 'Thứ Hai';
}

const VI_THIEN_CAN = [
  'Giáp',
  'Ất',
  'Bính',
  'Đinh',
  'Mậu',
  'Kỷ',
  'Canh',
  'Tân',
  'Nhâm',
  'Quý',
] as const;

const VI_DIA_CHI = [
  'Tý',
  'Sửu',
  'Dần',
  'Mão',
  'Thìn',
  'Tỵ',
  'Ngọ',
  'Mùi',
  'Thân',
  'Dậu',
  'Tuất',
  'Hợi',
] as const;

export function getVietnameseCanChiYear(year: number): string {
  const safeYear = Math.trunc(Number.isFinite(year) ? year : DEFAULT_STORY_YEAR);
  const canIdx = (((safeYear + 6) % 10) + 10) % 10;
  const chiIdx = (((safeYear + 8) % 12) + 12) % 12;
  return `${VI_THIEN_CAN[canIdx]} ${VI_DIA_CHI[chiIdx]}`;
}

export function getVietnameseDayPeriod(hour: number): string {
  const h = ((Math.trunc(hour) % 24) + 24) % 24;
  if (h >= 4 && h <= 5) return 'Rạng sáng';
  if (h >= 6 && h <= 10) return 'Buổi sáng';
  if (h >= 11 && h <= 12) return 'Buổi trưa';
  if (h >= 13 && h <= 17) return 'Buổi chiều';
  if (h === 18) return 'Chập tối';
  if (h >= 19 && h <= 21) return 'Buổi tối';
  return 'Đêm khuya';
}

export function pad2(n: number): string {
  return String(Math.max(0, Math.trunc(n))).padStart(2, '0');
}

export function formatStoryClock(clock: StoryClockState): {
  weekday: string;
  period: string;
  dateStr: string;
  timeStr: string;
  canChiYear: string;
  eraLabel: string;
  compactLabel: string;
  fullLabel: string;
  shortDateTime: string;
  canChiDateTime: string;
} {
  const safe = normalizeStoryClock(clock);
  const weekday = getVietnameseWeekday(safe.year, safe.month, safe.day);
  const period = getVietnameseDayPeriod(safe.hour);
  const dateStr = `${pad2(safe.day)}/${pad2(safe.month)}/${String(safe.year).padStart(4, '0')}`;
  const timeStr = `${pad2(safe.hour)}:${pad2(safe.minute)}`;
  const canChiYear = getVietnameseCanChiYear(safe.year);
  const eraLabel = safe.eraLabel?.trim() || '';
  return {
    weekday,
    period,
    dateStr,
    timeStr,
    canChiYear,
    eraLabel,
    compactLabel: eraLabel
      ? `${eraLabel} · ${dateStr} · ${timeStr}`
      : `${weekday}, ${dateStr} · ${timeStr}`,
    fullLabel: eraLabel
      ? `${eraLabel} (Năm ${canChiYear} · ${weekday}, ngày ${dateStr} · ${timeStr} — ${period})`
      : `Năm ${canChiYear} · ${weekday}, ngày ${dateStr} · ${timeStr} (${period})`,
    shortDateTime: `${pad2(safe.day)}/${pad2(safe.month)}/${String(safe.year).padStart(4, '0')} · ${timeStr}`,
    canChiDateTime: `Năm ${canChiYear} (${dateStr} · ${timeStr})`,
  };
}

export function formatDeltaMinutesVi(deltaMinutes: number): string {
  const mins = Math.max(0, Math.round(deltaMinutes));
  if (mins <= 0) return '0 phút';
  if (mins < 60) return `+${mins} phút`;

  const totalDays = Math.floor(mins / (60 * 24));
  const remAfterDays = mins % (60 * 24);
  const hours = Math.floor(remAfterDays / 60);
  const remMins = remAfterDays % 60;

  if (totalDays >= 360) {
    const years = Math.floor(totalDays / 365);
    const remDaysAfterYear = totalDays - years * 365;
    const months = Math.floor(remDaysAfterYear / 30);
    const days = remDaysAfterYear - months * 30;
    const parts: string[] = [];
    if (years > 0) parts.push(`${years} năm`);
    if (months > 0) parts.push(`${months} tháng`);
    if (days > 0 && years === 0) parts.push(`${days} ngày`);
    return `+${parts.join(' ')}`;
  }

  if (totalDays >= 28) {
    const months = Math.floor(totalDays / 30);
    const days = totalDays - months * 30;
    const parts: string[] = [];
    if (months > 0) parts.push(`${months} tháng`);
    if (days > 0) parts.push(`${days} ngày`);
    return `+${parts.join(' ')}`;
  }

  const parts: string[] = [];
  if (totalDays > 0) parts.push(`${totalDays} ngày`);
  if (hours > 0) parts.push(`${hours} giờ`);
  if (remMins > 0 && totalDays === 0) parts.push(`${remMins} phút`);
  return `+${parts.join(' ')}`;
}

/**
 * Pure Gregorian calendar addition by exact minutes.
 * Automatically rolls over hours, 23:59 -> 00:00 next day, months (28/29/30/31), and leap years.
 */
export function addMinutesToClock(
  clock: StoryClockState,
  deltaMinutes: number,
): StoryClockState {
  const safe = normalizeStoryClock(clock);
  let totalMin = Math.round(deltaMinutes);
  if (!Number.isFinite(totalMin) || totalMin === 0) return safe;

  let year = safe.year;
  let month = safe.month;
  let day = safe.day;
  let hour = safe.hour;
  let minute = safe.minute;

  const dayMinutes = hour * 60 + minute + totalMin;
  let dayCarry = Math.floor(dayMinutes / 1440);
  const remDayMinutes = ((dayMinutes % 1440) + 1440) % 1440;
  hour = Math.floor(remDayMinutes / 60);
  minute = remDayMinutes % 60;

  if (dayCarry > 0) {
    while (dayCarry > 0) {
      const dim = daysInMonth(year, month);
      const leftInMonth = dim - day;
      if (dayCarry <= leftInMonth) {
        day += dayCarry;
        dayCarry = 0;
      } else {
        dayCarry -= leftInMonth + 1;
        day = 1;
        month += 1;
        if (month > 12) {
          month = 1;
          year = Math.min(9999, year + 1);
        }
      }
    }
  } else if (dayCarry < 0) {
    while (dayCarry < 0) {
      if (day + dayCarry >= 1) {
        day += dayCarry;
        dayCarry = 0;
      } else {
        dayCarry += day;
        month -= 1;
        if (month < 1) {
          month = 12;
          year = Math.max(1, year - 1);
        }
        day = daysInMonth(year, month);
      }
    }
  }

  return {
    ...safe,
    year,
    month,
    day,
    hour,
    minute,
  };
}

export function addDaysToClock(
  clock: StoryClockState,
  deltaDays: number,
  overrideTime?: { hour: number; minute: number },
): StoryClockState {
  const shifted = addMinutesToClock(clock, Math.trunc(deltaDays) * 1440);
  if (!overrideTime) return shifted;
  return normalizeStoryClock({
    ...shifted,
    hour: overrideTime.hour,
    minute: overrideTime.minute,
  });
}

export function addMonthsToClock(
  clock: StoryClockState,
  deltaMonths: number,
): StoryClockState {
  const safe = normalizeStoryClock(clock);
  const totalMonths = safe.year * 12 + (safe.month - 1) + Math.trunc(deltaMonths);
  const nextYear = Math.min(9999, Math.max(1, Math.floor(totalMonths / 12)));
  const nextMonth = ((totalMonths % 12) + 12) % 12 + 1;
  const maxDay = daysInMonth(nextYear, nextMonth);
  return {
    ...safe,
    year: nextYear,
    month: nextMonth,
    day: Math.min(safe.day, maxDay),
  };
}

export function addYearsToClock(
  clock: StoryClockState,
  deltaYears: number,
): StoryClockState {
  const safe = normalizeStoryClock(clock);
  const nextYear = Math.min(9999, Math.max(1, safe.year + Math.trunc(deltaYears)));
  const maxDay = daysInMonth(nextYear, safe.month);
  return {
    ...safe,
    year: nextYear,
    day: Math.min(safe.day, maxDay),
  };
}

export function clockToEpochMinutes(clock: StoryClockState): number {
  const safe = normalizeStoryClock(clock);
  const utcMs = Date.UTC(2000, safe.month - 1, safe.day, safe.hour, safe.minute);
  const d = new Date(utcMs);
  d.setUTCFullYear(safe.year);
  return Math.floor(d.getTime() / 60000);
}

export function getStoryClockDayKey(clock?: StoryClockState | null): string {
  const safe = normalizeStoryClock(clock);
  return `${String(safe.year).padStart(4, '0')}-${pad2(safe.month)}-${pad2(safe.day)}`;
}

export function getStoryClockStamp(clock?: StoryClockState | null): {
  clockMinutes: number;
  dayKey: string;
  dateLabel: string;
  shortTime: string;
  dateStr: string;
  compactLabel: string;
} {
  const safe = normalizeStoryClock(clock);
  const formatted = formatStoryClock(safe);
  return {
    clockMinutes: clockToEpochMinutes(safe),
    dayKey: getStoryClockDayKey(safe),
    dateLabel: formatted.shortDateTime,
    shortTime: formatted.timeStr,
    dateStr: formatted.dateStr,
    compactLabel: formatted.compactLabel,
  };
}

const STALE_RELATIVE_LABEL_REGEX =
  /^(?:vừa\s*(?:xong|đăng|cập\s*nhật|lên\s*sóng)|mới\s*(?:đây|đăng)|vài\s*(?:giây|phút)\s*trước|\d+\s*(?:giây|phút|giờ)\s*trước)$/i;

/**
 * Định dạng mốc thời gian hiển thị trên MXH / Báo chí / Tin nhắn theo ĐỒNG HỒ TRONG TRUYỆN (storyClock).
 * - Tuyệt đối không hiển thị "vài phút trước / 1 giờ trước" khi cốt truyện đã bước sang ngày mới hoặc tua qua 24h.
 */
export function formatInGameRelativeTime(options: {
  itemClockMinutes?: number;
  itemDateLabel?: string;
  itemDayKey?: string;
  currentClock?: StoryClockState | null;
  fallbackRealTs?: number;
  fallbackLabel?: string;
}): string {
  const {
    itemClockMinutes,
    itemDateLabel,
    itemDayKey,
    currentClock,
    fallbackRealTs,
    fallbackLabel,
  } = options;

  const hasValidClock = Boolean(currentClock && currentClock.enabled !== false);
  if (hasValidClock && currentClock) {
    const curStamp = getStoryClockStamp(currentClock);
    if (
      typeof itemClockMinutes === 'number' &&
      Number.isFinite(itemClockMinutes)
    ) {
      const diffMin = curStamp.clockMinutes - itemClockMinutes;
      const sameDay = itemDayKey ? itemDayKey === curStamp.dayKey : diffMin < 24 * 60;

      if (diffMin < 0) {
        return itemDateLabel || fallbackLabel || curStamp.dateLabel;
      }
      if (sameDay && diffMin <= 2) {
        return `Vừa xong · ${curStamp.shortTime}`;
      }
      if (sameDay && diffMin < 60) {
        return `${Math.max(1, Math.round(diffMin))} phút trước`;
      }
      if (sameDay && diffMin < 24 * 60) {
        const hrs = Math.max(1, Math.floor(diffMin / 60));
        return `${hrs} giờ trước`;
      }

      // Đã sang ngày khác trong truyện hoặc quá 24h
      const calendarDayDiff = (() => {
        if (itemDayKey && /^\d{4}-\d{2}-\d{2}$/.test(itemDayKey)) {
          const [iy, im, id] = itemDayKey.split('-').map(Number);
          const itemDayStart = Date.UTC(iy, (im || 1) - 1, id || 1);
          const safeCur = normalizeStoryClock(currentClock);
          const curDayStart = Date.UTC(safeCur.year, safeCur.month - 1, safeCur.day);
          return Math.max(1, Math.round((curDayStart - itemDayStart) / 86_400_000));
        }
        return Math.max(1, Math.floor(diffMin / (24 * 60)));
      })();

      if (calendarDayDiff === 1) {
        const timeMatch = itemDateLabel?.match(/(\d{2}:\d{2})/);
        return timeMatch ? `Hôm qua · ${timeMatch[1]}` : 'Hôm qua';
      }
      if (calendarDayDiff <= 6) {
        const shortDate = itemDateLabel?.split('·')[0]?.trim();
        return shortDate
          ? `${calendarDayDiff} ngày trước · ${shortDate}`
          : `${calendarDayDiff} ngày trước`;
      }
      return itemDateLabel || `${calendarDayDiff} ngày trước`;
    }

    // Dữ liệu cũ chưa có itemClockMinutes: kiểm tra itemDateLabel / fallbackLabel xem có lệch ngày hiện tại không
    const candidateLabel = (itemDateLabel || fallbackLabel || '').trim();
    if (candidateLabel) {
      if (STALE_RELATIVE_LABEL_REGEX.test(candidateLabel)) {
        // Không giữ nhãn "Vừa cập nhật" chung chung cho dữ liệu cũ; gắn mốc ngày trong truyện
        return curStamp.dateLabel;
      }
      return candidateLabel;
    }
  }

  if (fallbackLabel && fallbackLabel.trim()) {
    return fallbackLabel.trim();
  }
  if (typeof fallbackRealTs === 'number' && Number.isFinite(fallbackRealTs)) {
    const diffSec = Math.max(0, Math.floor((Date.now() - fallbackRealTs) / 1000));
    if (diffSec < 60) return 'Vừa xong';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin} phút trước`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr} giờ trước`;
    return `${Math.floor(diffHr / 24)} ngày trước`;
  }
  return 'Vừa xong';
}

function stripThinkingPreserveLines(raw: string): string {
  const safeRaw = String(raw ?? '');
  if (!safeRaw) return '';
  let text = String(splitNarrativeAndMeta(safeRaw, false).mainText ?? '');
  if (!text.trim()) {
    text = safeRaw
      .replace(
        /<(?:thinking|thought|reasoning|analysis|plan|outline|draft|scratchpad|cot|preset|system|meta)\b[^>]*>[\s\S]*?<\/(?:thinking|thought|reasoning|analysis|plan|outline|draft|scratchpad|cot|preset|system|meta)\s*>/gi,
        '\n',
      )
      .replace(/<\/?[a-zA-Z][\w-]*[^>]*>/g, ' ');
  }
  return String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function stripThinkingForTimeScan(raw: string): string {
  return stripThinkingPreserveLines(raw).replace(/\s+/g, ' ').trim();
}

/**
 * Removes quoted dialogue and em-dash dialogue lines so spoken plans, schedules,
 * or memories inside dialogue are never misread as elapsed narrative time.
 */
function stripQuotedDialogue(rawWithLines: string): string {
  if (!rawWithLines) return '';
  const noQuotes = rawWithLines
    .replace(/"[^"\n]{1,1200}"/g, ' ')
    .replace(/“[^”\n]{1,1200}”/g, ' ')
    .replace(/«[^»\n]{1,1200}»/g, ' ')
    .replace(/「[^」\n]{1,1200}」/g, ' ')
    .replace(/『[^』\n]{1,1200}』/g, ' ');
  return noQuotes
    .split('\n')
    .filter((line) => {
      const trimmed = line.trim();
      if (!trimmed) return false;
      // Drop standalone dialogue lines starting with dash or quotation mark
      if (/^(?:[—–-]\s+|["“«「『])/.test(trimmed)) return false;
      return true;
    })
    .join('\n');
}

const PLAN_FUTURE_OR_FLASHBACK_CLAUSE_RE =
  /\b(?:dự\s*định|kế\s*hoạch|lên\s*lịch|dự\s*kiến|mục\s*tiêu|hứa\s*hẹn|hẹn\s*(?:nhau|gặp|sáng|trưa|chiều|tối|đêm|ngày|mai|tuần|tháng)|sắp\s*(?:tới|ra\s*mắt|phát\s*hành|diễn|có|vào|sang|đến)|chờ\s*(?:đến|tới)|đợi\s*(?:đến|tới)|tới\s*tận|đến\s*tận|cuối\s*năm\s*nay|đầu\s*năm\s*sau|giữa\s*năm\s*sau|cuối\s*năm\s*sau|năm\s*sau|tháng\s*sau|tuần\s*sau|tháng\s*\d{1,2}\s*(?:tới|sau|năm\s*nay|năm\s*sau)|cuối\s*tháng(?:\s*\d{1,2})?|đầu\s*tháng\s*(?:tới|sau)|giữa\s*tháng\s*(?:tới|sau)|mùa\s*(?:xuân|hạ|hè|thu|đông)\s*(?:tới|sau|năm\s*nay|năm\s*sau|năm\s*ngoái)|ngày\s*mai\s*(?:sẽ|có|đi|họp|gặp|bay|diễn|quay)|hôm\s*sau\s*(?:sẽ|có|đi|họp|gặp|bay|diễn|quay)|sẽ\s*(?:diễn|ra\s*mắt|phát\s*hành|bay|gặp|họp|tới|đến|có|làm|đi|về|sang|khởi\s*quay|tổ\s*chức)|ra\s*mắt\s*vào|phát\s*hành\s*vào|khởi\s*chiếu\s*vào|lịch\s*(?:trình|diễn|quay|họp|bay|làm\s*việc)|deadline|hồi\s*tưởng|nhớ\s*lại|nhớ\s*về|ký\s*ức|kỷ\s*niệm|năm\s*ngoái|tháng\s*trước|tuần\s*trước|hôm\s*qua|ngày\s*hôm\s*qua|hồi\s*đó|ngày\s*xưa|trước\s*đây|từng\s*(?:là|có|ở|gặp|đến|diễn|ra\s*mắt)|trong\s*đầu\s*(?:nghĩ|chợt|vẫn)|thầm\s*nghĩ|tự\s*nhủ|suy\s*nghĩ|nghĩ\s*thầm|nhẩm\s*tính|tưởng\s*tượng|ước\s*tính|bàn\s*(?:về|bạc|chuyện|kế\s*hoạch)|thảo\s*luận\s*(?:về|kế\s*hoạch|lịch)|release\s*(?:date|in)|scheduled\s*for|plan(?:ning)?\s*to|next\s*(?:week|month|year)|by\s*the\s*end\s*of\s*the\s*year|flashback|last\s*(?:year|month|week)|yesterday|years?\s*ago|months?\s*ago|weeks?\s*ago|days?\s*ago)\b/i;

/**
 * Strips dialogue, character thoughts, future plans/schedules, and flashbacks from story prose
 * so only factual present-turn narration remains for time-progression scanning.
 */
function stripDialoguePlansAndFlashbacksForTimeScan(raw: string): string {
  const withLines = stripThinkingPreserveLines(raw);
  if (!withLines) return '';
  // 1. Strip quoted speech and dash-dialogue lines
  let cleaned = stripQuotedDialogue(withLines);
  // 2. Strip italicized internal thoughts (*...*) when they mention time/plans/memories
  cleaned = cleaned.replace(/\*[^*\n]{2,500}\*/g, (seg) =>
    PLAN_FUTURE_OR_FLASHBACK_CLAUSE_RE.test(seg) ? ' ' : seg,
  );
  // 3. Filter out sentences/clauses discussing future plans, schedules, thoughts, or flashbacks
  const keptClauses: string[] = [];
  for (const rawClause of cleaned.split(/(?<=[.!?\n;])|\n+/)) {
    const clause = rawClause.trim();
    if (!clause) continue;
    if (PLAN_FUTURE_OR_FLASHBACK_CLAUSE_RE.test(clause)) {
      continue;
    }
    keptClauses.push(clause);
  }
  return keptClauses.join(' ').replace(/\s+/g, ' ').trim();
}

const NUM_PATTERN =
  '(\\d+(?:[.,]\\d+)?|một vài|mười lăm|mười hai|hai mươi|ba mươi|bốn mươi lăm|một|hai|ba|bốn|năm|sáu|bảy|tám|chín|mười|vài|nửa|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|few|several|half)';

const USER_EXPLICIT_SKIP_VERB_RE =
  /(?:tua\s*(?:thời\s*gian|nhanh|đến|tới|sang|qua)|nhảy\s*(?:thời\s*gian|cóc|đến|tới|sang)|bỏ\s*qua\s*(?:thời\s*gian|đến|tới|sang)?|chuyển\s*(?:nhanh\s*)?(?:đến|tới|sang)\s*(?:ngày|tháng|năm|tuần|sáng|trưa|chiều|tối|đêm|hôm\s*sau)|time\s*skip|timeskip|skip\s*(?:to|ahead|forward)|fast[\s-]*forward)/i;

/**
 * Returns true ONLY when the player's own command (outside spoken dialogue & future plans)
 * explicitly instructs a multi-day / week / month / year time skip or jumps to a specific calendar date.
 */
export function hasExplicitUserMultiDaySkipCommand(userText: string): boolean {
  const cleanAction = stripDialoguePlansAndFlashbacksForTimeScan(userText || '');
  if (!cleanAction) return false;

  const multiUnitRe = new RegExp(
    `\\b${NUM_PATTERN}\\s+(?:năm|years?|tháng|months?|tuần|weeks?)\\s+(?:sau|trôi qua|kế tiếp|later)\\b`,
    'i',
  );
  if (multiUnitRe.test(cleanAction)) return true;

  const multiDayRe = new RegExp(
    `\\b${NUM_PATTERN}\\s+(?:ngày|hôm|days?)\\s+(?:sau|trôi qua|kế tiếp|later)\\b`,
    'i',
  );
  const dm = multiDayRe.exec(cleanAction);
  if (dm) {
    const val = parseNumericToken(dm[1]);
    if (val && val > 1) return true;
  }

  // Player explicitly commands skipping to a specific calendar date (e.g. "tua đến ngày 20/8", "chuyển sang 15/12/2025")
  if (USER_EXPLICIT_SKIP_VERB_RE.test(cleanAction)) {
    if (
      /(?:ngày|ngay)\s*\d{1,2}\s*(?:tháng|thang|\/|-)\s*\d{1,2}|\b\d{1,2}[/-]\d{1,2}[/-]\d{4}\b|\b\d{4}-\d{1,2}-\d{1,2}\b|(?:tháng|thang)\s*\d{1,2}\s*(?:năm|nam)\s*\d{4}/i.test(
        cleanAction,
      )
    ) {
      return true;
    }
    if (/\b(?:tuần|tháng|năm|nhiều ngày|vài ngày)\b/i.test(cleanAction)) {
      return true;
    }
  }

  return false;
}

/**
 * Returns true when the player explicitly instructs ANY time skip (including going to sleep / next morning).
 */
export function hasExplicitUserTimeSkipCommand(userText: string): boolean {
  const cleanAction = stripDialoguePlansAndFlashbacksForTimeScan(userText || '');
  if (!cleanAction) return false;
  if (hasExplicitUserMultiDaySkipCommand(cleanAction)) return true;
  if (USER_EXPLICIT_SKIP_VERB_RE.test(cleanAction)) return true;
  if (
    /\b(?:đi\s*ngủ|ngủ\s*qua\s*đêm|qua\s*một\s*đêm|ngủ\s*đến\s*sáng|ngủ\s*tới\s*sáng|lên\s*giường\s*ngủ|tắt\s*đèn\s*đi\s*ngủ|sáng\s*hôm\s*sau|ngày\s*hôm\s*sau|trưa\s*hôm\s*sau|chiều\s*hôm\s*sau|tối\s*hôm\s*sau|đêm\s*hôm\s*sau|hôm\s*kế\s*tiếp|ngày\s*kế\s*tiếp|the\s*next\s*(?:morning|afternoon|evening|night|day)|next\s*(?:morning|day))\b/i.test(
      cleanAction,
    )
  ) {
    return true;
  }
  const day1Re = new RegExp(
    `\\b${NUM_PATTERN}\\s+(?:ngày|hôm|days?|tiếng|giờ|hours?)\\s*(?:rưỡi|ruoi)?\\s*(?:sau|trôi qua|kế tiếp|later)\\b`,
    'i',
  );
  if (day1Re.test(cleanAction)) return true;
  return false;
}

function parseNumericToken(token: string): number | null {
  const cleaned = String(token ?? '').trim().toLowerCase().replace(',', '.');
  if (!cleaned) return null;
  const direct = Number(cleaned);
  if (Number.isFinite(direct) && direct > 0) return direct;
  if (cleaned in VI_NUMBER_WORDS) return VI_NUMBER_WORDS[cleaned];
  return null;
}

export interface ExtractedDateTime {
  year?: number;
  month?: number;
  day?: number;
  hour?: number;
  minute?: number;
}

/**
 * Extracts explicit calendar dates and/or clock times from clean story text.
 * Supports Vietnamese & English formats (e.g., "ngày 14 tháng 8 năm 2025", "14/08/2025", "August 14, 2025", "22:30", "10 giờ 15 tối", "1 giờ rưỡi sáng").
 */
export function extractExplicitDateTimeFromText(
  cleanText: string,
  preferLastTime = false,
): ExtractedDateTime | null {
  if (!cleanText || !cleanText.trim()) return null;
  const text = cleanText;
  const out: ExtractedDateTime = {};

  // 1. Explicit full Vietnamese date: "ngày 14 tháng 8 năm 2025" or "ngày 14/08/2025"
  const viFullDate =
    /(?:ngày|ngay)\s*(\d{1,2})\s*(?:tháng|thang|\/|-)\s*(\d{1,2})(?:\s*(?:năm|nam|\/|-)\s*(\d{4}))?/gi;
  let m: RegExpExecArray | null;
  let lastDateMatch: { day: number; month: number; year?: number } | null = null;
  while ((m = viFullDate.exec(text)) !== null) {
    const d = Number(m[1]);
    const mo = Number(m[2]);
    const y = m[3] ? Number(m[3]) : undefined;
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && (!y || (y >= 1000 && y <= 2999))) {
      lastDateMatch = { day: d, month: mo, year: y };
      if (!preferLastTime) break;
    }
  }

  // 2. DD/MM/YYYY or DD-MM-YYYY
  if (!lastDateMatch) {
    const slashDate = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/g;
    while ((m = slashDate.exec(text)) !== null) {
      const a = Number(m[1]);
      const b = Number(m[2]);
      const y = Number(m[3]);
      if (y >= 1000 && y <= 2999) {
        if (b >= 1 && b <= 12 && a >= 1 && a <= 31) {
          lastDateMatch = { day: a, month: b, year: y };
          if (!preferLastTime) break;
        } else if (a >= 1 && a <= 12 && b >= 1 && b <= 31) {
          lastDateMatch = { day: b, month: a, year: y };
          if (!preferLastTime) break;
        }
      }
    }
  }

  // 3. ISO YYYY-MM-DD
  if (!lastDateMatch) {
    const isoDate = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g;
    while ((m = isoDate.exec(text)) !== null) {
      const y = Number(m[1]);
      const mo = Number(m[2]);
      const d = Number(m[3]);
      if (y >= 1000 && y <= 2999 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        lastDateMatch = { day: d, month: mo, year: y };
        if (!preferLastTime) break;
      }
    }
  }

  // 4. English Month DD, YYYY
  if (!lastDateMatch) {
    const enDate =
      /\b(January|February|March|April|May|June|July|August|September|Sept|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b/gi;
    while ((m = enDate.exec(text)) !== null) {
      const mo = EN_MONTH_MAP[m[1].toLowerCase()];
      const d = Number(m[2]);
      const y = m[3] ? Number(m[3]) : undefined;
      if (mo && d >= 1 && d <= 31 && (!y || (y >= 1000 && y <= 2999))) {
        lastDateMatch = { day: d, month: mo, year: y };
        if (!preferLastTime) break;
      }
    }
  }

  if (lastDateMatch) {
    out.day = lastDateMatch.day;
    out.month = lastDateMatch.month;
    if (lastDateMatch.year) out.year = lastDateMatch.year;
  } else {
    // Month + Year only (e.g. "tháng 8 năm 2025")
    const moYear = /(?:tháng|thang)\s*(\d{1,2})\s*(?:năm|nam)\s*(\d{4})/i.exec(text);
    if (moYear) {
      const mo = Number(moYear[1]);
      const y = Number(moYear[2]);
      if (mo >= 1 && mo <= 12 && y >= 1000 && y <= 2999) {
        out.month = mo;
        out.year = y;
      }
    } else {
      const yearOnly = /\b(?:năm|year)\s+(\d{4})\b/i.exec(text);
      if (yearOnly) {
        const y = Number(yearOnly[1]);
        if (y >= 1000 && y <= 2999) out.year = y;
      }
    }
  }

  // 5. Explicit clock times: "22:30", "10:15 PM", "9 giờ 20 phút tối", "1 giờ rưỡi sáng", "10h30 tối"
  const foundTimes: Array<{ hour: number; minute: number }> = [];

  const colonTime =
    /\b([01]?\d|2[0-3]):([0-5]\d)\s*(AM|PM|a\.m\.|p\.m\.|sáng|trưa|chiều|tối|đêm|khuya|rạng sáng)?\b/gi;
  while ((m = colonTime.exec(text)) !== null) {
    let h = Number(m[1]);
    const min = Number(m[2]);
    const mer = (m[3] || '').toLowerCase();
    if (mer === 'pm' || mer === 'p.m.' || mer === 'chiều' || mer === 'tối' || mer === 'đêm') {
      if (h >= 1 && h <= 11) h += 12;
    } else if (mer === 'am' || mer === 'a.m.' || mer === 'sáng' || mer === 'rạng sáng' || mer === 'khuya') {
      if (h === 12) h = 0;
    }
    foundTimes.push({ hour: h, minute: min });
  }

  const viTime =
    /\b(\d{1,2})\s*(?:giờ|gio|h)\s*(?:(rưỡi|ruoi)|(\d{1,2})\s*(?:phút|phut|p)?)?\s*(rạng sáng|sáng|trưa|chiều|tối|đêm|khuya)?\b/gi;
  while ((m = viTime.exec(text)) !== null) {
    // Avoid matching duration phrases like "2 giờ sau" / "3 giờ trôi qua"
    const afterSlice = text.slice(m.index + m[0].length, m.index + m[0].length + 14);
    if (/^\s*(?:sau|trôi qua|nữa|liền|đồng hồ|liên tục)/i.test(afterSlice)) {
      continue;
    }
    let h = Number(m[1]);
    if (h < 0 || h > 23) continue;
    const min = m[2] ? 30 : m[3] ? Number(m[3]) : 0;
    if (min < 0 || min > 59) continue;
    const period = (m[4] || '').toLowerCase();
    if (period === 'chiều' || period === 'tối') {
      if (h >= 1 && h <= 11) h += 12;
    } else if (period === 'đêm') {
      if (h >= 7 && h <= 11) h += 12;
      else if (h === 12) h = 0;
    } else if (period === 'trưa') {
      if (h >= 1 && h <= 2) h += 12;
    } else if (period === 'sáng' || period === 'rạng sáng' || period === 'khuya') {
      if (h === 12) h = 0;
    } else if (!m[2] && !m[3] && !period) {
      // Bare "2 giờ" without minutes or period is too ambiguous (often a duration)
      continue;
    }
    foundTimes.push({ hour: h, minute: min });
  }

  if (foundTimes.length > 0) {
    const chosen = preferLastTime
      ? foundTimes[foundTimes.length - 1]
      : foundTimes[0];
    out.hour = chosen.hour;
    out.minute = chosen.minute;
  }

  if (
    out.year === undefined &&
    out.month === undefined &&
    out.day === undefined &&
    out.hour === undefined &&
    out.minute === undefined
  ) {
    return null;
  }
  return out;
}

interface ExplicitSkipResult {
  nextClock: StoryClockState;
  deltaMinutes: number;
  reason: string;
  isOvernight?: boolean;
  isPlayerCommand?: boolean;
}

function resolveNextDayTargetTime(periodHint: string): {
  targetHour: number;
  targetMinute: number;
} {
  let targetHour = 8;
  let targetMinute = 0;
  if (/rạng sáng/.test(periodHint)) {
    targetHour = 5;
    targetMinute = 30;
  } else if (/sáng|morning/.test(periodHint)) {
    targetHour = 8;
    targetMinute = 0;
  } else if (/trưa/.test(periodHint)) {
    targetHour = 12;
    targetMinute = 0;
  } else if (/chiều|afternoon/.test(periodHint)) {
    targetHour = 14;
    targetMinute = 30;
  } else if (/tối|evening/.test(periodHint)) {
    targetHour = 19;
    targetMinute = 30;
  } else if (/đêm|night/.test(periodHint)) {
    targetHour = 22;
    targetMinute = 0;
  }
  return { targetHour, targetMinute };
}

function detectExplicitTimeSkip(
  baseClock: StoryClockState,
  rawUserText: string,
  rawStoryText: string,
): ExplicitSkipResult | null {
  // Strip dialogue, thoughts, future plans, and flashbacks BEFORE scanning either userText or storyText!
  const cleanUserAction = stripDialoguePlansAndFlashbacksForTimeScan(rawUserText);
  const cleanStoryNarration = stripDialoguePlansAndFlashbacksForTimeScan(rawStoryText);

  // =========================================================================
  // PART A: PLAYER-ONLY MULTI-DAY / WEEK / MONTH / YEAR SKIPS
  // Strictly forbidden from triggering on AI narrative prose alone!
  // Also NEVER match "nữa" (e.g. "3 tháng nữa ra album" is a future plan, not elapsed time).
  // =========================================================================
  if (cleanUserAction) {
    // 1. Years skip (player command only)
    const yearRe = new RegExp(
      `\\b${NUM_PATTERN}\\s+(?:năm|years?)\\s+(?:sau|trôi qua|kế tiếp|later)\\b`,
      'i',
    );
    const ym = yearRe.exec(cleanUserAction);
    if (ym) {
      const val = parseNumericToken(ym[1]);
      if (val && val > 0 && val <= 100) {
        const nextClock =
          val < 1
            ? addMonthsToClock(baseClock, Math.round(val * 12))
            : addYearsToClock(baseClock, Math.round(val));
        const delta = Math.max(
          1,
          clockToEpochMinutes(nextClock) - clockToEpochMinutes(baseClock),
        );
        return {
          nextClock,
          deltaMinutes: delta,
          reason: `Lệnh tua thời gian (${ym[0].trim()})`,
          isPlayerCommand: true,
        };
      }
    }

    // 2. Months skip (player command only)
    const monthRe = new RegExp(
      `\\b${NUM_PATTERN}\\s+(?:tháng|months?)\\s+(?:sau|trôi qua|kế tiếp|later)\\b`,
      'i',
    );
    const mom = monthRe.exec(cleanUserAction);
    if (mom) {
      const val = parseNumericToken(mom[1]);
      if (val && val > 0 && val <= 120) {
        const nextClock =
          val < 1
            ? addDaysToClock(baseClock, Math.round(val * 30))
            : addMonthsToClock(baseClock, Math.round(val));
        const delta = Math.max(
          1,
          clockToEpochMinutes(nextClock) - clockToEpochMinutes(baseClock),
        );
        return {
          nextClock,
          deltaMinutes: delta,
          reason: `Lệnh tua thời gian (${mom[0].trim()})`,
          isPlayerCommand: true,
        };
      }
    }

    // 3. Weeks skip (player command only)
    const weekRe = new RegExp(
      `\\b${NUM_PATTERN}\\s+(?:tuần|weeks?)\\s+(?:sau|trôi qua|kế tiếp|later)\\b`,
      'i',
    );
    const wm = weekRe.exec(cleanUserAction);
    if (wm) {
      const val = parseNumericToken(wm[1]);
      if (val && val > 0 && val <= 52) {
        const days = Math.max(1, Math.round(val * 7));
        const nextClock = addDaysToClock(baseClock, days);
        return {
          nextClock,
          deltaMinutes: days * 1440,
          reason: `Lệnh tua thời gian (${wm[0].trim()})`,
          isPlayerCommand: true,
        };
      }
    }

    // 4. Days skip (player command only: "3 ngày sau", "2 hôm sau", "1 ngày sau")
    const dayRe = new RegExp(
      `\\b${NUM_PATTERN}\\s+(?:ngày|hôm|days?)\\s+(?:sau|trôi qua|kế tiếp|later)\\b`,
      'i',
    );
    const dm = dayRe.exec(cleanUserAction);
    if (dm) {
      const val = parseNumericToken(dm[1]);
      if (val && val > 0 && val <= 365) {
        const days = Math.max(1, Math.round(val));
        const nextClock = addDaysToClock(baseClock, days);
        return {
          nextClock,
          deltaMinutes: days * 1440,
          reason: `Lệnh tua thời gian (${dm[0].trim()})`,
          isPlayerCommand: true,
        };
      }
    }

    // 5a. Player explicit overnight / next-day command ("đi ngủ", "ngủ qua đêm", "sáng hôm sau")
    const userNextDayRe =
      /\b(?:(rạng sáng|sáng|trưa|chiều|tối|đêm)\s+)?(?:hôm sau|ngày hôm sau|hôm kế tiếp|ngày kế tiếp|the next (?:morning|afternoon|evening|night|day)|next morning|next day|following morning)\b|\b(?:đi ngủ|ngủ qua đêm|qua một đêm|ngủ đến sáng|ngủ tới sáng|tắt đèn đi ngủ|lên giường đi ngủ)\b/i;
    const undm = userNextDayRe.exec(cleanUserAction);
    if (undm) {
      const periodHint = (undm[1] || undm[0]).toLowerCase();
      const { targetHour, targetMinute } = resolveNextDayTargetTime(periodHint);
      const sameDayMorning =
        /đi ngủ|ngủ đến sáng|ngủ tới sáng|ngủ qua đêm|qua một đêm|tắt đèn đi ngủ|lên giường đi ngủ/i.test(
          undm[0],
        ) &&
        baseClock.hour >= 0 &&
        baseClock.hour <= 5;
      const nextClock = sameDayMorning
        ? normalizeStoryClock({
            ...baseClock,
            hour: targetHour,
            minute: targetMinute,
          })
        : addDaysToClock(baseClock, 1, {
            hour: targetHour,
            minute: targetMinute,
          });
      const delta = Math.max(
        60,
        clockToEpochMinutes(nextClock) - clockToEpochMinutes(baseClock),
      );
      if (delta <= 1440) {
        return {
          nextClock,
          deltaMinutes: delta,
          reason: `Chuyển sang ${undm[0].trim()}`,
          isOvernight: true,
          isPlayerCommand: true,
        };
      }
    }

    // 6a. Player explicit hours skip ("2 tiếng sau", "nửa tiếng sau")
    const hourRe = new RegExp(
      `\\b${NUM_PATTERN}\\s+(?:tiếng|giờ|hours?)\\s*(rưỡi|ruoi)?\\s*(?:sau|trôi qua|later)\\b`,
      'i',
    );
    const uhm = hourRe.exec(cleanUserAction);
    if (uhm) {
      const baseVal = parseNumericToken(uhm[1]);
      if (baseVal && baseVal > 0 && baseVal <= 24) {
        const hours = baseVal + (uhm[2] ? 0.5 : 0);
        const mins = Math.max(15, Math.min(1440, Math.round(hours * 60)));
        return {
          nextClock: addMinutesToClock(baseClock, mins),
          deltaMinutes: mins,
          reason: `Trôi qua ${uhm[0].trim()}`,
          isOvernight: mins >= 360,
          isPlayerCommand: true,
        };
      }
    }

    // 7a. Player explicit minutes skip ("15 phút sau", "30 phút trôi qua")
    const minRe = new RegExp(
      `\\b${NUM_PATTERN}\\s+(?:phút|minutes?|mins?)\\s+(?:sau|trôi qua|later)\\b`,
      'i',
    );
    const umm = minRe.exec(cleanUserAction);
    if (umm) {
      const val = parseNumericToken(umm[1]);
      if (val && val > 0 && val <= 180) {
        const mins = Math.max(2, Math.round(val));
        return {
          nextClock: addMinutesToClock(baseClock, mins),
          deltaMinutes: mins,
          reason: `Trôi qua ${umm[0].trim()}`,
          isPlayerCommand: true,
        };
      }
    }
  }

  // =========================================================================
  // PART B: FACTUAL NARRATION ONLY (already stripped of dialogue, plans, thoughts & flashbacks)
  // NEVER allowed to skip > 1 day or jump months/years!
  // =========================================================================
  if (cleanStoryNarration) {
    // 5b. Narration explicitly describes actually sleeping overnight & waking up the next morning
    // (Strict: requires real sleep/wake transition, NOT casual mentions like "ngày hôm sau")
    const narrativeOvernightRe =
      /\b(?:ngủ qua đêm|qua một đêm dài|ngủ đến sáng|ngủ tới sáng|ngủ một giấc đến sáng|tỉnh dậy vào sáng hôm sau|thức dậy vào sáng hôm sau|ánh nắng sáng hôm sau|bình minh ngày hôm sau|chìm vào giấc ngủ sâu cho đến sáng)\b/i;
    const nndm = narrativeOvernightRe.exec(cleanStoryNarration);
    if (nndm) {
      const sameDayMorning = baseClock.hour >= 0 && baseClock.hour <= 5;
      const nextClock = sameDayMorning
        ? normalizeStoryClock({ ...baseClock, hour: 8, minute: 0 })
        : addDaysToClock(baseClock, 1, { hour: 8, minute: 0 });
      const delta = Math.max(
        60,
        clockToEpochMinutes(nextClock) - clockToEpochMinutes(baseClock),
      );
      if (delta <= 1440) {
        return {
          nextClock,
          deltaMinutes: delta,
          reason: `Qua đêm (${nndm[0].trim()})`,
          isOvernight: true,
        };
      }
    }

    // 6b. Narration elapsed hours (strictly capped to <= 3 hours / 180 min; NEVER "nữa")
    const narrHourRe = new RegExp(
      `\\b${NUM_PATTERN}\\s+(?:tiếng|giờ|hours?)\\s*(rưỡi|ruoi)?\\s*(?:sau|trôi qua|later)\\b`,
      'i',
    );
    const nhm = narrHourRe.exec(cleanStoryNarration);
    if (nhm) {
      const baseVal = parseNumericToken(nhm[1]);
      if (baseVal && baseVal > 0 && baseVal <= 3) {
        const hours = baseVal + (nhm[2] ? 0.5 : 0);
        const mins = Math.max(15, Math.min(180, Math.round(hours * 60)));
        const candidate = addMinutesToClock(baseClock, mins);
        // Do not let narration-only hour phrases jump across midnight unless already late evening (>= 21:00)
        const sameDay =
          candidate.year === baseClock.year &&
          candidate.month === baseClock.month &&
          candidate.day === baseClock.day;
        if (sameDay || baseClock.hour >= 21) {
          return {
            nextClock: candidate,
            deltaMinutes: mins,
            reason: `Trôi qua ${nhm[0].trim()}`,
          };
        }
      }
    }

    // 7b. Narration elapsed minutes (strictly <= 90 min; NEVER "nữa")
    const narrMinRe = new RegExp(
      `\\b${NUM_PATTERN}\\s+(?:phút|minutes?|mins?)\\s+(?:sau|trôi qua|later)\\b`,
      'i',
    );
    const nmm = narrMinRe.exec(cleanStoryNarration);
    if (nmm) {
      const val = parseNumericToken(nmm[1]);
      if (val && val > 0 && val <= 90) {
        const mins = Math.max(2, Math.round(val));
        return {
          nextClock: addMinutesToClock(baseClock, mins),
          deltaMinutes: mins,
          reason: `Trôi qua ${nmm[0].trim()}`,
        };
      }
    }
  }

  return null;
}

/**
 * Estimates natural elapsed minutes for continuous gameplay turns (dialogue, phone calls, actions, movements)
 * so time progresses smoothly (typically 5–30 minutes for in-place chat/music/eating on the same day)
 * instead of freezing or jumping erratically.
 */
function estimateContinuousSceneMinutes(
  rawUserText: string,
  rawStoryText: string,
): { minutes: number; reason: string } {
  const cleanUserFull = stripThinkingForTimeScan(rawUserText);
  const cleanStoryFull = stripThinkingForTimeScan(rawStoryText);
  const combinedFull = `${cleanUserFull}\n${cleanStoryFull}`.trim();
  const words = combinedFull ? combinedFull.split(/\s+/).filter(Boolean).length : 0;

  // Count dialogue exchanges on full story text (with line breaks preserved)
  const storyWithLines = stripThinkingPreserveLines(rawStoryText);
  const quoteMatches = storyWithLines.match(/["“«][^"”»]{4,}["”»]/g) || [];
  const dashLines = storyWithLines.match(/(?:^|\n)\s*[—–-]\s+[^\n]{4,}/g) || [];
  const dialogueCount = quoteMatches.length + dashLines.length;

  // Scan physical scene activities ONLY on narration stripped of dialogue, plans & flashbacks
  // so talking about "phòng thu", "sân bay", or "show diễn" never falsely adds travel/work hours!
  const narrationOnly = `${stripDialoguePlansAndFlashbacksForTimeScan(rawUserText)}\n${stripDialoguePlansAndFlashbacksForTimeScan(rawStoryText)}`
    .trim()
    .toLowerCase();

  // Base continuous dialogue / narration pacing: naturally 5 to 16 minutes
  let minutes = Math.max(
    5,
    Math.min(16, Math.round(words / 150) + Math.round(dialogueCount * 0.7) + 3),
  );

  const activities: string[] = [];
  const isNpcCutscene =
    /(?:cắt\s*cảnh|chuyển\s*cảnh|chuyển\s*góc\s*nhìn|đổi\s*góc\s*nhìn|góc\s*nhìn\s*của|trong\s*lúc\s*đó|cùng\s*lúc\s*đó|ở\s*một\s*(?:nơi|diễn\s*biến)\s*khác|phía\s*bên\s*kia|\bpov\b|scene\s*cut|cut\s*to|meanwhile)/i.test(
      narrationOnly,
    );

  let hasHeavyPhysicalActivity = false;

  // Check real physical activities happening in the present scene
  if (
    /(?:gọi điện|cuộc gọi|bắt máy|nghe máy|facetime|điện thoại reo|nói chuyện điện thoại)/i.test(
      narrationOnly,
    )
  ) {
    minutes += Math.min(8, 4 + Math.round(dialogueCount * 0.3));
    activities.push('gọi điện');
  }
  if (
    /(?:bật\s*(?:nhạc|bài|loa|spotify|youtube)|đeo\s*tai\s*nghe|nghe\s*(?:nhạc|trọn\s*bài|bản\s*thu|demo|thử)|xem\s*mv|phát\s*bài)/i.test(
      narrationOnly,
    )
  ) {
    minutes += 6;
    activities.push('nghe nhạc');
  }
  if (
    /(?:ăn tối|ăn trưa|ăn sáng|dùng bữa|uống rượu|nhâm nhi|pha trà|uống cà phê|bữa tiệc|quán bar)/i.test(
      narrationOnly,
    )
  ) {
    minutes += 8;
    activities.push('ăn uống');
  }
  if (
    /(?:tắm rửa|vào phòng tắm|thay đồ|thay trang phục|trang điểm|chỉnh trang)/i.test(
      narrationOnly,
    )
  ) {
    minutes += 8;
    activities.push('chuẩn bị');
  }
  if (
    /(?:thu\s*âm|phòng\s*thu|mix\s*nhạc|master\s*nhạc|tập\s*nhảy|luyện\s*thanh|soundcheck|chạy\s*sân\s*khấu|cuộc\s*họp|họp\s*(?:báo|ekip|nhóm|đối\s*tác|công\s*ty)|đàm\s*phán)/i.test(
      narrationOnly,
    )
  ) {
    minutes = Math.max(minutes + 22, 32);
    hasHeavyPhysicalActivity = true;
    activities.push('phòng thu / họp / tập luyện');
  }
  if (
    /(?:chụp\s*hình|chụp\s*ảnh|quay\s*mv|phỏng\s*vấn|đi\s*thảm\s*đỏ|biểu\s*diễn|concert|show\s*diễn|livestream)/i.test(
      narrationOnly,
    )
  ) {
    minutes = Math.max(minutes + 24, 35);
    hasHeavyPhysicalActivity = true;
    activities.push('lịch trình / sân khấu');
  }
  if (
    /(?:lên\s*máy\s*bay|máy\s*bay\s*cất\s*cánh|hạ\s*cánh\s*xuống|làm\s*thủ\s*tục\s*sân\s*bay|nhận\s*phòng\s*khách\s*sạn)/i.test(
      narrationOnly,
    )
  ) {
    minutes = Math.max(minutes + 28, 35);
    hasHeavyPhysicalActivity = true;
    activities.push('di chuyển xa');
  } else if (
    /(?:lái xe|lên xe|ngồi xe|bắt taxi|gọi uber|di chuyển tới|trở về nhà|tới quán|đến biệt thự|rời khỏi)/i.test(
      narrationOnly,
    )
  ) {
    minutes += 12;
    hasHeavyPhysicalActivity = true;
    activities.push('di chuyển');
  }
  if (
    /(?:một lát sau|một lúc sau|ít phút sau|lát sau|chốc lát sau|a while later|moments later)/i.test(
      narrationOnly,
    )
  ) {
    minutes += 6;
  }

  if (isNpcCutscene) {
    minutes = Math.max(minutes + 4, 10);
  }

  // Quiet in-place turns (chatting, listening to music, eating): strictly 5–30 minutes (at least +5m, never 0m!)
  // Active physical travel / studio / meetings / live show turns: 30–60 minutes max.
  const minAllowed = hasHeavyPhysicalActivity ? 30 : 5;
  const maxAllowed = hasHeavyPhysicalActivity ? 60 : 30;
  const clamped = Math.max(minAllowed, Math.min(maxAllowed, Math.round(minutes)));

  let reason = isNpcCutscene ? 'Cắt cảnh NPC' : 'Diễn biến liên tục';
  if (activities.length > 0) {
    reason = isNpcCutscene
      ? `Cắt cảnh NPC (${activities.slice(0, 2).join(', ')})`
      : dialogueCount >= 3
        ? `Đối thoại & ${activities.slice(0, 2).join(', ')}`
        : `Hành động (${activities.slice(0, 2).join(', ')})`;
  } else if (isNpcCutscene) {
    reason = 'Cắt cảnh góc nhìn NPC';
  } else if (dialogueCount >= 6) {
    reason = 'Trò chuyện kéo dài';
  } else if (dialogueCount >= 2) {
    reason = 'Đối thoại liên tục';
  } else if (words >= 800) {
    reason = 'Cảnh diễn biến chi tiết';
  }

  return { minutes: clamped, reason };
}

export function advanceStoryClockFromTurn(
  prevClockInput: StoryClockState | undefined,
  options: {
    userText: string;
    assistantText: string;
    turnIndex: number;
    worldHint?: string;
  },
): {
  nextClock: StoryClockState;
  deltaMinutes: number;
  reason: string;
} {
  let baseClock = normalizeStoryClock(prevClockInput);
  const rawUser = options.userText || '';
  const rawAi = options.assistantText || '';
  const cleanWorld = (options.worldHint || '').trim();
  const cleanUserAction = stripDialoguePlansAndFlashbacksForTimeScan(rawUser);
  const cleanAiNarration = stripDialoguePlansAndFlashbacksForTimeScan(rawAi);
  const userRequestedMultiDay = hasExplicitUserMultiDaySkipCommand(rawUser);
  const userRequestedSkip = hasExplicitUserTimeSkipCommand(rawUser);

  // 1. If clock has never been initialized yet, scan factual narration (no dialogue/plans/flashbacks) + worldHint for anchor
  if (!baseClock.initialized) {
    const anchorFromTurn =
      extractExplicitDateTimeFromText(
        `${cleanUserAction}\n${cleanAiNarration}`,
        false,
      ) || extractExplicitDateTimeFromText(cleanWorld, false);
    if (anchorFromTurn) {
      baseClock = normalizeStoryClock({
        ...baseClock,
        initialized: true,
        year: anchorFromTurn.year ?? baseClock.year,
        month: anchorFromTurn.month ?? baseClock.month,
        day: anchorFromTurn.day ?? baseClock.day,
        hour: anchorFromTurn.hour ?? baseClock.hour,
        minute: anchorFromTurn.minute ?? baseClock.minute,
      });
    } else {
      baseClock = {
        ...baseClock,
        initialized: true,
      };
    }
  }

  const applyTimeJumpGuard = (
    candidateClock: StoryClockState,
    deltaMinutes: number,
    reason: string,
    isOvernight = false,
  ): { nextClock: StoryClockState; deltaMinutes: number; reason: string } => {
    const safeCandidate = normalizeStoryClock(candidateClock);
    const actualDelta =
      clockToEpochMinutes(safeCandidate) - clockToEpochMinutes(baseClock);
    const crossedDay =
      safeCandidate.year !== baseClock.year ||
      safeCandidate.month !== baseClock.month ||
      safeCandidate.day !== baseClock.day;

    // HARD TIME-JUMP GUARD (Single Source of Truth):
    // Without an explicit player multi-day time-skip command:
    // 1) STRICTLY BLOCK any jump > 24 hours (> 1440 minutes).
    // 2) NEVER change calendar day unless naturally rolling past 23:59 (baseClock.hour >= 22 && actualDelta <= 180)
    //    or an explicit overnight sleep transition occurred (which itself is capped <= 14 hours).
    // 3) NEVER freeze at 0 minutes or < 5 minutes — every completed story turn must advance at least +5 minutes!
    const violatesMultiDayGuard =
      !userRequestedMultiDay && actualDelta > 1440;
    const violatesOvernightCap =
      !userRequestedMultiDay && isOvernight && actualDelta > 14 * 60;
    const violatesUnintendedDayJump =
      !userRequestedMultiDay &&
      crossedDay &&
      !isOvernight &&
      !(baseClock.hour >= 22 && actualDelta <= 180);

    if (
      violatesMultiDayGuard ||
      violatesOvernightCap ||
      violatesUnintendedDayJump ||
      actualDelta < 5
    ) {
      const safeContinuous = estimateContinuousSceneMinutes(rawUser, rawAi);
      const safeMins = Math.max(5, safeContinuous.minutes);
      const fallbackClock: StoryClockState = {
        ...addMinutesToClock(baseClock, safeMins),
        initialized: true,
        lastDeltaMinutes: safeMins,
        lastAdvanceReason: safeContinuous.reason,
        lastTurnIndex: options.turnIndex,
        updatedAt: Date.now(),
      };
      return {
        nextClock: fallbackClock,
        deltaMinutes: safeMins,
        reason: safeContinuous.reason,
      };
    }

    const finalClock: StoryClockState = {
      ...safeCandidate,
      initialized: true,
      lastDeltaMinutes: Math.max(5, Math.round(deltaMinutes || actualDelta)),
      lastAdvanceReason: reason,
      lastTurnIndex: options.turnIndex,
      updatedAt: Date.now(),
    };
    return {
      nextClock: finalClock,
      deltaMinutes: finalClock.lastDeltaMinutes || actualDelta,
      reason,
    };
  };

  // 2. Check explicit time skip (multi-day ONLY from player command; narration-only strictly bounded)
  const explicitSkip = detectExplicitTimeSkip(baseClock, rawUser, rawAi);
  if (explicitSkip) {
    return applyTimeJumpGuard(
      explicitSkip.nextClock,
      explicitSkip.deltaMinutes,
      explicitSkip.reason,
      Boolean(explicitSkip.isOvernight),
    );
  }

  // 3. Explicit date/time alignment:
  // 3a. Calendar date jump is ONLY permitted when the PLAYER explicitly commands a skip to that date!
  if (userRequestedMultiDay && cleanUserAction) {
    const userExplicitDate = extractExplicitDateTimeFromText(cleanUserAction, true);
    if (
      userExplicitDate &&
      userExplicitDate.day !== undefined &&
      userExplicitDate.month !== undefined
    ) {
      const targetH = userExplicitDate.hour ?? baseClock.hour;
      const targetM = userExplicitDate.minute ?? baseClock.minute;
      const candidate = normalizeStoryClock({
        ...baseClock,
        initialized: true,
        year: userExplicitDate.year ?? baseClock.year,
        month: userExplicitDate.month,
        day: userExplicitDate.day,
        hour: targetH,
        minute: targetM,
      });
      const diff =
        clockToEpochMinutes(candidate) - clockToEpochMinutes(baseClock);
      if (diff >= 5 && diff <= 60 * 24 * 365 * 5) {
        return applyTimeJumpGuard(
          candidate,
          diff,
          `Lệnh tua đến ${pad2(candidate.day)}/${pad2(candidate.month)}/${candidate.year}`,
          true,
        );
      }
    }
  }

  // 3b. Clock-only time alignment (HH:mm or X giờ Y) ONLY from stripped narration (NO dialogue/plans/flashbacks)
  // AND strictly capped to small realistic forward alignment (5..120 min on normal turns) so mentioning
  // "9 giờ sáng" in an evening scene can NEVER jump +12h into the next day!
  const explicitEnd = extractExplicitDateTimeFromText(
    `${cleanUserAction}\n${cleanAiNarration}`,
    true,
  );
  if (explicitEnd && explicitEnd.hour !== undefined) {
    const targetH = explicitEnd.hour;
    const targetM = explicitEnd.minute ?? 0;
    const curDayMins = baseClock.hour * 60 + baseClock.minute;
    const targetDayMins = targetH * 60 + targetM;
    let forwardDiff = targetDayMins - curDayMins;
    if (forwardDiff < 0) {
      forwardDiff += 1440;
    }
    const maxForwardAlign = userRequestedSkip ? 12 * 60 : 120;
    if (forwardDiff >= 5 && forwardDiff <= maxForwardAlign) {
      const candidate = addMinutesToClock(baseClock, forwardDiff);
      return applyTimeJumpGuard(
        candidate,
        forwardDiff,
        `Theo mốc giờ trong cảnh (${pad2(targetH)}:${pad2(targetM)})`,
        userRequestedSkip && forwardDiff >= 360,
      );
    }
  }

  // 4. Continuous scene / dialogue / action progression (+5–30m for chat/music/eating, +30–60m for studio/shows, never frozen, never absurd jump)
  const continuous = estimateContinuousSceneMinutes(rawUser, rawAi);
  return applyTimeJumpGuard(
    addMinutesToClock(baseClock, continuous.minutes),
    continuous.minutes,
    continuous.reason,
    false,
  );
}

/**
 * Reconciles an optional AI-reported elapsed duration or explicit clock time against the pre-turn clock
 * so AI Memory/State Sync can refine timing without ever double-counting, moving backwards,
 * freezing below +5 minutes, or bypassing the >24h Time-Jump Guard on normal turns.
 */
export function reconcileAiClockUpdate(
  preTurnClock: StoryClockState,
  aiUpdate: {
    elapsedMinutes?: number;
    explicitTime?: string;
    note?: string;
  },
  turnIndex: number,
  context?: {
    userText?: string;
    assistantText?: string;
  },
): StoryClockState | null {
  const base = normalizeStoryClock(preTurnClock);
  const userText = context?.userText || '';
  const allowMultiDay = hasExplicitUserMultiDaySkipCommand(userText);
  const allowOvernight = hasExplicitUserTimeSkipCommand(userText);

  if (typeof aiUpdate.explicitTime === 'string' && aiUpdate.explicitTime.trim()) {
    const tm = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(aiUpdate.explicitTime.trim());
    if (tm) {
      const h = Number(tm[1]);
      const m = Number(tm[2]);
      const curDayMins = base.hour * 60 + base.minute;
      const targetDayMins = h * 60 + m;
      let diff = targetDayMins - curDayMins;
      if (diff < 0) diff += 1440;
      const maxExplicitDiff = allowOvernight ? 12 * 60 : 90;
      if (diff >= 5 && diff <= maxExplicitDiff) {
        const nextCandidate = addMinutesToClock(base, diff);
        const crossedDay =
          nextCandidate.year !== base.year ||
          nextCandidate.month !== base.month ||
          nextCandidate.day !== base.day;
        if (!crossedDay || allowOvernight || (base.hour >= 22 && diff <= 180)) {
          return {
            ...nextCandidate,
            initialized: true,
            lastDeltaMinutes: diff,
            lastAdvanceReason:
              aiUpdate.note?.trim() || `AI xác nhận mốc ${pad2(h)}:${pad2(m)}`,
            lastTurnIndex: turnIndex,
            updatedAt: Date.now(),
          };
        }
      }
    }
  }

  if (
    typeof aiUpdate.elapsedMinutes === 'number' &&
    Number.isFinite(aiUpdate.elapsedMinutes) &&
    aiUpdate.elapsedMinutes >= 5
  ) {
    const rawMins = Math.round(aiUpdate.elapsedMinutes);
    const maxAllowedElapsed = allowMultiDay
      ? 60 * 24 * 365 * 5
      : allowOvernight
        ? 14 * 60
        : 60;
    // Reject hallucinated multi-hour / >24h AI estimates on normal turns so deterministic clock holds
    if (rawMins > maxAllowedElapsed || (!allowMultiDay && rawMins > 1440)) {
      return null;
    }
    const nextCandidate = addMinutesToClock(base, rawMins);
    const crossedDay =
      nextCandidate.year !== base.year ||
      nextCandidate.month !== base.month ||
      nextCandidate.day !== base.day;
    if (crossedDay && !allowOvernight && !allowMultiDay && !(base.hour >= 22 && rawMins <= 180)) {
      return null;
    }
    return {
      ...nextCandidate,
      initialized: true,
      lastDeltaMinutes: rawMins,
      lastAdvanceReason:
        aiUpdate.note?.trim() || `AI ước lượng trôi ${formatDeltaMinutesVi(rawMins)}`,
      lastTurnIndex: turnIndex,
      updatedAt: Date.now(),
    };
  }

  return null;
}

/**
 * Best-effort initialization for legacy imported saves that lack a saved storyClock.
 * Scans existing turns chronologically for explicit dates/times (never uses system clock).
 */
export function inferStoryClockFromLegacyTurns(
  turns: Turn[],
  worldHint?: string,
  baseOverrides?: Partial<Pick<StoryClockState, 'enabled' | 'autoAdvance'>>,
): StoryClockState {
  let clock = createDefaultStoryClock(baseOverrides);
  if (!Array.isArray(turns) || turns.length === 0) return clock;

  // Scan up to the last 20 turns so import stays instantaneous
  const startIdx = Math.max(0, turns.length - 20);
  for (let i = startIdx; i < turns.length; i++) {
    const t = turns[i];
    if (!t) continue;
    const step = advanceStoryClockFromTurn(clock, {
      userText: t.user || '',
      assistantText: t.assistant || '',
      turnIndex: i,
      worldHint: i === startIdx ? worldHint : undefined,
    });
    clock = step.nextClock;
  }
  return clock;
}

/**
 * Trích xuất chính xác số phút trễ từ chuỗi deliveryNote của DM Showbiz.
 * VD: "Đã gửi sau 35 phút" -> 35, "Đã xem và trả lời sau 20 phút" -> 20,
 *     "Trả lời sau 1 giờ 15 phút" -> 75, "sau 2 tiếng" -> 120.
 */
export function parseDelayMinutesFromDeliveryNote(note?: string | null): number | null {
  const raw = String(note || '').trim();
  if (!raw) return null;
  const norm = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');

  // 1) Dạng kết hợp giờ + phút: "1 gio 15 phut", "2 tieng 30p", "1h20m"
  const comboMatch =
    /(\d{1,2})\s*(?:gio|tieng|h|hr|hrs|hour|hours)\s*(?:va\s*)?(\d{1,2})\s*(?:phut|p|m|min|mins|minute|minutes)?\b/i.exec(
      norm,
    );
  if (comboMatch) {
    const hrs = Number(comboMatch[1]);
    const mins = Number(comboMatch[2]);
    const total = hrs * 60 + mins;
    if (Number.isFinite(total) && total >= 1 && total <= 1440) {
      return Math.round(total);
    }
  }

  // 2) Dạng ngày: "sau 1 ngay"
  const dayMatch = /(?:sau|\+|delay|tre)?\s*(\d{1,2})\s*(?:ngay|day|days)\b/i.exec(norm);
  if (dayMatch) {
    const days = Number(dayMatch[1]);
    if (Number.isFinite(days) && days >= 1 && days <= 3) {
      return days * 24 * 60;
    }
  }

  // 3) Dạng chỉ giờ / tiếng: "sau 1 tieng", "sau 2 gio", "1.5 gio"
  const hourMatch =
    /(?:sau|\+|delay|tre|mat|khoang)?\s*(\d{1,2}(?:[.,]\d)?)\s*(?:gio|tieng|hr|hrs|hour|hours)\b/i.exec(
      norm,
    );
  if (hourMatch) {
    const hrs = Number(hourMatch[1].replace(',', '.'));
    const total = Math.round(hrs * 60);
    if (Number.isFinite(total) && total >= 1 && total <= 1440) {
      return total;
    }
  }

  // 4) Dạng phút: "sau 35 phut", "sau 20p", "+15 phut", "20 min"
  const minMatch =
    /(?:sau|\+|delay|tre|mat|khoang)?\s*(\d{1,3})\s*(?:phut|p|m|min|mins|minute|minutes)\b/i.exec(
      norm,
    );
  if (minMatch) {
    const mins = Number(minMatch[1]);
    if (Number.isFinite(mins) && mins >= 1 && mins <= 1440) {
      return Math.round(mins);
    }
  }

  // 5) "nua tieng" / "nua gio"
  if (/\bnua\s*(?:tieng|gio)\b/i.test(norm)) {
    return 30;
  }

  return null;
}

export function formatPhoneElapsedDurationVi(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes || 0));
  if (safe <= 0) return '0 phút';
  const days = Math.floor(safe / (24 * 60));
  const remAfterDays = safe % (24 * 60);
  const hours = Math.floor(remAfterDays / 60);
  const mins = remAfterDays % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days} ngày`);
  if (hours > 0) parts.push(`${hours} giờ`);
  if (mins > 0) parts.push(`${mins} phút`);
  return parts.join(' ') || '0 phút';
}

