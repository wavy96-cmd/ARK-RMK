import type {
  ArkState,
  CharacterPersonalAssets,
  PersonalGarageVehicle,
  PersonalRealEstateItem,
  PersonalStudioEquipmentItem,
  PersonalStudioEquipmentSlotType,
  ShowbizBankAccountMode,
  ShowbizBankTransaction,
  ShowbizBankTransactionType,
  ShowbizBusinessCategory,
  ShowbizBusinessVenture,
  ShowbizCompanyIndustry,
  ShowbizCryptoSector,
  ShowbizEconomyState,
  ShowbizFashionEditionTier,
  ShowbizFashionProductType,
  ShowbizLyricBarPresetId,
  ShowbizMarketAsset,
  ShowbizMusicChartBoard,
  ShowbizMusicChartEntry,
  ShowbizMusicReleaseType,
  ShowbizPhoneContact,
  ShowbizPhonePost,
  ShowbizPhoneState,
  ShowbizPortfolioHolding,
  ShowbizPrivateFundingRound,
  ShowbizRedditPost,
  ShowbizStudioWavFile,
  ShowbizThreadsPost,
  ShowbizVentureProductItem,
  ShowbizVisualImageMeta,
  ShowbizWallpaperConfig,
  ShowbizWallpaperThemeId,
  ShowbizXPost,
} from '../types/ark';
import { callAiJsonOrText } from './api';
import {
  normalizeEquipmentCatalogList,
  normalizeGarageList,
  normalizeRealEstateList,
} from './characterPreset';
import {
  formatCompactCountDot,
  formatNumberDot,
  formatUsdStandard,
} from './currencyFormat';
import {
  getShowbizMcProfile,
  isShowbizDramaPost,
  sanitizeModernShowbizContextText,
} from './showbizPhone';
import {
  DEFAULT_FASHION_MAX_SLOTS,
  DEFAULT_FASHION_MAX_UNITS_CAP,
  getVentureCapacityInfo,
} from './showbizFashionStudio';
import {
  mergePublishedFashionShopProducts,
  resolveFashionHouseTarget,
} from './showbizWardrobeShop';
import {
  buildRegionMusicChartTop100,
  ensureReleasePerTrackStats,
  getMusicReleaseProjectLabel,
  getShowbizRegionMeta,
  isForeignCreatorForRegion,
  isMultiTrackProjectRelease,
  resolveShowbizRegion,
} from './showbizRegionEngine';
import { computeActiveBeefFameMultiplier } from './showbizBeefEngine';
import { getStoryClockStamp } from './storyClock';

export interface ShowbizWallpaperThemeMeta {
  id: ShowbizWallpaperThemeId;
  label: string;
  shortLabel: string;
  vibe: string;
  /** CSS background stack for the iPhone home screen */
  backgroundStyle: string;
  /** Subtle ambient radial glow accent */
  glowColor: string;
  /** Recommended badge tint */
  accentTextClass: string;
}

export const SHOWBIZ_WALLPAPER_THEMES: ReadonlyArray<ShowbizWallpaperThemeMeta> = [
  {
    id: 'dawn_rooftop',
    label: 'Bình minh sân thượng',
    shortLabel: 'Bình minh',
    vibe: 'Sáng sớm dịu nhẹ · Khởi đầu ngày mới',
    backgroundStyle:
      'radial-gradient(120% 85% at 18% 12%, rgba(251, 146, 60, 0.44) 0%, rgba(244, 114, 182, 0.24) 36%, transparent 70%), radial-gradient(95% 75% at 86% 24%, rgba(56, 189, 248, 0.34) 0%, transparent 66%), linear-gradient(170deg, #161d34 0%, #242142 46%, #131c31 100%)',
    glowColor: 'rgba(251, 146, 60, 0.26)',
    accentTextClass: 'text-amber-200',
  },
  {
    id: 'daylight_studio',
    label: 'Ánh sáng phòng thu',
    shortLabel: 'Ban ngày',
    vibe: 'Trời quang hiện đại · Lịch trình ban ngày',
    backgroundStyle:
      'radial-gradient(110% 80% at 80% 10%, rgba(56, 189, 248, 0.42) 0%, rgba(99, 102, 241, 0.2) 42%, transparent 72%), radial-gradient(95% 75% at 14% 78%, rgba(45, 212, 191, 0.24) 0%, transparent 64%), linear-gradient(168deg, #0d1c36 0%, #11294d 48%, #0a1528 100%)',
    glowColor: 'rgba(56, 189, 248, 0.28)',
    accentTextClass: 'text-sky-200',
  },
  {
    id: 'golden_sunset',
    label: 'Hoàng hôn đại lộ',
    shortLabel: 'Hoàng hôn',
    vibe: 'Chiều muộn nắng vàng · Đường phố đô thị',
    backgroundStyle:
      'radial-gradient(120% 85% at 75% 18%, rgba(245, 158, 11, 0.44) 0%, rgba(244, 63, 94, 0.28) 40%, transparent 72%), radial-gradient(90% 70% at 15% 84%, rgba(168, 85, 247, 0.28) 0%, transparent 65%), linear-gradient(172deg, #1f162c 0%, #341a34 45%, #121528 100%)',
    glowColor: 'rgba(245, 158, 11, 0.26)',
    accentTextClass: 'text-orange-200',
  },
  {
    id: 'seoul_neon',
    label: 'Phố đêm ánh đèn',
    shortLabel: 'Phố đêm',
    vibe: 'Buổi tối sầm uất · Showbiz & Neon thành phố',
    backgroundStyle:
      'radial-gradient(110% 80% at 22% 16%, rgba(192, 132, 252, 0.4) 0%, rgba(236, 72, 153, 0.22) 38%, transparent 70%), radial-gradient(95% 75% at 84% 76%, rgba(56, 189, 248, 0.34) 0%, transparent 66%), linear-gradient(168deg, #0b1024 0%, #1a153a 48%, #091326 100%)',
    glowColor: 'rgba(192, 132, 252, 0.3)',
    accentTextClass: 'text-fuchsia-200',
  },
  {
    id: 'midnight_velvet',
    label: 'Nửa đêm tĩnh lặng',
    shortLabel: 'Đêm khuya',
    vibe: 'Khuya muộn trầm ấm · Riêng tư & thư thái',
    backgroundStyle:
      'radial-gradient(105% 75% at 50% 10%, rgba(59, 130, 246, 0.28) 0%, rgba(30, 64, 175, 0.16) 44%, transparent 72%), radial-gradient(85% 65% at 85% 88%, rgba(129, 140, 248, 0.22) 0%, transparent 60%), linear-gradient(180deg, #050814 0%, #0b1224 54%, #060a14 100%)',
    glowColor: 'rgba(99, 102, 241, 0.22)',
    accentTextClass: 'text-indigo-200',
  },
  {
    id: 'concert_spotlight',
    label: 'Ánh đèn sân khấu',
    shortLabel: 'Sân khấu',
    vibe: 'Concert · Comeback · Thảm đỏ rực rỡ',
    backgroundStyle:
      'radial-gradient(105% 85% at 50% 8%, rgba(244, 63, 94, 0.45) 0%, rgba(168, 85, 247, 0.32) 38%, transparent 70%), radial-gradient(90% 70% at 14% 72%, rgba(56, 189, 248, 0.32) 0%, transparent 64%), linear-gradient(168deg, #160c26 0%, #261139 48%, #0a1022 100%)',
    glowColor: 'rgba(244, 63, 94, 0.3)',
    accentTextClass: 'text-rose-200',
  },
  {
    id: 'drama_storm',
    label: 'Cơn mưa thành phố',
    shortLabel: 'Bão dư luận',
    vibe: 'Căng thẳng · Biến cố truyền thông · Đêm mưa',
    backgroundStyle:
      'radial-gradient(110% 80% at 70% 14%, rgba(100, 116, 139, 0.38) 0%, rgba(51, 65, 85, 0.24) 44%, transparent 72%), radial-gradient(85% 65% at 22% 82%, rgba(244, 63, 94, 0.22) 0%, transparent 62%), linear-gradient(175deg, #0b111c 0%, #182234 50%, #090e18 100%)',
    glowColor: 'rgba(148, 163, 184, 0.24)',
    accentTextClass: 'text-slate-200',
  },
  {
    id: 'luxury_champagne',
    label: 'Dạ tiệc Champagne',
    shortLabel: 'Thương hiệu',
    vibe: 'Ký kết hợp đồng · Thời trang · Kinh doanh cao cấp',
    backgroundStyle:
      'radial-gradient(110% 85% at 78% 14%, rgba(234, 179, 8, 0.34) 0%, rgba(217, 119, 6, 0.2) 40%, transparent 70%), radial-gradient(90% 75% at 16% 80%, rgba(16, 185, 129, 0.24) 0%, transparent 64%), linear-gradient(170deg, #141418 0%, #1f1c18 46%, #0c121d 100%)',
    glowColor: 'rgba(234, 179, 8, 0.24)',
    accentTextClass: 'text-amber-200',
  },
];

export interface ResolvedShowbizWallpaper {
  theme: ShowbizWallpaperThemeMeta;
  mode: 'auto' | 'preset' | 'custom';
  locked: boolean;
  customImageData?: string;
  reason: string;
  storyClockSummary: string;
}

export function getWallpaperThemeById(
  id?: ShowbizWallpaperThemeId | null,
): ShowbizWallpaperThemeMeta {
  return (
    SHOWBIZ_WALLPAPER_THEMES.find((t) => t.id === id) ||
    SHOWBIZ_WALLPAPER_THEMES[3]
  );
}

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** Collect strictly modern/showbiz sanitized recent story text (zero cultivation/wuxia terms). */
function extractSanitizedRecentStorySignal(
  state: ArkState,
  phone: ShowbizPhoneState,
): {
  text: string;
  hour: number;
  dayKey: string;
  clockSummary: string;
  turnCount: number;
} {
  const clock = state.memory?.storyClock;
  const now = new Date();
  const hasStoryClock = Boolean(clock?.enabled && clock?.initialized);
  const hour = hasStoryClock
    ? Math.max(0, Math.min(23, Number(clock?.hour ?? now.getHours())))
    : now.getHours();
  const minute = hasStoryClock
    ? Math.max(0, Math.min(59, Number(clock?.minute ?? now.getMinutes())))
    : now.getMinutes();
  const day = hasStoryClock ? Number(clock?.day || 1) : now.getDate();
  const month = hasStoryClock ? Number(clock?.month || 1) : now.getMonth() + 1;
  const year = hasStoryClock ? Number(clock?.year || now.getFullYear()) : now.getFullYear();

  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  const dayPart =
    hour >= 5 && hour < 9
      ? 'Sáng sớm'
      : hour >= 9 && hour < 17
        ? 'Ban ngày'
        : hour >= 17 && hour < 19
          ? 'Chiều muộn'
          : hour >= 19 && hour < 23
            ? 'Buổi tối'
            : 'Đêm khuya';
  const clockSummary = hasStoryClock
    ? `${hh}:${mm} · ${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year} · ${dayPart}`
    : `${hh}:${mm} · ${dayPart}`;

  const recentTurns = (state.turns || [])
    .slice(-3)
    .map((t) => `${t.user || ''}\n${t.assistant || ''}`)
    .join('\n');
  const recentPosts = (phone.posts || [])
    .slice(0, 6)
    .map((p) => `${p.content || ''} ${(p.hashtags || []).join(' ')}`)
    .join('\n');
  const worldSnippet = `${state.world?.setting || ''} ${state.world?.atmosphere || ''}`;

  const sanitized = sanitizeModernShowbizContextText(
    `${recentTurns}\n${recentPosts}\n${worldSnippet}`,
  ).toLowerCase();

  return {
    text: sanitized,
    hour,
    dayKey: `${year}-${month}-${day}-${Math.floor(hour / 3)}`,
    clockSummary,
    turnCount: (state.turns || []).length,
  };
}

export function resolveShowbizWallpaper(
  state: ArkState,
  phone: ShowbizPhoneState,
): ResolvedShowbizWallpaper {
  const wp: ShowbizWallpaperConfig = phone.wallpaper || { mode: 'auto' };
  const locked = Boolean(wp.locked);
  const signal = extractSanitizedRecentStorySignal(state, phone);

  if (wp.mode === 'custom' && wp.customImageData) {
    return {
      theme: getWallpaperThemeById(wp.presetId || wp.lastAutoThemeId || 'seoul_neon'),
      mode: 'custom',
      locked,
      customImageData: wp.customImageData,
      reason: 'Ảnh nền tùy chỉnh của bạn',
      storyClockSummary: signal.clockSummary,
    };
  }

  if (wp.mode === 'preset' && wp.presetId) {
    const chosen = getWallpaperThemeById(wp.presetId);
    return {
      theme: chosen,
      mode: 'preset',
      locked,
      reason: `Chủ đề đã chọn: ${chosen.label}`,
      storyClockSummary: signal.clockSummary,
    };
  }

  if (locked && wp.lastAutoThemeId) {
    const lockedTheme = getWallpaperThemeById(wp.lastAutoThemeId);
    return {
      theme: lockedTheme,
      mode: 'auto',
      locked: true,
      reason: `Đang khóa nền: ${lockedTheme.label}`,
      storyClockSummary: signal.clockSummary,
    };
  }

  const txt = signal.text;
  let pickedId: ShowbizWallpaperThemeId;
  let reason: string;

  if (
    /(scandal|phốt|bão dư luận|tẩy chay|khủng hoảng|bệnh viện|cấp cứu|tai nạn|chia tay|cãi vã|mưa bão|trời mưa)/i.test(
      txt,
    )
  ) {
    pickedId = 'drama_storm';
    reason = 'Tự đổi theo không khí biến cố / truyền thông trong truyện';
  } else if (
    /(concert|sân khấu|live show|liveshow|comeback|mv mới|album|thảm đỏ|trao giải|biểu diễn|encore|tour diễn|fanmeeting|coachella)/i.test(
      txt,
    )
  ) {
    pickedId = 'concert_spotlight';
    reason = 'Tự đổi theo không khí sân khấu & sự kiện showbiz';
  } else if (
    /(ký hợp đồng|thương hiệu|đại sứ|thời trang|fashion week|dạ tiệc|gala|đầu tư|công ty|doanh nghiệp|cổ phiếu|sang trọng|penthouse|triệu đô)/i.test(
      txt,
    )
  ) {
    pickedId = 'luxury_champagne';
    reason = 'Tự đổi theo mạch kinh doanh & tiệc thương hiệu';
  } else if (signal.hour >= 5 && signal.hour < 9) {
    pickedId = 'dawn_rooftop';
    reason = 'Tự đổi theo khung giờ sáng sớm trong truyện';
  } else if (signal.hour >= 9 && signal.hour < 17) {
    pickedId = 'daylight_studio';
    reason = 'Tự đổi theo khung giờ ban ngày trong truyện';
  } else if (signal.hour >= 17 && signal.hour < 19) {
    pickedId = 'golden_sunset';
    reason = 'Tự đổi theo khung giờ chiều hoàng hôn';
  } else if (signal.hour >= 19 && signal.hour < 23) {
    pickedId = 'seoul_neon';
    reason = 'Tự đổi theo không khí phố đêm showbiz';
  } else {
    pickedId = 'midnight_velvet';
    reason = 'Tự đổi theo khung giờ đêm khuya yên tĩnh';
  }

  return {
    theme: getWallpaperThemeById(pickedId),
    mode: 'auto',
    locked: false,
    reason,
    storyClockSummary: signal.clockSummary,
  };
}

// ============================================================================
// FORMATTING HELPERS
// ============================================================================

export function formatUsd(
  amount: number,
  opts?: { compact?: boolean; signed?: boolean },
): string {
  return formatUsdStandard(amount, opts);
}

export function formatVndApprox(usd: number): string {
  const vnd = Math.round((Number.isFinite(usd) ? usd : 0) * 25_400);
  const abs = Math.abs(vnd);
  const sign = vnd < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}${formatNumberDot(abs / 1_000_000_000, { maxDecimals: 2 })} tỷ ₫`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${formatNumberDot(abs / 1_000_000, { maxDecimals: 1 })} triệu ₫`;
  }
  return `${sign}${formatNumberDot(abs, { maxDecimals: 0 })} ₫`;
}

export function formatSignedPct(pct: number): string {
  const val = Number.isFinite(pct) ? pct : 0;
  return `${val > 0 ? '+' : ''}${formatNumberDot(val, { minDecimals: 2, maxDecimals: 2 })}%`;
}

// ============================================================================
// REAL-WORLD + STORY-LINKED MUSIC CHARTS (BILLBOARD HOT 100 & MELON TOP 100)
// ============================================================================

interface ChartSeedTrack {
  id: string;
  title: string;
  artist: string;
  baseScore: number;
  weeks: number;
  streamsLabel: string;
}

const BILLBOARD_REAL_SEEDS: ReadonlyArray<ChartSeedTrack> = [
  { id: 'bb_apt', title: 'APT.', artist: 'ROSÉ & Bruno Mars', baseScore: 96, weeks: 14, streamsLabel: '48.2M streams' },
  { id: 'bb_dwas', title: 'Die With A Smile', artist: 'Lady Gaga & Bruno Mars', baseScore: 95, weeks: 21, streamsLabel: '46.7M streams' },
  { id: 'bb_birds', title: 'BIRDS OF A FEATHER', artist: 'Billie Eilish', baseScore: 91, weeks: 28, streamsLabel: '39.4M streams' },
  { id: 'bb_espresso', title: 'Espresso', artist: 'Sabrina Carpenter', baseScore: 89, weeks: 31, streamsLabel: '35.8M streams' },
  { id: 'bb_timeless', title: 'Timeless', artist: 'The Weeknd & Playboi Carti', baseScore: 87, weeks: 12, streamsLabel: '33.1M streams' },
  { id: 'bb_luther', title: 'luther', artist: 'Kendrick Lamar & SZA', baseScore: 86, weeks: 9, streamsLabel: '31.9M streams' },
  { id: 'bb_mantra', title: 'Mantra', artist: 'JENNIE', baseScore: 83, weeks: 10, streamsLabel: '28.5M streams' },
  { id: 'bb_rockstar', title: 'ROCKSTAR', artist: 'LISA', baseScore: 81, weeks: 15, streamsLabel: '26.4M streams' },
  { id: 'bb_cruel', title: 'Cruel Summer', artist: 'Taylor Swift', baseScore: 79, weeks: 52, streamsLabel: '24.8M streams' },
  { id: 'bb_taste', title: 'Taste', artist: 'Sabrina Carpenter', baseScore: 77, weeks: 18, streamsLabel: '23.1M streams' },
];

const MELON_REAL_SEEDS: ReadonlyArray<ChartSeedTrack> = [
  { id: 'ml_apt', title: 'APT.', artist: 'ROSÉ & Bruno Mars', baseScore: 97, weeks: 14, streamsLabel: '642K ULs' },
  { id: 'ml_whiplash', title: 'Whiplash', artist: 'aespa', baseScore: 93, weeks: 11, streamsLabel: '518K ULs' },
  { id: 'ml_power', title: 'POWER', artist: 'G-DRAGON', baseScore: 92, weeks: 8, streamsLabel: '495K ULs' },
  { id: 'ml_happy', title: 'HAPPY', artist: 'DAY6', baseScore: 89, weeks: 24, streamsLabel: '441K ULs' },
  { id: 'ml_mantra', title: 'Mantra', artist: 'JENNIE', baseScore: 87, weeks: 10, streamsLabel: '412K ULs' },
  { id: 'ml_supernova', title: 'Supernova', artist: 'aespa', baseScore: 85, weeks: 29, streamsLabel: '389K ULs' },
  { id: 'ml_lovewins', title: 'Love wins all', artist: 'IU', baseScore: 83, weeks: 34, streamsLabel: '364K ULs' },
  { id: 'ml_supernatural', title: 'Supernatural', artist: 'NewJeans', baseScore: 81, weeks: 22, streamsLabel: '338K ULs' },
  { id: 'ml_lmf', title: 'LOVE, MONEY, FAME', artist: 'SEVENTEEN', baseScore: 79, weeks: 12, streamsLabel: '315K ULs' },
  { id: 'ml_toxic', title: 'toxic till the end', artist: 'ROSÉ', baseScore: 78, weeks: 6, streamsLabel: '302K ULs' },
];

const STORY_SONG_TITLE_POOL = [
  'Midnight Spotlight',
  'Neon Heartbeat',
  'After Hours',
  'Velvet City',
  'City Lights (Live)',
  'No Sleep Tonight',
  'Crown & Static',
  'Golden Encore',
];

function isMusicOrShowbizContact(contact: ShowbizPhoneContact): boolean {
  const hay = `${contact.role || ''} ${contact.relation || ''}`.toLowerCase();
  return /(ca sĩ|idol|thần tượng|rapper|nhạc sĩ|producer|nghệ sĩ|singer|artist|vocal|dj|nhóm nhạc|band|star|ngôi sao|diễn viên|mc|kpop|vpop|showbiz)/i.test(
    hay,
  );
}

/**
 * Quy tắc chống ưu tiên BXH 1–100:
 * - TUYỆT ĐỐI KHÔNG tự ý nhét Main vào Billboard Hot 100 hoặc BXH Khu vực nếu Main chưa có sản phẩm đạt đủ mốc stream thực tế!
 * - Chỉ xét sản phẩm âm nhạc thực sự đã phát hành của Main có lượt stream/view vượt ngưỡng vào Top 100.
 * - Các NPC nổi tiếng hạng A trong save (follower >= 3.000.000) vẫn có thể cạnh tranh vị trí tương ứng sức hút thật.
 */
function buildStoryChartCandidates(
  state: ArkState,
  phone: ShowbizPhoneState,
): Array<{
  key: string;
  targetScope: 'songs' | 'albums';
  artist: string;
  title: string;
  contactId?: string;
  score: number;
  dailyStreams: number;
  isMc?: boolean;
  storyNote: string;
  releaseId?: string;
  trackId?: string;
  parentReleaseTitle?: string;
  trackCount?: number;
  releaseType?: ShowbizMusicReleaseType;
  featuringArtist?: string;
  coverAvatarData?: string;
  coverThumbData?: string;
  coverDescription?: string;
  coverMeta?: ShowbizVisualImageMeta;
}> {
  const candidates: Array<{
    key: string;
    targetScope: 'songs' | 'albums';
    artist: string;
    title: string;
    contactId?: string;
    score: number;
    dailyStreams: number;
    isMc?: boolean;
    storyNote: string;
    releaseId?: string;
    trackId?: string;
    parentReleaseTitle?: string;
    trackCount?: number;
    releaseType?: ShowbizMusicReleaseType;
    featuringArtist?: string;
    coverAvatarData?: string;
    coverThumbData?: string;
    coverDescription?: string;
    coverMeta?: ShowbizVisualImageMeta;
  }> = [];

  for (const rel of phone.musicReleases || []) {
    const isProject = isMultiTrackProjectRelease(rel);

    if (isProject) {
      const tracks = ensureReleasePerTrackStats(rel);
      const projLabel = getMusicReleaseProjectLabel(rel.releaseType);
      const trackCount = Math.max(tracks.length, 1);

      // 1) Bản Mixtape / Album / EP đi vào BXH Album / Mixtape riêng (KHÔNG gom cục vào BXH ca khúc!)
      const summedDaily =
        tracks.length > 0
          ? tracks.reduce((s, tr) => s + (tr.spotifyDailyStreams || 0), 0)
          : Math.round(
              rel.spotifyDailyStreams ||
                (rel.spotifyStreams || rel.viewsCount || 0) * 0.14,
            );
      const projectDaily = Math.max(
        Math.round(rel.spotifyDailyStreams || 0),
        Math.round(summedDaily),
      );
      const hasStoryAlbumRank =
        typeof rel.albumChartCurrentRank === 'number' && rel.albumChartCurrentRank >= 1;
      if (projectDaily >= 120_000 || hasStoryAlbumRank) {
        const effectiveDaily = Math.max(projectDaily, hasStoryAlbumRank ? 280_000 : 0);
        const score = Math.min(
          98,
          Math.max(40, Math.round(38 + Math.log10(Math.max(effectiveDaily, 120_000) / 110_000) * 32)),
        );
        candidates.push({
          key: `mc_album_${rel.id}`,
          targetScope: 'albums',
          artist: rel.artistName,
          title: rel.title,
          score,
          dailyStreams: effectiveDaily,
          isMc: true,
          releaseId: rel.id,
          trackCount,
          releaseType: rel.releaseType,
          featuringArtist: rel.featuringArtist,
          coverAvatarData: rel.coverAvatarData,
          coverThumbData: rel.coverThumbData,
          coverDescription: rel.coverDescription,
          coverMeta: rel.coverMeta,
          storyNote: `${projLabel} (${trackCount} bài) · ${formatCompactCountDot(effectiveDaily)} stream/ngày`,
        });
      }

      // 2) Từng bài (track) bên trong Mixtape / Album / EP tranh hạng ĐỘC LẬP trên BXH Ca khúc
      for (const tr of tracks) {
        const trackDaily = Math.max(
          0,
          Math.round(
            tr.spotifyDailyStreams ||
              (tr.spotifyStreams ? tr.spotifyStreams * 0.14 : 0),
          ),
        );
        if (trackDaily >= 150_000) {
          const score = Math.min(
            98,
            Math.max(38, Math.round(36 + Math.log10(trackDaily / 180_000) * 33)),
          );
          candidates.push({
            key: `mc_rel_${rel.id}_tr_${tr.id}`,
            targetScope: 'songs',
            artist: rel.artistName,
            title: tr.title,
            score,
            dailyStreams: trackDaily,
            isMc: true,
            releaseId: rel.id,
            trackId: tr.id,
            parentReleaseTitle: rel.title,
            releaseType: rel.releaseType,
            featuringArtist: tr.featuredArtist || rel.featuringArtist,
            coverAvatarData: rel.coverAvatarData,
            coverThumbData: rel.coverThumbData,
            coverDescription: rel.coverDescription,
            coverMeta: rel.coverMeta,
            storyNote: `Track #${tr.trackNumber} từ ${projLabel} "${rel.title}" · ${formatCompactCountDot(trackDaily)} stream/ngày`,
          });
        }
      }
      continue;
    }

    // Single / MV / Demo / Live -> vào BXH Ca khúc nếu đạt mốc stream ngày thực tế
    const daily =
      typeof rel.spotifyDailyStreams === 'number' && rel.spotifyDailyStreams > 0
        ? rel.spotifyDailyStreams
        : Math.round((rel.spotifyStreams || rel.viewsCount || 0) * 0.14);
    if (daily >= 200_000) {
      const score = Math.min(
        98,
        Math.max(38, Math.round(36 + Math.log10(daily / 220_000) * 34)),
      );
      candidates.push({
        key: `mc_rel_${rel.id}`,
        targetScope: 'songs',
        artist: rel.artistName,
        title: rel.title,
        score,
        dailyStreams: daily,
        isMc: true,
        releaseId: rel.id,
        releaseType: rel.releaseType,
        featuringArtist: rel.featuringArtist,
        coverAvatarData: rel.coverAvatarData,
        coverThumbData: rel.coverThumbData,
        coverDescription: rel.coverDescription,
        coverMeta: rel.coverMeta,
        storyNote: `Đạt ${formatCompactCountDot(daily)} stream/ngày thực tế`,
      });
    }
  }

  // NPC hạng A thực sự trong save (follower >= 3M)
  const topNpcs = (phone.contacts || [])
    .filter(
      (c) =>
        c.name &&
        isMusicOrShowbizContact(c) &&
        (c.followers || 0) >= 3_000_000,
    )
    .sort((a, b) => (b.followers || 0) - (a.followers || 0))
    .slice(0, 3);

  topNpcs.forEach((c, idx) => {
    const followers = c.followers || 3_000_000;
    const h = stableHash(`npc_${c.id}_${c.name}`);
    const title = STORY_SONG_TITLE_POOL[(h + idx + 2) % STORY_SONG_TITLE_POOL.length];
    const score = Math.max(
      45,
      Math.min(93, Math.round(44 + Math.log10(followers / 1_000_000) * 26)),
    );
    candidates.push({
      key: `story_npc_${c.id}`,
      targetScope: 'songs',
      artist: c.name,
      title,
      contactId: c.id,
      score,
      dailyStreams: Math.round(followers * 0.085),
      storyNote: `Nghệ sĩ trong save · ${formatCompactCountDot(followers)} follower`,
    });
  });

  return candidates;
}

function buildInitialChartBoard(
  board: ShowbizMusicChartBoard,
  state: ArkState,
  phone: ShowbizPhoneState,
  storyCandidates: ReturnType<typeof buildStoryChartCandidates>,
): ShowbizMusicChartEntry[] {
  const region = resolveShowbizRegion(state, phone);
  const meta = getShowbizRegionMeta(region);
  const clockStamp = getStoryClockStamp(state.memory?.storyClock);
  const turnCount = (state.turns || []).length;
  const initialCycleLabel = `${clockStamp.dateLabel} · Chu kỳ #${Math.max(1, turnCount || 1)}`;
  const base100 = buildRegionMusicChartTop100(board, region);
  const isAlbumsBoard = board === 'albums';
  const isDailyBillboard = board === 'billboard_daily';
  const cutoffDaily = isAlbumsBoard
    ? Math.max(120_000, Math.round(meta.spotifyRegional100CutoffDaily * 0.9))
    : isDailyBillboard
      ? meta.spotifyGlobal100CutoffDaily * 0.45
      : board === 'billboard'
        ? meta.spotifyGlobal100CutoffDaily * 0.55
        : meta.spotifyRegional100CutoffDaily;

  const qualifiedStory = storyCandidates
    .filter((sc) =>
      isAlbumsBoard ? sc.targetScope === 'albums' : sc.targetScope === 'songs',
    )
    .filter((sc) => sc.dailyStreams >= cutoffDaily)
    .map((sc, idx) => {
      const weeklyUnits = Math.max(
        6_000,
        Math.round((sc.dailyStreams * 7) / 1_250),
      );
      const dailyStreams = Math.max(85_000, Math.round(sc.dailyStreams));
      const hPrev = stableHash(`init_daily_${sc.key}_${turnCount}`);
      const initDeltaPct = (((hPrev % 150) - 45) / 1000); // -4.5% .. +10.5%
      const prevDailyStreams = Math.max(
        60_000,
        Math.round(dailyStreams / (1 + initDeltaPct)),
      );
      const streamDelta = dailyStreams - prevDailyStreams;
      const streamDeltaPct =
        prevDailyStreams > 0
          ? Number(((streamDelta / prevDailyStreams) * 100).toFixed(1))
          : 0;
      return {
        id: `${board}_${sc.key}`,
        board,
        rank: 100,
        prevRank: 100,
        peakRank: 100,
        weeksOnChart: 1 + (idx % 3),
        daysOnChart: 1 + (idx % 7),
        title: sc.title,
        artist: sc.artist,
        isStoryArtist: true,
        ...(sc.contactId ? { contactId: sc.contactId } : {}),
        ...(sc.releaseId ? { releaseId: sc.releaseId } : {}),
        ...(sc.trackId ? { trackId: sc.trackId } : {}),
        ...(sc.parentReleaseTitle ? { parentReleaseTitle: sc.parentReleaseTitle } : {}),
        ...(sc.trackCount ? { trackCount: sc.trackCount } : {}),
        ...(sc.releaseType ? { releaseType: sc.releaseType } : {}),
        ...(sc.featuringArtist ? { featuringArtist: sc.featuringArtist } : {}),
        ...(sc.coverAvatarData ? { coverAvatarData: sc.coverAvatarData } : {}),
        ...(sc.coverThumbData ? { coverThumbData: sc.coverThumbData } : {}),
        ...(sc.coverDescription ? { coverDescription: sc.coverDescription } : {}),
        ...(sc.coverMeta ? { coverMeta: sc.coverMeta } : {}),
        dailyStreams,
        ...(isDailyBillboard
          ? {
              prevDailyStreams,
              streamDelta,
              streamDeltaPct,
              streamHistory: [
                Math.max(55_000, Math.round(prevDailyStreams * 0.92)),
                prevDailyStreams,
                dailyStreams,
              ],
              lastCycleLabel: initialCycleLabel,
            }
          : {}),
        streamsLabel: isAlbumsBoard
          ? `${formatCompactCountDot(weeklyUnits)} units · ${sc.trackCount || 3} bài`
          : isDailyBillboard
            ? `${formatCompactCountDot(dailyStreams)}/ngày`
            : board === 'billboard'
              ? `${formatCompactCountDot(dailyStreams * 7)} streams`
              : `${formatCompactCountDot(dailyStreams)}/ngày`,
        trendScore: sc.score,
        storyNote: sc.storyNote,
      };
    });

  const seen = new Set<string>();
  const combined = [...qualifiedStory, ...base100].filter((item) => {
    const k = `${item.artist.toLowerCase()}::${item.title.toLowerCase()}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  if (isDailyBillboard) {
    combined.sort((a, b) => (b.dailyStreams || 0) - (a.dailyStreams || 0));
  } else {
    combined.sort((a, b) => b.trendScore - a.trendScore);
  }

  return combined.slice(0, 100).map((item, idx) => {
    const rank = idx + 1;
    const h = stableHash(`${item.id}_${rank}`);
    const prevOffset = (h % 5) - 2;
    const prevRank = Math.max(1, Math.min(100, rank + prevOffset));
    return {
      ...item,
      rank,
      prevRank,
      peakRank: Math.min(item.peakRank || rank, rank),
      ...(isDailyBillboard && !item.lastCycleLabel
        ? { lastCycleLabel: initialCycleLabel }
        : {}),
    };
  });
}

// ============================================================================
// STOCKS & CRYPTO MARKET ENGINE
// ============================================================================

export const CRYPTO_SECTOR_LABELS: Record<ShowbizCryptoSector, string> = {
  ai_depin: 'Công nghệ AI & DePIN',
  layer1: 'Layer 1 / Hạ tầng',
  defi_rwa: 'DeFi & RWA',
  meme_ent: 'Meme / Giải trí',
};

export const COMPANY_INDUSTRY_LABELS: Record<ShowbizCompanyIndustry, string> = {
  record_label: 'Hãng thu âm / Quản lý nghệ sĩ',
  fashion_streetwear: 'Thời trang & Streetwear',
  media: 'Truyền thông',
  multi_industry: 'Đa ngành',
};

export const FASHION_EDITION_TIER_LABELS: Record<ShowbizFashionEditionTier, string> = {
  gr: 'Bản Thương Mại (GR)',
  limited: 'Bản Giới Hạn (Limited)',
  collab: 'Collab',
};

function roundMarketPrice(val: number): number {
  const safe = Math.max(0.000001, val);
  if (safe >= 10) return Number(safe.toFixed(2));
  if (safe >= 0.1) return Number(safe.toFixed(4));
  return Number(safe.toFixed(6));
}

interface MarketAssetSeed {
  id: string;
  symbol: string;
  name: string;
  kind: 'stock' | 'crypto';
  sector: string;
  cryptoSector?: ShowbizCryptoSector;
  basePriceUsd: number;
  volatility: number;
}

const MARKET_ASSET_SEEDS: ReadonlyArray<MarketAssetSeed> = [
  // Entertainment, Luxury & Global Tech Stocks
  { id: 'stk_hybe', symbol: 'HYBE', name: 'HYBE Corporation', kind: 'stock', sector: 'Giải trí K-Pop', basePriceUsd: 162.4, volatility: 0.045 },
  { id: 'stk_sm', symbol: 'SME', name: 'SM Entertainment', kind: 'stock', sector: 'Giải trí K-Pop', basePriceUsd: 68.8, volatility: 0.048 },
  { id: 'stk_yg', symbol: 'YGE', name: 'YG Entertainment', kind: 'stock', sector: 'Giải trí K-Pop', basePriceUsd: 42.5, volatility: 0.055 },
  { id: 'stk_jyp', symbol: 'JYPE', name: 'JYP Entertainment', kind: 'stock', sector: 'Giải trí K-Pop', basePriceUsd: 54.2, volatility: 0.042 },
  { id: 'stk_lyv', symbol: 'LYV', name: 'Live Nation Ent.', kind: 'stock', sector: 'Concert & Tour', basePriceUsd: 138.9, volatility: 0.032 },
  { id: 'stk_spot', symbol: 'SPOT', name: 'Spotify Technology', kind: 'stock', sector: 'Streaming Nhạc', basePriceUsd: 472.5, volatility: 0.036 },
  { id: 'stk_lvmh', symbol: 'LVMH', name: 'LVMH Luxury Group', kind: 'stock', sector: 'Thời trang Xa xỉ', basePriceUsd: 718.0, volatility: 0.025 },
  { id: 'stk_nflx', symbol: 'NFLX', name: 'Netflix Inc.', kind: 'stock', sector: 'Phim & Media', basePriceUsd: 894.2, volatility: 0.034 },
  { id: 'stk_aapl', symbol: 'AAPL', name: 'Apple Inc.', kind: 'stock', sector: 'Công nghệ', basePriceUsd: 232.6, volatility: 0.022 },
  // AI & DePIN Crypto (12 coins)
  { id: 'cry_render', symbol: 'RENDER', name: 'Render Network', kind: 'crypto', sector: 'AI GPU Render', cryptoSector: 'ai_depin', basePriceUsd: 7.85, volatility: 0.095 },
  { id: 'cry_tao', symbol: 'TAO', name: 'Bittensor', kind: 'crypto', sector: 'Decentralized AI', cryptoSector: 'ai_depin', basePriceUsd: 512.0, volatility: 0.102 },
  { id: 'cry_fet', symbol: 'FET', name: 'Artificial Superintelligence Alliance', kind: 'crypto', sector: 'AI Agents', cryptoSector: 'ai_depin', basePriceUsd: 1.48, volatility: 0.096 },
  { id: 'cry_near', symbol: 'NEAR', name: 'NEAR Protocol', kind: 'crypto', sector: 'AI Chain Abstraction', cryptoSector: 'ai_depin', basePriceUsd: 5.65, volatility: 0.088 },
  { id: 'cry_virtual', symbol: 'VIRTUAL', name: 'Virtuals Protocol', kind: 'crypto', sector: 'AI Agent Launchpad', cryptoSector: 'ai_depin', basePriceUsd: 2.35, volatility: 0.125 },
  { id: 'cry_wld', symbol: 'WLD', name: 'Worldcoin', kind: 'crypto', sector: 'AI Identity', cryptoSector: 'ai_depin', basePriceUsd: 2.42, volatility: 0.098 },
  { id: 'cry_akt', symbol: 'AKT', name: 'Akash Network', kind: 'crypto', sector: 'DePIN Cloud GPU', cryptoSector: 'ai_depin', basePriceUsd: 3.45, volatility: 0.094 },
  { id: 'cry_arkm', symbol: 'ARKM', name: 'Arkham Intelligence', kind: 'crypto', sector: 'AI On-chain Intel', cryptoSector: 'ai_depin', basePriceUsd: 1.92, volatility: 0.099 },
  { id: 'cry_io', symbol: 'IO', name: 'io.net', kind: 'crypto', sector: 'DePIN AI Compute', cryptoSector: 'ai_depin', basePriceUsd: 2.85, volatility: 0.112 },
  { id: 'cry_grt', symbol: 'GRT', name: 'The Graph', kind: 'crypto', sector: 'AI Data Indexing', cryptoSector: 'ai_depin', basePriceUsd: 0.245, volatility: 0.082 },
  { id: 'cry_fil', symbol: 'FIL', name: 'Filecoin', kind: 'crypto', sector: 'DePIN Storage', cryptoSector: 'ai_depin', basePriceUsd: 5.15, volatility: 0.084 },
  { id: 'cry_ar', symbol: 'AR', name: 'Arweave', kind: 'crypto', sector: 'Permanent AI Storage', cryptoSector: 'ai_depin', basePriceUsd: 21.4, volatility: 0.092 },
  // Layer 1 / Infrastructure (9 coins)
  { id: 'cry_btc', symbol: 'BTC', name: 'Bitcoin', kind: 'crypto', sector: 'Layer 1 Store of Value', cryptoSector: 'layer1', basePriceUsd: 94250, volatility: 0.058 },
  { id: 'cry_eth', symbol: 'ETH', name: 'Ethereum', kind: 'crypto', sector: 'Layer 1 Smart Contract', cryptoSector: 'layer1', basePriceUsd: 3380, volatility: 0.068 },
  { id: 'cry_sol', symbol: 'SOL', name: 'Solana', kind: 'crypto', sector: 'High-Speed L1', cryptoSector: 'layer1', basePriceUsd: 214.5, volatility: 0.085 },
  { id: 'cry_bnb', symbol: 'BNB', name: 'BNB', kind: 'crypto', sector: 'BNB Smart Chain', cryptoSector: 'layer1', basePriceUsd: 648.0, volatility: 0.052 },
  { id: 'cry_ton', symbol: 'TON', name: 'Toncoin', kind: 'crypto', sector: 'Social Layer 1', cryptoSector: 'layer1', basePriceUsd: 5.84, volatility: 0.082 },
  { id: 'cry_avax', symbol: 'AVAX', name: 'Avalanche', kind: 'crypto', sector: 'Subnet Layer 1', cryptoSector: 'layer1', basePriceUsd: 38.4, volatility: 0.084 },
  { id: 'cry_sui', symbol: 'SUI', name: 'Sui Network', kind: 'crypto', sector: 'Move Layer 1', cryptoSector: 'layer1', basePriceUsd: 3.72, volatility: 0.105 },
  { id: 'cry_apt', symbol: 'APT', name: 'Aptos', kind: 'crypto', sector: 'Move Layer 1', cryptoSector: 'layer1', basePriceUsd: 11.2, volatility: 0.092 },
  { id: 'cry_xrp', symbol: 'XRP', name: 'Ripple XRP', kind: 'crypto', sector: 'Global Settlement L1', cryptoSector: 'layer1', basePriceUsd: 1.84, volatility: 0.086 },
  // DeFi & RWA (4 coins)
  { id: 'cry_link', symbol: 'LINK', name: 'Chainlink', kind: 'crypto', sector: 'Oracle & RWA', cryptoSector: 'defi_rwa', basePriceUsd: 18.6, volatility: 0.078 },
  { id: 'cry_uni', symbol: 'UNI', name: 'Uniswap', kind: 'crypto', sector: 'DeFi DEX', cryptoSector: 'defi_rwa', basePriceUsd: 11.4, volatility: 0.082 },
  { id: 'cry_aave', symbol: 'AAVE', name: 'Aave Protocol', kind: 'crypto', sector: 'DeFi Lending', cryptoSector: 'defi_rwa', basePriceUsd: 218.5, volatility: 0.084 },
  { id: 'cry_ondo', symbol: 'ONDO', name: 'Ondo Finance', kind: 'crypto', sector: 'Tokenized RWA', cryptoSector: 'defi_rwa', basePriceUsd: 1.42, volatility: 0.094 },
  // Meme / Entertainment (6 coins)
  { id: 'cry_doge', symbol: 'DOGE', name: 'Dogecoin', kind: 'crypto', sector: 'OG Meme Coin', cryptoSector: 'meme_ent', basePriceUsd: 0.385, volatility: 0.118 },
  { id: 'cry_pepe', symbol: 'PEPE', name: 'Pepe', kind: 'crypto', sector: 'Viral Meme', cryptoSector: 'meme_ent', basePriceUsd: 0.000021, volatility: 0.145 },
  { id: 'cry_bonk', symbol: 'BONK', name: 'Bonk', kind: 'crypto', sector: 'Solana Meme', cryptoSector: 'meme_ent', basePriceUsd: 0.000038, volatility: 0.142 },
  { id: 'cry_shib', symbol: 'SHIB', name: 'Shiba Inu', kind: 'crypto', sector: 'Meme Ecosystem', cryptoSector: 'meme_ent', basePriceUsd: 0.000026, volatility: 0.128 },
  { id: 'cry_wif', symbol: 'WIF', name: 'dogwifhat', kind: 'crypto', sector: 'Culture Meme', cryptoSector: 'meme_ent', basePriceUsd: 3.12, volatility: 0.148 },
  { id: 'cry_floki', symbol: 'FLOKI', name: 'Floki Inu', kind: 'crypto', sector: 'Gaming & Meme', cryptoSector: 'meme_ent', basePriceUsd: 0.000215, volatility: 0.132 },
];

function makeInitialHistory(base: number, seedKey: string, vol: number): number[] {
  const points: number[] = [];
  let cursor = base * 0.965;
  for (let i = 0; i < 8; i++) {
    const h = stableHash(`${seedKey}_${i}`);
    const pct = (((h % 1000) / 1000) - 0.48) * vol * 1.1;
    cursor = Math.max(0.000001, cursor * (1 + pct));
    points.push(roundMarketPrice(cursor));
  }
  points.push(roundMarketPrice(base));
  return points;
}

export function makeCompanyTicker(name: string): {
  ticker: string;
  companyName: string;
} {
  const clean = (name || 'Studio')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .trim();
  const words = clean.split(/\s+/).filter(Boolean);
  let ticker =
    words.length >= 2
      ? words
          .slice(0, 4)
          .map((w) => w[0])
          .join('')
          .toUpperCase()
      : (words[0] || 'STDO').slice(0, 4).toUpperCase();
  if (ticker.length < 3) ticker = `${ticker}ENT`.slice(0, 4);
  const companyName = `${name.trim() || 'Showbiz'} Entertainment`;
  return { ticker, companyName };
}

const COMPANY_FOUNDED_POSITIVE_RE =
  /(?:đã\s*thành\s*lập\s*(?:công\s*ty|hãng\s*đĩa|label|agency|tập\s*đoàn|thương\s*hiệu\s*riêng)|chính\s*thức\s*(?:thành\s*lập|mở|ra\s*mắt|khai\s*trương)\s*(?:công\s*ty|hãng\s*đĩa|label|agency|studio\s*giải\s*trí)|thành\s*lập\s*công\s*ty\s*(?:riêng|giải\s*trí|âm\s*nhạc|quản\s*lý|của\s*(?:riêng\s*)?(?:mình|tôi|cậu|anh|cô))|mở\s*công\s*ty\s*riêng|lập\s*(?:công\s*ty|hãng\s*đĩa|label)\s*riêng|sáng\s*lập\s*(?:công\s*ty|hãng\s*đĩa|label|agency)|đăng\s*ký\s*(?:thành\s*lập\s*công\s*ty|giấy\s*phép\s*kinh\s*doanh|doanh\s*nghiệp)|niêm\s*yết\s*cổ\s*phiếu\s*(?:công\s*ty|thương\s*hiệu)|ceo\s*(?:và|&|kiêm)?\s*(?:nhà\s*)?sáng\s*lập|founded\s+(?:my|his|her|their|an?)\s+(?:own\s+)?(?:company|record\s+label|label|entertainment|agency)|launched\s+(?:my|his|her|their)\s+(?:own\s+)?(?:company|label|entertainment\s+company))/i;

const COMPANY_FOUNDED_NEGATIVE_RE =
  /(?:chưa\s*(?:thành\s*lập|lập|mở|có)\s*(?:công\s*ty|hãng\s*đĩa|label)|dự\s*định\s*(?:sẽ\s*)?(?:thành\s*lập|mở)\s*(?:công\s*ty|hãng\s*đĩa)|muốn\s*(?:sau\s*này\s*)?(?:thành\s*lập|mở)\s*(?:công\s*ty|hãng\s*đĩa)|chưa\s*niêm\s*yết)/i;

function extractCompanyNameFromText(
  text: string,
  fallbackName: string,
): string | undefined {
  if (!text) return undefined;
  const patterns = [
    /(?:thành\s*lập|sáng\s*lập|ra\s*mắt|khai\s*trương|lập)\s+(?:công\s*ty|hãng\s*đĩa|label|agency)\s+(?:giải\s*trí\s+|âm\s*nhạc\s+)?(?:mang\s*tên\s+|tên\s*(?:là\s*)?)?["""'«]?([A-ZÀ-Ỹ][A-Za-zÀ-ỹ0-9&\s.\-]{2,42}?)["""'»]?(?=[,.;!\n)]|\s+(?:tại|ở|với|và|để|sau|nhằm|chính\s*thức|$))/u,
    /(?:founded|launched)\s+(?:the\s+)?(?:company|label|agency)\s+["""']?([A-Z][A-Za-z0-9&\s.\-]{2,42}?)["""']?(?=[,.;!\n)]|\s+(?:in|with|and|to|$))/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    const candidate = (m?.[1] || '').trim().replace(/\s+/g, ' ');
    if (
      candidate.length >= 3 &&
      candidate.length <= 48 &&
      !/^(riêng|của|mình|tôi|mới|giải trí|âm nhạc|nhỏ|lớn)$/i.test(candidate)
    ) {
      return candidate;
    }
  }
  return fallbackName;
}

export function detectMainCompanyFoundedInStory(
  state: ArkState,
  phone: ShowbizPhoneState,
): {
  founded: boolean;
  detectedCompanyName?: string;
  source?: 'story' | 'manual' | 'starting_profile';
} {
  const existing = phone.economy;
  if (existing?.companyFounded === true) {
    return {
      founded: true,
      detectedCompanyName: existing.companyName,
      source: existing.companyFoundedSource || 'manual',
    };
  }
  // Tương thích save cũ: nếu người chơi đã sở hữu cổ phiếu stk_story_company từ trước thì giữ nguyên quyền niêm yết
  if (
    Array.isArray(existing?.holdings) &&
    existing.holdings.some(
      (h) => h.assetId === 'stk_story_company' && h.quantity > 0,
    )
  ) {
    return {
      founded: true,
      detectedCompanyName: existing.companyName,
      source: 'manual',
    };
  }

  const mc = getShowbizMcProfile(state);
  const fallbackName = makeCompanyTicker(mc.name || mc.realName).companyName;
  const snippets: string[] = [];

  if (state.player?.role) snippets.push(state.player.role);
  if (state.player?.description) snippets.push(state.player.description);
  if (state.player?.personalRules) snippets.push(state.player.personalRules);
  if (state.world?.setting) snippets.push(state.world.setting);
  if (state.world?.rules) snippets.push(state.world.rules);
  for (const mem of (state.memory?.entries || []).slice(-20)) {
    if (mem?.title || mem?.content) {
      snippets.push(`${mem.title || ''} ${mem.content || ''}`.trim());
    }
  }
  for (const turn of (state.turns || []).slice(-18)) {
    if (turn?.user) snippets.push(turn.user);
    if (turn?.assistant) snippets.push(turn.assistant);
  }
  for (const post of (phone.posts || []).slice(0, 12)) {
    if (post?.content) snippets.push(post.content);
  }
  for (const news of (phone.newsArticles || []).slice(0, 10)) {
    if (news?.headline) snippets.push(`${news.headline} ${news.subheadline || ''}`);
  }

  // Kiểm tra theo thứ tự mới nhất -> cũ nhất để phát hiện sự kiện thành lập công ty
  for (let i = snippets.length - 1; i >= 0; i -= 1) {
    const raw = sanitizeModernShowbizContextText(snippets[i] || '');
    if (!raw) continue;
    if (COMPANY_FOUNDED_POSITIVE_RE.test(raw)) {
      // Nếu câu khớp phủ định ở ngay cùng đoạn ngắn mà không có câu khẳng định rõ ràng thì bỏ qua
      if (
        COMPANY_FOUNDED_NEGATIVE_RE.test(raw) &&
        !/(?:chính\s*thức\s*thành\s*lập|đã\s*thành\s*lập|niêm\s*yết|khai\s*trương\s*trụ\s*sở)/i.test(
          raw,
        )
      ) {
        continue;
      }
      return {
        founded: true,
        detectedCompanyName: extractCompanyNameFromText(raw, fallbackName),
        source: 'story',
      };
    }
  }

  return { founded: false };
}

/**
 * Giá khởi điểm cổ phiếu thương hiệu của Main khi vừa thành lập công ty:
 * Luôn ở mức thấp sát thực tế ($2.00 – $8.00), thấp hơn nhiều các tập đoàn lớn (YG $42.5, JYP $54.2, SM $68.8, HYBE $162.4).
 */
export function computeInitialBrandSharePriceUsd(
  state: ArkState,
  phone: ShowbizPhoneState,
  companyNameSeed?: string,
): number {
  const stats = phone.creatorStats;
  const followers = Math.max(
    stats?.instaFollowers || 0,
    state.player?.startingStats?.instaFollowers || 0,
  );
  const subs = Math.max(
    stats?.youtubeSubscribers || 0,
    state.player?.startingStats?.youtubeSubscribers || 0,
  );
  const listeners = Math.max(
    stats?.spotifyMonthlyListeners || 0,
    state.player?.startingStats?.spotifyMonthlyListeners || 0,
  );
  const audienceScore =
    followers >= 10_000_000 || listeners >= 12_000_000
      ? 2.8
      : followers >= 2_500_000 || listeners >= 3_500_000
        ? 2.1
        : followers >= 600_000 || subs >= 300_000
          ? 1.4
          : followers >= 100_000
            ? 0.8
            : 0.25;

  const releasesCount = (phone.musicReleases || []).length;
  const releaseBonus = Math.min(0.95, releasesCount * 0.22);

  const contracts = phone.economy?.contracts || [];
  const activeOrDoneContracts = contracts.filter(
    (c) => c.status === 'active' || c.status === 'completed',
  ).length;
  const contractBonus = Math.min(1.1, activeOrDoneContracts * 0.35);

  const cashBase =
    (phone.economy?.personalBalanceUsd || state.player?.assets?.cashUsd || 0) +
    (phone.economy?.companyBalanceUsd || 0);
  const capitalBonus =
    cashBase >= 2_000_000
      ? 0.85
      : cashBase >= 500_000
        ? 0.45
        : cashBase >= 150_000
          ? 0.2
          : 0;

  const seedJitter = ((stableHash(companyNameSeed || state.player?.name || 'brand') % 95) / 100);
  const rawPrice = 2.15 + audienceScore + releaseBonus + contractBonus + capitalBonus + seedJitter;
  return Number(Math.max(2.05, Math.min(7.95, rawPrice)).toFixed(2));
}

export function buildMainCompanyBrandStockAsset(
  state: ArkState,
  phone: ShowbizPhoneState,
  options?: {
    companyName?: string;
    ticker?: string;
    initialPriceUsd?: number;
    driverNote?: string;
  },
): ShowbizMarketAsset {
  const mc = getShowbizMcProfile(state);
  const fallback = makeCompanyTicker(
    options?.companyName || phone.economy?.companyName || mc.name || mc.realName,
  );
  const companyName = (options?.companyName || fallback.companyName).trim();
  const ticker = (
    options?.ticker ||
    phone.economy?.companyTicker ||
    makeCompanyTicker(companyName).ticker
  )
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6) || fallback.ticker;

  const ipoPrice =
    typeof options?.initialPriceUsd === 'number' &&
    Number.isFinite(options.initialPriceUsd) &&
    options.initialPriceUsd > 0
      ? Number(Math.max(2.0, Math.min(8.0, options.initialPriceUsd)).toFixed(2))
      : computeInitialBrandSharePriceUsd(state, phone, companyName);

  const history = makeInitialHistory(ipoPrice, `story_ipo_${ticker}`, 0.032).map(
    (p) => Number(Math.max(1.5, p).toFixed(2)),
  );
  history[history.length - 1] = ipoPrice;
  const prevPriceUsd = history[history.length - 2] || Number((ipoPrice * 0.985).toFixed(2));
  const changePct = Number(
    (((ipoPrice - prevPriceUsd) / Math.max(0.01, prevPriceUsd)) * 100).toFixed(2),
  );

  return {
    id: 'stk_story_company',
    symbol: ticker,
    name: companyName,
    kind: 'stock',
    sector: 'Thương hiệu & Công ty của bạn',
    priceUsd: ipoPrice,
    prevPriceUsd,
    changePct,
    history,
    storyDriver:
      options?.driverNote ||
      `IPO khởi điểm ${formatUsd(ipoPrice)} — biến động theo BXH, danh tiếng & hợp đồng`,
    isStoryLinked: true,
  };
}

export function applyBrandStockEventImpact(
  economy: ShowbizEconomyState,
  deltaPct: number,
  reason: string,
): ShowbizEconomyState {
  if (!economy.companyFounded) return economy;
  const idx = economy.marketAssets.findIndex(
    (a) => a.id === 'stk_story_company' || a.isStoryLinked,
  );
  if (idx < 0) return economy;
  const asset = economy.marketAssets[idx];
  const clampedDelta = Math.max(-0.14, Math.min(0.18, deltaPct));
  const prevPriceUsd = asset.priceUsd;
  const nextPrice = Number(
    Math.max(0.5, prevPriceUsd * (1 + clampedDelta)).toFixed(2),
  );
  const changePct = Number(
    (((nextPrice - prevPriceUsd) / Math.max(0.01, prevPriceUsd)) * 100).toFixed(2),
  );
  const nextAsset: ShowbizMarketAsset = {
    ...asset,
    prevPriceUsd,
    priceUsd: nextPrice,
    changePct,
    history: [...(asset.history || [prevPriceUsd]).slice(-11), nextPrice],
    storyDriver: reason.slice(0, 140),
  };
  const nextAssets = [...economy.marketAssets];
  nextAssets[idx] = nextAsset;
  return {
    ...economy,
    marketAssets: nextAssets,
    lastMarketRefreshAt: Date.now(),
    lastMarketSummary: `${nextAsset.symbol} ${formatUsd(nextPrice)} (${formatSignedPct(changePct)}) — ${reason}`,
  };
}

export function computePrivateCompanyValuation(
  state: ArkState,
  phone: ShowbizPhoneState,
  economy: ShowbizEconomyState,
): number {
  if (!economy.companyFounded) return 0;
  const charter = Math.max(250_000, Number(economy.companyCharterCapitalUsd) || 500_000);
  const cashComponent = Math.max(0, economy.companyBalanceUsd) * 0.85;

  // Music catalog & streaming valuation
  const releases = phone.musicReleases || [];
  const totalStreams = releases.reduce(
    (s, r) => s + (Number(r.spotifyStreams) || 0) + (Number(r.viewsCount) || 0),
    0,
  );
  const musicCatalogVal = Math.round(totalStreams * 0.018 + releases.length * 420_000);

  // Chart hits boost
  const mc = getShowbizMcProfile(state);
  const mcLower = (mc.name || '').toLowerCase();
  const chartEntries = [
    ...(economy.billboard || []),
    ...(economy.billboardDaily || []),
    ...(economy.melon || []),
    ...(economy.albums || []),
  ].filter(
    (e) =>
      e.isStoryArtist ||
      (mcLower.length >= 2 && (e.artist || '').toLowerCase().includes(mcLower)),
  );
  const top10Hits = chartEntries.filter((e) => e.rank <= 10).length;
  const top50Hits = chartEntries.filter((e) => e.rank <= 50).length;
  const chartBrandPremium = top10Hits * 8_500_000 + top50Hits * 2_200_000;

  // Fashion BST & active ventures valuation
  const ventures = (economy.ventures || []).filter((v) => v.status !== 'exited');
  const ventureRevenue = ventures.reduce((s, v) => s + (Number(v.totalRevenueUsd) || 0), 0);
  const ventureEquity = ventures.reduce((s, v) => s + (Number(v.valuationUsd) || 0), 0);
  const fashionBrandMultiple = Math.round(ventureRevenue * 3.8 + ventureEquity * 1.45);

  // Fame & audience equity
  const followers = phone.creatorStats?.instaFollowers || 0;
  const listeners = phone.creatorStats?.spotifyMonthlyListeners || 0;
  const ytSubs = phone.creatorStats?.youtubeSubscribers || 0;
  const fameEquity = Math.round(followers * 0.45 + listeners * 0.75 + ytSubs * 0.35);

  // Flagship Stores global retail & luxury brand valuation
  const flagshipStores = economy.flagshipStores || [];
  const flagshipBrandVal = flagshipStores.reduce(
    (s, st) => s + Math.max(0, Number(st.brandValuationUsd) || 0),
    0,
  );
  const flagshipRevVal = flagshipStores.reduce(
    (s, st) => s + Math.max(0, Number(st.totalRevenueUsd) || 0),
    0,
  );

  // Signed/completed contracts boost
  const signedVal = (economy.contracts || [])
    .filter((c) => c.status === 'active' || c.status === 'completed')
    .reduce((s, c) => s + (Number(c.totalValueUsd) || 0), 0);

  const computed = Math.round(
    charter * 1.35 +
      cashComponent +
      musicCatalogVal +
      chartBrandPremium +
      fashionBrandMultiple +
      flagshipBrandVal +
      flagshipRevVal * 2.5 +
      fameEquity +
      signedVal * 1.5,
  );

  // Respect latest private funding post-money floor so valuation never unrealistically collapses right after a round
  const rounds = economy.companyFundingRounds || [];
  const lastPostMoney = rounds.length > 0 ? rounds[rounds.length - 1].postMoneyValuationUsd : 0;
  const existingFloor = Math.round((economy.companyPrivateValuationUsd || 0) * 0.92);

  return Math.max(500_000, computed, Math.round(lastPostMoney * 0.96), existingFloor);
}

export interface CompanyIpoEligibility {
  eligible: boolean;
  isAlreadyPublic: boolean;
  valuationUsd: number;
  minValuationUsd: number;
  companyCashUsd: number;
  minCashUsd: number;
  hitCount: number;
  minHits: number;
  hitTitles: string[];
  missingReasons: string[];
}

export function checkCompanyIpoEligibility(
  state: ArkState,
  phone: ShowbizPhoneState,
  economy: ShowbizEconomyState,
): CompanyIpoEligibility {
  const minValuationUsd = 100_000_000;
  const minCashUsd = 5_000_000;
  const minHits = 2;

  const valuationUsd = computePrivateCompanyValuation(state, phone, economy);
  const companyCashUsd = Math.max(0, Number(economy.companyBalanceUsd) || 0);
  const isAlreadyPublic = Boolean(economy.companyIsPublicListed);

  const hitTitles: string[] = [];
  for (const rel of phone.musicReleases || []) {
    const isHit =
      (rel.spotifyStreams || 0) >= 10_000_000 ||
      (rel.viewsCount || 0) >= 12_000_000 ||
      (rel.billboardPeakRank !== undefined && rel.billboardPeakRank <= 50) ||
      (rel.albumChartPeakRank !== undefined && rel.albumChartPeakRank <= 30);
    if (isHit) {
      hitTitles.push(`Nhạc: ${rel.title}`);
    }
  }
  for (const v of economy.ventures || []) {
    const isHit =
      Boolean(v.soldOut) ||
      (v.totalRevenueUsd || 0) >= 500_000 ||
      (v.totalProfitUsd || 0) >= 250_000;
    if (isHit) {
      hitTitles.push(`Dự án/BST: ${v.name}`);
    }
  }
  for (const st of economy.flagshipStores || []) {
    if (st.level >= 2 || (st.totalRevenueUsd || 0) >= 500_000) {
      hitTitles.push(`Flagship ${st.cityLabel} (Cấp ${st.level})`);
    }
  }

  const missingReasons: string[] = [];
  if (!economy.companyFounded) {
    missingReasons.push('Chưa thành lập công ty riêng.');
  }
  if (valuationUsd < minValuationUsd) {
    missingReasons.push(
      `Định giá nội bộ đạt ${formatUsd(valuationUsd, { compact: true })} / yêu cầu tối thiểu $100M.`,
    );
  }
  if (companyCashUsd < minCashUsd) {
    missingReasons.push(
      `Quỹ tiền mặt công ty ổn định ${formatUsd(companyCashUsd, { compact: true })} / yêu cầu tối thiểu $5M.`,
    );
  }
  if (hitTitles.length < minHits) {
    missingReasons.push(
      `Có ${hitTitles.length}/${minHits} sản phẩm / dự án hit nổi bật (nhạc >=10M stream, Top BXH hoặc BST Sold Out / doanh thu >=$500K).`,
    );
  }

  return {
    eligible:
      Boolean(economy.companyFounded) &&
      !isAlreadyPublic &&
      valuationUsd >= minValuationUsd &&
      companyCashUsd >= minCashUsd &&
      hitTitles.length >= minHits,
    isAlreadyPublic,
    valuationUsd,
    minValuationUsd,
    companyCashUsd,
    minCashUsd,
    hitCount: hitTitles.length,
    minHits,
    hitTitles,
    missingReasons,
  };
}

export function raisePrivateFundingRound(
  state: ArkState,
  phone: ShowbizPhoneState,
  economy: ShowbizEconomyState,
  stage: 'seed' | 'series_a' | 'series_b',
):
  | { ok: true; nextEconomy: ShowbizEconomyState; round: ShowbizPrivateFundingRound }
  | { ok: false; error: string } {
  if (!economy.companyFounded) {
    return { ok: false, error: 'Cần thành lập công ty tư nhân trước khi gọi vốn.' };
  }
  if (economy.companyIsPublicListed) {
    return { ok: false, error: 'Công ty đã IPO lên sàn chứng khoán — không thể gọi vốn tư nhân nữa.' };
  }
  const rounds = economy.companyFundingRounds || [];
  if (rounds.some((r) => r.stage === stage)) {
    return { ok: false, error: `Công ty đã hoàn tất vòng gọi vốn này rồi.` };
  }
  const currentEquity = Math.max(20, Math.min(100, economy.companyFounderEquityPct ?? 100));
  const currentVal = computePrivateCompanyValuation(state, phone, economy);

  const stageConfigs: Record<
    'seed' | 'series_a' | 'series_b',
    {
      label: string;
      investor: string;
      equityPct: number;
      minVal: number;
      baseRaise: number;
      valMult: number;
      requireStage?: 'seed' | 'series_a';
    }
  > = {
    seed: {
      label: 'Vòng Seed',
      investor: 'Sequoia Culture & Creative Ventures',
      equityPct: 10,
      minVal: 500_000,
      baseRaise: 2_500_000,
      valMult: 0.14,
    },
    series_a: {
      label: 'Series A',
      investor: 'A16Z Cultural Leadership Fund',
      equityPct: 10,
      minVal: 12_000_000,
      baseRaise: 12_000_000,
      valMult: 0.16,
      requireStage: 'seed',
    },
    series_b: {
      label: 'Series B',
      investor: 'LVMH Luxury Ventures & Sony Strategic',
      equityPct: 8,
      minVal: 45_000_000,
      baseRaise: 35_000_000,
      valMult: 0.18,
      requireStage: 'series_a',
    },
  };

  const cfg = stageConfigs[stage];
  if (cfg.requireStage && !rounds.some((r) => r.stage === cfg.requireStage)) {
    return {
      ok: false,
      error: `Cần hoàn tất ${stageConfigs[cfg.requireStage].label} trước khi mở ${cfg.label}.`,
    };
  }
  if (currentVal < cfg.minVal && stage !== 'seed') {
    return {
      ok: false,
      error: `Định giá nội bộ hiện tại (${formatUsd(currentVal, { compact: true })}) chưa đạt ngưỡng ${formatUsd(cfg.minVal, { compact: true })} cho ${cfg.label}.`,
    };
  }
  if (currentEquity - cfg.equityPct < 51) {
    return {
      ok: false,
      error: 'Không thể bán thêm cổ phần khiến quyền kiểm soát của Main xuống dưới 51%.',
    };
  }

  const now = Date.now();
  const clockStamp = getStoryClockStamp(state.memory?.storyClock);
  const raisedUsd = Math.round(Math.max(cfg.baseRaise, currentVal * cfg.valMult));
  const postMoneyValuationUsd = Math.round(Math.max(currentVal + raisedUsd, raisedUsd / (cfg.equityPct / 100)));
  const round: ShowbizPrivateFundingRound = {
    id: `sb_fund_${stage}_${now}`,
    stage,
    stageLabel: cfg.label,
    investorName: cfg.investor,
    raisedUsd,
    equitySoldPct: cfg.equityPct,
    postMoneyValuationUsd,
    storyDateLabel: clockStamp.dateLabel,
    createdAt: now,
  };

  const tx: ShowbizBankTransaction = {
    id: `sb_tx_fund_${stage}_${now}`,
    account: 'company',
    type: 'income',
    title: `Gọi vốn ${cfg.label} từ ${cfg.investor}`,
    amountUsd: raisedUsd,
    note: `Chuyển nhượng ${cfg.equityPct}% cổ phần · Định giá Post-money ${formatUsd(postMoneyValuationUsd, { compact: true })}`,
    createdAt: now,
  };

  return {
    ok: true,
    round,
    nextEconomy: {
      ...economy,
      companyBalanceUsd: Number((economy.companyBalanceUsd + raisedUsd).toFixed(2)),
      companyFounderEquityPct: Number((currentEquity - cfg.equityPct).toFixed(1)),
      companyPrivateValuationUsd: postMoneyValuationUsd,
      companyFundingRounds: [...rounds, round],
      transactions: [tx, ...economy.transactions].slice(0, 120),
    },
  };
}

export function claimPrivateCompanyDividend(
  state: ArkState,
  phone: ShowbizPhoneState,
  economy: ShowbizEconomyState,
):
  | { ok: true; nextEconomy: ShowbizEconomyState; dividendUsd: number }
  | { ok: false; error: string } {
  if (!economy.companyFounded) {
    return { ok: false, error: 'Chưa thành lập công ty để chia lợi nhuận.' };
  }
  const clockStamp = getStoryClockStamp(state.memory?.storyClock);
  if (economy.lastPrivateDividendDayKey === clockStamp.dayKey) {
    return {
      ok: false,
      error: `Đã kết toán lợi nhuận / cổ tức công ty trong ngày ${clockStamp.dateStr}. Hãy chờ sang ngày truyện tiếp theo.`,
    };
  }
  const valuationUsd = computePrivateCompanyValuation(state, phone, economy);
  const musicBonus = (phone.musicReleases || []).reduce(
    (s, r) =>
      s +
      Math.round(((r.spotifyStreams || 0) + (r.viewsCount || 0)) * 0.00045),
    0,
  );
  const ventureBonus = (economy.ventures || [])
    .filter((v) => v.status === 'active')
    .reduce((s, v) => s + Math.round((v.totalRevenueUsd || 0) * 0.015), 0);
  const baseYield = Math.round(valuationUsd * 0.0035);
  const dividendUsd = Math.max(12_000, Math.min(4_500_000, baseYield + musicBonus + ventureBonus));
  const now = Date.now();

  const tx: ShowbizBankTransaction = {
    id: `sb_tx_div_${now}`,
    account: 'company',
    type: 'business_profit',
    title: `Lợi nhuận kinh doanh & bản quyền định kỳ — ${economy.companyName}`,
    amountUsd: dividendUsd,
    note: `Kỳ ${clockStamp.dateStr} · Định giá nội bộ ${formatUsd(valuationUsd, { compact: true })}`,
    createdAt: now,
  };

  return {
    ok: true,
    dividendUsd,
    nextEconomy: {
      ...economy,
      companyBalanceUsd: Number((economy.companyBalanceUsd + dividendUsd).toFixed(2)),
      companyPrivateValuationUsd: valuationUsd,
      lastPrivateDividendDayKey: clockStamp.dayKey,
      transactions: [tx, ...economy.transactions].slice(0, 120),
    },
  };
}

export function registerCompanyIpo(
  state: ArkState,
  phone: ShowbizPhoneState,
  economy: ShowbizEconomyState,
):
  | {
      ok: true;
      nextEconomy: ShowbizEconomyState;
      stock: ShowbizMarketAsset;
      ipoProceedsUsd: number;
    }
  | { ok: false; error: string } {
  const elig = checkCompanyIpoEligibility(state, phone, economy);
  if (elig.isAlreadyPublic) {
    return { ok: false, error: 'Công ty đã niêm yết công khai trên sàn chứng khoán.' };
  }
  if (!elig.eligible) {
    return {
      ok: false,
      error: `Chưa đủ điều kiện IPO: ${elig.missingReasons.join(' ')}`,
    };
  }
  const now = Date.now();
  const cleanName = economy.companyName || 'Wavy Entertainment';
  const cleanTicker =
    (economy.companyTicker || makeCompanyTicker(cleanName).ticker)
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 5) || 'WAVY';
  const ipoSharePrice = Number(
    Math.max(18, Math.min(420, elig.valuationUsd / 2_000_000)).toFixed(2),
  );
  const ipoProceedsUsd = Math.round(elig.valuationUsd * 0.12);
  const brandStock = buildMainCompanyBrandStockAsset(
    state,
    { ...phone, economy },
    {
      companyName: cleanName,
      ticker: cleanTicker,
      initialPriceUsd: ipoSharePrice,
      driverNote: `IPO thành công! Định giá ${formatUsd(elig.valuationUsd, { compact: true })} · Giá chào sàn ${formatUsd(ipoSharePrice)}`,
    },
  );
  const others = economy.marketAssets.filter(
    (a) => a.id !== 'stk_story_company' && !a.isStoryLinked,
  );
  const tx: ShowbizBankTransaction = {
    id: `sb_tx_ipo_list_${now}`,
    account: 'company',
    type: 'income',
    title: `IPO Niêm yết sàn chứng khoán — Mã ${cleanTicker} (${cleanName})`,
    amountUsd: ipoProceedsUsd,
    note: `Huy động 12% vốn chào sàn ở định giá ${formatUsd(elig.valuationUsd, { compact: true })} · Giá IPO ${formatUsd(ipoSharePrice)}`,
    createdAt: now,
  };
  const nextFounderEquity = Math.max(
    45,
    Number(((economy.companyFounderEquityPct ?? 100) * 0.88).toFixed(1)),
  );

  return {
    ok: true,
    stock: brandStock,
    ipoProceedsUsd,
    nextEconomy: {
      ...economy,
      companyTicker: cleanTicker,
      companyIsPublicListed: true,
      companyIpoListedAt: now,
      companyInitialSharePriceUsd: ipoSharePrice,
      companyPrivateValuationUsd: elig.valuationUsd,
      companyFounderEquityPct: nextFounderEquity,
      companyBalanceUsd: Number((economy.companyBalanceUsd + ipoProceedsUsd).toFixed(2)),
      marketAssets: [brandStock, ...others],
      transactions: [tx, ...economy.transactions].slice(0, 120),
      lastMarketRefreshAt: now,
      lastMarketSummary: `IPO Lịch sử! ${cleanName} (${cleanTicker}) chính thức lên sàn ở mức ${formatUsd(ipoSharePrice)}/cp.`,
    },
  };
}

export function foundMainShowbizCompany(
  state: ArkState,
  phone: ShowbizPhoneState,
  economy: ShowbizEconomyState,
  input?: {
    companyName?: string;
    ticker?: string;
    industry?: ShowbizCompanyIndustry;
    seedCapitalFromPersonalUsd?: number;
    source?: 'story' | 'manual' | 'starting_profile';
  },
): { ok: true; nextEconomy: ShowbizEconomyState; privateValuationUsd: number } | { ok: false; error: string } {
  const mc = getShowbizMcProfile(state);
  const defaultMeta = makeCompanyTicker(mc.name || mc.realName);
  const cleanName = (input?.companyName || defaultMeta.companyName)
    .trim()
    .slice(0, 64);
  if (!cleanName) {
    return { ok: false, error: 'Hãy nhập tên công ty/thương hiệu muốn thành lập.' };
  }
  const cleanTicker = (
    input?.ticker || makeCompanyTicker(cleanName).ticker
  )
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 5) || defaultMeta.ticker;

  const seedTransfer =
    typeof input?.seedCapitalFromPersonalUsd === 'number' &&
    Number.isFinite(input.seedCapitalFromPersonalUsd) &&
    input.seedCapitalFromPersonalUsd > 0
      ? Math.round(input.seedCapitalFromPersonalUsd)
      : 0;

  if (seedTransfer > economy.personalBalanceUsd) {
    return {
      ok: false,
      error: `Số dư cá nhân không đủ để góp vốn điều lệ (${formatUsd(economy.personalBalanceUsd)} < ${formatUsd(seedTransfer)}).`,
    };
  }

  const now = Date.now();
  const industry: ShowbizCompanyIndustry = input?.industry || 'multi_industry';
  const charterCapital = Math.max(250_000, seedTransfer || 500_000);
  // Private Company by default: NEVER auto-list on the public stock exchange until explicit IPO!
  const others = economy.marketAssets.filter(
    (a) => a.id !== 'stk_story_company' && !a.isStoryLinked,
  );

  const nextTransactions = [...economy.transactions];
  if (seedTransfer > 0) {
    nextTransactions.unshift(
      {
        id: `sb_tx_found_in_${now}`,
        account: 'company',
        type: 'income',
        title: `Góp vốn điều lệ thành lập ${cleanName}`,
        amountUsd: seedTransfer,
        note: `Công ty Tư nhân (${cleanTicker}) · ${COMPANY_INDUSTRY_LABELS[industry]}`,
        createdAt: now + 1,
      },
      {
        id: `sb_tx_found_out_${now}`,
        account: 'personal',
        type: 'expense',
        title: `Góp vốn sáng lập ${cleanName}`,
        amountUsd: -seedTransfer,
        note: 'Chuyển vốn thành lập công ty tư nhân riêng',
        createdAt: now,
      },
    );
  }

  const draftEco: ShowbizEconomyState = {
    ...economy,
    companyName: cleanName,
    companyFounded: true,
    companyFoundedAt: economy.companyFoundedAt || now,
    companyTicker: cleanTicker,
    companyIndustry: industry,
    companyCharterCapitalUsd: charterCapital,
    companyIsPublicListed: false,
    companyFounderEquityPct: economy.companyFounderEquityPct ?? 100,
    companyFundingRounds: economy.companyFundingRounds || [],
    companyFoundedSource: input?.source || 'manual',
    personalBalanceUsd: Number((economy.personalBalanceUsd - seedTransfer).toFixed(2)),
    companyBalanceUsd: Number((economy.companyBalanceUsd + seedTransfer).toFixed(2)),
    marketAssets: others,
    transactions: nextTransactions.slice(0, 120),
  };

  const privateValuationUsd = computePrivateCompanyValuation(state, phone, draftEco);

  return {
    ok: true,
    privateValuationUsd,
    nextEconomy: {
      ...draftEco,
      companyPrivateValuationUsd: privateValuationUsd,
      lastMarketSummary: `Đã thành lập Công ty Tư nhân ${cleanName} (${cleanTicker}) · Định giá nội bộ ${formatUsd(privateValuationUsd, { compact: true })} (chưa IPO lên sàn).`,
    },
  };
}

// ============================================================================
// BUSINESS PRESETS & INITIAL ECONOMY BUILDER
// ============================================================================

export interface ShowbizBusinessTemplate {
  id: string;
  name: string;
  category: ShowbizBusinessCategory;
  categoryLabel: string;
  minCapitalUsd: number;
  defaultYieldPct: number;
  riskLevel: 'low' | 'medium' | 'high';
  summary: string;
}

export const SHOWBIZ_BUSINESS_TEMPLATES: ReadonlyArray<ShowbizBusinessTemplate> = [
  {
    id: 'tpl_mv',
    name: 'Sản xuất MV & Mini Album',
    category: 'music_project',
    categoryLabel: 'Dự án âm nhạc',
    minCapitalUsd: 28000,
    defaultYieldPct: 16.5,
    riskLevel: 'medium',
    summary: 'Thu bản quyền streaming, BXH và hiệu ứng viral trên MXH.',
  },
  {
    id: 'tpl_fashion',
    name: 'Ra mắt Brand Thời trang / Mỹ phẩm',
    category: 'fashion_brand',
    categoryLabel: 'Thương hiệu',
    minCapitalUsd: 65000,
    defaultYieldPct: 14.0,
    riskLevel: 'medium',
    summary: 'Hưởng lợi mạnh từ danh tiếng nghệ sĩ, thảm đỏ và hợp đồng KOL.',
  },
  {
    id: 'tpl_lounge',
    name: 'Studio Thu âm & Café Lounge',
    category: 'venue_studio',
    categoryLabel: 'Mặt bằng & Studio',
    minCapitalUsd: 45000,
    defaultYieldPct: 9.5,
    riskLevel: 'low',
    summary: 'Dòng tiền đều hằng kỳ, ít bị ảnh hưởng bởi drama truyền thông.',
  },
  {
    id: 'tpl_concert',
    name: 'Tổ chức Live Concert / Fanmeeting',
    category: 'live_event',
    categoryLabel: 'Sự kiện trực tiếp',
    minCapitalUsd: 95000,
    defaultYieldPct: 22.0,
    riskLevel: 'high',
    summary: 'Lợi nhuận cao khi vé cháy hàng, nhạy cảm với lịch trình & dư luận.',
  },
  {
    id: 'tpl_agency',
    name: 'Góp vốn Agency Media & Booking',
    category: 'media_tech',
    categoryLabel: 'Media & Đầu tư',
    minCapitalUsd: 80000,
    defaultYieldPct: 13.5,
    riskLevel: 'medium',
    summary: 'Ăn chia doanh thu quảng cáo, tài trợ thương hiệu và PR nghệ sĩ.',
  },
];

export function getBusinessCategoryLabel(category: ShowbizBusinessCategory): string {
  switch (category) {
    case 'music_project':
      return 'Âm nhạc & MV';
    case 'fashion_brand':
      return 'Thời trang & Brand';
    case 'venue_studio':
      return 'Studio & Café';
    case 'live_event':
      return 'Concert & Sự kiện';
    case 'media_tech':
      return 'Media & Agency';
  }
}

export function createInitialShowbizEconomyState(
  state: ArkState,
  phone: ShowbizPhoneState,
): ShowbizEconomyState {
  const now = Date.now();
  const mc = getShowbizMcProfile(state);
  const startingCo = state.player?.startingCompany;
  const hasStartingCompany = Boolean(
    startingCo && startingCo.enabled && startingCo.name?.trim(),
  );
  const companyDetection = detectMainCompanyFoundedInStory(state, phone);
  const isFounded = hasStartingCompany || companyDetection.founded;
  const defaultMeta = makeCompanyTicker(
    (hasStartingCompany ? startingCo?.name : companyDetection.detectedCompanyName) ||
      mc.name ||
      mc.realName,
  );
  const companyName = hasStartingCompany
    ? startingCo!.name.trim().slice(0, 80)
    : companyDetection.detectedCompanyName || defaultMeta.companyName;
  const rawStartingTicker = hasStartingCompany
    ? String(startingCo?.ticker || '')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 5)
    : '';
  const ticker =
    rawStartingTicker.length >= 2
      ? rawStartingTicker
      : makeCompanyTicker(companyName).ticker;
  const companyIndustry: ShowbizCompanyIndustry =
    hasStartingCompany && startingCo?.industry
      ? startingCo.industry
      : 'record_label';
  const charterCapitalUsd = hasStartingCompany
    ? Math.max(10_000, Math.round(Number(startingCo?.charterCapitalUsd || 250_000)))
    : companyDetection.founded
      ? 85_000
      : 0;
  const clockStamp = getStoryClockStamp(state.memory?.storyClock);
  const initTurnCount = (state.turns || []).length;
  const initDailyCycleKey = `${clockStamp.dayKey}::t${initTurnCount}`;
  const initDailyCycleLabel = `${clockStamp.dateLabel} · Chu kỳ #1`;
  const storyCandidates = buildStoryChartCandidates(state, phone);
  const billboard = buildInitialChartBoard('billboard', state, phone, storyCandidates);
  const billboardDaily = buildInitialChartBoard(
    'billboard_daily',
    state,
    phone,
    storyCandidates,
  );
  const melon = buildInitialChartBoard('melon', state, phone, storyCandidates);
  const albums = buildInitialChartBoard('albums', state, phone, storyCandidates);

  const baseGlobalAssets: ShowbizMarketAsset[] = MARKET_ASSET_SEEDS.map((s) => {
    const history = makeInitialHistory(s.basePriceUsd, `${s.id}_${mc.realName}`, s.volatility);
    const prevPriceUsd = history[history.length - 2] || s.basePriceUsd;
    const priceUsd = history[history.length - 1] || s.basePriceUsd;
    return {
      id: s.id,
      symbol: s.symbol,
      name: s.name,
      kind: s.kind,
      sector: s.sector,
      ...(s.cryptoSector ? { cryptoSector: s.cryptoSector } : {}),
      priceUsd,
      prevPriceUsd,
      changePct: Number((((priceUsd - prevPriceUsd) / Math.max(0.0000001, prevPriceUsd)) * 100).toFixed(2)),
      history,
    };
  });

  // Công ty mới thành lập mặc định là CÔNG TY TƯ NHÂN (Private Company, chưa IPO).
  // Tuyệt đối không tự động niêm yết mã cổ phiếu của Main lên sàn chứng khoán công khai cho đến khi đủ điều kiện & bấm Đăng ký IPO!
  const marketAssets: ShowbizMarketAsset[] = baseGlobalAssets;

  const cardDigits = String(1000 + (stableHash(mc.realName || 'main') % 9000));

  const starterTransactions: ShowbizBankTransaction[] = [
    {
      id: `sb_tx_init_1_${now}`,
      account: 'personal',
      type: 'income',
      title: 'Thanh toán cát-xê sự kiện & lịch trình gần nhất',
      amountUsd: 18500,
      note: 'Đối soát thu nhập cá nhân',
      createdAt: now - 3600_000 * 18,
    },
    {
      id: `sb_tx_init_2_${now}`,
      account: 'personal',
      type: 'expense',
      title: 'Chi phí stylist, make-up & ê-kíp riêng',
      amountUsd: -3200,
      note: 'Chuẩn bị trang phục & phòng thu',
      createdAt: now - 3600_000 * 9,
    },
    ...(isFounded
      ? [
          {
            id: `sb_tx_init_3_${now}`,
            account: 'company' as const,
            type: 'income' as const,
            title: hasStartingCompany
              ? `Góp vốn điều lệ khởi lập ${companyName} (${ticker})`
              : 'Vốn hoạt động & doanh thu ban đầu của công ty',
            amountUsd: charterCapitalUsd,
            note: `${COMPANY_INDUSTRY_LABELS[companyIndustry]} · Công ty tư nhân (chưa IPO)`,
            createdAt: now - 3600_000 * 28,
          },
        ]
      : []),
  ];

  const starterVentures: ShowbizBusinessVenture[] =
    companyDetection.founded && !hasStartingCompany
      ? [
          {
            id: `sb_biz_init_1_${now}`,
            name: `Studio & Production ${mc.name}`,
            category: 'venue_studio',
            account: 'company',
            investedUsd: 45000,
            valuationUsd: 51500,
            monthlyYieldPct: 10.5,
            riskLevel: 'low',
            status: 'active',
            cyclesSettled: 1,
            totalProfitUsd: 4725,
            lastCycleNetUsd: 4725,
            lastStoryImpact: 'Lịch thu âm và hợp tác nội bộ ổn định',
            createdAt: now - 86400_000 * 14,
            updatedAt: now - 3600_000 * 12,
          },
        ]
      : [];

  const playerAssets = state.player?.assets;
  const seededRealEstate = normalizeRealEstateList(playerAssets?.realEstate || []);
  const seededGarage = normalizeGarageList(playerAssets?.garage || []);
  const seededEquipment = normalizeEquipmentCatalogList(
    playerAssets?.equipmentCatalog || [],
  );
  const initialPersonalBalance =
    playerAssets &&
    typeof playerAssets.cashUsd === 'number' &&
    Number.isFinite(playerAssets.cashUsd) &&
    playerAssets.cashUsd > 0
      ? Number(playerAssets.cashUsd.toFixed(2))
      : 128400;

  const initialPrivateValuation = isFounded
    ? Math.max(Math.round(charterCapitalUsd * 1.45), 250_000)
    : 0;

  return {
    billboard,
    billboardDaily,
    lastDailyBillboardCycleKey: initDailyCycleKey,
    lastDailyBillboardCycleLabel: initDailyCycleLabel,
    dailyBillboardCycleCount: 1,
    melon,
    albums,
    marketAssets,
    holdings: [],
    personalBalanceUsd: initialPersonalBalance,
    companyBalanceUsd: isFounded ? charterCapitalUsd : 0,
    companyName,
    companyFounded: isFounded,
    companyIsPublicListed: false,
    ...(isFounded
      ? {
          companyFoundedAt: now,
          companyTicker: ticker,
          companyIndustry,
          companyCharterCapitalUsd: charterCapitalUsd,
          companyPrivateValuationUsd: initialPrivateValuation,
          companyFounderEquityPct: 100,
          companyFundingRounds: [],
          companyFoundedSource: hasStartingCompany
            ? 'starting_profile'
            : companyDetection.source || 'story',
        }
      : {}),
    bankCardLast4: cardDigits,
    transactions: starterTransactions,
    ventures: starterVentures,
    realEstate: seededRealEstate,
    garage: seededGarage,
    equipmentCatalog: seededEquipment,
    ...(seededRealEstate.length > 0 ||
    seededGarage.length > 0 ||
    seededEquipment.length > 0 ||
    (playerAssets && playerAssets.cashUsd > 0)
      ? { assetsSeededFromCharacterAt: now }
      : {}),
    lastChartRefreshAt: now,
    lastMarketRefreshAt: now,
    lastStorySyncTurnCount: (state.turns || []).length,
    lastChartSummary: 'Đồng bộ dữ liệu Billboard Hot 100, BXH Khu vực & nghệ sĩ trong save.',
    lastMarketSummary: isFounded
      ? `${companyName} đang vận hành dưới mô hình Công ty Tư nhân (Định giá nội bộ ${formatUsd(initialPrivateValuation)} · Chưa IPO). Sàn gồm cổ phiếu quốc tế & 30+ đồng Coin.`
      : 'Cập nhật cổ phiếu giải trí quốc tế & 30+ đồng Coin (công ty riêng vận hành tư nhân trước khi IPO).',
  };
}

export function ensureShowbizEconomyState(
  state: ArkState,
  phone: ShowbizPhoneState,
): ShowbizEconomyState {
  const existing = phone.economy;
  const region = resolveShowbizRegion(state, phone);
  const existingBillboard = Array.isArray(existing?.billboard) ? existing.billboard : [];
  const existingBillboardDaily = Array.isArray(existing?.billboardDaily)
    ? existing.billboardDaily
    : [];
  const existingMelon = Array.isArray(existing?.melon) ? existing.melon : [];
  const existingAlbums = Array.isArray(existing?.albums) ? existing.albums : [];
  const existingMarketAssets = Array.isArray(existing?.marketAssets)
    ? existing.marketAssets
    : [];
  const existingHoldings = Array.isArray(existing?.holdings) ? existing.holdings : [];
  const existingTransactions = Array.isArray(existing?.transactions)
    ? existing.transactions
    : [];
  const existingVentures = Array.isArray(existing?.ventures) ? existing.ventures : [];

  if (
    existing &&
    existingBillboard.length > 0 &&
    existingMelon.length > 0 &&
    existingMarketAssets.length > 0
  ) {
    const needsChartRestructure = (
      entries: ShowbizMusicChartEntry[],
    ): boolean =>
      entries.length < 100 ||
      !entries.some((e) => e?.id?.includes(`_${region}_`)) ||
      entries.some(
        (e) =>
          e &&
          !e.isStoryArtist &&
          isForeignCreatorForRegion(`${e.artist || ''} ${e.title || ''}`, region),
      );

    const startingCo = state.player?.startingCompany;
    const hasStartingCompany = Boolean(
      startingCo && startingCo.enabled && startingCo.name?.trim(),
    );
    const companyDetection = detectMainCompanyFoundedInStory(state, phone);
    const hasExistingBrandStock = existingMarketAssets.some(
      (a) => a.id === 'stk_story_company' || a.isStoryLinked,
    );
    const hasBrandHolding = existingHoldings.some(
      (h) => h.assetId === 'stk_story_company' && h.quantity > 0,
    );
    const isCompanyFounded = Boolean(
      existing.companyFounded === true ||
        hasStartingCompany ||
        companyDetection.founded ||
        hasBrandHolding,
    );
    // Chỉ mở niêm yết sàn chứng khoán khi người chơi đã chủ động IPO (hoặc save cũ đang nắm giữ cổ phiếu stk_story_company)
    const isPublicListed = Boolean(
      isCompanyFounded && (existing.companyIsPublicListed === true || hasBrandHolding),
    );

    const mcForSeeds = getShowbizMcProfile(state);
    const seedById = new Map(MARKET_ASSET_SEEDS.map((s) => [s.id, s]));
    const existingById = new Map<string, ShowbizMarketAsset>();
    let reconciledMarketAssets: ShowbizMarketAsset[] = existingMarketAssets.map((a) => {
      const matchedSeed = seedById.get(a.id);
      const enriched: ShowbizMarketAsset = {
        ...a,
        ...(matchedSeed?.cryptoSector && !a.cryptoSector
          ? { cryptoSector: matchedSeed.cryptoSector }
          : {}),
      };
      existingById.set(a.id, enriched);
      return enriched;
    });

    // Tự động bổ sung đầy đủ 30+ đồng Coin thực tế (AI/DePIN, Layer 1, DeFi/RWA, Meme) & cổ phiếu toàn cầu vào save cũ
    for (const s of MARKET_ASSET_SEEDS) {
      if (!existingById.has(s.id)) {
        const history = makeInitialHistory(
          s.basePriceUsd,
          `${s.id}_${mcForSeeds.realName}`,
          s.volatility,
        );
        const prevPriceUsd = history[history.length - 2] || s.basePriceUsd;
        const priceUsd = history[history.length - 1] || s.basePriceUsd;
        reconciledMarketAssets.push({
          id: s.id,
          symbol: s.symbol,
          name: s.name,
          kind: s.kind,
          sector: s.sector,
          ...(s.cryptoSector ? { cryptoSector: s.cryptoSector } : {}),
          priceUsd,
          prevPriceUsd,
          changePct: Number(
            (((priceUsd - prevPriceUsd) / Math.max(0.0000001, prevPriceUsd)) * 100).toFixed(2),
          ),
          history,
        });
      }
    }

    let resolvedCompanyName =
      existing.companyName ||
      (hasStartingCompany ? startingCo!.name.trim().slice(0, 80) : '') ||
      companyDetection.detectedCompanyName ||
      existing.companyName;
    let resolvedCompanyTicker =
      existing.companyTicker ||
      (hasStartingCompany && startingCo?.ticker
        ? startingCo.ticker.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5)
        : undefined);
    let resolvedInitialSharePrice = existing.companyInitialSharePriceUsd;
    let resolvedFoundedAt = existing.companyFoundedAt;
    let resolvedFoundedSource = existing.companyFoundedSource;
    const resolvedCompanyIndustry: ShowbizCompanyIndustry =
      existing.companyIndustry ||
      (hasStartingCompany && startingCo?.industry ? startingCo.industry : 'record_label');
    const resolvedCharterCapital =
      existing.companyCharterCapitalUsd ||
      (hasStartingCompany
        ? Math.max(10_000, Math.round(Number(startingCo?.charterCapitalUsd || 250_000)))
        : isCompanyFounded
          ? Math.max(85_000, Math.round(existing.companyBalanceUsd || 85_000))
          : 0);
    let resolvedCompanyCash = Number.isFinite(existing.companyBalanceUsd)
      ? existing.companyBalanceUsd
      : 0;
    if (
      hasStartingCompany &&
      !existing.companyFounded &&
      resolvedCompanyCash <= 0 &&
      resolvedCharterCapital > 0
    ) {
      resolvedCompanyCash = resolvedCharterCapital;
    }

    if (!isCompanyFounded || !isPublicListed) {
      // Chưa thành lập hoặc đang là Công ty Tư nhân (chưa IPO): tuyệt đối KHÔNG hiển thị cổ phiếu của Main trên sàn công khai
      if (hasExistingBrandStock) {
        reconciledMarketAssets = reconciledMarketAssets.filter(
          (a) => a.id !== 'stk_story_company' && !a.isStoryLinked,
        );
      }
      if (isCompanyFounded && !resolvedFoundedAt) {
        resolvedFoundedAt = Date.now();
        resolvedFoundedSource =
          resolvedFoundedSource ||
          (hasStartingCompany ? 'starting_profile' : companyDetection.source || 'story');
      }
      if (isCompanyFounded && !resolvedCompanyTicker) {
        resolvedCompanyTicker = makeCompanyTicker(resolvedCompanyName).ticker;
      }
    } else if (!hasExistingBrandStock) {
      // Đã đăng ký IPO công khai nhưng chưa có mã cổ phiếu trong danh sách
      resolvedCompanyName =
        companyDetection.detectedCompanyName || existing.companyName;
      resolvedInitialSharePrice =
        resolvedInitialSharePrice ||
        computeInitialBrandSharePriceUsd(state, phone, resolvedCompanyName);
      const brandAsset = buildMainCompanyBrandStockAsset(state, phone, {
        companyName: resolvedCompanyName,
        ticker: resolvedCompanyTicker,
        initialPriceUsd: resolvedInitialSharePrice,
      });
      resolvedCompanyTicker = brandAsset.symbol;
      resolvedFoundedAt = resolvedFoundedAt || Date.now();
      resolvedFoundedSource = resolvedFoundedSource || companyDetection.source || 'manual';
      reconciledMarketAssets = [brandAsset, ...reconciledMarketAssets];
    }

    const baseSanitized: ShowbizEconomyState = {
      ...existing,
      companyName: resolvedCompanyName,
      companyFounded: isCompanyFounded,
      companyIsPublicListed: isPublicListed,
      ...(resolvedFoundedAt ? { companyFoundedAt: resolvedFoundedAt } : {}),
      ...(resolvedCompanyTicker ? { companyTicker: resolvedCompanyTicker } : {}),
      ...(isCompanyFounded
        ? {
            companyIndustry: resolvedCompanyIndustry,
            companyCharterCapitalUsd: resolvedCharterCapital,
            companyFounderEquityPct:
              typeof existing.companyFounderEquityPct === 'number' &&
              Number.isFinite(existing.companyFounderEquityPct)
                ? existing.companyFounderEquityPct
                : 100,
            companyFundingRounds: Array.isArray(existing.companyFundingRounds)
              ? existing.companyFundingRounds
              : [],
          }
        : {}),
      ...(resolvedInitialSharePrice
        ? { companyInitialSharePriceUsd: resolvedInitialSharePrice }
        : {}),
      ...(resolvedFoundedSource
        ? { companyFoundedSource: resolvedFoundedSource }
        : {}),
      billboard: needsChartRestructure(existingBillboard)
        ? buildRegionMusicChartTop100('billboard', region)
        : existingBillboard,
      billboardDaily:
        existingBillboardDaily.length >= 80 &&
        existingBillboardDaily.some((e) => e?.id?.includes(`_${region}_`)) &&
        existingBillboardDaily.some((e) => typeof e.dailyStreams === 'number' && e.dailyStreams > 0)
          ? existingBillboardDaily
          : buildInitialChartBoard(
              'billboard_daily',
              state,
              phone,
              buildStoryChartCandidates(state, phone),
            ),
      melon: needsChartRestructure(existingMelon)
        ? buildRegionMusicChartTop100('melon', region)
        : existingMelon,
      albums:
        existingAlbums.length >= 60 &&
        existingAlbums.some((e) => e?.id?.includes(`_${region}_`))
          ? existingAlbums
          : buildInitialChartBoard(
              'albums',
              state,
              phone,
              buildStoryChartCandidates(state, phone),
            ),
      marketAssets: reconciledMarketAssets,
      holdings: existingHoldings,
      transactions: existingTransactions,
      ventures: existingVentures,
      personalBalanceUsd: Number.isFinite(existing.personalBalanceUsd)
        ? existing.personalBalanceUsd
        : 50_000,
      companyBalanceUsd: resolvedCompanyCash,
      realEstate: Array.isArray(existing.realEstate) ? existing.realEstate : [],
      garage: Array.isArray(existing.garage) ? existing.garage : [],
      equipmentCatalog: Array.isArray(existing.equipmentCatalog)
        ? existing.equipmentCatalog
        : [],
    };

    const sanitizedExisting: ShowbizEconomyState = isCompanyFounded
      ? {
          ...baseSanitized,
          companyPrivateValuationUsd: computePrivateCompanyValuation(
            state,
            phone,
            baseSanitized,
          ),
        }
      : baseSanitized;

    if (
      state.player?.assets &&
      !sanitizedExisting.assetsSeededFromCharacterAt &&
      ((state.player.assets.realEstate?.length || 0) > 0 ||
        (state.player.assets.garage?.length || 0) > 0 ||
        (state.player.assets.equipmentCatalog?.length || 0) > 0 ||
        state.player.assets.cashUsd > 0)
    ) {
      return syncCharacterAssetsIntoEconomy(sanitizedExisting, state.player.assets, {
        syncCash: true,
      });
    }
    return sanitizedExisting;
  }
  const fresh = createInitialShowbizEconomyState(state, phone);
  if (!existing) return fresh;
  return {
    ...fresh,
    ...existing,
    billboard: existingBillboard.length > 0 ? existingBillboard : fresh.billboard,
    billboardDaily:
      existingBillboardDaily.length > 0
        ? existingBillboardDaily
        : fresh.billboardDaily,
    melon: existingMelon.length > 0 ? existingMelon : fresh.melon,
    albums: existingAlbums.length > 0 ? existingAlbums : fresh.albums,
    marketAssets:
      existingMarketAssets.length > 0 ? existingMarketAssets : fresh.marketAssets,
    holdings: existingHoldings,
    transactions:
      existingTransactions.length > 0 ? existingTransactions : fresh.transactions,
    ventures: existingVentures.length > 0 ? existingVentures : fresh.ventures,
    personalBalanceUsd: Number.isFinite(existing.personalBalanceUsd)
      ? existing.personalBalanceUsd
      : fresh.personalBalanceUsd,
    companyBalanceUsd: Number.isFinite(existing.companyBalanceUsd)
      ? existing.companyBalanceUsd
      : fresh.companyBalanceUsd,
    realEstate:
      Array.isArray(existing.realEstate) && existing.realEstate.length > 0
        ? existing.realEstate
        : fresh.realEstate || [],
    garage:
      Array.isArray(existing.garage) && existing.garage.length > 0
        ? existing.garage
        : fresh.garage || [],
    equipmentCatalog:
      Array.isArray(existing.equipmentCatalog) && existing.equipmentCatalog.length > 0
        ? existing.equipmentCatalog
        : fresh.equipmentCatalog || [],
  };
}

// ============================================================================
// REALISTIC REAL ESTATE, GARAGE & PERSONAL ASSETS CATALOG + OPERATIONS
// ============================================================================

export const SHOWBIZ_REAL_ESTATE_REGION_LABELS: Record<
  NonNullable<PersonalRealEstateItem['regionTag']>,
  string
> = {
  us_la: 'Los Angeles (Mỹ)',
  korea: 'Hàn Quốc (Seoul)',
  japan: 'Nhật Bản (Tokyo)',
  china: 'Trung Quốc & HK',
  europe: 'Châu Âu (Paris/London)',
  other: 'Tiêu chuẩn / Khác',
};

export interface ShowbizRealEstateCatalogItem {
  id: string;
  name: string;
  propertyType: PersonalRealEstateItem['propertyType'];
  location: string;
  country: string;
  city: string;
  regionTag: NonNullable<PersonalRealEstateItem['regionTag']>;
  marketPriceUsd: number;
  monthlyIncomeUsd: number;
  highlights: string[];
  note: string;
}

export interface ShowbizGarageCatalogItem {
  id: string;
  name: string;
  brand: string;
  vehicleType: PersonalGarageVehicle['vehicleType'];
  marketPriceUsd: number;
  color: string;
  note: string;
}

export const SHOWBIZ_REAL_ESTATE_MARKET: ReadonlyArray<ShowbizRealEstateCatalogItem> = [
  // ==================== LOS ANGELES ULTRA-LUXURY ($15M – $65M+) ====================
  {
    id: 're_la_holmby_hills_manor',
    name: 'The Mapleton Manor — Dinh thự Holmby Hills',
    propertyType: 'villa',
    location: 'Holmby Hills, Los Angeles, USA',
    country: 'Mỹ',
    city: 'Los Angeles',
    regionTag: 'us_la',
    marketPriceUsd: 65_000_000,
    monthlyIncomeUsd: 185_000,
    highlights: ['Khuôn viên 2.4 mẫu Anh', 'Rạp chiếu phim riêng & Hầm rượu', 'Garage 14 siêu xe', 'An ninh 24/7'],
    note: 'Tọa lạc tại "Tam giác Vàng" Holmby Hills danh giá bậc nhất Los Angeles — hàng xóm tỷ phú công nghệ & siêu sao Hollywood.',
  },
  {
    id: 're_la_bel_air_stone_canyon',
    name: 'Stone Canyon Glass Mega-Estate',
    propertyType: 'villa',
    location: 'Bel Air, Los Angeles, USA',
    country: 'Mỹ',
    city: 'Los Angeles',
    regionTag: 'us_la',
    marketPriceUsd: 48_000_000,
    monthlyIncomeUsd: 140_000,
    highlights: ['Tầm nhìn 270° toàn cảnh LA', 'Phòng thu cách âm Dolby Atmos', 'Hồ bơi vô cực 35m'],
    note: 'Siêu biệt thự kính hiện đại giữa đồi Bel Air kín đáo, thiết kế riêng cho chủ nhân tổ chức tiệc kín giới giải trí.',
  },
  {
    id: 're_la_hidden_hills_compound',
    name: 'Hidden Hills Private Compound',
    propertyType: 'villa',
    location: 'Hidden Hills, Los Angeles, USA',
    country: 'Mỹ',
    city: 'Los Angeles',
    regionTag: 'us_la',
    marketPriceUsd: 38_500_000,
    monthlyIncomeUsd: 112_000,
    highlights: ['Cổng bảo vệ 2 lớp chống paparazzi', 'Biệt thự khách riêng & Sân bóng rổ', 'Hàng xóm giới Kardashian/Drake'],
    note: 'Khu dân cư khép kín nổi tiếng nhất giới nghệ sĩ hạng A & nhà Kardashian-Jenner tại Los Angeles, bảo mật tuyệt đối.',
  },
  {
    id: 're_la_malibu_carbon_beach',
    name: 'Carbon Beach Oceanfront Modern Villa',
    propertyType: 'villa',
    location: 'Malibu, Los Angeles, USA',
    country: 'Mỹ',
    city: 'Los Angeles',
    regionTag: 'us_la',
    marketPriceUsd: 34_000_000,
    monthlyIncomeUsd: 98_000,
    highlights: ['Bãi biển riêng "Billionaire’s Beach"', 'Sân thượng ngắm hoàng hôn Thái Bình Dương', 'Cách Nobu Malibu 5 phút'],
    note: 'Biệt thự sát biển Malibu siêu hiếm trên dải Carbon Beach, điểm nghỉ dưỡng & tiếp khách hạng sang cuối tuần.',
  },
  {
    id: 're_la_beverly_hills_trousdale',
    name: 'Trousdale Estates Architectural Villa',
    propertyType: 'villa',
    location: 'Beverly Hills, Los Angeles, USA',
    country: 'Mỹ',
    city: 'Los Angeles',
    regionTag: 'us_la',
    marketPriceUsd: 28_500_000,
    monthlyIncomeUsd: 82_000,
    highlights: ['Kiến trúc tối giản đá cẩm thạch', 'Spa & Phòng gym chuẩn vận động viên', 'Cách Rodeo Drive 7 phút'],
    note: 'Dinh thự biểu tượng tại Trousdale Estates (Beverly Hills), nơi giới siêu sao và CEO nhãn đĩa thường tụ hội.',
  },
  {
    id: 're_la_hollywood_hills_bird_streets',
    name: 'Bird Streets Skyline Glass Villa',
    propertyType: 'villa',
    location: 'Hollywood Hills (Bird Streets), Los Angeles, USA',
    country: 'Mỹ',
    city: 'Los Angeles',
    regionTag: 'us_la',
    marketPriceUsd: 16_800_000,
    monthlyIncomeUsd: 54_000,
    highlights: ['View Sunset Strip lấp lánh về đêm', 'Phòng thu vocal mini', 'Hồ bơi tràn viền'],
    note: 'Biệt thự trên tuyến phố Bird Streets đắt giá nhìn thẳng xuống Sunset Strip, cực tiện đi phòng thu & tiệc đêm Tây Hollywood.',
  },

  // ==================== HÀN QUỐC (SEOUL) ====================
  {
    id: 're_kr_ph129_cheongdam',
    name: 'PH129 The Penthouse Cheongdam',
    propertyType: 'penthouse',
    location: 'Cheongdam-dong, Gangnam, Seoul, Hàn Quốc',
    country: 'Hàn Quốc',
    city: 'Seoul',
    regionTag: 'korea',
    marketPriceUsd: 16_200_000,
    monthlyIncomeUsd: 46_000,
    highlights: ['Duplex view sông Hàn trực diện', 'Thang máy riêng từng căn', 'Khu phố giải trí & luxury hàng đầu Gangnam'],
    note: 'Một trong những tòa penthouse đắt đỏ và kín tiếng nhất Hàn Quốc, rất thuận tiện khi Wavy có lịch trình K-Pop & thời trang tại Seoul.',
  },
  {
    id: 're_kr_nine_one_hannam',
    name: 'Nine One Hannam Private Residence',
    propertyType: 'penthouse',
    location: 'Hannam-dong, Yongsan, Seoul, Hàn Quốc',
    country: 'Hàn Quốc',
    city: 'Seoul',
    regionTag: 'korea',
    marketPriceUsd: 14_500_000,
    monthlyIncomeUsd: 41_000,
    highlights: ['Cộng đồng siêu sao K-Pop & tài phiệt', 'Hệ thống an ninh chống ống kính Dispatch', 'Sân vườn riêng & hầm xe VIP'],
    note: 'Khu căn hộ biệt lập danh giá bậc nhất Hannam-dong, nơi cư trú ưa thích của nhiều idol hạng A & producer hàng đầu Hàn Quốc.',
  },
  {
    id: 're_kr_hannam_the_hill',
    name: 'Hannam The Hill Luxury Villa Suite',
    propertyType: 'villa',
    location: 'Hannam-dong, Yongsan, Seoul, Hàn Quốc',
    country: 'Hàn Quốc',
    city: 'Seoul',
    regionTag: 'korea',
    marketPriceUsd: 9_800_000,
    monthlyIncomeUsd: 29_500,
    highlights: ['Tựa núi Namsan, hướng sông Hàn', 'Câu lạc bộ cư dân & phòng trưng bày nghệ thuật', 'Cách trụ sở HYBE & THEBLACKLABEL 10 phút'],
    note: 'Tổ hợp biệt thự thấp tầng siêu riêng tư tại Hannam-dong, lý tưởng cho lưu trú dài ngày và tiếp đối tác giải trí Hàn Quốc.',
  },
  {
    id: 're_kr_seongsu_creative_hq',
    name: 'Seongsu-dong Creative Studio & Flagship',
    propertyType: 'studio_building',
    location: 'Seongsu-dong, Seoul, Hàn Quốc',
    country: 'Hàn Quốc',
    city: 'Seoul',
    regionTag: 'korea',
    marketPriceUsd: 6_400_000,
    monthlyIncomeUsd: 31_000,
    highlights: ['Phố thời trang trẻ hot nhất Seoul', 'Tầng 1 showroom BST, tầng trên phòng thu', 'Dòng tiền cho thuê ổn định'],
    note: 'Tòa nhà 4 tầng tại "Brooklyn của Seoul", có thể vừa làm không gian pop-up thời trang vừa làm phòng thu riêng khi sang Hàn.',
  },

  // ==================== NHẬT BẢN (TOKYO) ====================
  {
    id: 're_jp_minato_azabu_penthouse',
    name: 'Minato Azabu-Juban Sky Penthouse',
    propertyType: 'penthouse',
    location: 'Minato-ku (Azabu-Juban), Tokyo, Nhật Bản',
    country: 'Nhật Bản',
    city: 'Tokyo',
    regionTag: 'japan',
    marketPriceUsd: 11_200_000,
    monthlyIncomeUsd: 33_000,
    highlights: ['View tháp Tokyo Tower ban đêm', 'Phòng trà Nhật & Lounge tiếp khách', 'An ninh chuẩn ngoại giao đoàn'],
    note: 'Penthouse siêu sang tại quận Minato danh giá nhất Tokyo, lựa chọn lưu trú kín đáo cho các chuyến diễn Dome Tour & fashion show.',
  },
  {
    id: 're_jp_shibuya_daikanyama_villa',
    name: 'Daikanyama Designer Private Villa',
    propertyType: 'villa',
    location: 'Shibuya / Daikanyama, Tokyo, Nhật Bản',
    country: 'Nhật Bản',
    city: 'Tokyo',
    regionTag: 'japan',
    marketPriceUsd: 8_900_000,
    monthlyIncomeUsd: 25_000,
    highlights: ['Kiến trúc bê tông trần & gỗ tuyết tùng', 'Garage hầm kín', 'Sát khu boutique streetwear Shibuya'],
    note: 'Biệt thự kiến trúc sư thiết kế riêng giữa Daikanyama thanh lịch, cực hợp gu nghệ sĩ & nhà thiết kế thời trang.',
  },
  {
    id: 're_jp_roppongi_hills_vip',
    name: 'Roppongi Hills Residence VIP Suite',
    propertyType: 'apartment',
    location: 'Roppongi, Minato-ku, Tokyo, Nhật Bản',
    country: 'Nhật Bản',
    city: 'Tokyo',
    regionTag: 'japan',
    marketPriceUsd: 7_800_000,
    monthlyIncomeUsd: 24_000,
    highlights: ['Dịch vụ concierge 5 sao 24/7', 'Kết nối trực tiếp khu nghệ thuật Mori', 'Phòng nghe nhạc cách âm'],
    note: 'Căn hộ hạng sang giữa lòng Roppongi sôi động, điểm dừng chân hoàn hảo cho lịch trình làm việc tại Nhật Bản.',
  },

  // ==================== TRUNG QUỐC & HỒNG KÔNG ====================
  {
    id: 're_cn_hk_victoria_peak',
    name: 'Victoria Peak Heritage Estate',
    propertyType: 'villa',
    location: 'The Peak, Hồng Kông, Trung Quốc',
    country: 'Trung Quốc (Hồng Kông)',
    city: 'Hồng Kông',
    regionTag: 'china',
    marketPriceUsd: 42_000_000,
    monthlyIncomeUsd: 122_000,
    highlights: ['Đỉnh đồi siêu giàu The Peak', 'Toàn cảnh cảng Victoria', 'Bảo vệ tuyệt đối & hồ bơi riêng'],
    note: 'Biệt thự biểu tượng quyền lực châu Á trên đỉnh Victoria Peak, nơi giới tài phiệt & siêu sao điện ảnh Hồng Kông sở hữu.',
  },
  {
    id: 're_cn_shanghai_tomson_riviera',
    name: 'Tomson Riviera Bund Penthouse',
    propertyType: 'penthouse',
    location: 'Lục Gia Chủy (Bến Thượng Hải), Thượng Hải, Trung Quốc',
    country: 'Trung Quốc',
    city: 'Thượng Hải',
    regionTag: 'china',
    marketPriceUsd: 19_500_000,
    monthlyIncomeUsd: 58_000,
    highlights: ['Mặt tiền sông Hoàng Phố nhìn sang Bến Thượng Hải', 'Biểu tượng bất động sản xa xỉ số 1 Thượng Hải', 'Sảnh thang máy riêng'],
    note: 'Căn penthouse huyền thoại tại Tomson Riviera, nâng tầm vị thế lập tức mỗi khi Wavy sang Thượng Hải tham dự tuần lễ thời trang hay ký hợp đồng châu Á.',
  },
  {
    id: 're_cn_beijing_chaoyang_mansion',
    name: 'Chaoyang Park Courtyard Mansion',
    propertyType: 'villa',
    location: 'Quận Triều Dương, Bắc Kinh, Trung Quốc',
    country: 'Trung Quốc',
    city: 'Bắc Kinh',
    regionTag: 'china',
    marketPriceUsd: 13_400_000,
    monthlyIncomeUsd: 38_000,
    highlights: ['Kiến trúc tân cổ điển Á Đông', 'Vườn riêng khép kín & phòng trà tiếp khách', 'Gần khu truyền thông & đại sứ quán'],
    note: 'Biệt thự sang trọng cạnh công viên Triều Dương Bắc Kinh, kín đáo cho các cuộc gặp gỡ đối tác giải trí và thương hiệu lớn.',
  },

  // ==================== CHÂU ÂU (PARIS / LONDON) ====================
  {
    id: 're_eu_london_mayfair_townhouse',
    name: 'Mayfair Heritage Townhouse',
    propertyType: 'villa',
    location: 'Mayfair, London, Anh',
    country: 'Anh',
    city: 'London',
    regionTag: 'europe',
    marketPriceUsd: 22_000_000,
    monthlyIncomeUsd: 64_000,
    highlights: ['Kiến trúc Georgian 5 tầng cổ điển', 'Sân vườn bí mật & phòng thu tầng hầm', 'Cách Bond Street 3 phút'],
    note: 'Dinh thự phố siêu hiếm tại trung tâm Mayfair London, cực tiện cho lịch trình biểu diễn châu Âu & thu âm cùng dàn producer Anh.',
  },
  {
    id: 're_eu_paris_golden_triangle',
    name: 'Paris Golden Triangle Haussmann Residence',
    propertyType: 'penthouse',
    location: 'Quận 8 (Avenue Montaigne), Paris, Pháp',
    country: 'Pháp',
    city: 'Paris',
    regionTag: 'europe',
    marketPriceUsd: 15_600_000,
    monthlyIncomeUsd: 45_000,
    highlights: ['Ban công nhìn thấy Tháp Eiffel', 'Sát đại bản doanh Dior, Chanel, Louis Vuitton', 'Nội thất Haussmann mạ vàng'],
    note: 'Tư dinh ngay trái tim kinh đô thời trang Paris — điểm lưu trú & tổ chức after-party đẳng cấp mỗi mùa Paris Fashion Week.',
  },

  // ==================== PHÂN KHÚC KHỞI ĐẦU & KINH DOANH ($420K – $4.6M) ====================
  {
    id: 're_mkt_apt_gangnam',
    name: 'Căn hộ High-End Studio Loft',
    propertyType: 'apartment',
    location: 'Khu trung tâm / Riverside',
    country: 'Nội địa',
    city: 'Trung tâm',
    regionTag: 'other',
    marketPriceUsd: 420_000,
    monthlyIncomeUsd: 2_800,
    highlights: ['Cách âm tốt', 'Gần khu giải trí & phòng thu'],
    note: 'Căn hộ riêng cách âm tốt, gần khu giải trí & phòng thu.',
  },
  {
    id: 're_mkt_studio_building',
    name: 'Tòa nhà Phòng thu & Creative Hub',
    propertyType: 'studio_building',
    location: 'Quận nghệ thuật / Downtown',
    country: 'Nội địa',
    city: 'Downtown',
    regionTag: 'other',
    marketPriceUsd: 1_250_000,
    monthlyIncomeUsd: 9_500,
    highlights: ['Phòng thu chuẩn Dolby Atmos', 'Tầng trệt cho thuê lounge'],
    note: 'Tầng trệt cho thuê lounge, tầng trên phòng thu chuẩn Dolby Atmos.',
  },
  {
    id: 're_mkt_penthouse_sky',
    name: 'Skyline Penthouse 360°',
    propertyType: 'penthouse',
    location: 'Tòa tháp trung tâm thành phố',
    country: 'Nội địa',
    city: 'Trung tâm',
    regionTag: 'other',
    marketPriceUsd: 2_850_000,
    monthlyIncomeUsd: 14_000,
    highlights: ['Thang máy riêng', 'Hầm xe VIP & bảo mật cao'],
    note: 'Thang máy riêng, hầm xe VIP, bảo mật tuyệt đối cho nghệ sĩ hạng A.',
  },
  {
    id: 're_mkt_commercial_flagship',
    name: 'Mặt bằng Flagship Lounge & Boutique',
    propertyType: 'commercial',
    location: 'Đại lộ Thời trang trung tâm',
    country: 'Nội địa',
    city: 'Trung tâm',
    regionTag: 'other',
    marketPriceUsd: 3_400_000,
    monthlyIncomeUsd: 24_500,
    highlights: ['Mặt tiền đại lộ thời trang', 'Dòng tiền cho thuê cao'],
    note: 'Dòng tiền cho thuê mặt bằng thương hiệu thời trang cao cấp.',
  },
  {
    id: 're_mkt_villa_hill',
    name: 'Biệt thự đồi riêng tư & Hồ bơi vô cực',
    propertyType: 'villa',
    location: 'Khu biệt lập ngoại ô',
    country: 'Nội địa',
    city: 'Ngoại ô',
    regionTag: 'other',
    marketPriceUsd: 4_600_000,
    monthlyIncomeUsd: 21_000,
    highlights: ['Khuôn viên kín đáo', 'Phòng nghe nhạc & garage 4 xe'],
    note: 'Khuôn viên kín đáo tránh paparazzi, có phòng nghe nhạc & garage 4 xe.',
  },
];

export const SHOWBIZ_GARAGE_MARKET: ReadonlyArray<ShowbizGarageCatalogItem> = [
  {
    id: 'car_mkt_sclass',
    name: 'Mercedes-Maybach S580',
    brand: 'Mercedes-Maybach',
    vehicleType: 'luxury_sedan',
    marketPriceUsd: 215_000,
    color: 'Obsidian Black',
    note: 'Khoang sau hạng thương gia, kính tối màu riêng tư đi lịch trình.',
  },
  {
    id: 'car_mkt_g63',
    name: 'Mercedes-AMG G 63',
    brand: 'Mercedes-AMG',
    vehicleType: 'suv',
    marketPriceUsd: 245_000,
    color: 'Matte Graphite',
    note: 'SUV hạng sang được giới nghệ sĩ & producer ưa chuộng.',
  },
  {
    id: 'car_mkt_911gt3',
    name: 'Porsche 911 Carrera GTS',
    brand: 'Porsche',
    vehicleType: 'sports',
    marketPriceUsd: 185_000,
    color: 'Chalk Grey',
    note: 'Thể thao gọn gàng, chạy phố đêm hoặc đường ven biển cực êm.',
  },
  {
    id: 'car_mkt_urus',
    name: 'Lamborghini Urus Performante',
    brand: 'Lamborghini',
    vehicleType: 'suv',
    marketPriceUsd: 320_000,
    color: 'Nero Noctis',
    note: 'Siêu SUV 666 mã lực, đi sự kiện thảm đỏ nổi bật.',
  },
  {
    id: 'car_mkt_ferrari_roma',
    name: 'Ferrari Roma Spider',
    brand: 'Ferrari',
    vehicleType: 'supercar',
    marketPriceUsd: 310_000,
    color: 'Rosso Imola',
    note: 'Grand Tourer thanh lịch chuẩn phong cách điện ảnh.',
  },
  {
    id: 'car_mkt_rolls_spectre',
    name: 'Rolls-Royce Spectre',
    brand: 'Rolls-Royce',
    vehicleType: 'luxury_coupe',
    marketPriceUsd: 490_000,
    color: 'Midnight Sapphire',
    note: 'Coupe điện siêu sang yên tĩnh tuyệt đối, trần sao Starlight.',
  },
  {
    id: 'car_mkt_bentley_gt_speed',
    name: 'Bentley Continental GT Speed',
    brand: 'Bentley',
    vehicleType: 'luxury_coupe',
    marketPriceUsd: 315_000,
    color: 'Beluga Black',
    note: 'Coupe hạng sang Grand Tourer thủ công Anh Quốc, nội thất da khâu tay tinh tế.',
  },
];

export function syncCharacterAssetsIntoEconomy(
  economy: ShowbizEconomyState,
  assets?: CharacterPersonalAssets | null,
  options?: { syncCash?: boolean; replaceLists?: boolean },
): ShowbizEconomyState {
  if (!assets) return economy;
  const now = Date.now();
  const incomingRE = normalizeRealEstateList(assets.realEstate || []);
  const incomingGarage = normalizeGarageList(assets.garage || []);
  const incomingEq = normalizeEquipmentCatalogList(assets.equipmentCatalog || []);

  const mergeByName = <T extends { name: string }>(
    current: T[],
    incoming: T[],
    replace?: boolean,
  ): T[] => {
    if (replace) return incoming;
    const seen = new Set(current.map((item) => item.name.trim().toLowerCase()));
    const merged = [...current];
    for (const item of incoming) {
      const key = item.name.trim().toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
    }
    return merged;
  };

  const nextRealEstate = mergeByName(
    economy.realEstate || [],
    incomingRE,
    options?.replaceLists,
  );
  const nextGarage = mergeByName(
    economy.garage || [],
    incomingGarage,
    options?.replaceLists,
  );
  const nextEquipment = mergeByName(
    economy.equipmentCatalog || [],
    incomingEq,
    options?.replaceLists,
  );

  const shouldSyncCash =
    Boolean(options?.syncCash) &&
    typeof assets.cashUsd === 'number' &&
    Number.isFinite(assets.cashUsd) &&
    assets.cashUsd > 0;

  return {
    ...economy,
    ...(shouldSyncCash
      ? { personalBalanceUsd: Number(assets.cashUsd.toFixed(2)) }
      : {}),
    realEstate: nextRealEstate,
    garage: nextGarage,
    equipmentCatalog: nextEquipment,
    assetsSeededFromCharacterAt: now,
  };
}

export function buyShowbizRealEstate(
  economy: ShowbizEconomyState,
  item: {
    name: string;
    propertyType: PersonalRealEstateItem['propertyType'];
    location: string;
    country?: string;
    city?: string;
    regionTag?: PersonalRealEstateItem['regionTag'];
    priceUsd: number;
    monthlyIncomeUsd?: number;
    note?: string;
    lawyerDelegated?: boolean;
    lawyerNote?: string;
  },
  account: ShowbizBankAccountMode = 'personal',
): { ok: boolean; error?: string; nextEconomy?: ShowbizEconomyState; property?: PersonalRealEstateItem } {
  const price = Math.max(0, Number(item.priceUsd) || 0);
  if (!item.name.trim() || price <= 0) {
    return { ok: false, error: 'Tên BĐS và giá mua phải hợp lệ.' };
  }
  const balance =
    account === 'personal'
      ? economy.personalBalanceUsd
      : economy.companyBalanceUsd;
  if (balance < price) {
    return {
      ok: false,
      error: `Số dư ${account === 'personal' ? 'cá nhân' : 'công ty'} không đủ (${formatUsd(balance)} < ${formatUsd(price)}).`,
    };
  }
  const now = Date.now();
  const lawyerTag = item.lawyerDelegated
    ? item.lawyerNote?.trim() ||
      'Ủy quyền luật sư đại diện thẩm định pháp lý, ký quỹ kín & hoàn tất sang tên'
    : undefined;
  const property: PersonalRealEstateItem = {
    id: `re_${now}_${Math.random().toString(36).slice(2, 6)}`,
    name: item.name.trim().slice(0, 96),
    propertyType: item.propertyType,
    location: item.location.trim().slice(0, 96) || 'Trung tâm thành phố',
    ...(item.country?.trim() ? { country: item.country.trim().slice(0, 48) } : {}),
    ...(item.city?.trim() ? { city: item.city.trim().slice(0, 48) } : {}),
    ...(item.regionTag ? { regionTag: item.regionTag } : {}),
    estimatedValueUsd: Number(price.toFixed(2)),
    purchasePriceUsd: Number(price.toFixed(2)),
    ...(item.monthlyIncomeUsd && item.monthlyIncomeUsd > 0
      ? { monthlyIncomeUsd: Number(item.monthlyIncomeUsd.toFixed(2)) }
      : {}),
    ...(item.note?.trim() ? { note: item.note.trim().slice(0, 220) } : {}),
    ...(item.lawyerDelegated ? { lawyerDelegated: true } : {}),
    ...(lawyerTag ? { lawyerNote: lawyerTag.slice(0, 220) } : {}),
    acquiredAt: now,
  };
  const tx: ShowbizBankTransaction = {
    id: `sb_tx_re_buy_${now}`,
    account,
    type: 'business_invest',
    title: item.lawyerDelegated
      ? `Ủy quyền luật sư mua BĐS: ${property.name}`
      : `Mua BĐS: ${property.name}`,
    amountUsd: -Number(price.toFixed(2)),
    note: `${property.location}${property.country ? ` (${property.country})` : ''}${lawyerTag ? ' · Giao dịch qua luật sư bảo mật' : ''}${property.monthlyIncomeUsd ? ` · Thuê ~${formatUsd(property.monthlyIncomeUsd)}/tháng` : ''}`,
    createdAt: now,
  };
  return {
    ok: true,
    property,
    nextEconomy: {
      ...economy,
      personalBalanceUsd:
        account === 'personal'
          ? Math.max(0, Number((economy.personalBalanceUsd - price).toFixed(2)))
          : economy.personalBalanceUsd,
      companyBalanceUsd:
        account === 'company'
          ? Math.max(0, Number((economy.companyBalanceUsd - price).toFixed(2)))
          : economy.companyBalanceUsd,
      realEstate: [property, ...(economy.realEstate || [])],
      transactions: [tx, ...economy.transactions].slice(0, 120),
    },
  };
}

export function sellShowbizRealEstate(
  economy: ShowbizEconomyState,
  propertyId: string,
  account: ShowbizBankAccountMode = 'personal',
): { ok: boolean; error?: string; nextEconomy?: ShowbizEconomyState; proceedsUsd?: number } {
  const list = economy.realEstate || [];
  const target = list.find((p) => p.id === propertyId);
  if (!target) return { ok: false, error: 'Không tìm thấy BĐS cần bán.' };
  const now = Date.now();
  const proceeds = Math.max(0, Number(target.estimatedValueUsd.toFixed(2)));
  const tx: ShowbizBankTransaction = {
    id: `sb_tx_re_sell_${now}`,
    account,
    type: 'income',
    title: `Bán BĐS: ${target.name}`,
    amountUsd: proceeds,
    note: `Thu hồi vốn thị trường · ${target.location}`,
    createdAt: now,
  };
  return {
    ok: true,
    proceedsUsd: proceeds,
    nextEconomy: {
      ...economy,
      personalBalanceUsd:
        account === 'personal'
          ? Number((economy.personalBalanceUsd + proceeds).toFixed(2))
          : economy.personalBalanceUsd,
      companyBalanceUsd:
        account === 'company'
          ? Number((economy.companyBalanceUsd + proceeds).toFixed(2))
          : economy.companyBalanceUsd,
      realEstate: list.filter((p) => p.id !== propertyId),
      transactions: [tx, ...economy.transactions].slice(0, 120),
    },
  };
}

export function buyShowbizGarageVehicle(
  economy: ShowbizEconomyState,
  item: {
    name: string;
    brand: string;
    vehicleType: PersonalGarageVehicle['vehicleType'];
    priceUsd: number;
    color?: string;
    plateNumber?: string;
    note?: string;
  },
  account: ShowbizBankAccountMode = 'personal',
): { ok: boolean; error?: string; nextEconomy?: ShowbizEconomyState; vehicle?: PersonalGarageVehicle } {
  const price = Math.max(0, Number(item.priceUsd) || 0);
  if (!item.name.trim() || price <= 0) {
    return { ok: false, error: 'Tên xe và giá mua phải hợp lệ.' };
  }
  const balance =
    account === 'personal'
      ? economy.personalBalanceUsd
      : economy.companyBalanceUsd;
  if (balance < price) {
    return {
      ok: false,
      error: `Số dư ${account === 'personal' ? 'cá nhân' : 'công ty'} không đủ (${formatUsd(balance)} < ${formatUsd(price)}).`,
    };
  }
  const now = Date.now();
  const vehicle: PersonalGarageVehicle = {
    id: `veh_${now}_${Math.random().toString(36).slice(2, 6)}`,
    name: item.name.trim().slice(0, 96),
    brand: item.brand.trim().slice(0, 48) || item.name.trim().split(/\s+/)[0] || 'Custom',
    vehicleType: item.vehicleType,
    estimatedValueUsd: Number(price.toFixed(2)),
    purchasePriceUsd: Number(price.toFixed(2)),
    ...(item.color?.trim() ? { color: item.color.trim().slice(0, 40) } : {}),
    ...(item.plateNumber?.trim()
      ? { plateNumber: item.plateNumber.trim().slice(0, 24) }
      : {}),
    ...(item.note?.trim() ? { note: item.note.trim().slice(0, 220) } : {}),
    acquiredAt: now,
  };
  const tx: ShowbizBankTransaction = {
    id: `sb_tx_veh_buy_${now}`,
    account,
    type: 'expense',
    title: `Mua xe Garage: ${vehicle.name}`,
    amountUsd: -Number(price.toFixed(2)),
    note: `${vehicle.brand}${vehicle.color ? ` · ${vehicle.color}` : ''}`,
    createdAt: now,
  };
  return {
    ok: true,
    vehicle,
    nextEconomy: {
      ...economy,
      personalBalanceUsd:
        account === 'personal'
          ? Math.max(0, Number((economy.personalBalanceUsd - price).toFixed(2)))
          : economy.personalBalanceUsd,
      companyBalanceUsd:
        account === 'company'
          ? Math.max(0, Number((economy.companyBalanceUsd - price).toFixed(2)))
          : economy.companyBalanceUsd,
      garage: [vehicle, ...(economy.garage || [])],
      transactions: [tx, ...economy.transactions].slice(0, 120),
    },
  };
}

export function sellShowbizGarageVehicle(
  economy: ShowbizEconomyState,
  vehicleId: string,
  account: ShowbizBankAccountMode = 'personal',
): { ok: boolean; error?: string; nextEconomy?: ShowbizEconomyState; proceedsUsd?: number } {
  const list = economy.garage || [];
  const target = list.find((v) => v.id === vehicleId);
  if (!target) return { ok: false, error: 'Không tìm thấy xe cần bán.' };
  const now = Date.now();
  // Realistic resale value (~88% of current valuation)
  const proceeds = Math.max(0, Number((target.estimatedValueUsd * 0.88).toFixed(2)));
  const tx: ShowbizBankTransaction = {
    id: `sb_tx_veh_sell_${now}`,
    account,
    type: 'income',
    title: `Bán xe Garage: ${target.name}`,
    amountUsd: proceeds,
    note: `Giá sang nhượng thị trường (~88%) · ${target.brand}`,
    createdAt: now,
  };
  return {
    ok: true,
    proceedsUsd: proceeds,
    nextEconomy: {
      ...economy,
      personalBalanceUsd:
        account === 'personal'
          ? Number((economy.personalBalanceUsd + proceeds).toFixed(2))
          : economy.personalBalanceUsd,
      companyBalanceUsd:
        account === 'company'
          ? Number((economy.companyBalanceUsd + proceeds).toFixed(2))
          : economy.companyBalanceUsd,
      garage: list.filter((v) => v.id !== vehicleId),
      transactions: [tx, ...economy.transactions].slice(0, 120),
    },
  };
}

export interface ShowbizStudioEquipmentMarketOffer {
  id: string;
  name: string;
  category: PersonalStudioEquipmentItem['category'];
  slotType: PersonalStudioEquipmentSlotType;
  marketPriceUsd: number;
  audioQualityBonus: number;
  mixBonus: number;
  masterBonus: number;
  arrangementBonus: number;
  note: string;
}

export const SHOWBIZ_STUDIO_EQUIPMENT_MARKET: ShowbizStudioEquipmentMarketOffer[] = [
  {
    id: 'eq_mkt_shure_sm7b',
    name: 'Micro Dynamic Shure SM7B + Cloudlifter CL-1',
    category: 'equipment',
    slotType: 'mic',
    marketPriceUsd: 1_200,
    audioQualityBonus: 5,
    mixBonus: 3,
    masterBonus: 1,
    arrangementBonus: 1,
    note: 'Micro vocal gọn gàng cho home studio, rap & thu demo sạch nền.',
  },
  {
    id: 'eq_mkt_neumann_u87',
    name: 'Micro Condenser Neumann U87 Ai + Preamp Apollo x8p',
    category: 'equipment',
    slotType: 'mic',
    marketPriceUsd: 8_500,
    audioQualityBonus: 10,
    mixBonus: 6,
    masterBonus: 4,
    arrangementBonus: 2,
    note: 'Chuẩn thu vocal phòng thu thương mại, dải trung trong trẻo sắc nét.',
  },
  {
    id: 'eq_mkt_neumann_u47',
    name: 'Bộ Micro Vintage Neumann U47 Tube + Preamp Neve 1073',
    category: 'equipment',
    slotType: 'mic',
    marketPriceUsd: 28_500,
    audioQualityBonus: 14,
    mixBonus: 8,
    masterBonus: 6,
    arrangementBonus: 3,
    note: 'Âm vocal dày, ấm, chuẩn thu âm đĩa đơn hạng A & Billboard.',
  },
  {
    id: 'eq_mkt_sony_c800g',
    name: 'Micro Huyền Thoại Sony C-800G PAC + Tube-Tech CL 1B',
    category: 'equipment',
    slotType: 'mic',
    marketPriceUsd: 42_000,
    audioQualityBonus: 17,
    mixBonus: 10,
    masterBonus: 8,
    arrangementBonus: 3,
    note: 'Combo thu vocal top-tier chuyên trị R&B, Hip-Hop & Pop toàn cầu.',
  },
  {
    id: 'eq_mkt_wav_lab_upgrade',
    name: 'Nâng cấp Acoustic & Control Room (Chuẩn Phòng thu Flagship)',
    category: 'studio',
    slotType: 'acoustic',
    marketPriceUsd: 185_000,
    audioQualityBonus: 16,
    mixBonus: 14,
    masterBonus: 12,
    arrangementBonus: 6,
    note: 'Cách âm chuẩn phòng thu Los Angeles, dàn loa kiểm âm Genelec 8361A & hệ thống đèn ambient.',
  },
  {
    id: 'eq_mkt_neve_88r',
    name: 'Bàn Mixer Analog AMS Neve 88R (36-Channel)',
    category: 'equipment',
    slotType: 'mixer',
    marketPriceUsd: 145_000,
    audioQualityBonus: 15,
    mixBonus: 18,
    masterBonus: 10,
    arrangementBonus: 5,
    note: 'Bàn trộn huyền thoại chuyên dùng cho các album đạt giải Grammy.',
  },
  {
    id: 'eq_mkt_dolby_atmos',
    name: 'Hệ thống Mastering Dolby Atmos 7.1.4 Spatial Audio',
    category: 'studio',
    slotType: 'mastering',
    marketPriceUsd: 82_000,
    audioQualityBonus: 13,
    mixBonus: 10,
    masterBonus: 18,
    arrangementBonus: 4,
    note: 'Đạt chuẩn phát hành Spatial Audio trên Apple Music & Spotify.',
  },
  {
    id: 'eq_mkt_vintage_synth',
    name: 'Bộ Synth Analog Prophet-5 & Moog One 16-Voice',
    category: 'instrument',
    slotType: 'instrument',
    marketPriceUsd: 14_500,
    audioQualityBonus: 7,
    mixBonus: 4,
    masterBonus: 3,
    arrangementBonus: 14,
    note: 'Tạo màu âm thanh độc bản cho beat Hip-Hop, R&B & Synth-Pop.',
  },
  {
    id: 'eq_mkt_steinway_d',
    name: 'Đại dương cầm Steinway & Sons Model D Concert Grand',
    category: 'instrument',
    slotType: 'instrument',
    marketPriceUsd: 198_000,
    audioQualityBonus: 11,
    mixBonus: 5,
    masterBonus: 4,
    arrangementBonus: 18,
    note: 'Đặt trung tâm phòng thu / penthouse để sáng tác & quay live session.',
  },
  {
    id: 'eq_mkt_master_catalog',
    name: 'Mua lại 100% Quyền Master Catalog Indie (Gói 5 bản thu)',
    category: 'catalog',
    slotType: 'catalog',
    marketPriceUsd: 120_000,
    audioQualityBonus: 4,
    mixBonus: 2,
    masterBonus: 4,
    arrangementBonus: 4,
    note: 'Tăng doanh thu bản quyền dài hạn và định giá danh mục âm nhạc.',
  },
];

export function inferStudioGearMetadata(item: PersonalStudioEquipmentItem): {
  slotType: PersonalStudioEquipmentSlotType;
  audioQualityBonus: number;
  mixBonus: number;
  masterBonus: number;
  arrangementBonus: number;
  isEquipped: boolean;
} {
  const lower = `${item.name} ${item.note || ''}`.toLowerCase();
  let slotType: PersonalStudioEquipmentSlotType = item.slotType || 'other';
  if (!item.slotType) {
    if (/(micro|mic\b|u47|u87|sm7b|c-?800g|condenser|vocal|preamp)/i.test(lower)) {
      slotType = 'mic';
    } else if (/(mixer|console|neve|ssl|interface|apollo|bàn trộn)/i.test(lower)) {
      slotType = 'mixer';
    } else if (/(master|atmos|spatial|compressor|eq\b|outboard)/i.test(lower)) {
      slotType = 'mastering';
    } else if (/(acoustic|cách âm|control room|genelec|loa kiểm âm|booth|phòng thu|studio)/i.test(lower) || item.category === 'studio') {
      slotType = 'acoustic';
    } else if (/(synth|piano|guitar|drum|dương cầm|nhạc cụ|moog|steinway)/i.test(lower) || item.category === 'instrument') {
      slotType = 'instrument';
    } else if (item.category === 'catalog' || item.category === 'rights') {
      slotType = 'catalog';
    } else {
      slotType = 'other';
    }
  }

  const price = Math.max(0, Number(item.estimatedValueUsd) || 0);
  const tierScore =
    price >= 150_000 ? 15 : price >= 60_000 ? 12 : price >= 20_000 ? 10 : price >= 5_000 ? 7 : price >= 1_000 ? 5 : 3;

  const audioQualityBonus =
    item.audioQualityBonus && item.audioQualityBonus > 0
      ? item.audioQualityBonus
      : slotType === 'mic'
        ? Math.min(18, tierScore + 3)
        : slotType === 'acoustic'
          ? Math.min(18, tierScore + 2)
          : slotType === 'mixer' || slotType === 'mastering'
            ? Math.min(16, tierScore + 1)
            : Math.min(12, tierScore);

  const mixBonus =
    item.mixBonus && item.mixBonus > 0
      ? item.mixBonus
      : slotType === 'mixer'
        ? Math.min(20, tierScore + 5)
        : slotType === 'acoustic'
          ? Math.min(16, tierScore + 2)
          : Math.max(2, Math.round(tierScore * 0.6));

  const masterBonus =
    item.masterBonus && item.masterBonus > 0
      ? item.masterBonus
      : slotType === 'mastering'
        ? Math.min(20, tierScore + 6)
        : slotType === 'acoustic'
          ? Math.min(14, tierScore)
          : Math.max(1, Math.round(tierScore * 0.5));

  const arrangementBonus =
    item.arrangementBonus && item.arrangementBonus > 0
      ? item.arrangementBonus
      : slotType === 'instrument'
        ? Math.min(20, tierScore + 6)
        : Math.max(1, Math.round(tierScore * 0.4));

  // Passive Studio Buff: mọi thiết bị phòng thu đã mua/sở hữu đều mặc định tự động lắp đặt & áp dụng vào chất lượng nhạc (chỉ tắt nếu người dùng chủ động tháo).
  const isEquipped =
    typeof item.equippedInStudio === 'boolean' ? item.equippedInStudio : true;

  return {
    slotType,
    audioQualityBonus,
    mixBonus,
    masterBonus,
    arrangementBonus,
    isEquipped,
  };
}

export interface ShowbizStudioMetrics {
  studioName: string;
  equippedItems: Array<
    PersonalStudioEquipmentItem & {
      resolvedSlot: PersonalStudioEquipmentSlotType;
      resolvedQuality: number;
      resolvedMix: number;
      resolvedMaster: number;
      resolvedArrangement: number;
    }
  >;
  unequippedItems: Array<
    PersonalStudioEquipmentItem & {
      resolvedSlot: PersonalStudioEquipmentSlotType;
      resolvedQuality: number;
      resolvedMix: number;
      resolvedMaster: number;
      resolvedArrangement: number;
    }
  >;
  equippedCount: number;
  micCount: number;
  studioValueUsd: number;
  totalCatalogValueUsd: number;
  audioQualityScore: number;
  vocalClarityScore: number;
  mixScore: number;
  masterScore: number;
  arrangementScore: number;
  tierLabel: string;
}

export function computeShowbizStudioMetrics(
  economy?: ShowbizEconomyState | null,
): ShowbizStudioMetrics {
  const list = economy?.equipmentCatalog || [];
  const equippedItems: ShowbizStudioMetrics['equippedItems'] = [];
  const unequippedItems: ShowbizStudioMetrics['unequippedItems'] = [];

  let equippedValueUsd = 0;
  let totalCatalogValueUsd = 0;
  let qualityBonusSum = 0;
  let vocalBonusSum = 0;
  let mixBonusSum = 0;
  let masterBonusSum = 0;
  let arrangementBonusSum = 0;
  let micCount = 0;

  for (const item of list) {
    const meta = inferStudioGearMetadata(item);
    const val = Math.max(0, Number(item.estimatedValueUsd) || 0);
    totalCatalogValueUsd += val;
    const enriched = {
      ...item,
      resolvedSlot: meta.slotType,
      resolvedQuality: meta.audioQualityBonus,
      resolvedMix: meta.mixBonus,
      resolvedMaster: meta.masterBonus,
      resolvedArrangement: meta.arrangementBonus,
    };
    if (meta.isEquipped) {
      equippedItems.push(enriched);
      equippedValueUsd += val;
      qualityBonusSum += meta.audioQualityBonus;
      if (meta.slotType === 'mic') {
        micCount += 1;
        vocalBonusSum += meta.audioQualityBonus + 4;
      } else if (meta.slotType === 'acoustic') {
        vocalBonusSum += Math.round(meta.audioQualityBonus * 0.6);
      }
      mixBonusSum += meta.mixBonus;
      masterBonusSum += meta.masterBonus;
      arrangementBonusSum += meta.arrangementBonus;
    } else {
      unequippedItems.push(enriched);
    }
  }

  const audioQualityScore = Math.min(100, 48 + qualityBonusSum);
  const vocalClarityScore = Math.min(100, 45 + vocalBonusSum);
  const mixScore = Math.min(100, 45 + mixBonusSum);
  const masterScore = Math.min(100, 44 + masterBonusSum);
  const arrangementScore = Math.min(100, 46 + arrangementBonusSum);

  const tierLabel =
    audioQualityScore >= 92
      ? 'Flagship Grammy Studio'
      : audioQualityScore >= 82
        ? 'Major Label Studio'
        : audioQualityScore >= 70
          ? 'Pro Commercial Studio'
          : audioQualityScore >= 58
            ? 'Indie Recording Booth'
            : 'Home Demo Setup';

  return {
    studioName: economy?.studioName?.trim() || 'Phòng thu Studio riêng',
    equippedItems,
    unequippedItems,
    equippedCount: equippedItems.length,
    micCount,
    studioValueUsd: Number(equippedValueUsd.toFixed(2)),
    totalCatalogValueUsd: Number(totalCatalogValueUsd.toFixed(2)),
    audioQualityScore,
    vocalClarityScore,
    mixScore,
    masterScore,
    arrangementScore,
    tierLabel,
  };
}

export interface ShowbizPassiveStudioBuff {
  studioName: string;
  tierLabel: string;
  equippedCount: number;
  equippedNames: string[];
  audioQualityScore: number;
  vocalClarityScore: number;
  mixScore: number;
  masterScore: number;
  arrangementScore: number;
  /** Hệ số nhân stream/views khởi điểm tự động từ dàn thiết bị Studio (1.00x -> 1.48x) */
  streamMultiplier: number;
  /** Điểm cộng chuyên môn / giới phê bình từ thiết bị Studio (0 -> +18) */
  criticScoreBonus: number;
  /** Tóm tắt hiệu ứng âm thanh & đánh giá chuyên môn tự động áp dụng cho sản phẩm */
  effectSummary: string;
}

/**
 * Passive Studio Buff: Tự động áp dụng toàn bộ thiết bị phòng thu đã mua & trang bị trong Studio
 * (micro, soundcard, loa kiểm âm, phần mềm mixing/mastering, cách âm...) vào mọi bản phát hành nhạc
 * mà không cần chọn file .wav hay gắn thiết bị thủ công.
 */
export function computePassiveStudioBuff(
  economy?: ShowbizEconomyState | null,
): ShowbizPassiveStudioBuff {
  const metrics = computeShowbizStudioMetrics(economy);
  const equippedNames = metrics.equippedItems.map((it) => it.name);
  const qualityDelta = Math.max(0, metrics.audioQualityScore - 48);
  const streamMultiplier = Number(
    Math.min(1.48, 1 + qualityDelta * 0.0085 + Math.min(8, metrics.equippedCount) * 0.01).toFixed(2),
  );
  const criticScoreBonus = Math.min(
    18,
    Math.round(
      qualityDelta * 0.25 +
        Math.max(0, metrics.mixScore - 45) * 0.08 +
        Math.max(0, metrics.masterScore - 44) * 0.08,
    ),
  );
  const effectParts: string[] = [];
  if (metrics.vocalClarityScore >= 65) effectParts.push('Vocal sạch & dày');
  if (metrics.mixScore >= 65) effectParts.push('Mix cân bằng');
  if (metrics.masterScore >= 65) effectParts.push('Master chuẩn streaming -14 LUFS');
  if (metrics.arrangementScore >= 65) effectParts.push('Phối khí giàu chiều sâu');
  const effectSummary =
    metrics.equippedCount === 0
      ? 'Phòng thu cơ bản (mua thêm thiết bị Studio để tự động kích hoạt buff âm thanh & điểm chuyên môn).'
      : `${metrics.tierLabel} · ${effectParts.length > 0 ? effectParts.join(' · ') : 'Chất âm sạch ổn định'} (+${Math.round((streamMultiplier - 1) * 100)}% lực đẩy stream, +${criticScoreBonus} điểm chuyên môn).`;

  return {
    studioName: metrics.studioName,
    tierLabel: metrics.tierLabel,
    equippedCount: metrics.equippedCount,
    equippedNames,
    audioQualityScore: metrics.audioQualityScore,
    vocalClarityScore: metrics.vocalClarityScore,
    mixScore: metrics.mixScore,
    masterScore: metrics.masterScore,
    arrangementScore: metrics.arrangementScore,
    streamMultiplier,
    criticScoreBonus,
    effectSummary,
  };
}

export function toggleStudioEquipmentEquipped(
  economy: ShowbizEconomyState,
  itemId: string,
  forceEquipped?: boolean,
): ShowbizEconomyState {
  const list = economy.equipmentCatalog || [];
  return {
    ...economy,
    equipmentCatalog: list.map((item) => {
      if (item.id !== itemId) return item;
      const meta = inferStudioGearMetadata(item);
      const nextEquipped =
        typeof forceEquipped === 'boolean' ? forceEquipped : !meta.isEquipped;
      return {
        ...item,
        slotType: meta.slotType,
        audioQualityBonus: meta.audioQualityBonus,
        mixBonus: meta.mixBonus,
        masterBonus: meta.masterBonus,
        arrangementBonus: meta.arrangementBonus,
        equippedInStudio: nextEquipped,
      };
    }),
  };
}

export function renameShowbizStudio(
  economy: ShowbizEconomyState,
  studioName: string,
): ShowbizEconomyState {
  const clean = studioName.trim().slice(0, 72);
  return {
    ...economy,
    studioName: clean || 'Phòng thu Studio riêng',
  };
}

function buildSafeWavFileName(title: string): string {
  const ascii = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 44);
  return `${ascii || 'Studio_Track'}_Master.wav`;
}

export function formatStudioDurationLabel(durationMinutes: number): string {
  const mins = Math.max(5, Math.round(durationMinutes));
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hrs <= 0) return `${rem} phút`;
  if (rem === 0) return `${hrs} giờ`;
  return `${hrs} giờ ${rem} phút`;
}

export function computeWavQualityFromStages(
  baseStudioQuality: number,
  mixStatus: 'raw' | 'mixed',
  masterStatus: 'unmastered' | 'mastered',
  arrangementStatus: 'draft' | 'arranged',
): number {
  let score = Math.max(40, Math.min(92, Math.round(baseStudioQuality * 0.88)));
  if (arrangementStatus === 'arranged') score += 5;
  if (mixStatus === 'mixed') score += 6;
  if (masterStatus === 'mastered') score += 7;
  return Math.min(100, Math.max(40, score));
}

export function createShowbizStudioWavFile(
  economy: ShowbizEconomyState,
  input: {
    title: string;
    genre: string;
    lyrics: string;
    lyricBarPresetId?: ShowbizLyricBarPresetId;
    lyricBarFocusText?: string;
    durationMinutes: number;
    storyTimeLabel?: string;
    mixStatus?: 'raw' | 'mixed';
    masterStatus?: 'unmastered' | 'mastered';
    arrangementStatus?: 'draft' | 'arranged';
    arrangementNote?: string;
    coverAvatarData?: string;
    coverThumbData?: string;
    coverDescription?: string;
    featuringArtist?: string;
    featuringRole?: string;
    linkedContractId?: string;
    bridgedToStory?: boolean;
  },
): { ok: true; wavFile: ShowbizStudioWavFile; nextEconomy: ShowbizEconomyState } | { ok: false; error: string } {
  const title = input.title.trim().slice(0, 100);
  if (!title) {
    return { ok: false, error: 'Hãy nhập tên bản thu âm.' };
  }
  const metrics = computeShowbizStudioMetrics(economy);
  const mixStatus = input.mixStatus === 'mixed' ? 'mixed' : 'raw';
  const masterStatus = input.masterStatus === 'mastered' ? 'mastered' : 'unmastered';
  const arrangementStatus = input.arrangementStatus === 'arranged' ? 'arranged' : 'draft';
  const durationMinutes = Math.min(1440, Math.max(15, Math.round(input.durationMinutes || 120)));
  const audioQualityScore = computeWavQualityFromStages(
    metrics.audioQualityScore,
    mixStatus,
    masterStatus,
    arrangementStatus,
  );
  const now = Date.now();
  const wavFile: ShowbizStudioWavFile = {
    id: `wav_${now}_${Math.random().toString(36).slice(2, 6)}`,
    title,
    fileName: buildSafeWavFileName(title),
    genre: input.genre.trim().slice(0, 48) || 'Pop / R&B',
    lyrics: input.lyrics.trim().slice(0, 24000),
    ...(input.lyricBarPresetId ? { lyricBarPresetId: input.lyricBarPresetId } : {}),
    ...(input.lyricBarFocusText?.trim()
      ? { lyricBarFocusText: input.lyricBarFocusText.trim().slice(0, 600) }
      : {}),
    durationMinutes,
    durationLabel: formatStudioDurationLabel(durationMinutes),
    recordedAt: now,
    ...(input.storyTimeLabel?.trim()
      ? { storyTimeLabel: input.storyTimeLabel.trim().slice(0, 48) }
      : {}),
    audioQualityScore,
    mixStatus,
    masterStatus,
    arrangementStatus,
    ...(input.arrangementNote?.trim()
      ? { arrangementNote: input.arrangementNote.trim().slice(0, 220) }
      : {}),
    studioNameSnapshot: metrics.studioName,
    studioValueAtRecordUsd: metrics.studioValueUsd,
    equippedGearNames: metrics.equippedItems.map((g) => g.name).slice(0, 8),
    ...(input.coverAvatarData?.trim()
      ? { coverAvatarData: input.coverAvatarData.trim() }
      : {}),
    ...(input.coverThumbData?.trim()
      ? { coverThumbData: input.coverThumbData.trim() }
      : {}),
    ...(input.coverDescription?.trim()
      ? { coverDescription: input.coverDescription.trim().slice(0, 420) }
      : {}),
    ...(input.featuringArtist?.trim()
      ? { featuringArtist: input.featuringArtist.trim().slice(0, 80) }
      : {}),
    ...(input.featuringRole?.trim()
      ? { featuringRole: input.featuringRole.trim().slice(0, 140) }
      : {}),
    ...(input.linkedContractId?.trim()
      ? { linkedContractId: input.linkedContractId.trim().slice(0, 64) }
      : {}),
    ...(input.bridgedToStory ? { bridgedToStory: true } : {}),
  };

  return {
    ok: true,
    wavFile,
    nextEconomy: {
      ...economy,
      studioWavFiles: [wavFile, ...(economy.studioWavFiles || [])].slice(0, 60),
    },
  };
}

export function updateShowbizStudioWavFile(
  economy: ShowbizEconomyState,
  wavId: string,
  patch: Partial<
    Pick<
      ShowbizStudioWavFile,
      | 'title'
      | 'genre'
      | 'lyrics'
      | 'mixStatus'
      | 'masterStatus'
      | 'arrangementStatus'
      | 'arrangementNote'
      | 'coverAvatarData'
      | 'coverThumbData'
      | 'coverDescription'
      | 'featuringArtist'
      | 'featuringRole'
      | 'linkedContractId'
      | 'releasedToDistro'
      | 'releaseId'
      | 'bridgedToStory'
      | 'audioQualityScore'
    >
  >,
): ShowbizEconomyState {
  const metrics = computeShowbizStudioMetrics(economy);
  return {
    ...economy,
    studioWavFiles: (economy.studioWavFiles || []).map((wav) => {
      if (wav.id !== wavId) return wav;
      const nextMix = patch.mixStatus ?? wav.mixStatus;
      const nextMaster = patch.masterStatus ?? wav.masterStatus;
      const nextArr = patch.arrangementStatus ?? wav.arrangementStatus;
      const nextTitle = patch.title?.trim() ? patch.title.trim().slice(0, 100) : wav.title;
      const recomputedQuality =
        typeof patch.audioQualityScore === 'number' && Number.isFinite(patch.audioQualityScore)
          ? Math.min(100, Math.max(1, Math.round(patch.audioQualityScore)))
          : computeWavQualityFromStages(
              metrics.audioQualityScore,
              nextMix,
              nextMaster,
              nextArr,
            );
      return {
        ...wav,
        ...patch,
        title: nextTitle,
        fileName: patch.title?.trim() ? buildSafeWavFileName(nextTitle) : wav.fileName,
        ...(typeof patch.lyrics === 'string' ? { lyrics: patch.lyrics.trim().slice(0, 24000) } : {}),
        mixStatus: nextMix,
        masterStatus: nextMaster,
        arrangementStatus: nextArr,
        audioQualityScore: recomputedQuality,
      };
    }),
  };
}

export function deleteShowbizStudioWavFile(
  economy: ShowbizEconomyState,
  wavId: string,
): ShowbizEconomyState {
  return {
    ...economy,
    studioWavFiles: (economy.studioWavFiles || []).filter((w) => w.id !== wavId),
  };
}

export function buyShowbizStudioEquipment(
  economy: ShowbizEconomyState,
  item: {
    name: string;
    category: PersonalStudioEquipmentItem['category'];
    priceUsd: number;
    note?: string;
    imageData?: string;
    slotType?: PersonalStudioEquipmentSlotType;
    equippedInStudio?: boolean;
    audioQualityBonus?: number;
    mixBonus?: number;
    masterBonus?: number;
    arrangementBonus?: number;
  },
  account: ShowbizBankAccountMode = 'personal',
): {
  ok: boolean;
  error?: string;
  nextEconomy?: ShowbizEconomyState;
  item?: PersonalStudioEquipmentItem;
  previousBalanceUsd?: number;
  remainingBalanceUsd?: number;
} {
  const cleanName = item.name.trim().slice(0, 96);
  if (!cleanName) {
    return { ok: false, error: 'Hãy nhập tên Studio, Thiết bị hoặc Catalog cần mua.' };
  }
  const price = Math.max(0, Number(Number(item.priceUsd).toFixed(2)) || 0);
  if (!Number.isFinite(price) || price <= 0) {
    return { ok: false, error: 'Giá mua phải lớn hơn $0 để trừ tiền ngân hàng.' };
  }
  const balance = Number(
    (account === 'company' ? economy.companyBalanceUsd : economy.personalBalanceUsd) || 0,
  );
  if (!Number.isFinite(balance) || balance < price) {
    return {
      ok: false,
      error: `Số dư ${account === 'company' ? 'Quỹ công ty' : 'TK Cá nhân'} không đủ (${formatUsd(balance)} < ${formatUsd(price)}).`,
    };
  }
  const now = Date.now();
  const baseItem: PersonalStudioEquipmentItem = {
    id: `eq_${now}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    category: item.category,
    estimatedValueUsd: price,
    ...(item.note?.trim() ? { note: item.note.trim().slice(0, 220) } : {}),
    ...(item.imageData?.trim() ? { imageData: item.imageData.trim() } : {}),
    ...(item.slotType ? { slotType: item.slotType } : {}),
    ...(item.audioQualityBonus ? { audioQualityBonus: item.audioQualityBonus } : {}),
    ...(item.mixBonus ? { mixBonus: item.mixBonus } : {}),
    ...(item.masterBonus ? { masterBonus: item.masterBonus } : {}),
    ...(item.arrangementBonus ? { arrangementBonus: item.arrangementBonus } : {}),
  };
  const inferred = inferStudioGearMetadata(baseItem);
  const nextItem: PersonalStudioEquipmentItem = {
    ...baseItem,
    slotType: inferred.slotType,
    audioQualityBonus: inferred.audioQualityBonus,
    mixBonus: inferred.mixBonus,
    masterBonus: inferred.masterBonus,
    arrangementBonus: inferred.arrangementBonus,
    // Passive Studio Buff: thiết bị phòng thu mua xong tự động lắp đặt & kích hoạt buff cho mọi bản nhạc
    equippedInStudio:
      typeof item.equippedInStudio === 'boolean' ? item.equippedInStudio : true,
  };
  const remainingBalance = Math.max(0, Number((balance - price).toFixed(2)));
  const tx: ShowbizBankTransaction = {
    id: `sb_tx_eq_buy_${now}`,
    account,
    type: 'expense',
    title: `Mua Studio/Thiết bị: ${cleanName}`,
    // Bắt buộc lưu số âm (-price) để sao kê ghi nhận khoản CHI, không bao giờ cộng ngược
    amountUsd: -price,
    note: `Đã trừ ${formatUsd(price)} từ ${account === 'company' ? economy.companyName : 'Tài khoản cá nhân'} · Còn ${formatUsd(remainingBalance)}`,
    createdAt: now,
  };
  return {
    ok: true,
    item: nextItem,
    previousBalanceUsd: balance,
    remainingBalanceUsd: remainingBalance,
    nextEconomy: {
      ...economy,
      personalBalanceUsd:
        account === 'personal' ? remainingBalance : economy.personalBalanceUsd,
      companyBalanceUsd:
        account === 'company' ? remainingBalance : economy.companyBalanceUsd,
      equipmentCatalog: [nextItem, ...(economy.equipmentCatalog || [])].slice(0, 50),
      transactions: [tx, ...economy.transactions].slice(0, 120),
    },
  };
}

export function sellShowbizStudioEquipment(
  economy: ShowbizEconomyState,
  itemId: string,
  account: ShowbizBankAccountMode = 'personal',
): {
  ok: boolean;
  error?: string;
  nextEconomy?: ShowbizEconomyState;
  proceedsUsd?: number;
} {
  const list = economy.equipmentCatalog || [];
  const target = list.find((e) => e.id === itemId);
  if (!target) {
    return { ok: false, error: 'Không tìm thấy thiết bị/studio cần thanh lý.' };
  }
  const now = Date.now();
  const proceeds = Math.max(0, Number((target.estimatedValueUsd * 0.82).toFixed(2)));
  const tx: ShowbizBankTransaction = {
    id: `sb_tx_eq_sell_${now}`,
    account,
    type: 'income',
    title: `Thanh lý Studio/Thiết bị: ${target.name}`,
    amountUsd: proceeds,
    note: 'Thu hồi giá thị trường (~82%)',
    createdAt: now,
  };
  return {
    ok: true,
    proceedsUsd: proceeds,
    nextEconomy: {
      ...economy,
      personalBalanceUsd:
        account === 'personal'
          ? Number((economy.personalBalanceUsd + proceeds).toFixed(2))
          : economy.personalBalanceUsd,
      companyBalanceUsd:
        account === 'company'
          ? Number((economy.companyBalanceUsd + proceeds).toFixed(2))
          : economy.companyBalanceUsd,
      equipmentCatalog: list.filter((e) => e.id !== itemId),
      transactions: [tx, ...economy.transactions].slice(0, 120),
    },
  };
}

export function updateShowbizAssetImage(
  economy: ShowbizEconomyState,
  kind: 'realestate' | 'garage' | 'equipment',
  itemId: string,
  imageData?: string,
): ShowbizEconomyState {
  const cleanImg = imageData && imageData.trim() ? imageData.trim() : undefined;
  if (kind === 'realestate') {
    return {
      ...economy,
      realEstate: (economy.realEstate || []).map((p) => {
        if (p.id !== itemId) return p;
        const copy = { ...p };
        if (cleanImg) copy.imageData = cleanImg;
        else delete copy.imageData;
        return copy;
      }),
    };
  }
  if (kind === 'garage') {
    return {
      ...economy,
      garage: (economy.garage || []).map((v) => {
        if (v.id !== itemId) return v;
        const copy = { ...v };
        if (cleanImg) copy.imageData = cleanImg;
        else delete copy.imageData;
        return copy;
      }),
    };
  }
  return {
    ...economy,
    equipmentCatalog: (economy.equipmentCatalog || []).map((e) => {
      if (e.id !== itemId) return e;
      const copy = { ...e };
      if (cleanImg) copy.imageData = cleanImg;
      else delete copy.imageData;
      return copy;
    }),
  };
}

export function addPersonalEquipmentItem(
  economy: ShowbizEconomyState,
  item: {
    name: string;
    category: PersonalStudioEquipmentItem['category'];
    estimatedValueUsd: number;
    note?: string;
    imageData?: string;
  },
): ShowbizEconomyState {
  const now = Date.now();
  const nextItem: PersonalStudioEquipmentItem = {
    id: `eq_${now}_${Math.random().toString(36).slice(2, 6)}`,
    name: item.name.trim().slice(0, 96),
    category: item.category,
    estimatedValueUsd: Math.max(0, Number(item.estimatedValueUsd) || 0),
    ...(item.note?.trim() ? { note: item.note.trim().slice(0, 220) } : {}),
    ...(item.imageData?.trim() ? { imageData: item.imageData.trim() } : {}),
  };
  return {
    ...economy,
    equipmentCatalog: [nextItem, ...(economy.equipmentCatalog || [])].slice(0, 50),
  };
}

export function removePersonalEquipmentItem(
  economy: ShowbizEconomyState,
  itemId: string,
): ShowbizEconomyState {
  return {
    ...economy,
    equipmentCatalog: (economy.equipmentCatalog || []).filter(
      (item) => item.id !== itemId,
    ),
  };
}

// ============================================================================
// STORY-DRIVEN REFRESH FOR CHARTS & MARKET
// ============================================================================

function computeStorySentiment(
  state: ArkState,
  phone: ShowbizPhoneState,
): {
  showbizBoost: number;
  luxuryBoost: number;
  cryptoBias: number;
  summaryReason: string;
} {
  const signal = extractSanitizedRecentStorySignal(state, phone);
  const txt = signal.text;

  let showbizBoost = 0;
  let luxuryBoost = 0;
  let cryptoBias = 0;
  const reasons: string[] = [];

  if (/(concert|comeback|viral|trending|cháy vé|top 1|giải thưởng|hit mới|mv mới|bùng nổ)/i.test(txt)) {
    showbizBoost += 0.032;
    reasons.push('Hiệu ứng comeback / sự kiện showbiz tích cực');
  }
  if (/(scandal|phốt|tẩy chay|bóc phốt|kiện|khủng hoảng|tin đồn xấu)/i.test(txt)) {
    showbizBoost -= 0.038;
    reasons.push('Áp lực truyền thông & drama showbiz');
  }
  if (/(thời trang|đại sứ|thương hiệu|fashion week|luxury|ký hợp đồng|tài trợ)/i.test(txt)) {
    luxuryBoost += 0.025;
    showbizBoost += 0.012;
    reasons.push('Sức nóng từ hợp đồng thương hiệu & thời trang');
  }
  if (/(crypto|bitcoin|coin|đầu tư|cổ phiếu|chứng khoán|tăng mạnh|bắt đáy)/i.test(txt)) {
    cryptoBias += 0.028;
    reasons.push('Dòng tiền đầu tư & tài sản số sôi động');
  }

  const recentDramaPosts = (phone.posts || []).slice(0, 6).filter((p) => isShowbizDramaPost(p)).length;
  if (recentDramaPosts >= 2) {
    showbizBoost -= 0.014;
    if (reasons.length === 0) reasons.push('Dư luận MXH đang biến động mạnh');
  }

  return {
    showbizBoost,
    luxuryBoost,
    cryptoBias,
    summaryReason:
      reasons[0] || `Cập nhật nhịp thị trường theo đồng hồ truyện (${signal.clockSummary})`,
  };
}

export function refreshShowbizChartsAndMarket(
  state: ArkState,
  phone: ShowbizPhoneState,
  scope: 'all' | 'charts' | 'market' = 'all',
): ShowbizEconomyState {
  const now = Date.now();
  const base = ensureShowbizEconomyState(state, phone);
  const signal = extractSanitizedRecentStorySignal(state, phone);
  const sentiment = computeStorySentiment(state, phone);
  const storyCandidates = buildStoryChartCandidates(state, phone);

  const region = resolveShowbizRegion(state, phone);
  const regionMeta = getShowbizRegionMeta(region);

  const multiTrackProjectTitleKeys = new Set<string>(
    (phone.musicReleases || [])
      .filter((r) => isMultiTrackProjectRelease(r))
      .map((r) => r.title.trim().toLowerCase())
      .filter(Boolean),
  );
  const multiTrackProjectIds = new Set<string>(
    (phone.musicReleases || [])
      .filter((r) => isMultiTrackProjectRelease(r))
      .map((r) => r.id),
  );

  const updateBoard = (
    board: ShowbizMusicChartBoard,
    current: ShowbizMusicChartEntry[],
  ): ShowbizMusicChartEntry[] => {
    const seed100 = buildRegionMusicChartTop100(board, region);
    const isAlbumsBoard = board === 'albums';
    const cutoffDaily = isAlbumsBoard
      ? Math.max(120_000, Math.round(regionMeta.spotifyRegional100CutoffDaily * 0.9))
      : board === 'billboard'
        ? regionMeta.spotifyGlobal100CutoffDaily * 0.55
        : regionMeta.spotifyRegional100CutoffDaily;

    // Tự động lọc nghệ sĩ ngoại lai và tái cấu trúc đủ 100 vị trí chuẩn khu vực nếu bảng cũ lệch vùng/thiếu dòng
    const hasForeign = current.some(
      (e) =>
        !e.isStoryArtist &&
        isForeignCreatorForRegion(`${e.artist} ${e.title}`, region),
    );
    const baseEntries =
      !hasForeign &&
      current.length >= 100 &&
      current.some((e) => e.id.includes(`_${region}_`))
        ? current
        : seed100;

    const byId = new Map<string, ShowbizMusicChartEntry>();
    for (const entry of baseEntries) {
      if (
        !entry.isStoryArtist &&
        isForeignCreatorForRegion(`${entry.artist} ${entry.title}`, region)
      ) {
        continue;
      }
      // Xóa mọi mục cũ bị gom cục (tên Mixtape / Album / EP nhiều bài lọt vào BXH Ca khúc)
      if (
        !isAlbumsBoard &&
        !entry.trackId &&
        entry.isStoryArtist &&
        ((entry.releaseId && multiTrackProjectIds.has(entry.releaseId)) ||
          multiTrackProjectTitleKeys.has(entry.title.trim().toLowerCase()))
      ) {
        continue;
      }
      byId.set(entry.id, { ...entry });
    }

    // Chỉ gộp ứng viên đúng loại bảng: bài lẻ -> BXH Ca khúc; Mixtape/Album/EP -> BXH Album / Mixtape
    for (const sc of storyCandidates) {
      if (isAlbumsBoard ? sc.targetScope !== 'albums' : sc.targetScope !== 'songs') {
        continue;
      }
      if (sc.dailyStreams < cutoffDaily) continue;
      if (isForeignCreatorForRegion(`${sc.artist} ${sc.title}`, region)) continue;
      const id = `${board}_${sc.key}`;
      const weeklyUnits = Math.max(
        6_000,
        Math.round((sc.dailyStreams * 7) / 1_250),
      );
      const nextStreamsLabel = isAlbumsBoard
        ? `${formatCompactCountDot(weeklyUnits)} units · ${sc.trackCount || 3} bài`
        : board === 'billboard'
          ? `${formatCompactCountDot(sc.dailyStreams * 7)} streams`
          : `${formatCompactCountDot(sc.dailyStreams)}/ngày`;
      const existing = byId.get(id);
      if (existing) {
        existing.artist = sc.artist;
        existing.storyNote = sc.storyNote;
        existing.streamsLabel = nextStreamsLabel;
        existing.trendScore = Math.round(existing.trendScore * 0.55 + sc.score * 0.45);
        if (sc.releaseId) existing.releaseId = sc.releaseId;
        if (sc.trackId) existing.trackId = sc.trackId;
        if (sc.parentReleaseTitle) existing.parentReleaseTitle = sc.parentReleaseTitle;
        if (sc.trackCount) existing.trackCount = sc.trackCount;
        if (sc.releaseType) existing.releaseType = sc.releaseType;
        if (sc.featuringArtist) existing.featuringArtist = sc.featuringArtist;
        if (sc.coverAvatarData) existing.coverAvatarData = sc.coverAvatarData;
        if (sc.coverThumbData) existing.coverThumbData = sc.coverThumbData;
        if (sc.coverDescription) existing.coverDescription = sc.coverDescription;
        if (sc.coverMeta) existing.coverMeta = sc.coverMeta;
      } else {
        byId.set(id, {
          id,
          board,
          rank: 100,
          prevRank: 100,
          peakRank: 100,
          weeksOnChart: 1,
          title: sc.title,
          artist: sc.artist,
          isStoryArtist: true,
          ...(sc.contactId ? { contactId: sc.contactId } : {}),
          ...(sc.releaseId ? { releaseId: sc.releaseId } : {}),
          ...(sc.trackId ? { trackId: sc.trackId } : {}),
          ...(sc.parentReleaseTitle ? { parentReleaseTitle: sc.parentReleaseTitle } : {}),
          ...(sc.trackCount ? { trackCount: sc.trackCount } : {}),
          ...(sc.releaseType ? { releaseType: sc.releaseType } : {}),
          ...(sc.featuringArtist ? { featuringArtist: sc.featuringArtist } : {}),
          ...(sc.coverAvatarData ? { coverAvatarData: sc.coverAvatarData } : {}),
          ...(sc.coverThumbData ? { coverThumbData: sc.coverThumbData } : {}),
          ...(sc.coverDescription ? { coverDescription: sc.coverDescription } : {}),
          ...(sc.coverMeta ? { coverMeta: sc.coverMeta } : {}),
          streamsLabel: nextStreamsLabel,
          trendScore: sc.score,
          storyNote: sc.storyNote,
        });
      }
    }

    const updated = Array.from(byId.values()).map((entry, idx) => {
      const seed = stableHash(`${entry.id}_${now}_${signal.turnCount}_${idx}`);
      const jitter = ((seed % 7) - 3) * 0.6;
      const storyBonus = entry.isStoryArtist ? sentiment.showbizBoost * 55 : 0;
      const nextScore = Math.max(
        32,
        Math.min(100, Math.round(entry.trendScore + jitter + storyBonus)),
      );
      return {
        ...entry,
        prevRank: entry.rank,
        trendScore: nextScore,
      };
    });

    updated.sort((a, b) => b.trendScore - a.trendScore);

    return updated.slice(0, 100).map((item, idx) => {
      const rank = idx + 1;
      return {
        ...item,
        rank,
        peakRank: Math.min(item.peakRank || rank, rank),
        weeksOnChart: item.weeksOnChart + (rank <= 20 && idx % 4 === 0 ? 1 : 0),
      };
    });
  };

  const clockStamp = getStoryClockStamp(state.memory?.storyClock);
  const currentCycleKey = `${clockStamp.dayKey}::t${signal.turnCount}`;
  const prevCycleKey = base.lastDailyBillboardCycleKey || '';
  const prevDayKey = prevCycleKey.split('::')[0] || '';
  const didDayAdvance = Boolean(prevDayKey && prevDayKey !== clockStamp.dayKey);
  const nextDailyCycleCount = Math.max(1, (base.dailyBillboardCycleCount || 1) + 1);
  const nextDailyCycleLabel = `${clockStamp.dateLabel} · Chu kỳ #${nextDailyCycleCount}`;
  const beefFameBoost = computeActiveBeefFameMultiplier(phone);

  const updateDailyBillboardBoard = (
    current: ShowbizMusicChartEntry[],
  ): ShowbizMusicChartEntry[] => {
    const seed100 = buildRegionMusicChartTop100('billboard_daily', region);
    const cutoffDaily = regionMeta.spotifyGlobal100CutoffDaily * 0.45;
    const hasForeign = current.some(
      (e) =>
        !e.isStoryArtist &&
        isForeignCreatorForRegion(`${e.artist} ${e.title}`, region),
    );
    const baseEntries =
      !hasForeign &&
      current.length >= 90 &&
      current.some((e) => e.id.includes(`_${region}_`)) &&
      current.some((e) => typeof e.dailyStreams === 'number' && e.dailyStreams > 0)
        ? current
        : seed100;

    const byId = new Map<string, ShowbizMusicChartEntry>();
    for (const entry of baseEntries) {
      if (
        !entry.isStoryArtist &&
        isForeignCreatorForRegion(`${entry.artist} ${entry.title}`, region)
      ) {
        continue;
      }
      // Không bao giờ gom cục Mixtape/Album/EP nhiều bài vào Billboard Ngày
      if (
        !entry.trackId &&
        entry.isStoryArtist &&
        ((entry.releaseId && multiTrackProjectIds.has(entry.releaseId)) ||
          multiTrackProjectTitleKeys.has(entry.title.trim().toLowerCase()))
      ) {
        continue;
      }
      byId.set(entry.id, { ...entry });
    }

    // Ghép các bài hát đơn lẻ / từng track tách từ Mixtape/Album của Main & nghệ sĩ trong truyện
    const storyCandidateMap = new Map<string, (typeof storyCandidates)[number]>();
    for (const sc of storyCandidates) {
      if (sc.targetScope !== 'songs') continue;
      if (sc.dailyStreams < cutoffDaily) continue;
      if (isForeignCreatorForRegion(`${sc.artist} ${sc.title}`, region)) continue;
      const id = `billboard_daily_${sc.key}`;
      storyCandidateMap.set(id, sc);
      const existing = byId.get(id);
      if (existing) {
        existing.artist = sc.artist;
        existing.storyNote = sc.storyNote;
        if (sc.releaseId) existing.releaseId = sc.releaseId;
        if (sc.trackId) existing.trackId = sc.trackId;
        if (sc.parentReleaseTitle) existing.parentReleaseTitle = sc.parentReleaseTitle;
        if (sc.releaseType) existing.releaseType = sc.releaseType;
        if (sc.featuringArtist) existing.featuringArtist = sc.featuringArtist;
        if (sc.coverAvatarData) existing.coverAvatarData = sc.coverAvatarData;
        if (sc.coverThumbData) existing.coverThumbData = sc.coverThumbData;
        if (sc.coverDescription) existing.coverDescription = sc.coverDescription;
        if (sc.coverMeta) existing.coverMeta = sc.coverMeta;
      } else {
        const initDaily = Math.max(90_000, Math.round(sc.dailyStreams));
        const initPrev = Math.max(70_000, Math.round(initDaily * 0.91));
        byId.set(id, {
          id,
          board: 'billboard_daily',
          rank: 100,
          prevRank: 100,
          peakRank: 100,
          weeksOnChart: 1,
          daysOnChart: 1,
          title: sc.title,
          artist: sc.artist,
          isStoryArtist: true,
          ...(sc.contactId ? { contactId: sc.contactId } : {}),
          ...(sc.releaseId ? { releaseId: sc.releaseId } : {}),
          ...(sc.trackId ? { trackId: sc.trackId } : {}),
          ...(sc.parentReleaseTitle ? { parentReleaseTitle: sc.parentReleaseTitle } : {}),
          ...(sc.releaseType ? { releaseType: sc.releaseType } : {}),
          ...(sc.featuringArtist ? { featuringArtist: sc.featuringArtist } : {}),
          ...(sc.coverAvatarData ? { coverAvatarData: sc.coverAvatarData } : {}),
          ...(sc.coverThumbData ? { coverThumbData: sc.coverThumbData } : {}),
          ...(sc.coverDescription ? { coverDescription: sc.coverDescription } : {}),
          ...(sc.coverMeta ? { coverMeta: sc.coverMeta } : {}),
          dailyStreams: initPrev,
          prevDailyStreams: initPrev,
          streamDelta: 0,
          streamDeltaPct: 0,
          streamHistory: [initPrev],
          streamsLabel: `${formatCompactCountDot(initDaily)}/ngày`,
          trendScore: sc.score,
          storyNote: sc.storyNote,
        });
      }
    }

    // Tính biến động stream tăng/giảm chính xác cho từng bài theo chu kỳ truyện hiện tại
    const cycleEntropy = `${currentCycleKey}::c${nextDailyCycleCount}::${now % 10_000}`;
    const updated = Array.from(byId.values()).map((entry, idx) => {
      const fallbackDaily = Math.max(
        110_000,
        Math.round((105 - Math.min(100, entry.rank || 50)) * 38_000),
      );
      const prevDaily =
        typeof entry.dailyStreams === 'number' && entry.dailyStreams > 0
          ? Math.round(entry.dailyStreams)
          : fallbackDaily;

      const sc = storyCandidateMap.get(entry.id);
      const h = stableHash(`${entry.id}_${cycleEntropy}_${idx}`);
      // Biến động hữu cơ từng chu kỳ: từ -9.2% tới +10.8% tùy hạng & đà giữ nhiệt
      const organicPct = (((h % 201) - 92) / 1000);
      // Các bài Top 15 có biên độ ổn định hơn một chút; bài ngoài Top 30 dao động mạnh hơn
      const tierVolatility = entry.rank <= 15 ? 0.68 : entry.rank <= 40 ? 0.88 : 1.08;
      let pctMove = organicPct * tierVolatility;

      // Hiệu ứng cuối tuần / giờ vàng trong đồng hồ truyện
      const storyHour = state.memory?.storyClock?.hour ?? signal.hour;
      if (storyHour >= 19 || storyHour <= 1) {
        pctMove += 0.012;
      }

      let nextDaily: number;
      if (entry.isStoryArtist) {
        // Nhịp truyện trực tiếp tác động mạnh tới lượt stream ngày của Main & nghệ sĩ trong save
        const storyImpulse = sentiment.showbizBoost * 1.45; // dương khi bùng nổ/concert/viral, âm khi scandal
        const beefBoostPct =
          beefFameBoost.activeCount > 0
            ? Math.min(0.14, (beefFameBoost.multiplier - 1) * 0.22)
            : 0;
        const candidateAnchor = sc
          ? Math.max(90_000, Math.round(sc.dailyStreams))
          : prevDaily;
        // Kéo nhẹ về mốc thực tế của track trong musicReleases + cộng hưởng biến động chu kỳ truyện
        const blendedBase = Math.round(prevDaily * 0.65 + candidateAnchor * 0.35);
        const totalPct = Math.max(
          -0.22,
          Math.min(0.32, pctMove + storyImpulse + beefBoostPct),
        );
        nextDaily = Math.max(80_000, Math.round(blendedBase * (1 + totalPct)));
      } else {
        // Nghệ sĩ thị trường: dao động tự nhiên kèm điều chỉnh nhẹ về đường trung bình để tránh trôi vô hạn
        const clampedPct = Math.max(-0.14, Math.min(0.16, pctMove));
        nextDaily = Math.max(80_000, Math.round(prevDaily * (1 + clampedPct)));
      }

      // Đảm bảo không bao giờ bị "chỉ số tĩnh" (đóng băng đúng 0) khi chuyển chu kỳ mới
      if (nextDaily === prevDaily) {
        const nudge = Math.max(850, Math.round(prevDaily * 0.004));
        nextDaily = h % 2 === 0 ? prevDaily + nudge : Math.max(80_000, prevDaily - nudge);
      }

      const streamDelta = nextDaily - prevDaily;
      const streamDeltaPct =
        prevDaily > 0
          ? Number(((streamDelta / prevDaily) * 100).toFixed(1))
          : 0;
      const prevHistory =
        Array.isArray(entry.streamHistory) && entry.streamHistory.length > 0
          ? entry.streamHistory
          : [prevDaily];
      const nextHistory = [...prevHistory.slice(-7), nextDaily];
      const nextDays = Math.max(
        1,
        (entry.daysOnChart || entry.weeksOnChart || 1) + (didDayAdvance ? 1 : 0),
      );
      const nextTrendScore = Math.max(
        32,
        Math.min(100, Math.round(45 + Math.log10(Math.max(100_000, nextDaily) / 50_000) * 26)),
      );

      let nextStoryNote = entry.storyNote;
      if (entry.isStoryArtist) {
        if (streamDeltaPct >= 8) {
          nextStoryNote = `Bứt phá +${streamDeltaPct}% (${formatCompactCountDot(streamDelta)} stream) theo đà truyện ${clockStamp.dateStr}`;
        } else if (streamDeltaPct <= -6) {
          nextStoryNote = `Hạ nhiệt ${streamDeltaPct}% trong chu kỳ ${clockStamp.dateStr}`;
        } else if (sc?.storyNote) {
          nextStoryNote = sc.storyNote;
        }
      }

      return {
        ...entry,
        prevRank: entry.rank,
        dailyStreams: nextDaily,
        prevDailyStreams: prevDaily,
        streamDelta,
        streamDeltaPct,
        streamHistory: nextHistory,
        daysOnChart: nextDays,
        lastCycleLabel: nextDailyCycleLabel,
        streamsLabel: `${formatCompactCountDot(nextDaily)}/ngày`,
        trendScore: nextTrendScore,
        ...(nextStoryNote ? { storyNote: nextStoryNote } : {}),
      };
    });

    updated.sort((a, b) => (b.dailyStreams || 0) - (a.dailyStreams || 0));

    return updated.slice(0, 100).map((item, idx) => {
      const rank = idx + 1;
      return {
        ...item,
        rank,
        peakRank: Math.min(item.peakRank || rank, rank),
      };
    });
  };

  const nextBillboard =
    scope === 'market' ? base.billboard : updateBoard('billboard', base.billboard);
  const nextBillboardDaily =
    scope === 'market'
      ? base.billboardDaily || []
      : updateDailyBillboardBoard(base.billboardDaily || []);
  const nextMelon =
    scope === 'market' ? base.melon : updateBoard('melon', base.melon);
  const nextAlbums =
    scope === 'market'
      ? base.albums || []
      : updateBoard('albums', base.albums || []);

  // Tính sức bật thực tế cho cổ phiếu thương hiệu của Main từ BXH, danh tiếng & hợp đồng đã ký/hoàn thành
  const brandContracts = base.contracts || [];
  const activeContracts = brandContracts.filter((c) => c.status === 'active');
  const completedContracts = brandContracts.filter((c) => c.status === 'completed');
  const activeContractValue = activeContracts.reduce(
    (s, c) => s + (c.totalValueUsd || 0),
    0,
  );
  const completedContractValue = completedContracts.reduce(
    (s, c) => s + (c.totalValueUsd || 0),
    0,
  );
  const mcProfileForStock = getShowbizMcProfile(state);
  const mcNameLower = mcProfileForStock.name.toLowerCase();
  const bestChartRank = [
    ...nextBillboard,
    ...nextBillboardDaily,
    ...nextMelon,
    ...nextAlbums,
  ]
    .filter(
      (e) =>
        e.isStoryArtist ||
        (mcNameLower.length >= 2 && e.artist.toLowerCase().includes(mcNameLower)),
    )
    .reduce((best, e) => Math.min(best, e.rank), 999);
  const chartMomentum =
    bestChartRank <= 5
      ? 0.042
      : bestChartRank <= 20
        ? 0.028
        : bestChartRank <= 50
          ? 0.016
          : bestChartRank <= 100
            ? 0.008
            : 0;
  const contractMomentum = Math.min(
    0.048,
    activeContracts.length * 0.009 +
      completedContracts.length * 0.006 +
      (activeContractValue + completedContractValue >= 1_000_000
        ? 0.018
        : activeContractValue + completedContractValue >= 200_000
          ? 0.01
          : 0),
  );
  const followersNow = phone.creatorStats?.instaFollowers || 0;
  const listenersNow = phone.creatorStats?.spotifyMonthlyListeners || 0;
  const fameMomentum =
    followersNow >= 10_000_000 || listenersNow >= 10_000_000
      ? 0.02
      : followersNow >= 1_500_000 || listenersNow >= 2_000_000
        ? 0.012
        : followersNow >= 250_000
          ? 0.006
          : 0;

  const sectorWaveHash = stableHash(`crypto_wave_${signal.dayKey}_${signal.turnCount}`);
  const aiDepinWave = (((sectorWaveHash % 101) - 38) / 1000) * 1.15; // thiên hướng sóng AI & GPU DePIN sôi động
  const layer1Wave = ((((sectorWaveHash >> 3) % 81) - 38) / 1000) * 0.85;
  const defiRwaWave = ((((sectorWaveHash >> 6) % 75) - 35) / 1000) * 0.75;
  const memeEntWave = ((((sectorWaveHash >> 9) % 141) - 68) / 1000) * 1.25;

  const nextMarketAssets =
    scope === 'charts'
      ? base.marketAssets
      : base.marketAssets.map((asset, idx) => {
          const seedMeta = MARKET_ASSET_SEEDS.find((s) => s.id === asset.id);
          const resolvedCryptoSector = asset.cryptoSector || seedMeta?.cryptoSector;
          const vol = seedMeta?.volatility ?? (asset.kind === 'crypto' ? 0.065 : 0.048);
          const h = stableHash(`${asset.symbol}_${now}_${signal.dayKey}_${idx}`);
          const noise = (((h % 2001) / 1000) - 1) * vol; // -vol..+vol
          let bias = 0;
          if (asset.isStoryLinked) {
            // Cổ phiếu thương hiệu Main (chỉ tồn tại sau khi IPO): biến động sát theo danh tiếng, thành tích BXH, hợp đồng & truyện
            bias +=
              sentiment.showbizBoost * 0.9 +
              chartMomentum +
              contractMomentum +
              fameMomentum;
          } else if (/giải trí|concert|streaming|media/i.test(asset.sector)) {
            bias += sentiment.showbizBoost;
          }
          if (/thời trang/i.test(asset.sector)) {
            bias += sentiment.luxuryBoost;
          }
          if (asset.kind === 'crypto') {
            bias += sentiment.cryptoBias;
            if (resolvedCryptoSector === 'ai_depin') bias += aiDepinWave;
            else if (resolvedCryptoSector === 'layer1') bias += layer1Wave;
            else if (resolvedCryptoSector === 'defi_rwa') bias += defiRwaWave;
            else if (resolvedCryptoSector === 'meme_ent') bias += memeEntWave;
          }
          const deltaPct = Math.max(-0.18, Math.min(0.24, noise + bias));
          const prevPriceUsd = asset.priceUsd;
          const rawNext = Math.max(0.000001, prevPriceUsd * (1 + deltaPct));
          const priceUsd = roundMarketPrice(rawNext);
          const changePct = Number(
            (((priceUsd - prevPriceUsd) / Math.max(0.0000001, prevPriceUsd)) * 100).toFixed(2),
          );
          const history = [...(asset.history || [prevPriceUsd]).slice(-11), priceUsd];

          let storyDriver = asset.storyDriver;
          if (asset.isStoryLinked) {
            const driverParts: string[] = [];
            if (bestChartRank <= 100) driverParts.push(`BXH #${bestChartRank}`);
            if (activeContracts.length > 0) {
              driverParts.push(`${activeContracts.length} HĐ hiệu lực`);
            }
            if (completedContracts.length > 0) {
              driverParts.push(`${completedContracts.length} HĐ hoàn tất`);
            }
            storyDriver =
              changePct >= 1.5
                ? `Tăng trưởng tích cực (${driverParts.join(' · ') || sentiment.summaryReason})`
                : changePct <= -1.5
                  ? `Điều chỉnh theo nhịp thị trường & dư luận`
                  : driverParts.length > 0
                    ? `Ổn định · ${driverParts.join(' · ')}`
                    : sentiment.summaryReason;
          } else if (asset.kind === 'crypto' && Math.abs(changePct) >= 3.2) {
            if (resolvedCryptoSector === 'ai_depin') {
              storyDriver =
                changePct > 0
                  ? 'Sóng AI & hạ tầng GPU DePIN hút mạnh dòng tiền toàn cầu'
                  : 'Nhóm AI & DePIN điều chỉnh sau nhịp tăng nóng';
            } else if (resolvedCryptoSector === 'defi_rwa') {
              storyDriver =
                changePct > 0
                  ? 'Dòng vốn tổ chức đổ vào DeFi & tài sản RWA'
                  : 'Áp lực chốt lời ngắn hạn nhóm DeFi / RWA';
            } else if (resolvedCryptoSector === 'meme_ent') {
              storyDriver =
                changePct > 0
                  ? 'Cộng đồng FOMO đẩy sóng Meme & Giải trí bứt phá'
                  : 'Nhóm Meme đảo chiều biên độ mạnh';
            } else {
              storyDriver =
                changePct > 0
                  ? 'Dòng tiền tổ chức kéo sóng Layer 1 tăng tốc'
                  : 'Áp lực chốt lời ngắn hạn trên thị trường Crypto';
            }
          } else if (Math.abs(changePct) >= 3.5) {
            storyDriver =
              changePct > 0
                ? 'Lực mua bứt phá phiên gần nhất'
                : 'Áp lực chốt lời ngắn hạn';
          }

          return {
            ...asset,
            ...(resolvedCryptoSector ? { cryptoSector: resolvedCryptoSector } : {}),
            prevPriceUsd,
            priceUsd,
            changePct,
            history,
            ...(storyDriver ? { storyDriver } : {}),
          };
        });

  const nextPrivateVal = base.companyFounded
    ? computePrivateCompanyValuation(state, phone, {
        ...base,
        billboard: nextBillboard,
        billboardDaily: nextBillboardDaily,
        melon: nextMelon,
        albums: nextAlbums,
      })
    : base.companyPrivateValuationUsd;

  return {
    ...base,
    billboard: nextBillboard,
    billboardDaily: nextBillboardDaily,
    melon: nextMelon,
    albums: nextAlbums,
    marketAssets: nextMarketAssets,
    ...(typeof nextPrivateVal === 'number'
      ? { companyPrivateValuationUsd: nextPrivateVal }
      : {}),
    ...(scope !== 'market'
      ? {
          lastChartRefreshAt: now,
          lastChartSummary: sentiment.summaryReason,
          lastDailyBillboardCycleKey: currentCycleKey,
          lastDailyBillboardCycleLabel: nextDailyCycleLabel,
          dailyBillboardCycleCount: nextDailyCycleCount,
        }
      : {}),
    ...(scope !== 'charts'
      ? {
          lastMarketRefreshAt: now,
          lastMarketSummary: sentiment.summaryReason,
        }
      : {}),
    lastStorySyncTurnCount: signal.turnCount,
  };
}

/**
 * Tự động cập nhật bảng Billboard Ngày mỗi khi chu kỳ truyện (lượt truyện hoặc ngày trong game)
 * chuyển tiếp so với lần chốt gần nhất, đảm bảo số liệu tăng/giảm stream luôn động theo nhịp truyện.
 */
export function syncBillboardDailyByStoryCycle(
  state: ArkState,
  phone: ShowbizPhoneState,
  options?: { forceCycle?: boolean },
): { economy: ShowbizEconomyState; updated: boolean; cycleLabel: string } {
  const base = ensureShowbizEconomyState(state, phone);
  const clockStamp = getStoryClockStamp(state.memory?.storyClock);
  const turnCount = (state.turns || []).length;
  const currentCycleKey = `${clockStamp.dayKey}::t${turnCount}`;
  const hasDailyBoard =
    Array.isArray(base.billboardDaily) &&
    base.billboardDaily.length >= 80 &&
    base.billboardDaily.some(
      (e) => typeof e.dailyStreams === 'number' && e.dailyStreams > 0,
    );

  if (
    !options?.forceCycle &&
    hasDailyBoard &&
    base.lastDailyBillboardCycleKey === currentCycleKey
  ) {
    return {
      economy: base,
      updated: false,
      cycleLabel:
        base.lastDailyBillboardCycleLabel ||
        `${clockStamp.dateLabel} · Chu kỳ #${base.dailyBillboardCycleCount || 1}`,
    };
  }

  const refreshed = refreshShowbizChartsAndMarket(
    state,
    { ...phone, economy: base },
    'charts',
  );
  return {
    economy: refreshed,
    updated: true,
    cycleLabel:
      refreshed.lastDailyBillboardCycleLabel ||
      `${clockStamp.dateLabel} · Chu kỳ #${refreshed.dailyBillboardCycleCount || 1}`,
  };
}

export function addTrackToShowbizChart(
  economy: ShowbizEconomyState,
  input: {
    board: ShowbizMusicChartBoard;
    title: string;
    artist: string;
    storyNote?: string;
    trackCount?: number;
    releaseType?: ShowbizMusicReleaseType;
  },
): ShowbizEconomyState {
  const title = input.title.trim().slice(0, 84);
  const artist = input.artist.trim().slice(0, 64);
  if (!title || !artist) return economy;
  const now = Date.now();
  const isAlbumsBoard = input.board === 'albums';
  const isDailyBillboard = input.board === 'billboard_daily';
  const list =
    input.board === 'billboard'
      ? economy.billboard
      : isDailyBillboard
        ? economy.billboardDaily || []
        : isAlbumsBoard
          ? economy.albums || []
          : economy.melon;

  const customDailyStreams = 920_000;
  const customPrevDaily = 780_000;
  const customDelta = customDailyStreams - customPrevDaily;
  const customDeltaPct = Number(((customDelta / customPrevDaily) * 100).toFixed(1));

  const entry: ShowbizMusicChartEntry = {
    id: `${input.board}_custom_${now}`,
    board: input.board,
    rank: 100,
    prevRank: 100,
    peakRank: 100,
    weeksOnChart: 1,
    daysOnChart: 1,
    title,
    artist,
    isStoryArtist: true,
    dailyStreams: customDailyStreams,
    ...(isDailyBillboard
      ? {
          prevDailyStreams: customPrevDaily,
          streamDelta: customDelta,
          streamDeltaPct: customDeltaPct,
          streamHistory: [customPrevDaily, customDailyStreams],
          lastCycleLabel: economy.lastDailyBillboardCycleLabel,
        }
      : {}),
    streamsLabel: isAlbumsBoard
      ? `32K units · ${input.trackCount || 6} bài`
      : isDailyBillboard
        ? `${formatCompactCountDot(customDailyStreams)}/ngày`
        : input.board === 'billboard'
          ? '6,4M streams'
          : '180K/ngày',
    ...(isAlbumsBoard
      ? {
          trackCount: input.trackCount || 6,
          releaseType: input.releaseType || 'mixtape',
        }
      : {}),
    trendScore: 48,
    storyNote:
      input.storyNote?.trim() ||
      (isAlbumsBoard
        ? 'Vừa đăng ký tranh hạng trên BXH Album / Mixtape'
        : isDailyBillboard
          ? 'Vừa gia nhập BXH Billboard Ngày theo chu kỳ truyện'
          : 'Vừa đăng ký tranh hạng trên BXH 1–100'),
  };

  const merged = [
    entry,
    ...list.filter(
      (e) =>
        !(
          e.title.toLowerCase() === title.toLowerCase() &&
          e.artist.toLowerCase() === artist.toLowerCase()
        ),
    ),
  ];
  if (isDailyBillboard) {
    merged.sort((a, b) => (b.dailyStreams || 0) - (a.dailyStreams || 0));
  } else {
    merged.sort((a, b) => b.trendScore - a.trendScore);
  }
  const ranked = merged.slice(0, 100).map((item, idx) => ({
    ...item,
    rank: idx + 1,
    peakRank: Math.min(item.peakRank || idx + 1, idx + 1),
  }));

  return {
    ...economy,
    ...(input.board === 'billboard'
      ? { billboard: ranked }
      : isDailyBillboard
        ? { billboardDaily: ranked }
        : isAlbumsBoard
          ? { albums: ranked }
          : { melon: ranked }),
    lastChartRefreshAt: now,
    lastChartSummary: `"${title}" — ${artist} vừa ra mắt trên ${
      input.board === 'billboard'
        ? 'Billboard Hot 100'
        : isDailyBillboard
          ? 'Billboard Ngày'
          : isAlbumsBoard
            ? 'BXH Album / Mixtape'
            : 'Melon Top 100'
    }.`,
  };
}

// ============================================================================
// MARKET TRADING (SYNCED WITH BANK ACCOUNT)
// ============================================================================

export function executeShowbizMarketTrade(
  economy: ShowbizEconomyState,
  input: {
    assetId: string;
    side: 'buy' | 'sell';
    quantity: number;
    account: ShowbizBankAccountMode;
  },
): { ok: true; nextEconomy: ShowbizEconomyState; message: string } | { ok: false; error: string } {
  const asset = economy.marketAssets.find((a) => a.id === input.assetId);
  if (!asset) return { ok: false, error: 'Không tìm thấy mã tài sản này.' };
  const qty = Number(input.quantity);
  if (!Number.isFinite(qty) || qty <= 0) {
    return { ok: false, error: 'Số lượng giao dịch phải lớn hơn 0.' };
  }

  const now = Date.now();
  const totalUsd = Number((qty * asset.priceUsd).toFixed(2));
  const accountBalance =
    input.account === 'company'
      ? economy.companyBalanceUsd
      : economy.personalBalanceUsd;

  const existingIdx = economy.holdings.findIndex((h) => h.assetId === asset.id);
  const existing = existingIdx >= 0 ? economy.holdings[existingIdx] : null;
  const nextHoldings: ShowbizPortfolioHolding[] = economy.holdings.map((h) => ({ ...h }));

  let nextPersonal = economy.personalBalanceUsd;
  let nextCompany = economy.companyBalanceUsd;
  let tx: ShowbizBankTransaction;

  if (input.side === 'buy') {
    if (totalUsd > accountBalance + 0.01) {
      return {
        ok: false,
        error: `Số dư tài khoản ${input.account === 'company' ? 'Công ty' : 'Cá nhân'} không đủ (${formatUsd(accountBalance)}).`,
      };
    }
    if (input.account === 'company') {
      nextCompany = Number((nextCompany - totalUsd).toFixed(2));
    } else {
      nextPersonal = Number((nextPersonal - totalUsd).toFixed(2));
    }

    if (existing) {
      const combinedQty = Number((existing.quantity + qty).toFixed(6));
      const weightedAvg =
        (existing.quantity * existing.avgCostUsd + qty * asset.priceUsd) /
        combinedQty;
      nextHoldings[existingIdx] = {
        ...existing,
        quantity: combinedQty,
        avgCostUsd: Number(weightedAvg.toFixed(4)),
        updatedAt: now,
      };
    } else {
      nextHoldings.unshift({
        assetId: asset.id,
        symbol: asset.symbol,
        quantity: Number(qty.toFixed(6)),
        avgCostUsd: asset.priceUsd,
        updatedAt: now,
      });
    }

    tx = {
      id: `sb_tx_buy_${asset.symbol}_${now}`,
      account: input.account,
      type: 'trade_buy',
      title: `Mua ${qty} ${asset.symbol} (${asset.name})`,
      amountUsd: -totalUsd,
      note: `Khớp lệnh tại ${formatUsd(asset.priceUsd)} / đơn vị`,
      createdAt: now,
    };

    return {
      ok: true,
      nextEconomy: {
        ...economy,
        holdings: nextHoldings,
        personalBalanceUsd: nextPersonal,
        companyBalanceUsd: nextCompany,
        transactions: [tx, ...economy.transactions].slice(0, 120),
      },
      message: `Đã mua ${qty} ${asset.symbol} với tổng giá trị ${formatUsd(totalUsd)}.`,
    };
  }

  // SELL
  if (!existing || existing.quantity < qty - 1e-6) {
    return {
      ok: false,
      error: `Bạn đang nắm ${existing ? existing.quantity : 0} ${asset.symbol}, không đủ để bán ${qty}.`,
    };
  }

  const remaining = Number((existing.quantity - qty).toFixed(6));
  if (remaining <= 1e-5) {
    nextHoldings.splice(existingIdx, 1);
  } else {
    nextHoldings[existingIdx] = {
      ...existing,
      quantity: remaining,
      updatedAt: now,
    };
  }

  if (input.account === 'company') {
    nextCompany = Number((nextCompany + totalUsd).toFixed(2));
  } else {
    nextPersonal = Number((nextPersonal + totalUsd).toFixed(2));
  }

  const realizedPnl = Number(((asset.priceUsd - existing.avgCostUsd) * qty).toFixed(2));
  tx = {
    id: `sb_tx_sell_${asset.symbol}_${now}`,
    account: input.account,
    type: 'trade_sell',
    title: `Bán ${qty} ${asset.symbol} (${asset.name})`,
    amountUsd: totalUsd,
    note: `Khớp lệnh ${formatUsd(asset.priceUsd)} · Lãi/lỗ: ${formatUsd(realizedPnl, { signed: true })}`,
    createdAt: now,
  };

  return {
    ok: true,
    nextEconomy: {
      ...economy,
      holdings: nextHoldings,
      personalBalanceUsd: nextPersonal,
      companyBalanceUsd: nextCompany,
      transactions: [tx, ...economy.transactions].slice(0, 120),
    },
    message: `Đã bán ${qty} ${asset.symbol}, thu về ${formatUsd(totalUsd)} (${formatUsd(realizedPnl, { signed: true })}).`,
  };
}

// ============================================================================
// VISUAL METADATA FORMATTER & FASHION BST / MULTI-SLOT VENTURE ENGINE
// ============================================================================

export function formatVisualImageMetaSummary(
  meta?: ShowbizVisualImageMeta | null,
  fallbackCaption?: string,
): string {
  const parts: string[] = [];
  if (meta?.objectType?.trim()) parts.push(`Loại: ${meta.objectType.trim()}`);
  if (meta?.colors?.trim()) parts.push(`Màu sắc: ${meta.colors.trim()}`);
  if (meta?.styleOrMaterial?.trim()) {
    parts.push(`Kiểu dáng/Chất liệu: ${meta.styleOrMaterial.trim()}`);
  }
  if (meta?.keyDetails?.trim()) {
    parts.push(`Chi tiết nổi bật: ${meta.keyDetails.trim()}`);
  }
  const cap = meta?.caption?.trim() || fallbackCaption?.trim();
  if (cap) parts.push(`Ghi chú: ${cap}`);
  if (meta?.imageRef?.trim()) parts.push(`Tệp/Ref: ${meta.imageRef.trim()}`);
  return parts.join(' | ');
}

export const SHOWBIZ_FASHION_LINE_LABELS: Record<ShowbizFashionProductType, string> = {
  shoes: 'Giày dép (Sneaker / Boots / Loafer)',
  tops: 'Áo (Tee / Hoodie / Jacket / Shirt)',
  bottoms_set: 'Quần & Set Outfit',
  accessories: 'Phụ kiện & Túi xách',
  custom: 'Dòng sản phẩm riêng',
};

export const SHOWBIZ_FASHION_SUBSTYLE_PRESETS: Record<ShowbizFashionProductType, string[]> = {
  shoes: [
    'Low-Top Court Sneaker',
    'High-Top Basketball',
    'Chunky Dad Runner',
    'Technical Trail Sneaker',
    'Chelsea / Combat Boots',
    'Penny Loafer',
    'Luxury Slides',
  ],
  tops: ['Oversized Hoodie', 'Graphic Tee', 'Bomber Jacket', 'Varsity Jacket', 'Tailored Shirt'],
  bottoms_set: ['Cargo Pants', 'Wide-Leg Denim', 'Tracksuit Set', 'Tailored Suit Set'],
  accessories: ['Crossbody Bag', 'Acetate Shades', 'Silver Chain', 'Cap / Beanie'],
  custom: ['Limited Capsule', 'Collector Edition'],
};

export interface VentureFinancialSnapshot {
  hasItems: boolean;
  totalBatchQty: number;
  totalSoldQty: number;
  remainingQty: number;
  sellThroughPct: number;
  projectedGrossRevenueUsd: number;
  actualGrossRevenueUsd: number;
  totalProductionCostUsd: number;
  totalOperatingCostUsd: number;
  netProfitUsd: number;
}

export function computeVentureFinancialSnapshot(
  venture: ShowbizBusinessVenture,
): VentureFinancialSnapshot {
  const items = Array.isArray(venture.items) ? venture.items : [];
  if (items.length === 0) {
    const rev = venture.totalRevenueUsd ?? Math.max(0, venture.totalProfitUsd);
    const ops = venture.totalOperatingCostUsd ?? 0;
    return {
      hasItems: false,
      totalBatchQty: 0,
      totalSoldQty: 0,
      remainingQty: 0,
      sellThroughPct: 0,
      projectedGrossRevenueUsd: Math.round(venture.investedUsd * (1 + venture.monthlyYieldPct / 100)),
      actualGrossRevenueUsd: Number(rev.toFixed(2)),
      totalProductionCostUsd: venture.productionCostUsd ?? venture.investedUsd,
      totalOperatingCostUsd: Number(ops.toFixed(2)),
      netProfitUsd: Number(venture.totalProfitUsd.toFixed(2)),
    };
  }

  let totalBatchQty = 0;
  let totalSoldQty = 0;
  let projectedGrossRevenueUsd = 0;
  let itemActualRevenueUsd = 0;
  let itemProdCostUsd = 0;

  for (const it of items) {
    const batch = Math.max(1, Math.round(it.batchQty || 0));
    const sold = Math.min(batch, Math.max(0, Math.round(it.soldQty || 0)));
    const price = Math.max(1, Number(it.unitPriceUsd) || 0);
    const cost = Math.max(0, Number(it.unitCostUsd) || 0);
    totalBatchQty += batch;
    totalSoldQty += sold;
    projectedGrossRevenueUsd += batch * price;
    itemActualRevenueUsd += sold * price;
    itemProdCostUsd += batch * cost;
  }

  const actualGrossRevenueUsd = Math.max(
    Number((venture.totalRevenueUsd || 0).toFixed(2)),
    Number(itemActualRevenueUsd.toFixed(2)),
  );
  const totalProductionCostUsd =
    typeof venture.productionCostUsd === 'number' && venture.productionCostUsd > 0
      ? venture.productionCostUsd
      : Number(itemProdCostUsd.toFixed(2));
  const totalOperatingCostUsd = Number((venture.totalOperatingCostUsd || 0).toFixed(2));
  const marketingCostUsd = Number((venture.marketingCostUsd || 0).toFixed(2));
  const netProfitUsd = Number(
    (
      actualGrossRevenueUsd -
      totalProductionCostUsd -
      marketingCostUsd -
      totalOperatingCostUsd
    ).toFixed(2),
  );
  const sellThroughPct =
    totalBatchQty > 0 ? Math.min(100, Math.round((totalSoldQty / totalBatchQty) * 100)) : 0;

  return {
    hasItems: true,
    totalBatchQty,
    totalSoldQty,
    remainingQty: Math.max(0, totalBatchQty - totalSoldQty),
    sellThroughPct,
    projectedGrossRevenueUsd: Number(projectedGrossRevenueUsd.toFixed(2)),
    actualGrossRevenueUsd,
    totalProductionCostUsd,
    totalOperatingCostUsd,
    netProfitUsd,
  };
}

export interface FashionVentureEstimateInput {
  name: string;
  category: ShowbizBusinessCategory;
  fashionLine?: ShowbizFashionProductType;
  items: Array<{
    id: string;
    name: string;
    productType: ShowbizFashionProductType;
    subStyle?: string;
    unitPriceUsd?: number;
    unitCostUsd?: number;
    batchQty?: number;
    imageMeta?: ShowbizVisualImageMeta;
  }>;
}

export interface FashionVentureEstimateResult {
  items: Array<{
    id: string;
    unitPriceUsd: number;
    unitCostUsd: number;
    batchQty: number;
  }>;
  operatingCostPerCycleUsd: number;
  marketingCostUsd: number;
  aiDemandScore: number;
  monthlyYieldPct: number;
  projectionNote: string;
  source: 'ai' | 'heuristic';
}

export function estimateFashionVentureDraft(
  state: ArkState,
  phone: ShowbizPhoneState,
  draft: FashionVentureEstimateInput,
): FashionVentureEstimateResult {
  const followers = Math.max(
    phone.creatorStats?.instaFollowers || 0,
    phone.creatorStats?.spotifyMonthlyListeners || 0,
    15_000,
  );
  const hasTopChart =
    (phone.economy?.billboard || []).some((e) => e.isStoryArtist && e.rank <= 20) ||
    (phone.storyChartAchievements || []).some((a) => a.rank <= 10);

  // Fame tier multiplier (0.85 -> 2.4)
  const fameFactor =
    followers >= 10_000_000
      ? 2.2
      : followers >= 2_000_000
        ? 1.75
        : followers >= 500_000
          ? 1.38
          : followers >= 100_000
            ? 1.12
            : 0.92;
  const chartBonusScore = hasTopChart ? 11 : 0;
  const aiDemandScore = Math.min(
    96,
    Math.max(42, Math.round(52 + fameFactor * 16 + chartBonusScore)),
  );

  const defaultUnitProfile = (
    pType: ShowbizFashionProductType,
    subStyle?: string,
  ): { price: number; cost: number; batch: number } => {
    const sub = (subStyle || '').toLowerCase();
    if (pType === 'shoes') {
      const isBoots = /boot|loafer|leather/.test(sub);
      const basePrice = isBoots ? 240 : 185;
      return {
        price: Math.round(basePrice * (0.85 + fameFactor * 0.22)),
        cost: Math.round((isBoots ? 74 : 56) * (0.9 + fameFactor * 0.08)),
        batch: Math.round((isBoots ? 180 : 320) * fameFactor),
      };
    }
    if (pType === 'tops') {
      const isJacket = /jacket|bomber|varsity/.test(sub);
      const isHoodie = /hoodie/.test(sub);
      const basePrice = isJacket ? 210 : isHoodie ? 125 : 68;
      return {
        price: Math.round(basePrice * (0.85 + fameFactor * 0.2)),
        cost: Math.round((isJacket ? 64 : isHoodie ? 38 : 20) * (0.9 + fameFactor * 0.08)),
        batch: Math.round((isJacket ? 220 : 420) * fameFactor),
      };
    }
    if (pType === 'bottoms_set') {
      return {
        price: Math.round(155 * (0.85 + fameFactor * 0.2)),
        cost: Math.round(48 * (0.9 + fameFactor * 0.08)),
        batch: Math.round(280 * fameFactor),
      };
    }
    if (pType === 'accessories') {
      return {
        price: Math.round(95 * (0.85 + fameFactor * 0.2)),
        cost: Math.round(26 * (0.9 + fameFactor * 0.08)),
        batch: Math.round(460 * fameFactor),
      };
    }
    return {
      price: Math.round(135 * (0.85 + fameFactor * 0.18)),
      cost: Math.round(42 * (0.9 + fameFactor * 0.08)),
      batch: Math.round(260 * fameFactor),
    };
  };

  const suggestedItems = draft.items.map((it) => {
    const prof = defaultUnitProfile(it.productType, it.subStyle);
    const hasDetails = Boolean(
      it.imageMeta?.colors || it.imageMeta?.styleOrMaterial || it.imageMeta?.keyDetails,
    );
    const premiumMult = hasDetails ? 1.08 : 1;
    const unitPriceUsd = Math.max(
      20,
      Math.round((it.unitPriceUsd && it.unitPriceUsd > 0 ? it.unitPriceUsd : prof.price) * premiumMult),
    );
    const unitCostUsd = Math.max(
      8,
      Math.min(
        Math.round(unitPriceUsd * 0.55),
        Math.round(it.unitCostUsd && it.unitCostUsd > 0 ? it.unitCostUsd : prof.cost),
      ),
    );
    const batchQty = Math.max(
      20,
      Math.round(it.batchQty && it.batchQty > 0 ? it.batchQty : prof.batch),
    );
    return {
      id: it.id,
      unitPriceUsd,
      unitCostUsd,
      batchQty,
    };
  });

  const totalProdCost = suggestedItems.reduce(
    (s, it) => s + it.unitCostUsd * it.batchQty,
    0,
  );
  const totalProjectedRev = suggestedItems.reduce(
    (s, it) => s + it.unitPriceUsd * it.batchQty,
    0,
  );
  const marketingCostUsd = Math.max(
    600,
    Math.round(totalProdCost * 0.18),
  );
  const operatingCostPerCycleUsd = Math.max(
    180,
    Math.round(totalProdCost * 0.032),
  );
  const estMarginPct =
    totalProdCost > 0
      ? Math.max(8, Math.min(48, Math.round(((totalProjectedRev - totalProdCost) / totalProdCost) * 18)))
      : 14;

  const mcName = getShowbizMcProfile(state).name || 'Main';
  return {
    items: suggestedItems,
    operatingCostPerCycleUsd,
    marketingCostUsd,
    aiDemandScore,
    monthlyYieldPct: estMarginPct,
    projectionNote: `Sức mua ước tính ${aiDemandScore}/100 theo độ phủ của ${mcName}${hasTopChart ? ' (+hiệu ứng BXH Top)' : ''}. Doanh thu gộp dự kiến khi bán hết lô: ${formatUsd(totalProjectedRev)}.`,
    source: 'heuristic',
  };
}

export async function estimateFashionVentureWithAi(
  state: ArkState,
  phone: ShowbizPhoneState,
  draft: FashionVentureEstimateInput,
): Promise<FashionVentureEstimateResult> {
  const fallback = estimateFashionVentureDraft(state, phone, draft);
  try {
    const mc = getShowbizMcProfile(state);
    const followers = phone.creatorStats?.instaFollowers || 0;
    const listeners = phone.creatorStats?.spotifyMonthlyListeners || 0;
    const itemDesc = draft.items
      .map(
        (it, idx) =>
          `${idx + 1}. id="${it.id}", tên="${it.name || 'Mẫu mới'}", loại=${it.productType}/${it.subStyle || ''}, mô tả="${formatVisualImageMetaSummary(it.imageMeta) || 'chưa ghi'}", hiện nhập: giá=$${it.unitPriceUsd || 0}, vốn=$${it.unitCostUsd || 0}, lô=${it.batchQty || 0}`,
      )
      .join('\n');
    const prompt = [
      `Hãy ước tính giá bán lẻ (USD), chi phí sản xuất/đơn vị (USD), số lượng lô hợp lý, chi phí marketing, chi phí vận hành mỗi ngày/kỳ và điểm sức mua (1-100) cho dự án/BST của nghệ sĩ ${mc.name} (IG: ${formatCompactCountDot(followers)}, Spotify: ${formatCompactCountDot(listeners)}).`,
      `Tên dự án/BST: "${draft.name || 'BST Mới'}" · Ngành: ${draft.category}`,
      `Danh sách sản phẩm:\n${itemDesc}`,
      `Trả về JSON duy nhất đúng cấu trúc: {"aiDemandScore":number,"marketingCostUsd":number,"operatingCostPerCycleUsd":number,"projectionNote":string,"items":[{"id":string,"unitPriceUsd":number,"unitCostUsd":number,"batchQty":number}]}`,
    ].join('\n');

    const raw = await callAiJsonOrText(state, prompt, {
      systemPrompt:
        'Bạn là cố vấn kinh doanh thời trang & thương hiệu nghệ sĩ thực tế. Chỉ trả về JSON hợp lệ, số liệu thực tế theo tầm vóc nghệ sĩ, không giải thích thêm.',
      maxTokens: 700,
      timeoutMs: 14_000,
    });
    if (!raw) return fallback;
    const clean = raw
      .replace(/```(?:json)?/gi, '')
      .replace(/```/g, '')
      .trim();
    const s = clean.indexOf('{');
    const e = clean.lastIndexOf('}');
    if (s < 0 || e <= s) return fallback;
    const parsed = JSON.parse(clean.slice(s, e + 1)) as Record<string, unknown>;
    const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
    const byId = new Map<string, Record<string, unknown>>();
    for (const r of rawItems) {
      if (r && typeof r === 'object' && typeof (r as Record<string, unknown>).id === 'string') {
        byId.set(String((r as Record<string, unknown>).id), r as Record<string, unknown>);
      }
    }
    const mergedItems = fallback.items.map((fb) => {
      const aiIt = byId.get(fb.id);
      if (!aiIt) return fb;
      const p = Number(aiIt.unitPriceUsd);
      const c = Number(aiIt.unitCostUsd);
      const q = Number(aiIt.batchQty);
      const unitPriceUsd = Number.isFinite(p) && p >= 12 && p <= 5000 ? Math.round(p) : fb.unitPriceUsd;
      const unitCostUsd =
        Number.isFinite(c) && c >= 4 && c < unitPriceUsd * 0.85
          ? Math.round(c)
          : Math.min(fb.unitCostUsd, Math.round(unitPriceUsd * 0.45));
      const batchQty = Number.isFinite(q) && q >= 10 && q <= 50_000 ? Math.round(q) : fb.batchQty;
      return { id: fb.id, unitPriceUsd, unitCostUsd, batchQty };
    });
    const aiDemandScore =
      typeof parsed.aiDemandScore === 'number' && Number.isFinite(parsed.aiDemandScore)
        ? Math.min(98, Math.max(30, Math.round(parsed.aiDemandScore)))
        : fallback.aiDemandScore;
    const marketingCostUsd =
      typeof parsed.marketingCostUsd === 'number' &&
      Number.isFinite(parsed.marketingCostUsd) &&
      parsed.marketingCostUsd >= 200
        ? Math.round(parsed.marketingCostUsd)
        : fallback.marketingCostUsd;
    const operatingCostPerCycleUsd =
      typeof parsed.operatingCostPerCycleUsd === 'number' &&
      Number.isFinite(parsed.operatingCostPerCycleUsd) &&
      parsed.operatingCostPerCycleUsd >= 50
        ? Math.round(parsed.operatingCostPerCycleUsd)
        : fallback.operatingCostPerCycleUsd;
    const projectionNote =
      typeof parsed.projectionNote === 'string' && parsed.projectionNote.trim()
        ? parsed.projectionNote.trim().slice(0, 240)
        : fallback.projectionNote;

    return {
      items: mergedItems,
      marketingCostUsd,
      operatingCostPerCycleUsd,
      aiDemandScore,
      monthlyYieldPct: fallback.monthlyYieldPct,
      projectionNote,
      source: 'ai',
    };
  } catch {
    return fallback;
  }
}

// ============================================================================
// BANK & BUSINESS VENTURE OPERATIONS
// ============================================================================

export function launchShowbizBusinessVenture(
  economy: ShowbizEconomyState,
  input: {
    name: string;
    category: ShowbizBusinessCategory;
    account: ShowbizBankAccountMode;
    capitalUsd: number;
    monthlyYieldPct?: number;
    riskLevel?: 'low' | 'medium' | 'high';
    dropCode?: string;
    fashionLine?: ShowbizFashionProductType;
    fashionHouseId?: string;
    fashionHouseName?: string;
    linkedVentureIds?: string[];
    items?: ShowbizVentureProductItem[];
    maxProductSlots?: number;
    maxTotalUnitsCap?: number;
    productionCostUsd?: number;
    operatingCostPerCycleUsd?: number;
    marketingCostUsd?: number;
    aiDemandScore?: number;
    aiProjectionNote?: string;
    coverImageData?: string;
    coverThumbData?: string;
    imageMeta?: ShowbizVisualImageMeta;
    initialStoryDayKey?: string;
  },
): { ok: true; nextEconomy: ShowbizEconomyState; venture: ShowbizBusinessVenture } | { ok: false; error: string } {
  const name = input.name.trim().slice(0, 84);
  if (!name) return { ok: false, error: 'Hãy nhập tên dự án hoặc BST kinh doanh.' };

  const cleanItems = Array.isArray(input.items)
    ? input.items
        .filter((it) => it && it.name.trim().length > 0 && it.batchQty > 0 && it.unitPriceUsd > 0)
        .map((it, idx) => ({
          ...it,
          id: it.id || `vitem_${Date.now()}_${idx}`,
          name: it.name.trim().slice(0, 90),
          unitPriceUsd: Number(Math.max(1, it.unitPriceUsd).toFixed(2)),
          unitCostUsd: Number(Math.max(0, it.unitCostUsd).toFixed(2)),
          batchQty: Math.max(1, Math.round(it.batchQty)),
          soldQty: Math.min(Math.max(1, Math.round(it.batchQty)), Math.max(0, Math.round(it.soldQty || 0))),
        }))
    : undefined;

  const computedProdCost =
    cleanItems && cleanItems.length > 0
      ? Number(
          cleanItems
            .reduce((sum, it) => sum + it.unitCostUsd * it.batchQty, 0)
            .toFixed(2),
        )
      : input.productionCostUsd;
  const marketingCost = Math.max(0, Number(input.marketingCostUsd || 0));
  const effectiveCapital =
    cleanItems && cleanItems.length > 0 && computedProdCost && computedProdCost > 0
      ? Number((computedProdCost + marketingCost).toFixed(2))
      : Number(input.capitalUsd);

  if (!Number.isFinite(effectiveCapital) || effectiveCapital < 500) {
    return { ok: false, error: 'Tổng vốn / chi phí sản xuất khởi tạo tối thiểu là $500.' };
  }

  const balance =
    input.account === 'company'
      ? economy.companyBalanceUsd
      : economy.personalBalanceUsd;
  if (effectiveCapital > balance + 0.01) {
    return {
      ok: false,
      error: `Số dư tài khoản ${input.account === 'company' ? 'Công ty' : 'Cá nhân'} không đủ (cần ${formatUsd(effectiveCapital)}, hiện có ${formatUsd(balance)}).`,
    };
  }

  const now = Date.now();
  const tpl = SHOWBIZ_BUSINESS_TEMPLATES.find((t) => t.category === input.category);
  const dropCode =
    input.dropCode?.trim().slice(0, 36) ||
    (input.category === 'fashion_brand'
      ? `BST-${String(now).slice(-4)}`
      : undefined);

  const resolvedHouse =
    input.category === 'fashion_brand' || input.fashionHouseId || input.fashionHouseName
      ? resolveFashionHouseTarget(economy, input.fashionHouseId, input.fashionHouseName)
      : undefined;

  const venture: ShowbizBusinessVenture = {
    id: `sb_biz_${now}`,
    name,
    category: input.category,
    account: input.account,
    ...(dropCode ? { dropCode } : {}),
    ...(input.fashionLine ? { fashionLine: input.fashionLine } : {}),
    ...(resolvedHouse
      ? {
          fashionHouseId: resolvedHouse.brandId,
          fashionHouseName: resolvedHouse.brandName,
        }
      : {}),
    ...(Array.isArray(input.linkedVentureIds) && input.linkedVentureIds.length > 0
      ? {
          linkedVentureIds: Array.from(
            new Set(
              input.linkedVentureIds.filter((id) =>
                economy.ventures.some((ev) => ev.id === id && ev.status !== 'exited'),
              ),
            ),
          ).slice(0, 6),
        }
      : {}),
    ...(input.category === 'fashion_brand' ? { isCollection: true } : {}),
    ...(cleanItems && cleanItems.length > 0
      ? {
          items: cleanItems.map((it) => ({
            ...it,
            editionTier: it.editionTier || 'gr',
            ...(resolvedHouse && !it.fashionHouseId
              ? {
                  fashionHouseId: resolvedHouse.brandId,
                  fashionHouseName: resolvedHouse.brandName,
                }
              : {}),
          })),
        }
      : {}),
    ...(input.category === 'fashion_brand' || typeof input.maxProductSlots === 'number'
      ? {
          maxProductSlots: Math.max(
            cleanItems?.length || 1,
            Math.round(input.maxProductSlots || DEFAULT_FASHION_MAX_SLOTS),
          ),
        }
      : {}),
    ...(input.category === 'fashion_brand' || typeof input.maxTotalUnitsCap === 'number'
      ? {
          maxTotalUnitsCap: Math.max(
            cleanItems?.reduce((s, x) => s + x.batchQty, 0) || 100,
            Math.round(input.maxTotalUnitsCap || DEFAULT_FASHION_MAX_UNITS_CAP),
          ),
        }
      : {}),
    ...(typeof computedProdCost === 'number' && computedProdCost > 0
      ? { productionCostUsd: computedProdCost }
      : {}),
    ...(typeof input.operatingCostPerCycleUsd === 'number' && input.operatingCostPerCycleUsd >= 0
      ? { operatingCostPerCycleUsd: Number(input.operatingCostPerCycleUsd.toFixed(2)) }
      : {}),
    ...(marketingCost > 0 ? { marketingCostUsd: Number(marketingCost.toFixed(2)) } : {}),
    totalRevenueUsd: 0,
    totalOperatingCostUsd: 0,
    ...(typeof input.aiDemandScore === 'number'
      ? { aiDemandScore: Math.min(100, Math.max(1, Math.round(input.aiDemandScore))) }
      : {}),
    ...(input.aiProjectionNote?.trim()
      ? { aiProjectionNote: input.aiProjectionNote.trim().slice(0, 260) }
      : {}),
    ...(input.initialStoryDayKey ? { lastSettledStoryDayKey: input.initialStoryDayKey } : {}),
    settledDayKeys: [],
    ...(input.coverImageData ? { coverImageData: input.coverImageData } : {}),
    ...(input.coverThumbData ? { coverThumbData: input.coverThumbData } : {}),
    ...(input.imageMeta ? { imageMeta: input.imageMeta } : {}),
    investedUsd: Number(effectiveCapital.toFixed(2)),
    valuationUsd: Number(effectiveCapital.toFixed(2)),
    monthlyYieldPct: input.monthlyYieldPct ?? tpl?.defaultYieldPct ?? 12,
    riskLevel: input.riskLevel ?? tpl?.riskLevel ?? 'medium',
    status: 'active',
    cyclesSettled: 0,
    totalProfitUsd: 0,
    lastStoryImpact:
      cleanItems && cleanItems.length > 0
        ? `Mở bán ${cleanItems.length} mẫu (${cleanItems.reduce((s, x) => s + x.batchQty, 0)} sản phẩm)${resolvedHouse ? ` tại ${resolvedHouse.brandName}` : ''} · Tự động cập nhật theo thời gian truyện`
        : 'Mới khởi chạy, sẵn sàng chốt dòng tiền kỳ đầu',
    createdAt: now,
    updatedAt: now,
  };

  const tx: ShowbizBankTransaction = {
    id: `sb_tx_biz_start_${now}`,
    account: input.account,
    type: 'business_invest',
    title: `Khởi chạy ${dropCode ? `[${dropCode}] ` : ''}${name}`,
    amountUsd: -Number(effectiveCapital.toFixed(2)),
    note:
      cleanItems && cleanItems.length > 0
        ? `${getBusinessCategoryLabel(input.category)} · SX ${formatUsd(computedProdCost || 0)} + MKT ${formatUsd(marketingCost)}`
        : `${getBusinessCategoryLabel(input.category)} · Giải ngân vốn`,
    createdAt: now,
  };

  const linkedIdsSet = new Set(venture.linkedVentureIds || []);
  const syncedExistingVentures = economy.ventures.map((ev) => {
    if (!linkedIdsSet.has(ev.id)) return ev;
    const nextLinks = Array.from(new Set([...(ev.linkedVentureIds || []), venture.id])).slice(0, 8);
    const boostedDemand = Math.min(100, (ev.aiDemandScore ?? 72) + 5);
    return {
      ...ev,
      linkedVentureIds: nextLinks,
      aiDemandScore: boostedDemand,
      lastStoryImpact: `🔗 Full Lookbook: Đã liên kết đồng bộ cùng "${venture.name}" (+5 sức mua & +15% tỷ lệ chuyển đổi).`,
      updatedAt: now,
    };
  });
  if (linkedIdsSet.size > 0) {
    venture.aiDemandScore = Math.min(100, (venture.aiDemandScore ?? 74) + 5);
  }
  const nextVentures = [venture, ...syncedExistingVentures].slice(0, 30);
  const nextPublishedShop = mergePublishedFashionShopProducts(economy, nextVentures);

  return {
    ok: true,
    venture,
    nextEconomy: {
      ...economy,
      personalBalanceUsd:
        input.account === 'personal'
          ? Number((economy.personalBalanceUsd - effectiveCapital).toFixed(2))
          : economy.personalBalanceUsd,
      companyBalanceUsd:
        input.account === 'company'
          ? Number((economy.companyBalanceUsd - effectiveCapital).toFixed(2))
          : economy.companyBalanceUsd,
      ventures: nextVentures,
      publishedFashionShopProducts: nextPublishedShop,
      transactions: [tx, ...economy.transactions].slice(0, 120),
    },
  };
}

export function updateShowbizBusinessVenture(
  economy: ShowbizEconomyState,
  ventureId: string,
  patch: Partial<
    Pick<
      ShowbizBusinessVenture,
      | 'name'
      | 'dropCode'
      | 'fashionLine'
      | 'items'
      | 'maxProductSlots'
      | 'maxTotalUnitsCap'
      | 'operatingCostPerCycleUsd'
      | 'marketingCostUsd'
      | 'aiDemandScore'
      | 'aiProjectionNote'
      | 'status'
      | 'coverImageData'
      | 'coverThumbData'
      | 'imageMeta'
    >
  >,
): ShowbizEconomyState {
  const idx = economy.ventures.findIndex((v) => v.id === ventureId);
  if (idx < 0) return economy;
  const cur = economy.ventures[idx];
  const nextVentures = [...economy.ventures];
  nextVentures[idx] = {
    ...cur,
    ...patch,
    updatedAt: Date.now(),
  };
  return {
    ...economy,
    ventures: nextVentures,
  };
}

/**
 * Liên kết hoặc gỡ liên kết chéo 2 chiều giữa 2 dự án / BST thời trang (Full Lookbook: VD Quần áo + Giày dép).
 * Khi liên kết thành công, cả 2 dự án cùng nhận cộng hưởng sức mua (+5 aiDemandScore) và +15% tỷ lệ chuyển đổi mỗi kỳ chốt.
 */
export function toggleLinkedShowbizVentures(
  economy: ShowbizEconomyState,
  ventureIdA: string,
  ventureIdB: string,
): {
  ok: boolean;
  linked: boolean;
  nextEconomy: ShowbizEconomyState;
  partnerName?: string;
} {
  if (!ventureIdA || !ventureIdB || ventureIdA === ventureIdB) {
    return { ok: false, linked: false, nextEconomy: economy };
  }
  const vA = economy.ventures.find((v) => v.id === ventureIdA);
  const vB = economy.ventures.find((v) => v.id === ventureIdB);
  if (!vA || !vB) {
    return { ok: false, linked: false, nextEconomy: economy };
  }

  const alreadyLinked =
    (vA.linkedVentureIds || []).includes(ventureIdB) ||
    (vB.linkedVentureIds || []).includes(ventureIdA);
  const now = Date.now();

  const nextVentures = economy.ventures.map((v) => {
    if (v.id !== ventureIdA && v.id !== ventureIdB) return v;
    const other = v.id === ventureIdA ? vB : vA;
    const curLinks = Array.isArray(v.linkedVentureIds) ? v.linkedVentureIds : [];
    const nextLinks = alreadyLinked
      ? curLinks.filter((id) => id !== other.id)
      : Array.from(new Set([...curLinks, other.id])).slice(0, 8);
    const curDemand = typeof v.aiDemandScore === 'number' ? v.aiDemandScore : 72;
    const nextDemand = alreadyLinked
      ? Math.max(40, curDemand - 5)
      : Math.min(100, curDemand + 5);
    return {
      ...v,
      linkedVentureIds: nextLinks.length > 0 ? nextLinks : undefined,
      aiDemandScore: nextDemand,
      lastStoryImpact: alreadyLinked
        ? `Đã gỡ liên kết Full Lookbook với "${other.name}".`
        : `🔗 Full Lookbook: Đã liên kết đồng bộ cùng "${other.name}" (+5 sức mua & +15% chuyển đổi đơn).`,
      updatedAt: now,
    };
  });

  return {
    ok: true,
    linked: !alreadyLinked,
    partnerName: vB.name,
    nextEconomy: {
      ...economy,
      ventures: nextVentures,
    },
  };
}

export function addProductItemToShowbizVenture(
  economy: ShowbizEconomyState,
  ventureId: string,
  item: ShowbizVentureProductItem,
):
  | {
      ok: true;
      nextEconomy: ShowbizEconomyState;
      updatedVenture: ShowbizBusinessVenture;
      addedItem: ShowbizVentureProductItem;
      productionCostUsd: number;
    }
  | { ok: false; error: string } {
  const idx = economy.ventures.findIndex((v) => v.id === ventureId);
  if (idx < 0) return { ok: false, error: 'Không tìm thấy dự án cần thêm mẫu sản phẩm.' };
  const venture = economy.ventures[idx];
  if (venture.status === 'exited') {
    return { ok: false, error: 'Dự án đã thoái vốn, không thể bổ sung thêm mẫu sản phẩm.' };
  }

  const cleanName = item.name.trim().slice(0, 90);
  if (!cleanName) return { ok: false, error: 'Hãy nhập tên mẫu sản phẩm.' };

  const unitPriceUsd = Number(Math.max(1, Number(item.unitPriceUsd) || 0).toFixed(2));
  const unitCostUsd = Number(Math.max(0, Number(item.unitCostUsd) || 0).toFixed(2));
  const batchQty = Math.max(1, Math.round(Number(item.batchQty) || 0));

  const cap = getVentureCapacityInfo(venture);
  if (cap.usedSlots >= Math.max(24, cap.maxSlots)) {
    return {
      ok: false,
      error: `Dự án "${venture.name}" đã đạt tối đa ${Math.max(24, cap.maxSlots)} mẫu sản phẩm. Hãy mở BST mới.`,
    };
  }

  const addedProdCost = Number((unitCostUsd * batchQty).toFixed(2));
  const accountBalance =
    venture.account === 'company' ? economy.companyBalanceUsd : economy.personalBalanceUsd;
  if (addedProdCost > accountBalance + 0.01) {
    return {
      ok: false,
      error: `Số dư tài khoản ${venture.account === 'company' ? 'Công ty' : 'Cá nhân'} không đủ vốn sản xuất mẫu này (cần ${formatUsd(addedProdCost)}, hiện có ${formatUsd(accountBalance)}).`,
    };
  }

  const now = Date.now();
  const resolvedHouse = resolveFashionHouseTarget(
    economy,
    item.fashionHouseId || venture.fashionHouseId,
    item.fashionHouseName || venture.fashionHouseName,
  );
  const cleanItem: ShowbizVentureProductItem = {
    ...item,
    id: item.id || `vitem_${now}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    editionTier: item.editionTier || 'gr',
    unitPriceUsd,
    unitCostUsd,
    batchQty,
    soldQty: Math.min(batchQty, Math.max(0, Math.round(item.soldQty || 0))),
    fashionHouseId: resolvedHouse.brandId,
    fashionHouseName: resolvedHouse.brandName,
  };

  const nextItems = [...(venture.items || []), cleanItem];
  const nextTotalUnits = nextItems.reduce((sum, it) => sum + Math.max(0, it.batchQty), 0);
  const nextMaxSlots = Math.max(cap.maxSlots, nextItems.length + 2, 16);
  const nextMaxUnitsCap = Math.max(cap.maxUnits, nextTotalUnits + 1000);
  const prevProdCost =
    typeof venture.productionCostUsd === 'number' && venture.productionCostUsd > 0
      ? venture.productionCostUsd
      : (venture.items || []).reduce((s, it) => s + it.unitCostUsd * it.batchQty, 0);
  const nextProdCost = Number((prevProdCost + addedProdCost).toFixed(2));
  const nextInvested = Number((venture.investedUsd + addedProdCost).toFixed(2));
  const valuationLift = Number(
    (
      addedProdCost +
      (cleanItem.expertReview ? Math.max(0, cleanItem.expertReview.demandBoostDelta) * 180 : 0)
    ).toFixed(2),
  );
  const nextValuation = Number((venture.valuationUsd + valuationLift).toFixed(2));
  const baseDemand = venture.aiDemandScore ?? 72;
  const demandDelta = cleanItem.expertReview
    ? Math.round(cleanItem.expertReview.demandBoostDelta * 0.65)
    : 1;
  const nextDemandScore = Math.max(32, Math.min(98, baseDemand + demandDelta));

  const reviewBadge = cleanItem.expertReview
    ? ` · Chuyên gia ${cleanItem.expertReview.overallScore}/100 (Hạng ${cleanItem.expertReview.grade})`
    : '';
  const originText =
    cleanItem.origin === 'custom_design'
      ? 'Đưa mẫu tự thiết kế ra thị trường'
      : 'Bổ sung nhanh mẫu mới';

  const updatedVenture: ShowbizBusinessVenture = {
    ...venture,
    items: nextItems,
    fashionHouseId: venture.fashionHouseId || resolvedHouse.brandId,
    fashionHouseName: venture.fashionHouseName || resolvedHouse.brandName,
    maxProductSlots: nextMaxSlots,
    maxTotalUnitsCap: nextMaxUnitsCap,
    productionCostUsd: nextProdCost,
    investedUsd: nextInvested,
    valuationUsd: nextValuation,
    aiDemandScore: nextDemandScore,
    lastStoryImpact: `${originText}: "${cleanItem.name}" (${batchQty.toLocaleString('en-US')} sp · giá ${formatUsd(unitPriceUsd)} · lên kệ ${resolvedHouse.brandName}${reviewBadge})`,
    updatedAt: now,
  };

  const nextVentures = [...economy.ventures];
  nextVentures[idx] = updatedVenture;
  const nextPublishedShop = mergePublishedFashionShopProducts(economy, nextVentures);

  const nextTransactions =
    addedProdCost > 0
      ? [
          {
            id: `sb_tx_biz_add_${now}_${Math.random().toString(36).slice(2, 5)}`,
            account: venture.account,
            type: 'business_invest' as ShowbizBankTransactionType,
            title: `${cleanItem.origin === 'custom_design' ? 'Sản xuất mẫu tự thiết kế' : 'Bổ sung mẫu BST'}: ${cleanItem.name}`,
            amountUsd: -addedProdCost,
            note: `${venture.name} (${resolvedHouse.brandName}) · ${batchQty.toLocaleString('en-US')} sp × ${formatUsd(unitCostUsd)} (bán ${formatUsd(unitPriceUsd)})${reviewBadge}`.slice(
              0,
              140,
            ),
            createdAt: now,
          },
          ...economy.transactions,
        ].slice(0, 120)
      : economy.transactions;

  return {
    ok: true,
    updatedVenture,
    addedItem: cleanItem,
    productionCostUsd: addedProdCost,
    nextEconomy: {
      ...economy,
      personalBalanceUsd:
        venture.account === 'personal'
          ? Number((economy.personalBalanceUsd - addedProdCost).toFixed(2))
          : economy.personalBalanceUsd,
      companyBalanceUsd:
        venture.account === 'company'
          ? Number((economy.companyBalanceUsd - addedProdCost).toFixed(2))
          : economy.companyBalanceUsd,
      ventures: nextVentures,
      publishedFashionShopProducts: nextPublishedShop,
      transactions: nextTransactions,
    },
  };
}

/**
 * Nhập thêm kho (Restock / Re-release) trực tiếp cho một mẫu sản phẩm đã thiết kế:
 * - Tự động nhân số lượng thêm với `unitCostUsd` gốc, trừ tiền và cộng thẳng vào `batchQty` (xóa trạng thái SOLD OUT nếu có)
 * - Tự động mở rộng `maxTotalUnitsCap` của dự án để hỗ trợ nhập hàng loạt (+5.000 / +10.000 / +25.000 sp) cho Bản Thương Mại (Core GR)
 * - Với Bản Giới Hạn (Limited / Collab), yêu cầu `confirmLimitedRerelease: true` để xác nhận mở Restock Đợt 2 (Re-release)
 * - Bản Core GR tự động lên kệ đồng bộ tại toàn bộ chuỗi Cửa hàng Flagship đang sở hữu
 */
export function restockShowbizVentureProductItem(
  economy: ShowbizEconomyState,
  params: {
    ventureId: string;
    itemId: string;
    addQty: number;
    accountOverride?: ShowbizBankAccountMode;
    confirmLimitedRerelease?: boolean;
  },
):
  | {
      ok: true;
      nextEconomy: ShowbizEconomyState;
      updatedVenture: ShowbizBusinessVenture;
      updatedItem: ShowbizVentureProductItem;
      restockCostUsd: number;
      waveNumber: number;
      isCoreGr: boolean;
      autoDistributedFlagshipCount: number;
    }
  | { ok: false; error: string } {
  const vIdx = economy.ventures.findIndex((v) => v.id === params.ventureId);
  if (vIdx < 0) return { ok: false, error: 'Không tìm thấy dự án cần nhập thêm kho.' };
  const venture = economy.ventures[vIdx];
  if (venture.status === 'exited') {
    return { ok: false, error: 'Dự án đã thoái vốn, không thể nhập thêm hàng.' };
  }

  const items = Array.isArray(venture.items) ? venture.items : [];
  const iIdx = items.findIndex((it) => it.id === params.itemId);
  if (iIdx < 0) return { ok: false, error: 'Không tìm thấy mẫu sản phẩm cần restock.' };
  const targetItem = items[iIdx];

  const addQty = Math.round(Number(params.addQty) || 0);
  if (!Number.isFinite(addQty) || addQty < 1) {
    return { ok: false, error: 'Số lượng sản xuất thêm phải tối thiểu 1 sản phẩm.' };
  }
  if (addQty > 500_000) {
    return { ok: false, error: 'Mỗi đợt nhập kho tối đa 500.000 sản phẩm.' };
  }

  const tier: ShowbizFashionEditionTier = targetItem.editionTier || 'gr';
  const isCoreGr = tier === 'gr';
  if (!isCoreGr && !params.confirmLimitedRerelease) {
    return {
      ok: false,
      error:
        'Đây là Bản Giới Hạn / Collab. Hãy xác nhận mở Restock Đợt 2 (Re-release) trước khi nhập thêm kho để cân nhắc yếu tố độ hiếm.',
    };
  }

  const unitCostUsd = Math.max(0, Number(targetItem.unitCostUsd) || 0);
  const restockCostUsd = Number((unitCostUsd * addQty).toFixed(2));
  const preferredAccount = params.accountOverride || venture.account;
  const payAccount: ShowbizBankAccountMode =
    preferredAccount === 'company' && economy.companyFounded ? 'company' : 'personal';
  const availableBalance =
    payAccount === 'company' ? economy.companyBalanceUsd : economy.personalBalanceUsd;

  if (restockCostUsd > availableBalance + 0.01) {
    const accLabel = payAccount === 'company' ? 'Quỹ Công ty' : 'Tài khoản Cá nhân';
    return {
      ok: false,
      error: `${accLabel} không đủ vốn nhập thêm ${addQty.toLocaleString('en-US')} sp (cần ${formatUsd(restockCostUsd)}, hiện có ${formatUsd(availableBalance)}).`,
    };
  }

  const now = Date.now();
  const nextRestockCount = (targetItem.restockCount || 0) + 1;
  const waveNumber = nextRestockCount + 1; // Đợt gốc = 1, restock lần đầu = Đợt 2

  const updatedItem: ShowbizVentureProductItem = {
    ...targetItem,
    batchQty: targetItem.batchQty + addQty,
    soldOut: false,
    restockCount: nextRestockCount,
    lastRestockedAt: now,
  };

  const nextItems = items.map((it, idx) => (idx === iIdx ? updatedItem : it));
  const totalBatchUnits = nextItems.reduce((sum, it) => sum + it.batchQty, 0);
  const prevProdCost =
    typeof venture.productionCostUsd === 'number' && venture.productionCostUsd > 0
      ? venture.productionCostUsd
      : items.reduce((sum, it) => sum + it.unitCostUsd * it.batchQty, 0);
  const nextProdCost = Number((prevProdCost + restockCostUsd).toFixed(2));
  const nextInvested = Number((venture.investedUsd + restockCostUsd).toFixed(2));
  const nextValuation = Number((venture.valuationUsd + restockCostUsd * 0.92).toFixed(2));
  const nextMaxUnitsCap = Math.max(venture.maxTotalUnitsCap || 0, totalBatchUnits);

  const ownedFlagships = economy.flagshipStores || [];
  const autoDistributedFlagshipCount = isCoreGr ? ownedFlagships.length : 0;

  // Bản Limited nếu restock nhiều lần liên tiếp sẽ giảm nhẹ sức nóng độ hiếm (-2 từ đợt 3 trở đi)
  const baseDemand = typeof venture.aiDemandScore === 'number' ? venture.aiDemandScore : 74;
  const nextDemandScore = isCoreGr
    ? Math.min(100, baseDemand + (autoDistributedFlagshipCount > 0 ? 2 : 1))
    : nextRestockCount >= 2
      ? Math.max(45, baseDemand - 2)
      : baseDemand;

  const flagshipNote =
    autoDistributedFlagshipCount > 0
      ? ` · Tự động phân phối lên kệ ${autoDistributedFlagshipCount} Flagship Store toàn cầu`
      : '';
  const waveTag = isCoreGr
    ? `Restock kho Core GR (+${addQty.toLocaleString('en-US')} sp)`
    : `Restock Đợt ${waveNumber} - Re-release (+${addQty.toLocaleString('en-US')} sp)`;

  const updatedVenture: ShowbizBusinessVenture = {
    ...venture,
    items: nextItems,
    soldOut: false,
    maxTotalUnitsCap: nextMaxUnitsCap,
    productionCostUsd: nextProdCost,
    investedUsd: nextInvested,
    valuationUsd: nextValuation,
    aiDemandScore: nextDemandScore,
    lastStoryImpact: `📦 ${waveTag}: "${updatedItem.name}" (Tổng lô ${updatedItem.batchQty.toLocaleString('en-US')} sp · Vốn SX -${formatUsd(restockCostUsd)})${flagshipNote}.`,
    updatedAt: now,
  };

  const nextVentures = [...economy.ventures];
  nextVentures[vIdx] = updatedVenture;
  const nextPublishedShop = mergePublishedFashionShopProducts(economy, nextVentures);

  const tx: ShowbizBankTransaction = {
    id: `sb_tx_restock_${updatedItem.id}_${now.toString(36)}`,
    account: payAccount,
    type: 'business_invest',
    title: `${isCoreGr ? 'Restock kho' : `Re-release Đợt ${waveNumber}`}: ${updatedItem.name}`,
    amountUsd: -restockCostUsd,
    note: `+${addQty.toLocaleString('en-US')} sp × ${formatUsd(unitCostUsd)} (${venture.name})${autoDistributedFlagshipCount > 0 ? ` · Phân phối ${autoDistributedFlagshipCount} Flagship` : ''}`.slice(
      0,
      140,
    ),
    createdAt: now,
  };

  return {
    ok: true,
    updatedVenture,
    updatedItem,
    restockCostUsd,
    waveNumber,
    isCoreGr,
    autoDistributedFlagshipCount,
    nextEconomy: {
      ...economy,
      personalBalanceUsd:
        payAccount === 'personal'
          ? Number((economy.personalBalanceUsd - restockCostUsd).toFixed(2))
          : economy.personalBalanceUsd,
      companyBalanceUsd:
        payAccount === 'company'
          ? Number((economy.companyBalanceUsd - restockCostUsd).toFixed(2))
          : economy.companyBalanceUsd,
      ventures: nextVentures,
      publishedFashionShopProducts: nextPublishedShop,
      transactions: [tx, ...economy.transactions].slice(0, 120),
    },
  };
}

export interface ShowbizVentureProductEditPatch {
  name: string;
  productType?: ShowbizFashionProductType;
  subStyle?: string;
  material?: string;
  colorPattern?: string;
  styleVibe?: string;
  editionTier?: ShowbizFashionEditionTier;
  unitPriceUsd?: number;
  keyDetails?: string;
  conceptNote?: string;
  imageData?: string;
  thumbData?: string;
  fashionHouseId?: string;
  fashionHouseName?: string;
}

/**
 * Chỉnh sửa thông tin mẫu sản phẩm đã tạo (tên, phom dáng, chất liệu, phối màu, phân hạng Core/Limited,
 * giá bán lẻ, mô tả, ảnh) và đồng bộ ngay lập tức vào BST, thanh chọn nhanh, Shop và chuỗi Cửa hàng Flagship.
 */
export function updateShowbizVentureProductItem(
  economy: ShowbizEconomyState,
  params: {
    ventureId: string;
    itemId: string;
    patch: ShowbizVentureProductEditPatch;
  },
):
  | {
      ok: true;
      nextEconomy: ShowbizEconomyState;
      updatedVenture: ShowbizBusinessVenture;
      updatedItem: ShowbizVentureProductItem;
      isCoreGr: boolean;
      ownedFlagshipCount: number;
    }
  | { ok: false; error: string } {
  const vIdx = economy.ventures.findIndex((v) => v.id === params.ventureId);
  if (vIdx < 0) return { ok: false, error: 'Không tìm thấy dự án chứa mẫu sản phẩm cần sửa.' };
  const venture = economy.ventures[vIdx];
  if (venture.status === 'exited') {
    return { ok: false, error: 'Dự án đã thoái vốn, không thể chỉnh sửa mẫu sản phẩm.' };
  }

  const items = Array.isArray(venture.items) ? venture.items : [];
  const iIdx = items.findIndex((it) => it.id === params.itemId);
  if (iIdx < 0) return { ok: false, error: 'Không tìm thấy mẫu sản phẩm cần chỉnh sửa.' };
  const existing = items[iIdx];

  const cleanName = (params.patch.name || '').trim().slice(0, 90);
  if (!cleanName) {
    return { ok: false, error: 'Tên sản phẩm không được để trống.' };
  }

  const nextPrice = Number(
    Math.max(1, Number(params.patch.unitPriceUsd ?? existing.unitPriceUsd) || 1).toFixed(2),
  );
  const nextProductType: ShowbizFashionProductType =
    params.patch.productType || existing.productType;
  const nextSubStyle = (params.patch.subStyle ?? existing.subStyle ?? '').trim() || undefined;
  const nextMaterial = (params.patch.material ?? existing.material ?? '').trim() || undefined;
  const nextColorPattern =
    (params.patch.colorPattern ?? existing.colorPattern ?? '').trim() || undefined;
  const nextStyleVibe = (params.patch.styleVibe ?? existing.styleVibe ?? '').trim() || undefined;
  const nextEditionTier: ShowbizFashionEditionTier =
    params.patch.editionTier || existing.editionTier || 'gr';
  const nextConceptNote =
    (params.patch.conceptNote ?? existing.conceptNote ?? '').trim() || undefined;
  const nextKeyDetails =
    (params.patch.keyDetails ?? existing.imageMeta?.keyDetails ?? '').trim() || undefined;

  const resolvedHouse = resolveFashionHouseTarget(
    economy,
    params.patch.fashionHouseId || existing.fashionHouseId || venture.fashionHouseId,
    params.patch.fashionHouseName || existing.fashionHouseName || venture.fashionHouseName,
  );

  const nextImageData =
    params.patch.imageData !== undefined ? params.patch.imageData || undefined : existing.imageData;
  const nextThumbData =
    params.patch.thumbData !== undefined ? params.patch.thumbData || undefined : existing.thumbData;

  const styleOrMatSummary = [nextMaterial, nextStyleVibe].filter(Boolean).join(' · ');
  const updatedItem: ShowbizVentureProductItem = {
    ...existing,
    name: cleanName,
    productType: nextProductType,
    subStyle: nextSubStyle,
    material: nextMaterial,
    colorPattern: nextColorPattern,
    styleVibe: nextStyleVibe,
    editionTier: nextEditionTier,
    unitPriceUsd: nextPrice,
    conceptNote: nextConceptNote,
    fashionHouseId: resolvedHouse.brandId,
    fashionHouseName: resolvedHouse.brandName,
    imageData: nextImageData,
    thumbData: nextThumbData,
    imageMeta: {
      ...(existing.imageMeta || {}),
      objectType: `${SHOWBIZ_FASHION_LINE_LABELS[nextProductType]}${nextSubStyle ? ` (${nextSubStyle})` : ''}`,
      colors: nextColorPattern,
      styleOrMaterial: styleOrMatSummary || undefined,
      keyDetails: nextKeyDetails,
      caption: nextConceptNote,
    },
  };

  const now = Date.now();
  const nextItems = items.map((it, idx) => (idx === iIdx ? updatedItem : it));
  const updatedVenture: ShowbizBusinessVenture = {
    ...venture,
    items: nextItems,
    lastStoryImpact: `✏️ Cập nhật mẫu "${updatedItem.name}" (${FASHION_EDITION_TIER_LABELS[nextEditionTier]} · giá ${formatUsd(nextPrice)}${nextColorPattern ? ` · ${nextColorPattern}` : ''}).`,
    updatedAt: now,
  };

  const nextVentures = [...economy.ventures];
  nextVentures[vIdx] = updatedVenture;
  const nextPublishedShop = mergePublishedFashionShopProducts(economy, nextVentures);
  const ownedFlagshipCount = (economy.flagshipStores || []).length;

  return {
    ok: true,
    updatedVenture,
    updatedItem,
    isCoreGr: nextEditionTier === 'gr',
    ownedFlagshipCount,
    nextEconomy: {
      ...economy,
      ventures: nextVentures,
      publishedFashionShopProducts: nextPublishedShop,
    },
  };
}

/**
 * Xóa một mẫu sản phẩm khỏi BST/Dự án và gỡ đồng bộ khỏi danh mục Shop & Cửa hàng Flagship.
 */
export function deleteShowbizVentureProductItem(
  economy: ShowbizEconomyState,
  params: {
    ventureId: string;
    itemId: string;
  },
):
  | {
      ok: true;
      nextEconomy: ShowbizEconomyState;
      updatedVenture: ShowbizBusinessVenture;
      deletedItem: ShowbizVentureProductItem;
    }
  | { ok: false; error: string } {
  const vIdx = economy.ventures.findIndex((v) => v.id === params.ventureId);
  if (vIdx < 0) return { ok: false, error: 'Không tìm thấy dự án chứa mẫu sản phẩm cần xóa.' };
  const venture = economy.ventures[vIdx];
  if (venture.status === 'exited') {
    return { ok: false, error: 'Dự án đã thoái vốn, không thể xóa mẫu sản phẩm.' };
  }

  const items = Array.isArray(venture.items) ? venture.items : [];
  const target = items.find((it) => it.id === params.itemId);
  if (!target) return { ok: false, error: 'Không tìm thấy mẫu sản phẩm cần xóa.' };

  const now = Date.now();
  const nextItems = items.filter((it) => it.id !== params.itemId);
  const updatedVenture: ShowbizBusinessVenture = {
    ...venture,
    items: nextItems,
    lastStoryImpact: `🗑️ Đã gỡ mẫu "${target.name}" khỏi dự án "${venture.name}".`,
    updatedAt: now,
  };

  const nextVentures = [...economy.ventures];
  nextVentures[vIdx] = updatedVenture;

  // Lọc sạch bản ghi tương ứng khỏi publishedFashionShopProducts trước khi merge lại
  const prunedEconomy: ShowbizEconomyState = {
    ...economy,
    publishedFashionShopProducts: (economy.publishedFashionShopProducts || []).filter(
      (p) => !(p.ventureId === params.ventureId && p.ventureItemId === params.itemId),
    ),
  };
  const nextPublishedShop = mergePublishedFashionShopProducts(prunedEconomy, nextVentures);

  return {
    ok: true,
    updatedVenture,
    deletedItem: target,
    nextEconomy: {
      ...prunedEconomy,
      ventures: nextVentures,
      publishedFashionShopProducts: nextPublishedShop,
    },
  };
}

function settleSingleVentureInternal(
  state: ArkState,
  phone: ShowbizPhoneState,
  economy: ShowbizEconomyState,
  venture: ShowbizBusinessVenture,
  options?: {
    cycleKey?: string;
    storyDayKey?: string;
    storyDateLabel?: string;
    isAutoDaily?: boolean;
  },
): {
  updatedVenture: ShowbizBusinessVenture;
  netCashflowUsd: number;
  grossRevenueUsd: number;
  operatingCostUsd: number;
  unitsSoldThisCycle: number;
  impactNote: string;
  tx: ShowbizBankTransaction;
} {
  const now = Date.now();
  const sentiment = computeStorySentiment(state, phone);
  const h = stableHash(`${venture.id}_${venture.cyclesSettled}_${options?.cycleKey || now}`);
  const hasTopChart =
    economy.billboard.some((e) => e.isStoryArtist && e.rank <= 15) ||
    economy.melon.some((e) => e.isStoryArtist && e.rank <= 15) ||
    (phone.storyChartAchievements || []).some((a) => a.rank <= 10);

  const items = Array.isArray(venture.items) ? venture.items : [];
  const nextSettledKeys = options?.cycleKey
    ? Array.from(new Set([...(venture.settledDayKeys || []), options.cycleKey])).slice(-90)
    : venture.settledDayKeys || [];

  // 1) Item-based Fashion BST / Catalog Venture
  if (items.length > 0) {
    const totalRemainingBefore = items.reduce(
      (sum, it) => sum + Math.max(0, it.batchQty - it.soldQty),
      0,
    );
    const demandBase = Math.max(30, Math.min(98, venture.aiDemandScore || 68)) / 100;
    const linkedActivePartners = (economy.ventures || []).filter(
      (other) =>
        other.id !== venture.id &&
        other.status === 'active' &&
        ((venture.linkedVentureIds || []).includes(other.id) ||
          (other.linkedVentureIds || []).includes(venture.id)),
    );
    const hasFullLookbookSynergy = linkedActivePartners.length > 0;
    const hypeBoost = (hasTopChart ? 0.14 : 0) + Math.max(-0.08, sentiment.luxuryBoost + sentiment.showbizBoost * 0.45);
    // Daily auto progression sells a realistic slice (8%-24% of remaining/batch); manual cycle sells slightly bigger wave (14%-32%)
    const baseRate = options?.isAutoDaily ? 0.09 + demandBase * 0.14 : 0.15 + demandBase * 0.18;
    const jitter = (((h % 1001) / 1000) - 0.45) * 0.06;
    const rawSellRate = Math.max(0.03, Math.min(0.42, baseRate + hypeBoost + jitter));
    const sellRate = hasFullLookbookSynergy
      ? Math.min(0.48, rawSellRate * 1.15)
      : rawSellRate;

    let grossRevenueUsd = 0;
    let unitsSoldThisCycle = 0;
    const nextItems: ShowbizVentureProductItem[] = items.map((it, idx) => {
      const remain = Math.max(0, it.batchQty - it.soldQty);
      if (remain <= 0) return it;
      const itemHash = stableHash(`${it.id}_${venture.cyclesSettled}_${idx}`);
      const itemJitter = 0.88 + ((itemHash % 25) / 100);
      const rawDelta = Math.max(
        1,
        Math.round(Math.max(it.batchQty * sellRate * 0.72, remain * sellRate) * itemJitter),
      );
      const deltaSold = Math.min(remain, rawDelta);
      unitsSoldThisCycle += deltaSold;
      grossRevenueUsd += deltaSold * it.unitPriceUsd;
      return {
        ...it,
        soldQty: it.soldQty + deltaSold,
      };
    });

    grossRevenueUsd = Number(grossRevenueUsd.toFixed(2));
    const baseOps =
      typeof venture.operatingCostPerCycleUsd === 'number'
        ? venture.operatingCostPerCycleUsd
        : Math.max(150, Math.round(venture.investedUsd * 0.025));
    const operatingCostUsd =
      totalRemainingBefore <= 0
        ? 0
        : Number((options?.isAutoDaily ? baseOps * 0.85 : baseOps).toFixed(2));
    const netCashflowUsd = Number((grossRevenueUsd - operatingCostUsd).toFixed(2));

    const nextTotalRevenue = Number(((venture.totalRevenueUsd || 0) + grossRevenueUsd).toFixed(2));
    const nextTotalOps = Number(((venture.totalOperatingCostUsd || 0) + operatingCostUsd).toFixed(2));
    const prodCost = venture.productionCostUsd ?? venture.investedUsd;
    const mktCost = venture.marketingCostUsd ?? 0;
    const cumulativeNetProfit = Number(
      (nextTotalRevenue - prodCost - mktCost - nextTotalOps).toFixed(2),
    );
    const totalBatch = nextItems.reduce((s, it) => s + it.batchQty, 0);
    const totalSold = nextItems.reduce((s, it) => s + it.soldQty, 0);
    const soldOut = totalBatch > 0 && totalSold >= totalBatch;
    const nextValuation = Math.max(
      Math.round(venture.investedUsd * 0.45),
      Number((venture.valuationUsd + Math.max(-operatingCostUsd, netCashflowUsd * 0.45)).toFixed(2)),
    );

    const lookbookTag = hasFullLookbookSynergy
      ? ` · Full Lookbook (+15% chuyển đổi cùng ${linkedActivePartners[0].name})`
      : '';
    const impactNote = soldOut
      ? `Cháy hàng toàn bộ ${totalBatch} sản phẩm! Doanh thu kỳ +${formatUsd(grossRevenueUsd)}${lookbookTag}`
      : unitsSoldThisCycle > 0
        ? `Bán thêm ${unitsSoldThisCycle} sp (${totalSold}/${totalBatch}) · Thu ${formatUsd(grossRevenueUsd)} · Vận hành -${formatUsd(operatingCostUsd)}${hasTopChart ? ' · Hưởng hiệu ứng BXH' : ''}${lookbookTag}`
        : 'Kho đã bán hết, không phát sinh đơn mới kỳ này';

    const updatedVenture: ShowbizBusinessVenture = {
      ...venture,
      items: nextItems,
      totalRevenueUsd: nextTotalRevenue,
      totalOperatingCostUsd: nextTotalOps,
      totalProfitUsd: cumulativeNetProfit,
      valuationUsd: nextValuation,
      cyclesSettled: venture.cyclesSettled + 1,
      lastCycleNetUsd: netCashflowUsd,
      lastStoryImpact: impactNote,
      settledDayKeys: nextSettledKeys,
      ...(options?.storyDayKey ? { lastSettledStoryDayKey: options.storyDayKey } : {}),
      updatedAt: now,
    };

    const tx: ShowbizBankTransaction = {
      id: `sb_tx_biz_rev_${venture.id}_${options?.cycleKey || now}`,
      account: venture.account,
      type: netCashflowUsd >= 0 ? 'business_profit' : 'expense',
      title: `${options?.isAutoDaily ? 'Tiến độ ngày' : `Chốt kỳ #${updatedVenture.cyclesSettled}`}: ${venture.dropCode ? `[${venture.dropCode}] ` : ''}${venture.name}`,
      amountUsd: netCashflowUsd,
      note: `${impactNote}${options?.storyDateLabel ? ` (${options.storyDateLabel})` : ''}`.slice(0, 140),
      createdAt: now,
    };

    return {
      updatedVenture,
      netCashflowUsd,
      grossRevenueUsd,
      operatingCostUsd,
      unitsSoldThisCycle,
      impactNote,
      tx,
    };
  }

  // 2) Traditional yield-based venture (backward compatible)
  const spread =
    venture.riskLevel === 'high' ? 0.14 : venture.riskLevel === 'medium' ? 0.075 : 0.035;
  const randomShift = (((h % 2001) / 1000) - 0.92) * spread;
  const chartBonus =
    hasTopChart && (venture.category === 'music_project' || venture.category === 'live_event')
      ? 0.045
      : 0;
  const storyModifier =
    venture.category === 'fashion_brand'
      ? sentiment.luxuryBoost + sentiment.showbizBoost * 0.5
      : venture.category === 'venue_studio'
        ? sentiment.showbizBoost * 0.25
        : sentiment.showbizBoost;

  const dailyScale = options?.isAutoDaily ? 0.35 : 1;
  const effectiveRate =
    (venture.monthlyYieldPct / 100 + randomShift + chartBonus + storyModifier) * dailyScale;
  const netUsd = Number((venture.investedUsd * effectiveRate).toFixed(2));
  const nextValuation = Math.max(
    Math.round(venture.investedUsd * 0.4),
    Number((venture.valuationUsd + netUsd * 0.65).toFixed(2)),
  );
  const impactNote =
    netUsd >= 0
      ? chartBonus > 0
        ? 'Hiệu ứng Top BXH đẩy doanh thu vượt kế hoạch'
        : sentiment.summaryReason
      : 'Chi phí vận hành tăng & thị trường chững nhẹ kỳ này';

  const updatedVenture: ShowbizBusinessVenture = {
    ...venture,
    valuationUsd: nextValuation,
    cyclesSettled: venture.cyclesSettled + 1,
    totalProfitUsd: Number((venture.totalProfitUsd + netUsd).toFixed(2)),
    totalRevenueUsd: Number(((venture.totalRevenueUsd || 0) + Math.max(0, netUsd)).toFixed(2)),
    lastCycleNetUsd: netUsd,
    lastStoryImpact: impactNote,
    settledDayKeys: nextSettledKeys,
    ...(options?.storyDayKey ? { lastSettledStoryDayKey: options.storyDayKey } : {}),
    updatedAt: now,
  };

  const tx: ShowbizBankTransaction = {
    id: `sb_tx_biz_rev_${venture.id}_${options?.cycleKey || now}`,
    account: venture.account,
    type: netUsd >= 0 ? 'business_profit' : 'expense',
    title: `${options?.isAutoDaily ? 'Tiến độ ngày' : `Chốt kỳ #${updatedVenture.cyclesSettled}`}: ${venture.name}`,
    amountUsd: netUsd,
    note: `${impactNote}${options?.storyDateLabel ? ` (${options.storyDateLabel})` : ''}`.slice(0, 140),
    createdAt: now,
  };

  return {
    updatedVenture,
    netCashflowUsd: netUsd,
    grossRevenueUsd: Math.max(0, netUsd),
    operatingCostUsd: Math.max(0, -netUsd),
    unitsSoldThisCycle: 0,
    impactNote,
    tx,
  };
}

export function settleShowbizBusinessCycle(
  state: ArkState,
  phone: ShowbizPhoneState,
  economy: ShowbizEconomyState,
  ventureId: string,
): { ok: true; nextEconomy: ShowbizEconomyState; netUsd: number; impactNote: string } | { ok: false; error: string } {
  const idx = economy.ventures.findIndex((v) => v.id === ventureId);
  if (idx < 0) return { ok: false, error: 'Không tìm thấy dự án kinh doanh.' };
  const venture = economy.ventures[idx];
  if (venture.status !== 'active') {
    return { ok: false, error: 'Dự án đang tạm dừng hoặc đã thoái vốn.' };
  }
  if (Array.isArray(venture.items) && venture.items.length > 0) {
    const remaining = venture.items.reduce(
      (s, it) => s + Math.max(0, it.batchQty - it.soldQty),
      0,
    );
    if (remaining <= 0) {
      return { ok: false, error: 'Toàn bộ lô sản phẩm của BST này đã bán hết! Bạn có thể thêm lô mới hoặc hoàn tất dự án.' };
    }
  }

  const res = settleSingleVentureInternal(state, phone, economy, venture, {
    cycleKey: `manual_c${venture.cyclesSettled + 1}`,
    isAutoDaily: false,
  });

  const nextVentures = [...economy.ventures];
  nextVentures[idx] = res.updatedVenture;

  return {
    ok: true,
    netUsd: res.netCashflowUsd,
    impactNote: res.impactNote,
    nextEconomy: {
      ...economy,
      personalBalanceUsd:
        venture.account === 'personal'
          ? Number((economy.personalBalanceUsd + res.netCashflowUsd).toFixed(2))
          : economy.personalBalanceUsd,
      companyBalanceUsd:
        venture.account === 'company'
          ? Number((economy.companyBalanceUsd + res.netCashflowUsd).toFixed(2))
          : economy.companyBalanceUsd,
      ventures: nextVentures,
      publishedFashionShopProducts: mergePublishedFashionShopProducts(economy, nextVentures),
      transactions: [res.tx, ...economy.transactions].slice(0, 120),
    },
  };
}

/**
 * Tự động cập nhật doanh số, chi phí vận hành & hạch toán tiền cho tất cả dự án/BST đang hoạt động
 * theo ngày trong game (storyDayKey). Chống cộng trùng tuyệt đối nhờ `venture.settledDayKeys`.
 */
export function advanceShowbizVenturesByStoryClock(
  state: ArkState,
  phone: ShowbizPhoneState,
  economy: ShowbizEconomyState,
  storyDayKey: string,
  storyDateLabel?: string,
): {
  nextEconomy: ShowbizEconomyState;
  settledCount: number;
  totalNetUsd: number;
  summaryNotes: string[];
} {
  if (!storyDayKey || !Array.isArray(economy.ventures) || economy.ventures.length === 0) {
    return { nextEconomy: economy, settledCount: 0, totalNetUsd: 0, summaryNotes: [] };
  }

  let nextPersonal = economy.personalBalanceUsd;
  let nextCompany = economy.companyBalanceUsd;
  const newTxs: ShowbizBankTransaction[] = [];
  const summaryNotes: string[] = [];
  let settledCount = 0;
  let totalNetUsd = 0;

  const nextVentures = economy.ventures.map((v) => {
    if (v.status !== 'active') return v;
    const cycleKey = `day_${storyDayKey}`;
    const alreadySettled =
      v.lastSettledStoryDayKey === storyDayKey ||
      (Array.isArray(v.settledDayKeys) && v.settledDayKeys.includes(cycleKey));
    if (alreadySettled) return v;

    // Nếu dự án mới tạo đúng trong ngày hiện tại và chưa sang ngày sau, chỉ neo mốc ngày để ngày hôm sau bắt đầu chạy tiến độ
    if (!v.lastSettledStoryDayKey && v.cyclesSettled === 0) {
      return {
        ...v,
        lastSettledStoryDayKey: storyDayKey,
      };
    }

    if (Array.isArray(v.items) && v.items.length > 0) {
      const remaining = v.items.reduce(
        (s, it) => s + Math.max(0, it.batchQty - it.soldQty),
        0,
      );
      if (remaining <= 0) {
        return {
          ...v,
          lastSettledStoryDayKey: storyDayKey,
          settledDayKeys: Array.from(new Set([...(v.settledDayKeys || []), cycleKey])).slice(-90),
        };
      }
    }

    const res = settleSingleVentureInternal(state, phone, economy, v, {
      cycleKey,
      storyDayKey,
      storyDateLabel,
      isAutoDaily: true,
    });
    settledCount += 1;
    totalNetUsd = Number((totalNetUsd + res.netCashflowUsd).toFixed(2));
    if (v.account === 'company') {
      nextCompany = Number((nextCompany + res.netCashflowUsd).toFixed(2));
    } else {
      nextPersonal = Number((nextPersonal + res.netCashflowUsd).toFixed(2));
    }
    newTxs.push(res.tx);
    summaryNotes.push(
      `${v.dropCode ? `[${v.dropCode}] ` : ''}${v.name}: ${res.unitsSoldThisCycle > 0 ? `+${res.unitsSoldThisCycle} sp, ` : ''}${formatUsd(res.netCashflowUsd, { signed: true })}`,
    );
    return res.updatedVenture;
  });

  if (settledCount === 0 && nextVentures.every((v, idx) => v === economy.ventures[idx])) {
    return { nextEconomy: economy, settledCount: 0, totalNetUsd: 0, summaryNotes: [] };
  }

  return {
    nextEconomy: {
      ...economy,
      personalBalanceUsd: nextPersonal,
      companyBalanceUsd: nextCompany,
      ventures: nextVentures,
      publishedFashionShopProducts: mergePublishedFashionShopProducts(economy, nextVentures),
      transactions: [...newTxs, ...economy.transactions].slice(0, 120),
    },
    settledCount,
    totalNetUsd,
    summaryNotes,
  };
}

export function exitShowbizBusinessVenture(
  economy: ShowbizEconomyState,
  ventureId: string,
): { ok: true; nextEconomy: ShowbizEconomyState; payoutUsd: number } | { ok: false; error: string } {
  const idx = economy.ventures.findIndex((v) => v.id === ventureId);
  if (idx < 0) return { ok: false, error: 'Không tìm thấy dự án.' };
  const venture = economy.ventures[idx];
  if (venture.status === 'exited') {
    return { ok: false, error: 'Dự án này đã thoái vốn trước đó.' };
  }

  const now = Date.now();
  const payoutUsd = Number(venture.valuationUsd.toFixed(2));
  const nextVentures = [...economy.ventures];
  nextVentures[idx] = {
    ...venture,
    status: 'exited',
    lastStoryImpact: `Đã thoái vốn / chuyển nhượng thu về ${formatUsd(payoutUsd)}`,
    updatedAt: now,
  };

  const tx: ShowbizBankTransaction = {
    id: `sb_tx_biz_exit_${venture.id}_${now}`,
    account: venture.account,
    type: 'business_profit',
    title: `Thoái vốn dự án: ${venture.name}`,
    amountUsd: payoutUsd,
    note: `Thu hồi định giá ${formatUsd(payoutUsd)} (vốn gốc ${formatUsd(venture.investedUsd)})`,
    createdAt: now,
  };

  return {
    ok: true,
    payoutUsd,
    nextEconomy: {
      ...economy,
      personalBalanceUsd:
        venture.account === 'personal'
          ? Number((economy.personalBalanceUsd + payoutUsd).toFixed(2))
          : economy.personalBalanceUsd,
      companyBalanceUsd:
        venture.account === 'company'
          ? Number((economy.companyBalanceUsd + payoutUsd).toFixed(2))
          : economy.companyBalanceUsd,
      ventures: nextVentures,
      transactions: [tx, ...economy.transactions].slice(0, 120),
    },
  };
}

export function recordShowbizBankTransaction(
  economy: ShowbizEconomyState,
  input: {
    account: ShowbizBankAccountMode;
    direction: 'in' | 'out';
    amountUsd: number;
    title: string;
    note?: string;
    type?: ShowbizBankTransactionType;
  },
): { ok: true; nextEconomy: ShowbizEconomyState } | { ok: false; error: string } {
  const amount = Number(input.amountUsd);
  const title = input.title.trim().slice(0, 100);
  if (!title) return { ok: false, error: 'Hãy nhập nội dung giao dịch.' };
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'Số tiền phải lớn hơn 0.' };
  }

  const signed = input.direction === 'in' ? Number(amount.toFixed(2)) : -Number(amount.toFixed(2));
  const balance =
    input.account === 'company'
      ? economy.companyBalanceUsd
      : economy.personalBalanceUsd;
  if (signed < 0 && Math.abs(signed) > balance + 0.01) {
    return {
      ok: false,
      error: `Số dư tài khoản ${input.account === 'company' ? 'Công ty' : 'Cá nhân'} không đủ.`,
    };
  }

  const now = Date.now();
  const tx: ShowbizBankTransaction = {
    id: `sb_tx_manual_${now}`,
    account: input.account,
    type: input.type || (signed >= 0 ? 'income' : 'expense'),
    title,
    amountUsd: signed,
    ...(input.note?.trim() ? { note: input.note.trim().slice(0, 140) } : {}),
    createdAt: now,
  };

  return {
    ok: true,
    nextEconomy: {
      ...economy,
      personalBalanceUsd:
        input.account === 'personal'
          ? Number((economy.personalBalanceUsd + signed).toFixed(2))
          : economy.personalBalanceUsd,
      companyBalanceUsd:
        input.account === 'company'
          ? Number((economy.companyBalanceUsd + signed).toFixed(2))
          : economy.companyBalanceUsd,
      transactions: [tx, ...economy.transactions].slice(0, 120),
    },
  };
}

export function transferBetweenShowbizAccounts(
  economy: ShowbizEconomyState,
  from: ShowbizBankAccountMode,
  amountUsd: number,
): { ok: true; nextEconomy: ShowbizEconomyState } | { ok: false; error: string } {
  const amt = Number(amountUsd);
  if (!Number.isFinite(amt) || amt <= 0) {
    return { ok: false, error: 'Số tiền chuyển phải lớn hơn 0.' };
  }
  const sourceBal =
    from === 'company' ? economy.companyBalanceUsd : economy.personalBalanceUsd;
  if (amt > sourceBal + 0.01) {
    return { ok: false, error: 'Số dư tài khoản nguồn không đủ để chuyển.' };
  }
  const to: ShowbizBankAccountMode = from === 'personal' ? 'company' : 'personal';
  const now = Date.now();
  const outTx: ShowbizBankTransaction = {
    id: `sb_tx_xfr_out_${now}`,
    account: from,
    type: 'expense',
    title:
      from === 'personal'
        ? `Chuyển vốn sang ${economy.companyName}`
        : 'Rút cổ tức về Tài khoản cá nhân',
    amountUsd: -Number(amt.toFixed(2)),
    note: 'Chuyển khoản nội bộ',
    createdAt: now,
  };
  const inTx: ShowbizBankTransaction = {
    id: `sb_tx_xfr_in_${now + 1}`,
    account: to,
    type: 'income',
    title:
      to === 'company'
        ? 'Nhận bổ sung vốn từ Tài khoản cá nhân'
        : `Nhận chuyển khoản từ ${economy.companyName}`,
    amountUsd: Number(amt.toFixed(2)),
    note: 'Chuyển khoản nội bộ',
    createdAt: now + 1,
  };

  return {
    ok: true,
    nextEconomy: {
      ...economy,
      personalBalanceUsd: Number(
        (economy.personalBalanceUsd + (from === 'personal' ? -amt : amt)).toFixed(2),
      ),
      companyBalanceUsd: Number(
        (economy.companyBalanceUsd + (from === 'company' ? -amt : amt)).toFixed(2),
      ),
      transactions: [inTx, outTx, ...economy.transactions].slice(0, 120),
    },
  };
}

export function computeShowbizNetWorthSummary(economy: ShowbizEconomyState): {
  cashUsd: number;
  portfolioValueUsd: number;
  portfolioCostUsd: number;
  portfolioPnlUsd: number;
  businessEquityUsd: number;
  founderEquityValueUsd: number;
  flagshipValueUsd: number;
  realEstateValueUsd: number;
  garageValueUsd: number;
  equipmentValueUsd: number;
  wardrobeValueUsd: number;
  personalAssetsValueUsd: number;
  totalNetWorthUsd: number;
} {
  const cashUsd = Number(
    (economy.personalBalanceUsd + economy.companyBalanceUsd).toFixed(2),
  );
  const priceById = new Map(economy.marketAssets.map((a) => [a.id, a.priceUsd]));
  let portfolioValueUsd = 0;
  let portfolioCostUsd = 0;
  for (const h of economy.holdings) {
    const px = priceById.get(h.assetId) ?? h.avgCostUsd;
    portfolioValueUsd += h.quantity * px;
    portfolioCostUsd += h.quantity * h.avgCostUsd;
  }
  const businessEquityUsd = economy.ventures
    .filter((v) => v.status !== 'exited')
    .reduce((sum, v) => sum + v.valuationUsd, 0);

  // Khi công ty đang là Tư nhân (chưa IPO), phần cổ phần sáng lập của Main được cộng thẳng vào Tổng tài sản ròng
  const founderEquityValueUsd =
    economy.companyFounded && !economy.companyIsPublicListed
      ? Number(
          (
            Math.max(0, Number(economy.companyPrivateValuationUsd || 0)) *
            (Math.max(1, Math.min(100, Number(economy.companyFounderEquityPct ?? 100))) / 100)
          ).toFixed(2),
        )
      : 0;

  const flagshipValueUsd = Number(
    (economy.flagshipStores || [])
      .reduce((sum, st) => sum + Math.max(0, Number(st.brandValuationUsd) || 0), 0)
      .toFixed(2),
  );

  const realEstateValueUsd = Number(
    (economy.realEstate || [])
      .reduce((sum, item) => sum + (Number(item.estimatedValueUsd) || 0), 0)
      .toFixed(2),
  );
  const garageValueUsd = Number(
    (economy.garage || [])
      .reduce((sum, item) => sum + (Number(item.estimatedValueUsd) || 0), 0)
      .toFixed(2),
  );
  const equipmentValueUsd = Number(
    (economy.equipmentCatalog || [])
      .reduce((sum, item) => sum + (Number(item.estimatedValueUsd) || 0), 0)
      .toFixed(2),
  );
  const wardrobeValueUsd = Number(
    (economy.wardrobe || [])
      .reduce((sum, item) => sum + Math.max(0, Number(item.priceUsd) || 0), 0)
      .toFixed(2),
  );
  const personalAssetsValueUsd = Number(
    (
      realEstateValueUsd +
      garageValueUsd +
      equipmentValueUsd +
      wardrobeValueUsd
    ).toFixed(2),
  );

  portfolioValueUsd = Number(portfolioValueUsd.toFixed(2));
  portfolioCostUsd = Number(portfolioCostUsd.toFixed(2));
  const portfolioPnlUsd = Number((portfolioValueUsd - portfolioCostUsd).toFixed(2));
  const totalNetWorthUsd = Number(
    (
      cashUsd +
      portfolioValueUsd +
      businessEquityUsd +
      founderEquityValueUsd +
      flagshipValueUsd +
      personalAssetsValueUsd
    ).toFixed(2),
  );

  return {
    cashUsd,
    portfolioValueUsd,
    portfolioCostUsd,
    portfolioPnlUsd,
    businessEquityUsd: Number(businessEquityUsd.toFixed(2)),
    founderEquityValueUsd,
    flagshipValueUsd,
    realEstateValueUsd,
    garageValueUsd,
    equipmentValueUsd,
    wardrobeValueUsd,
    personalAssetsValueUsd,
    totalNetWorthUsd,
  };
}

// ============================================================================
// 2-WAY STORY "SOLD OUT" SYNC & BATCH COLLECTION LAUNCH BUZZ
// ============================================================================

const SOLD_OUT_STORY_RE =
  /(?:sold\s*out|cháy\s*hàng|hết\s*sạch|bán\s*sạch|bán\s*hết\s*(?:sạch|toàn\s*bộ|ngay\s*lập\s*tức|trong\s*vài)|cạn\s*kho|out\s*of\s*stock|clean\s*sweep|hết\s*nhẵn|hết\s*hàng\s*toàn\s*bộ)/i;

function normalizeMatchToken(s: string): string {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Đồng bộ tức thì 2 chiều khi chính văn xác nhận một mẫu sản phẩm hoặc toàn bộ BST đã "sold out / cháy hàng / hết sạch".
 * Cập nhật soldQty = batchQty (100%), gắn nhãn SOLD OUT, và cộng thẳng 100% doanh thu & lợi nhuận ròng còn lại vào tài khoản Công ty/Cá nhân kèm sao kê tự động.
 */
export function syncVentureSoldOutFromStory(
  state: ArkState,
  economy: ShowbizEconomyState,
  storyTextOverride?: string,
): {
  nextEconomy: ShowbizEconomyState;
  soldOutEvents: Array<{ ventureName: string; itemNames: string[]; netRevenueUsd: number }>;
} {
  const turns = state.turns || [];
  const latestTurn = turns[turns.length - 1];
  const rawText = (
    storyTextOverride ??
    [latestTurn?.user || '', latestTurn?.assistant || ''].join('\n')
  ).trim();

  if (!rawText || !SOLD_OUT_STORY_RE.test(rawText)) {
    return { nextEconomy: economy, soldOutEvents: [] };
  }

  const activeVentures = (economy.ventures || []).filter(
    (v) => v.status === 'active' && Array.isArray(v.items) && v.items.length > 0,
  );
  if (activeVentures.length === 0) {
    return { nextEconomy: economy, soldOutEvents: [] };
  }

  const normalizedText = normalizeMatchToken(rawText);
  const settledKeys = new Set<string>(economy.settledStorySoldOutKeys || []);
  const turnSignature = `t${turns.length}`;
  const now = Date.now();

  let personalDelta = 0;
  let companyDelta = 0;
  const newTransactions: ShowbizBankTransaction[] = [];
  const soldOutEvents: Array<{
    ventureName: string;
    itemNames: string[];
    netRevenueUsd: number;
  }> = [];

  const nextVentures = (economy.ventures || []).map((venture) => {
    if (venture.status !== 'active' || !Array.isArray(venture.items) || venture.items.length === 0) {
      return venture;
    }

    const ventureNorm = normalizeMatchToken(venture.name);
    const dropCodeNorm = normalizeMatchToken(venture.dropCode || '');
    const houseNorm = normalizeMatchToken(venture.fashionHouseName || '');
    const ventureMentioned =
      (ventureNorm.length >= 4 && normalizedText.includes(ventureNorm)) ||
      (dropCodeNorm.length >= 3 && normalizedText.includes(dropCodeNorm)) ||
      (houseNorm.length >= 4 && normalizedText.includes(houseNorm)) ||
      (activeVentures.length === 1 &&
        /(?:bst|bộ\s*sưu\s*tập|collection|drop|giày|sneaker|áo|quần|hoodie|jacket|mẫu\s*thiết\s*kế)/i.test(
          rawText,
        ));

    const matchedItemIds = new Set<string>();
    for (const item of venture.items) {
      if (item.soldQty >= item.batchQty) continue;
      const itemNorm = normalizeMatchToken(item.name);
      const itemWords = itemNorm.split(' ').filter((w) => w.length >= 3);
      const exactItemHit = itemNorm.length >= 4 && normalizedText.includes(itemNorm);
      const partialItemHit =
        itemWords.length >= 2 &&
        itemWords.filter((w) => normalizedText.includes(w)).length >=
          Math.min(2, itemWords.length);
      if (exactItemHit || partialItemHit) {
        matchedItemIds.add(item.id);
      }
    }

    // Nếu câu truyện nhắc cả BST/drop "sold out toàn bộ" -> chốt 100% toàn bộ sản phẩm con chưa bán hết trong BST
    const isFullCollectionSoldOut =
      ventureMentioned &&
      (matchedItemIds.size === 0 ||
        /(?:toàn\s*bộ|tất\s*cả|cả\s*bst|cả\s*bộ\s*sưu\s*tập|full\s*drop|all\s*items|cả\s*bộ)/i.test(
          rawText,
        ));

    if (!isFullCollectionSoldOut && matchedItemIds.size === 0) {
      return venture;
    }

    let ventureRevAdded = 0;
    let ventureGrossProfitAdded = 0;
    const hitNames: string[] = [];

    const updatedItems = venture.items.map((item) => {
      const shouldSettle =
        (isFullCollectionSoldOut || matchedItemIds.has(item.id)) &&
        item.soldQty < item.batchQty;
      if (!shouldSettle) return item;

      const dedupeKey = `${venture.id}::${item.id}::soldout`;
      if (settledKeys.has(dedupeKey)) return item;
      settledKeys.add(dedupeKey);

      const remainingQty = Math.max(0, item.batchQty - item.soldQty);
      const itemRevenue = Number((remainingQty * item.unitPriceUsd).toFixed(2));
      const itemCost = Number((remainingQty * item.unitCostUsd).toFixed(2));
      ventureRevAdded += itemRevenue;
      ventureGrossProfitAdded += itemRevenue - itemCost;
      hitNames.push(`${item.name} (${item.batchQty}/${item.batchQty})`);

      return {
        ...item,
        soldQty: item.batchQty,
        soldOut: true,
        soldOutAt: now,
      };
    });

    if (hitNames.length === 0 || ventureRevAdded <= 0) {
      return venture;
    }

    // Chiết khấu sàn / vận hành 8% khi quyết toán cháy hàng trực tiếp từ truyện
    const feeUsd = Number((ventureRevAdded * 0.08).toFixed(2));
    const netCreditUsd = Number((ventureRevAdded - feeUsd).toFixed(2));
    const netProfitDelta = Number((ventureGrossProfitAdded - feeUsd).toFixed(2));

    if (venture.account === 'company') companyDelta += netCreditUsd;
    else personalDelta += netCreditUsd;

    const allItemsSoldOut = updatedItems.every((it) => it.soldQty >= it.batchQty);

    newTransactions.push({
      id: `sb_tx_soldout_${venture.id}_${turnSignature}_${now}`,
      account: venture.account,
      type: 'business_profit',
      title: `SOLD OUT từ truyện · ${venture.name}`,
      amountUsd: netCreditUsd,
      note: `Cháy hàng 100%: ${hitNames.slice(0, 3).join(', ')}${hitNames.length > 3 ? ` +${hitNames.length - 3} mẫu` : ''} · Doanh thu ${formatUsd(ventureRevAdded)} (đã trừ phí 8%)`,
      createdAt: now,
    });

    soldOutEvents.push({
      ventureName: venture.name,
      itemNames: hitNames,
      netRevenueUsd: netCreditUsd,
    });

    return {
      ...venture,
      items: updatedItems,
      soldOut: allItemsSoldOut,
      ...(allItemsSoldOut ? { soldOutAt: now } : {}),
      totalRevenueUsd: Number(((venture.totalRevenueUsd || 0) + ventureRevAdded).toFixed(2)),
      totalProfitUsd: Number((venture.totalProfitUsd + netProfitDelta).toFixed(2)),
      lastCycleRevenueUsd: ventureRevAdded,
      lastCycleNetUsd: netCreditUsd,
      valuationUsd: Number(
        Math.max(venture.valuationUsd, venture.valuationUsd + netCreditUsd * 0.45).toFixed(2),
      ),
      lastStoryImpact: `🔥 SOLD OUT 100% xác nhận từ chính văn: ${hitNames.slice(0, 2).join(', ')} (+${formatUsd(netCreditUsd)} đã về quỹ)`,
      updatedAt: now,
    };
  });

  if (soldOutEvents.length === 0) {
    return { nextEconomy: economy, soldOutEvents: [] };
  }

  return {
    soldOutEvents,
    nextEconomy: {
      ...economy,
      personalBalanceUsd: Number((economy.personalBalanceUsd + personalDelta).toFixed(2)),
      companyBalanceUsd: Number((economy.companyBalanceUsd + companyDelta).toFixed(2)),
      ventures: nextVentures,
      transactions: [...newTransactions, ...economy.transactions].slice(0, 120),
      settledStorySoldOutKeys: Array.from(settledKeys).slice(-120),
    },
  };
}

/**
 * Tạo gói truyền thông đồng loạt cho nút "Mở bán toàn bộ BST":
 * Sinh phản hồi đầy đủ cho TẤT CẢ các mẫu con trong BST (kèm phân hạng GR / Limited / Collab) trên MXH, Threads, X và Reddit,
 * đồng thời tạo lời dẫn sẵn sàng đẩy sang truyện chính.
 */
export function buildBatchCollectionLaunchBuzz(
  state: ArkState,
  phone: ShowbizPhoneState,
  venture: ShowbizBusinessVenture,
  mcName: string,
  mcHandle: string,
  linkedVentures: ShowbizBusinessVenture[] = [],
): {
  nextPhone: ShowbizPhoneState;
  storyBridgePrompt: string;
} {
  const now = Date.now();
  const items = Array.isArray(venture.items) ? venture.items : [];
  const totalUnits = items.reduce((s, it) => s + it.batchQty, 0);
  const houseLabel = venture.fashionHouseName || venture.name;
  const hasFullLookbook = linkedVentures.length > 0;
  const lookbookPartnerNames = linkedVentures
    .map((lv) => `${lv.dropCode ? `[${lv.dropCode}] ` : ''}${lv.name}`)
    .join(' + ');
  const reachMult = hasFullLookbook ? 1.28 : 1;
  const itemSummaryLines = items.map((it, idx) => {
    const tierLabel = FASHION_EDITION_TIER_LABELS[it.editionTier || 'gr'];
    return `${idx + 1}. ${it.name} [${tierLabel}] — ${formatUsd(it.unitPriceUsd)} (${it.batchQty.toLocaleString('vi-VN')} sp)`;
  });
  const shortHighlights = items
    .slice(0, 4)
    .map((it) => `${it.name} (${FASHION_EDITION_TIER_LABELS[it.editionTier || 'gr']}, ${formatUsd(it.unitPriceUsd)})`)
    .join(' · ');

  const clockStamp = getStoryClockStamp(state.memory?.storyClock);
  const clockLabel = clockStamp.dateLabel;
  const clockDayKey = clockStamp.dayKey;

  const newSocialPost: ShowbizPhonePost = {
    id: `sb_post_bst_launch_${venture.id}_${now}`,
    authorId: 'mc',
    authorName: mcName,
    authorHandle: mcHandle,
    authorRole: 'main',
    verified: true,
    isMc: true,
    content: `🔥 CHÍNH THỨC MỞ BÁN TOÀN BỘ BST "${venture.name}" (${venture.dropCode || 'FULL DROP'}) — ${houseLabel}!${hasFullLookbook ? `\n🔗 FULL LOOKBOOK ĐỒNG BỘ cùng: ${lookbookPartnerNames} (Phối nguyên cây Quần áo + Giày dép chuẩn sàn diễn!)` : ''}\nTổng ${items.length} thiết kế (${totalUnits.toLocaleString('vi-VN')} sản phẩm):\n${itemSummaryLines.join('\n')}\nĐã mở giỏ hàng toàn cầu. Các bạn chấm mẫu nào nhất?`,
    likes: Math.round((18_400 + items.length * 4_200) * reachMult),
    shares: Math.round((3_600 + items.length * 950) * reachMult),
    likedByMc: false,
    createdAt: now,
    storyDateLabel: clockLabel,
    ...(venture.coverImageData ? { imageData: venture.coverImageData } : {}),
    ...(venture.coverThumbData ? { coverThumbData: venture.coverThumbData } : {}),
    comments: items.slice(0, 6).map((it, idx) => {
      const tier = it.editionTier || 'gr';
      const tierHint =
        tier === 'limited'
          ? 'bản Limited này chắc bay màu trong 30 giây mất!'
          : tier === 'collab'
            ? 'bản Collab phối chi tiết đỉnh thật sự, phải săn bằng được!'
            : 'bản GR giá dễ tiếp cận mà form đẹp điên!';
      return {
        id: `sb_c_bst_${venture.id}_${idx}_${now}`,
        authorId: `fan_bst_${idx}_${now}`,
        authorName: ['Hypebeast Watch', 'Minh Khôi Style', 'Seoul Streetwear Daily', 'Linh Chi', 'Sneakerhead VN', 'K-Fashion Insider'][idx % 6],
        authorHandle: ['@hypewatch', '@khoistyle', '@seoulstreet', '@linhchi.fit', '@sneakervn', '@kfashion_in'][idx % 6],
        authorGroup: idx % 2 === 0 ? 'brand' : 'fan',
        text: `Đã ngắm sẵn ${it.name} (${formatUsd(it.unitPriceUsd)}) — ${tierHint}`,
        likes: 340 + idx * 120,
        createdAt: now + idx * 1000,
        isMc: false,
      };
    }),
  };

  const newThreadPost: ShowbizThreadsPost = {
    id: `sb_thread_bst_${venture.id}_${now}`,
    authorTag: '@drop_radar_global',
    authorBadge: 'Fashion Drop Radar',
    targetName: mcName,
    targetHandle: mcHandle,
    marketTag: 'global',
    triggerKind: 'story_buzz',
    content: `Full lineup BST "${venture.name}" của ${mcName} vừa lên kệ toàn bộ ${items.length} mẫu: ${shortHighlights}${items.length > 4 ? ` và ${items.length - 4} mẫu khác` : ''}. Web đang báo traffic tăng vọt, anh em kịp checkout mẫu nào chưa?`,
    likes: 4_850 + items.length * 900,
    reposts: 1_120 + items.length * 240,
    likedByMc: false,
    createdAt: now,
    storyDateLabel: clockLabel,
    storyDayKey: clockDayKey,
    replies: items.slice(0, 4).map((it, idx) => ({
      id: `sb_tr_bst_${venture.id}_${idx}_${now}`,
      authorTag: ['@tainguyen', '@yunapark', '@jaydenla', '@sorakim'][idx % 4],
      authorName: ['Tài Nguyễn', 'Yuna Park', 'Jayden LA', 'Sora Kim'][idx % 4],
      tone: 'spotter',
      text: `Mình chốt đơn ${it.name} ngay phút đầu, thấy số lượng ${it.batchQty} chiếc tụt nhanh kinh khủng!`,
      likes: 185 + idx * 45,
      createdAt: now + idx * 1000,
      storyDateLabel: clockLabel,
    })),
  };

  const dropTag = `#${(venture.dropCode || 'DROP').replace(/[^a-zA-Z0-9]/g, '')}`;
  const newXPost: ShowbizXPost = {
    id: `sb_x_bst_${venture.id}_${now}`,
    authorName: 'Hype & Retail Insider',
    authorHandle: '@hyperetail_news',
    authorRole: 'Truyền thông Thời trang',
    verified: true,
    category: 'trending',
    content: `🚨 DROP ALERT: ${mcName} vừa mở bán toàn bộ BST "${venture.name}" (${items.length} mẫu / ${totalUnits.toLocaleString('en-US')} sản phẩm) dưới tên ${houseLabel}. Điểm nhấn: ${shortHighlights}. ${dropTag}`,
    hashtags: [dropTag, '#FashionDrop'],
    likes: 12_900 + items.length * 2_100,
    retweets: 3_400 + items.length * 600,
    quotes: 640 + items.length * 120,
    views: 280_000 + items.length * 65_000,
    likedByMc: false,
    retweetedByMc: false,
    storyDateLabel: clockLabel,
    storyDayKey: clockDayKey,
    createdAt: now,
    replies: items.slice(0, 4).map((it, idx) => ({
      id: `sb_xr_bst_${venture.id}_${idx}_${now}`,
      authorName: ['Archive Collector', 'Resell Monitor', 'LA Stylist', 'Tokyo Drip'][idx % 4],
      authorHandle: ['@archive_col', '@resell_mon', '@lastylist', '@tokyodrip'][idx % 4],
      text: `${it.name} (${FASHION_EDITION_TIER_LABELS[it.editionTier || 'gr']}) đang cháy hàng điên đảo trên các hội nhóm resell.`,
      likes: 210 + idx * 70,
      createdAt: now + idx * 1000,
      storyDateLabel: clockLabel,
    })),
  };

  const newRedditPost: ShowbizRedditPost = {
    id: `sb_rd_bst_${venture.id}_${now}`,
    subreddit: 'r/streetwear',
    flair: 'Drop Megathread',
    title: `[MEGATHREAD] ${mcName} — "${venture.name}" Full ${items.length}-Piece Collection Drop Discussion`,
    authorHandle: 'u/archive_drop_tracker',
    body: `Toàn bộ ${items.length} thiết kế trong BST "${venture.name}" (${houseLabel}) vừa chính thức mở bán:\n\n${itemSummaryLines.join('\n')}\n\nMọi người đánh giá chất liệu, giá retail và độ hiếm của từng mẫu (GR / Limited / Collab) trong BST này thế nào?`,
    upvotes: 1_850 + items.length * 320,
    upvoteRatio: 0.94,
    userVote: 0,
    storyDateLabel: clockLabel,
    storyDayKey: clockDayKey,
    createdAt: now,
    comments: items.slice(0, 4).map((it, idx) => ({
      id: `sb_rdc_bst_${venture.id}_${idx}_${now}`,
      authorHandle: ['u/fitcheck_daily', 'u/seoul_resell', 'u/denim_head_99', 'u/runway_critic'][idx % 4],
      text: `Cá nhân thấy ${it.name} (${formatUsd(it.unitPriceUsd)} · ${FASHION_EDITION_TIER_LABELS[it.editionTier || 'gr']}) là điểm nhấn ăn tiền nhất cả BST. Chúc anh em cop thành công!`,
      upvotes: 145 + idx * 40,
      createdAt: now + idx * 1000,
      storyDateLabel: clockLabel,
    })),
  };

  const storyBridgePrompt = `[MỞ BÁN TOÀN BỘ BST THỜI TRANG${hasFullLookbook ? ' — FULL LOOKBOOK ĐỒNG BỘ' : ''}] ${mcName} chính thức mở bán toàn bộ Bộ sưu tập "${venture.name}" (${houseLabel}) gồm đầy đủ ${items.length} thiết kế (${totalUnits.toLocaleString('vi-VN')} sản phẩm):\n${itemSummaryLines.join('\n')}${hasFullLookbook ? `\n🔗 Kết hợp Full Lookbook đồng bộ cùng BST liên kết: ${lookbookPartnerNames} (tạo hiệu ứng phối nguyên cây Quần áo + Giày dép, đẩy mạnh độ phủ thương hiệu & tỷ lệ chuyển đổi cho cả hai dự án!).` : ''}\nHãy miêu tả phản ứng của truyền thông, giới mộ điệu, lượt săn mua từng mẫu (từ bản Core/GR đến bản Limited/Collab) và tốc độ tiêu thụ thực tế trên thị trường!`;

  return {
    storyBridgePrompt,
    nextPhone: {
      ...phone,
      posts: [newSocialPost, ...(phone.posts || [])].slice(0, 45),
      threadsPosts: [newThreadPost, ...(phone.threadsPosts || [])].slice(0, 45),
      xPosts: [newXPost, ...(phone.xPosts || [])].slice(0, 45),
      redditPosts: [newRedditPost, ...(phone.redditPosts || [])].slice(0, 45),
    },
  };
}
