import type {
  ArkState,
  ShowbizAssistantUndoSnapshot,
  ShowbizBankTransaction,
  ShowbizCelebrityDramaType,
  ShowbizCelebrityRelationshipRecord,
  ShowbizCelebrityRelationshipStatus,
  ShowbizCreatorStats,
  ShowbizDistributionRecord,
  ShowbizEconomyState,
  ShowbizMusicChartBoard,
  ShowbizMusicChartEntry,
  ShowbizMusicComment,
  ShowbizMusicRelease,
  ShowbizNewsArticle,
  ShowbizPhoneComment,
  ShowbizPhonePost,
  ShowbizPhoneState,
  ShowbizRegionId,
  ShowbizReleaseTrackItem,
  ShowbizStoryChartMilestone,
  ShowbizStoryChartScope,
  ShowbizTrendingItem,
} from '../types/ark';
import {
  advanceShowbizVenturesByStoryClock,
  ensureShowbizEconomyState,
  formatUsd,
  refreshShowbizChartsAndMarket,
  syncBillboardDailyByStoryCycle,
  syncVentureSoldOutFromStory,
} from './showbizEconomy';
import { recordNetWorthSnapshot } from './showbizNetWorthEngine';
import { settleFlagshipStoresByStoryClock } from './showbizFlagshipStores';
import { syncCelebrityFollowersWithWorld } from './showbizCelebrityFollowers';
import {
  formatCompactMediaCount,
  mergePreservedMcCommentsIntoTrendingVideos,
  syncAllTrendingYoutubeCommentsFromStory,
  syncYoutubeSubLeaderboard,
} from './showbizMediaEngine';
import {
  getActiveSocialIdentity,
  getShowbizMcProfile,
  isOrganizationOrCompanyName,
} from './showbizPhone';
import { GLOBAL_CELEBRITY_RELATIONSHIP_CATALOG } from './showbizCelebrityCatalog';
import {
  formatCanonicalArtistDisplayName,
  isAllCapsArtistDisplayName,
  isGenericProseFragmentJunkName,
  isHardBlacklistedJunkCharacterName,
  isMusicGroupOrCollectiveChannelName,
  isShowbizStrictNonRealPersonName,
  isStrictAutoCelebrityDatingRumorText,
  normalizeCelebrityEntityKey,
} from './characterUtils';
import {
  buildRegionSpotifyCharts,
  ensureReleasePerTrackStats,
  extractVerbatimLyricSnippet,
  getMusicReleaseProjectLabel,
  getShowbizRegionMeta,
  isMultiTrackProjectRelease,
  resolveShowbizRegion,
} from './showbizRegionEngine';
import {
  formatInGameRelativeTime,
  getStoryClockStamp,
} from './storyClock';
import {
  ensureStarterThreadsFeed,
  processPendingRapidLikesIntoThreads,
} from './showbizThreadsEngine';
import {
  advanceShowbizBeefsByStoryClock,
  computeActiveBeefFameMultiplier,
} from './showbizBeefEngine';
import { resolveMusicGenreProfile } from './showbizMusicGenres';
import { ensureAndRefreshYoutubeReactions } from './showbizReactionEngine';
import { syncDailyMusicRevenueReport } from './showbizRevenueEngine';
import {
  buildSeedOrScanRedditPosts,
  buildSeedOrScanXPosts,
} from './showbizXRedditEngine';
import {
  evaluateDailySystemUpdateSnapshot,
  recordDailyUpdateLog,
} from './showbizDailyUpdateEngine';
import type {
  ShowbizDailySystemUpdateLog,
  ShowbizPhoneNotificationItem,
  ShowbizPhoneToStoryEvent,
} from '../types/ark';

export interface ShowbizFullSyncResult {
  nextPhone: ShowbizPhoneState;
  summary: string;
  changes: string[];
  deltaRoyaltyUsd: number;
  syncedReleasesCount: number;
  newsAdded: number;
  postsAdded: number;
}

function normalizeMatchKey(text?: string): string {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function isMcChartEntry(
  entry: ShowbizMusicChartEntry,
  mcKeys: Set<string>,
  releaseTitleKeys: Set<string>,
): boolean {
  const artistKey = normalizeMatchKey(entry.artist);
  const titleKey = normalizeMatchKey(entry.title);
  if (entry.isStoryArtist && releaseTitleKeys.has(titleKey)) return true;
  for (const key of mcKeys) {
    if (!key) continue;
    if (artistKey === key || artistKey.includes(key) || key.includes(artistKey)) {
      return true;
    }
  }
  return false;
}

/**
 * Ước tính mốc tối thiểu thực tế của lượt stream Spotify & view YouTube tương ứng thứ hạng Billboard Hot 100
 */
function computeBillboardRankFloorMetrics(rank: number): {
  minSpotifyStreams: number;
  minDailyStreams: number;
  minYoutubeViews: number;
  rankRoyaltyBonusUsd: number;
  minMonthlyListeners: number;
  minYtSubsBoost: number;
  minIgBoost: number;
} {
  const clamped = Math.max(1, Math.min(100, Math.round(rank)));
  if (clamped === 1) {
    return {
      minSpotifyStreams: 24_500_000,
      minDailyStreams: 2_850_000,
      minYoutubeViews: 14_200_000,
      rankRoyaltyBonusUsd: 165_000,
      minMonthlyListeners: 14_500_000,
      minYtSubsBoost: 240_000,
      minIgBoost: 360_000,
    };
  }
  if (clamped <= 5) {
    return {
      minSpotifyStreams: 14_000_000 + (6 - clamped) * 1_800_000,
      minDailyStreams: 1_550_000 + (6 - clamped) * 220_000,
      minYoutubeViews: 8_200_000 + (6 - clamped) * 1_000_000,
      rankRoyaltyBonusUsd: 92_000 + (6 - clamped) * 12_500,
      minMonthlyListeners: 9_200_000 + (6 - clamped) * 900_000,
      minYtSubsBoost: 145_000,
      minIgBoost: 220_000,
    };
  }
  if (clamped <= 10) {
    return {
      minSpotifyStreams: 8_500_000 + (11 - clamped) * 950_000,
      minDailyStreams: 920_000 + (11 - clamped) * 110_000,
      minYoutubeViews: 5_000_000 + (11 - clamped) * 550_000,
      rankRoyaltyBonusUsd: 54_000 + (11 - clamped) * 6_500,
      minMonthlyListeners: 5_800_000 + (11 - clamped) * 550_000,
      minYtSubsBoost: 95_000,
      minIgBoost: 145_000,
    };
  }
  if (clamped <= 25) {
    const factor = 26 - clamped;
    return {
      minSpotifyStreams: 3_600_000 + factor * 290_000,
      minDailyStreams: 410_000 + factor * 30_000,
      minYoutubeViews: 2_200_000 + factor * 175_000,
      rankRoyaltyBonusUsd: 24_000 + factor * 1_800,
      minMonthlyListeners: 2_650_000 + factor * 185_000,
      minYtSubsBoost: 52_000,
      minIgBoost: 78_000,
    };
  }
  if (clamped <= 50) {
    const factor = 51 - clamped;
    return {
      minSpotifyStreams: 1_450_000 + factor * 82_000,
      minDailyStreams: 185_000 + factor * 8_500,
      minYoutubeViews: 920_000 + factor * 48_000,
      rankRoyaltyBonusUsd: 10_500 + factor * 520,
      minMonthlyListeners: 1_150_000 + factor * 56_000,
      minYtSubsBoost: 24_000,
      minIgBoost: 38_000,
    };
  }
  // Rank 51..100
  const factor = 101 - clamped;
  return {
    minSpotifyStreams: 420_000 + factor * 20_000,
    minDailyStreams: 58_000 + factor * 2_400,
    minYoutubeViews: 280_000 + factor * 12_500,
    rankRoyaltyBonusUsd: 3_600 + factor * 135,
    minMonthlyListeners: 390_000 + factor * 14_500,
    minYtSubsBoost: 9_500,
    minIgBoost: 15_000,
  };
}

export function computeCumulativeReleaseRoyaltyUsd(
  release: Pick<
    ShowbizMusicRelease,
    'spotifyStreams' | 'viewsCount' | 'billboardCurrentRank' | 'billboardPeakRank' | 'audioQualityScore'
  >,
): number {
  const streams = Math.max(0, Number(release.spotifyStreams) || 0);
  const views = Math.max(0, Number(release.viewsCount) || 0);
  const bestRank = release.billboardPeakRank || release.billboardCurrentRank;
  const bbBonus =
    bestRank && bestRank >= 1 && bestRank <= 100
      ? computeBillboardRankFloorMetrics(bestRank).rankRoyaltyBonusUsd
      : 0;
  const qualityMult =
    release.audioQualityScore && release.audioQualityScore >= 85
      ? 1.12
      : release.audioQualityScore && release.audioQualityScore >= 75
        ? 1.05
        : 1;
  // Spotify ~$0.0042/stream + YouTube ~$0.0024/view + radio/sync licensing bonus khi vào Billboard
  const raw = (streams * 0.0042 + views * 0.0024 + bbBonus) * qualityMult;
  return Number(Math.max(0, raw).toFixed(2));
}

function getBillboardMilestoneMeta(rank: number): {
  key: string;
  label: string;
  isBreaking: boolean;
} {
  if (rank === 1) {
    return { key: 'bb_no1', label: 'QUÁN QUÂN #1 BILLBOARD HOT 100', isBreaking: true };
  }
  if (rank <= 10) {
    return { key: 'bb_top10', label: `TOP 10 BILLBOARD (#${rank})`, isBreaking: true };
  }
  if (rank <= 40) {
    return { key: 'bb_top40', label: `TOP 40 BILLBOARD (#${rank})`, isBreaking: true };
  }
  return { key: 'bb_top100', label: `BILLBOARD HOT 100 (#${rank})`, isBreaking: false };
}

/**
 * Đồng bộ chéo toàn bộ hệ sinh thái Showbiz từ BXH Billboard / Regional / Spotify / YouTube:
 * - Cập nhật thứ hạng, lượt stream Spotify, view YouTube cho các ca khúc của Main.
 * - Tính lại doanh thu bản quyền thực tế (không còn bị kẹt mốc cũ như $991), đồng bộ sang Distro & giải ngân phần chênh lệch vào Ngân hàng.
 * - Cập nhật đồng bộ Creator Stats (Spotify Monthly Listeners, YouTube Subs, Insta Followers), Spotify Charts & YouTube Top 100.
 * - Tự sinh tin báo chí Showbiz & bài đăng MXH khi lọt/thăng hạng Billboard Top 100 (chống trùng mốc).
 */
function inferChartScopeFromLabel(rawLabel: string): {
  scope: ShowbizStoryChartScope;
  chartName: string;
} {
  const lower = normalizeMatchKey(rawLabel);
  if (/hot\s*trending/.test(lower)) {
    return { scope: 'hot_trending', chartName: 'Hot Trending Songs' };
  }
  if (/billboard|hot\s*100|global\s*200/.test(lower)) {
    return { scope: 'billboard', chartName: 'Billboard Hot 100' };
  }
  if (/viral/.test(lower)) {
    return { scope: 'viral', chartName: 'Viral 50' };
  }
  if (/spotify/.test(lower)) {
    return { scope: 'spotify', chartName: 'Spotify Top Charts' };
  }
  if (/melon|zing|nhaccuatui|vpop|kpop|jpop|regional|noi\s*dia|quoc\s*noi/.test(lower)) {
    return { scope: 'regional', chartName: 'BXH Khu vực' };
  }
  return { scope: 'trending', chartName: 'Top Trending' };
}

/**
 * Quét các lượt truyện gần đây + bộ nhớ truyện để trích xuất thành tích BXH / Trending / Hot Trending / Viral / Billboard
 * của Main (Wavy) để Showbiz Phone & BXH không bao giờ bị kẹt ở "Ngoài Top 100" khi trong truyện đã đạt hạng.
 */
export function extractStoryChartAndTrendingAchievements(
  state: ArkState,
  phone: ShowbizPhoneState,
): ShowbizStoryChartMilestone[] {
  const now = Date.now();
  const clockStamp = getStoryClockStamp(state.memory?.storyClock);
  const mc = getShowbizMcProfile(state);
  const mcName = mc.name || mc.realName || 'Nghệ sĩ';
  const mcKeys = [
    mc.name,
    mc.realName,
    phone.customDisplayName,
    state.player?.name,
  ]
    .map((s) => normalizeMatchKey(s))
    .filter((s) => s.length >= 2);
  const releases = Array.isArray(phone.musicReleases) ? phone.musicReleases : [];
  const defaultTrackTitle = releases[0]?.title || `Đĩa đơn mới của ${mcName}`;

  const textBlocks: Array<{ text: string; sourceTag: string }> = [];
  const recentTurns = (state.turns || []).slice(-12);
  for (let i = 0; i < recentTurns.length; i += 1) {
    const t = recentTurns[i];
    const combined = `${t.user || ''}\n${t.assistant || ''}`.trim();
    if (combined) {
      textBlocks.push({ text: combined, sourceTag: `turn_${t.id || i}` });
    }
  }
  for (const entry of (state.memory?.entries || []).slice(-20)) {
    const combined = `${entry.title || ''} ${entry.content || ''}`.trim();
    if (combined) {
      textBlocks.push({ text: combined, sourceTag: `mem_${entry.id}` });
    }
  }
  if (state.memory?.rollingSummary?.content?.trim()) {
    textBlocks.push({ text: state.memory.rollingSummary.content.trim(), sourceTag: 'summary' });
  }

  const detectedMap = new Map<string, ShowbizStoryChartMilestone>();
  for (const existing of phone.storyChartAchievements || []) {
    const dedupKey = `${normalizeMatchKey(existing.title)}::${existing.scope}`;
    detectedMap.set(dedupKey, existing);
  }

  // Regex nhận diện cả tiếng Việt & tiếng Anh:
  // VD: "Top #1 Trending", "#2 Hot Trending Songs", "đứng thứ #3 Billboard Hot 100", "Top 1 Viral 50", "hạng 2 Trending YouTube"
  const chartRegexA =
    /(?:top|hạng|vị\s*trí|no\.?|#)\s*#?(\d{1,3})\s*(?:trên\s*(?:bxh|bảng\s*xếp\s*hạng)?\s*)?(hot\s*trending(?:\s*songs)?|trending(?:\s*(?:youtube|music|âm\s*nhạc|toàn\s*cầu|global|vietnam|việt\s*nam|us|uk|k-?pop))?|billboard(?:\s*(?:hot\s*100|global\s*200))?|viral(?:\s*50)?|spotify(?:\s*(?:global|top\s*50|top\s*100|charts?))?|melon(?:\s*top\s*100)?|zingchart|bxh\s*(?:âm\s*nhạc|streaming|khu\s*vực))/gi;
  const chartRegexB =
    /(hot\s*trending(?:\s*songs)?|trending(?:\s*(?:youtube|music|âm\s*nhạc))?|billboard(?:\s*(?:hot\s*100|global\s*200))?|viral(?:\s*50)?|spotify(?:\s*(?:global|top\s*50|top\s*100))?|melon)\s*(?:hạng|vị\s*trí|top|no\.?|#|:|-)\s*#?(\d{1,3})/gi;

  const findTrackTitleInSnippet = (snippet: string): string => {
    const normSnippet = normalizeMatchKey(snippet);
    for (const rel of releases) {
      const k = normalizeMatchKey(rel.title);
      if (k.length >= 2 && normSnippet.includes(k)) {
        return rel.title;
      }
    }
    const quoted = /[""“«']([^""”»'\n]{2,56})[""”»']/.exec(snippet);
    if (quoted && quoted[1]) {
      const candidate = quoted[1].trim();
      const lower = normalizeMatchKey(candidate);
      if (
        candidate.length >= 2 &&
        !mcKeys.some((mk) => mk === lower) &&
        !/^(trending|billboard|hot trending|top|viral|spotify|youtube)$/i.test(lower)
      ) {
        return candidate;
      }
    }
    return defaultTrackTitle;
  };

  const isContextAboutMc = (snippet: string): boolean => {
    const norm = normalizeMatchKey(snippet);
    if (mcKeys.some((mk) => norm.includes(mk))) return true;
    if (releases.some((r) => {
      const rk = normalizeMatchKey(r.title);
      return rk.length >= 3 && norm.includes(rk);
    })) {
      return true;
    }
    if (/\b(cua ban|ca khuc cua ban|bai hat cua ban|ban thu moi|single moi cua|cua anh|cua cau)\b/.test(norm)) {
      return true;
    }
    return false;
  };

  for (const block of textBlocks) {
    const rawText = block.text;
    const processMatch = (rankNum: number, rawChartLabel: string, matchIdx: number) => {
      if (!Number.isFinite(rankNum) || rankNum < 1 || rankNum > 100) return;
      const start = Math.max(0, matchIdx - 170);
      const end = Math.min(rawText.length, matchIdx + 170);
      const snippet = rawText.slice(start, end);
      if (!isContextAboutMc(snippet)) return;

      const { scope, chartName } = inferChartScopeFromLabel(rawChartLabel);
      const title = findTrackTitleInSnippet(snippet);
      const dedupKey = `${normalizeMatchKey(title)}::${scope}`;
      const existing = detectedMap.get(dedupKey);
      const bestRank = existing ? Math.min(existing.rank, rankNum) : rankNum;
      detectedMap.set(dedupKey, {
        id: existing?.id || `sc_ach_${scope}_${normalizeMatchKey(title).replace(/\s+/g, '_').slice(0, 24)}`,
        title,
        artistName: mcName,
        chartName,
        rank: bestRank,
        scope,
        storyDayKey: clockStamp.dayKey,
        storyDateLabel: clockStamp.dateLabel,
        sourceNote: snippet.replace(/\s+/g, ' ').trim().slice(0, 140),
        detectedAt: now,
      });
    };

    let m: RegExpExecArray | null;
    chartRegexA.lastIndex = 0;
    while ((m = chartRegexA.exec(rawText)) !== null) {
      processMatch(Number(m[1]), m[2], m.index);
    }
    chartRegexB.lastIndex = 0;
    while ((m = chartRegexB.exec(rawText)) !== null) {
      processMatch(Number(m[2]), m[1], m.index);
    }
  }

  return Array.from(detectedMap.values())
    .sort((a, b) => a.rank - b.rank || b.detectedAt - a.detectedAt)
    .slice(0, 24);
}

function upsertMcEntryIntoChartBoard(
  boardEntries: ShowbizMusicChartEntry[],
  board: ShowbizMusicChartBoard,
  input: {
    title: string;
    artist: string;
    rank: number;
    storyNote?: string;
    release?: ShowbizMusicRelease;
    track?: ShowbizReleaseTrackItem;
  },
): ShowbizMusicChartEntry[] {
  const targetRank = Math.max(1, Math.min(100, Math.round(input.rank)));
  const rel = input.release;
  const tr = input.track;
  const effectiveTitle = tr?.title || (board === 'albums' ? rel?.title : undefined) || input.title;
  const titleKey = normalizeMatchKey(effectiveTitle);
  const existingIdx = boardEntries.findIndex(
    (e) => normalizeMatchKey(e.title) === titleKey,
  );
  const existing = existingIdx >= 0 ? boardEntries[existingIdx] : undefined;
  const isAlbumsBoard = board === 'albums';
  const isDailyBillboard = board === 'billboard_daily';
  const trackCount = rel?.tracks?.length || existing?.trackCount;
  const streamCount = tr?.spotifyStreams || rel?.spotifyStreams || 0;
  const dailyStreamCount =
    tr?.spotifyDailyStreams ||
    rel?.spotifyDailyStreams ||
    Math.max(220_000, Math.round((101 - targetRank) * 48_000));
  const prevDailyVal =
    existing?.dailyStreams && existing.dailyStreams > 0
      ? existing.dailyStreams
      : Math.max(150_000, Math.round(dailyStreamCount * 0.91));
  const nextDailyVal = Math.max(150_000, Math.round(dailyStreamCount));
  const dailyDelta = nextDailyVal - prevDailyVal;
  const dailyDeltaPct =
    prevDailyVal > 0
      ? Number(((dailyDelta / prevDailyVal) * 100).toFixed(1))
      : 0;
  const streamsLabel = isAlbumsBoard
    ? `${formatCompactMediaCount(Math.max(12_000, Math.round((streamCount || (101 - targetRank) * 280_000) / 180)))} units · ${trackCount || 3} bài`
    : isDailyBillboard
      ? `${formatCompactMediaCount(nextDailyVal)}/ngày`
      : streamCount > 0
        ? `${formatCompactMediaCount(streamCount)} streams`
        : existing?.streamsLabel || `${formatCompactMediaCount(Math.max(450_000, (101 - targetRank) * 140_000))} streams`;

  const nextEntry: ShowbizMusicChartEntry = {
    id:
      existing?.id ||
      `${board}_story_${titleKey.replace(/\s+/g, '_').slice(0, 24)}_${Date.now()}`,
    board,
    rank: targetRank,
    prevRank: existing ? existing.rank : Math.min(100, targetRank + 3),
    peakRank: existing ? Math.min(existing.peakRank, targetRank) : targetRank,
    weeksOnChart: existing ? existing.weeksOnChart : 1,
    ...(isDailyBillboard
      ? {
          daysOnChart: existing?.daysOnChart ? existing.daysOnChart : 1,
          dailyStreams: nextDailyVal,
          prevDailyStreams: prevDailyVal,
          streamDelta: dailyDelta,
          streamDeltaPct: dailyDeltaPct,
          streamHistory: [
            ...(existing?.streamHistory || [prevDailyVal]).slice(-7),
            nextDailyVal,
          ],
        }
      : {}),
    title: effectiveTitle,
    artist: rel?.artistName || input.artist,
    isStoryArtist: true,
    streamsLabel,
    trendScore: Math.max(existing?.trendScore || 60, 102 - targetRank),
    storyNote: input.storyNote || existing?.storyNote || 'Đồng bộ từ diễn biến truyện',
    ...(rel?.id ? { releaseId: rel.id } : existing?.releaseId ? { releaseId: existing.releaseId } : {}),
    ...(tr?.id ? { trackId: tr.id } : existing?.trackId ? { trackId: existing.trackId } : {}),
    ...(tr && rel ? { parentReleaseTitle: rel.title } : existing?.parentReleaseTitle ? { parentReleaseTitle: existing.parentReleaseTitle } : {}),
    ...(isAlbumsBoard && trackCount ? { trackCount } : {}),
    ...(rel?.releaseType ? { releaseType: rel.releaseType } : existing?.releaseType ? { releaseType: existing.releaseType } : {}),
    ...(rel?.coverAvatarData ? { coverAvatarData: rel.coverAvatarData } : existing?.coverAvatarData ? { coverAvatarData: existing.coverAvatarData } : {}),
    ...(rel?.coverThumbData ? { coverThumbData: rel.coverThumbData } : existing?.coverThumbData ? { coverThumbData: existing.coverThumbData } : {}),
    ...(rel?.coverDescription ? { coverDescription: rel.coverDescription } : existing?.coverDescription ? { coverDescription: existing.coverDescription } : {}),
    ...(rel?.coverMeta ? { coverMeta: rel.coverMeta } : existing?.coverMeta ? { coverMeta: existing.coverMeta } : {}),
    ...(tr?.featuredArtist || rel?.featuringArtist
      ? { featuringArtist: tr?.featuredArtist || rel?.featuringArtist }
      : existing?.featuringArtist
        ? { featuringArtist: existing.featuringArtist }
        : {}),
  };

  const withoutExisting = boardEntries.filter((_, i) => i !== existingIdx);
  const insertAt = Math.max(0, Math.min(withoutExisting.length, targetRank - 1));
  const merged = [
    ...withoutExisting.slice(0, insertAt),
    nextEntry,
    ...withoutExisting.slice(insertAt),
  ].slice(0, 100);

  return merged.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
    peakRank: Math.min(entry.peakRank || idx + 1, idx + 1),
  }));
}

function upsertMcStoryTrendingAchievements(
  existingTrending: ShowbizTrendingItem[] | undefined,
  achievements: ShowbizStoryChartMilestone[],
  releases: ShowbizMusicRelease[],
  mcName: string,
  mcHandle: string,
  storyDateLabel: string,
): ShowbizTrendingItem[] | undefined {
  const trendingAchs = achievements.filter(
    (a) => a.scope === 'trending' || a.scope === 'hot_trending',
  );
  if (trendingAchs.length === 0) return existingTrending;

  const now = Date.now();
  let list = Array.isArray(existingTrending) ? [...existingTrending] : [];
  for (const ach of trendingAchs) {
    const titleKey = normalizeMatchKey(ach.title);
    const matchedRel = releases.find((r) => normalizeMatchKey(r.title) === titleKey);
    const existingIdx = list.findIndex(
      (item) =>
        item.isMcRelated &&
        (normalizeMatchKey(item.title).includes(titleKey) ||
          titleKey.includes(normalizeMatchKey(item.title))),
    );
    const targetRank = Math.max(1, Math.min(30, ach.rank));
    const prevItem = existingIdx >= 0 ? list[existingIdx] : undefined;
    const item: ShowbizTrendingItem = {
      id: prevItem?.id || `sb_tr_story_${titleKey.replace(/\s+/g, '_').slice(0, 24)}`,
      rank: targetRank,
      prevRank: prevItem?.rank ?? Math.min(30, targetRank + 2),
      title: matchedRel
        ? `${matchedRel.title}${matchedRel.featuringArtist ? ` (ft. ${matchedRel.featuringArtist})` : ''} — ${mcName}`
        : `${ach.title} — ${mcName}`,
      channelName: mcName,
      channelHandle: mcHandle,
      verified: true,
      category: 'music',
      viewsCount: Math.max(
        prevItem?.viewsCount || 0,
        matchedRel?.viewsCount || 0,
        Math.round((35 - Math.min(30, targetRank)) * 95_000),
      ),
      likesCount: Math.max(
        prevItem?.likesCount || 0,
        matchedRel?.likesCount || 0,
        Math.round((35 - Math.min(30, targetRank)) * 11_000),
      ),
      commentsCount: Math.max(prevItem?.commentsCount || 0, 1_400),
      durationLabel: prevItem?.durationLabel || '03:24',
      publishedLabel: storyDateLabel,
      summary:
        prevItem?.summary ||
        `Đạt #${targetRank} ${ach.chartName} theo diễn biến truyện (${storyDateLabel}).`,
      storyReason: ach.sourceNote || `Đạt #${targetRank} ${ach.chartName}`,
      isMcRelated: true,
      ...(matchedRel ? { releaseId: matchedRel.id } : {}),
      ...(matchedRel?.coverThumbData || matchedRel?.coverAvatarData
        ? { thumbnailData: matchedRel.coverThumbData || matchedRel.coverAvatarData }
        : prevItem?.thumbnailData
          ? { thumbnailData: prevItem.thumbnailData }
          : {}),
      updatedAt: now,
    };
    const without = list.filter((_, i) => i !== existingIdx);
    const pos = Math.max(0, Math.min(without.length, targetRank - 1));
    list = [...without.slice(0, pos), item, ...without.slice(pos)].slice(0, 30);
  }
  return list.map((it, idx) => ({ ...it, rank: idx + 1 }));
}

/**
 * Quét các khoản thu nhập / bản quyền / cát-xê mới được xác nhận trong cốt truyện gần nhất
 * và giải ngân ĐÚNG MỘT LẦN (chống cộng trùng tuyệt đối nhờ settledStoryIncomeKeys).
 */
function extractAndSettleStoryIncomeDeltas(
  state: ArkState,
  economy: ShowbizEconomyState,
  mcKeys: Set<string>,
  storyDateLabel: string,
): {
  nextEconomy: ShowbizEconomyState;
  creditedUsd: number;
  notes: string[];
} {
  const recentTurns = (state.turns || []).slice(-8);
  if (recentTurns.length === 0) {
    return { nextEconomy: economy, creditedUsd: 0, notes: [] };
  }
  const settledKeys = new Set<string>(economy.settledStoryIncomeKeys || []);
  let nextPersonal = economy.personalBalanceUsd;
  let nextCompany = economy.companyBalanceUsd;
  const newTxs: ShowbizBankTransaction[] = [];
  const notes: string[] = [];
  let creditedUsd = 0;
  const now = Date.now();

  // Nhận diện các câu xác nhận tiền thực sự về tài khoản / nhận cát-xê / chia doanh thu / bản quyền
  const incomeRegex =
    /(?:nhận\s*(?:được|về|chuyển\s*khoản)|chuyển\s*vào\s*tài\s*khoản|giải\s*ngân|thanh\s*toán\s*(?:cát-?xê|hợp\s*đồng|bản\s*quyền|royalty|doanh\s*thu)|thu\s*về\s*(?:bản\s*quyền|doanh\s*thu|cát-?xê|tiền\s*thưởng))[^.!?\n]{0,65}?\$\s*([0-9][0-9.,]{1,12})(?:\s*(k|m|nghìn|triệu))?/gi;

  for (let i = 0; i < recentTurns.length; i += 1) {
    const turn = recentTurns[i];
    const body = turn.assistant || '';
    if (!body) continue;
    incomeRegex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = incomeRegex.exec(body)) !== null) {
      const rawNum = m[1].replace(/,/g, '');
      let amount = Number(rawNum);
      if (!Number.isFinite(amount) || amount < 50 || amount > 50_000_000) continue;
      const unit = (m[2] || '').toLowerCase();
      if (unit === 'k' || unit === 'nghìn') amount *= 1_000;
      if (unit === 'm' || unit === 'triệu') amount *= 1_000_000;
      amount = Math.round(amount);

      const snippet = body.slice(Math.max(0, m.index - 80), Math.min(body.length, m.index + 120));
      const normSnippet = normalizeMatchKey(snippet);
      // Bỏ qua nếu là chi tiêu / mua đồ / thuế / phạt / của người khác
      if (/(chi\s*tra|phai\s*tra|mat\s*tien|bi\s*phat|mua\s*sam|dat\s*coc)/.test(normSnippet)) {
        continue;
      }
      const mentionsMc =
        Array.from(mcKeys).some((k) => normSnippet.includes(k)) ||
        /\b(tai khoan|ban quyen|royalty|cat xe|hop dong|doanh thu)\b/.test(normSnippet);
      if (!mentionsMc) continue;

      const incomeKey = `story_inc_${turn.id || i}_${amount}`;
      if (settledKeys.has(incomeKey)) continue;
      settledKeys.add(incomeKey);

      const toCompany = /(cong\s*ty|company|nhan\s*hieu|bst|du\s*an)/.test(normSnippet);
      if (toCompany) {
        nextCompany = Number((nextCompany + amount).toFixed(2));
      } else {
        nextPersonal = Number((nextPersonal + amount).toFixed(2));
      }
      creditedUsd += amount;
      const noteText = `Đồng bộ khoản thu xác nhận trong truyện (${storyDateLabel})`;
      notes.push(`+${formatUsd(amount)} (${toCompany ? 'TK Công ty' : 'TK Cá nhân'})`);
      newTxs.push({
        id: `sb_tx_${incomeKey}`,
        account: toCompany ? 'company' : 'personal',
        type: 'story_sync',
        title: `Thu nhập / bản quyền đồng bộ từ truyện`,
        amountUsd: amount,
        note: noteText,
        createdAt: now,
      });
    }
  }

  if (creditedUsd <= 0) {
    return { nextEconomy: economy, creditedUsd: 0, notes: [] };
  }

  return {
    nextEconomy: {
      ...economy,
      personalBalanceUsd: nextPersonal,
      companyBalanceUsd: nextCompany,
      transactions: [...newTxs, ...economy.transactions].slice(0, 120),
      settledStoryIncomeKeys: Array.from(settledKeys).slice(-120),
    },
    creditedUsd,
    notes,
  };
}

export function syncShowbizEcosystemFull(
  state: ArkState,
  phone: ShowbizPhoneState,
  options?: {
    refreshCharts?: boolean;
    reason?: string;
  },
): ShowbizFullSyncResult {
  const now = Date.now();
  const clockStamp = getStoryClockStamp(state.memory?.storyClock);
  const mc = getShowbizMcProfile(state);
  const mcName = mc.name || mc.realName || 'Nghệ sĩ';
  const mcHandle = mc.handle || '@artist';
  const region = resolveShowbizRegion(state, phone);
  const regionMeta = getShowbizRegionMeta(region);

  const mcKeys = new Set<string>(
    [mc.name, mc.realName, mc.handle, phone.customDisplayName, phone.customHandle]
      .map((s) => normalizeMatchKey(s))
      .filter((s) => s.length >= 2),
  );

  let workingEconomy: ShowbizEconomyState = ensureShowbizEconomyState(state, phone);
  if (options?.refreshCharts) {
    workingEconomy = refreshShowbizChartsAndMarket(
      state,
      { ...phone, economy: workingEconomy },
      'charts',
    );
  } else {
    // Tự động chốt chu kỳ Billboard Ngày mới nếu cốt truyện đã sang lượt/ngày mới
    const dailyCycleRes = syncBillboardDailyByStoryCycle(state, {
      ...phone,
      economy: workingEconomy,
    });
    if (dailyCycleRes.updated) {
      workingEconomy = dailyCycleRes.economy;
    }
  }

  // Đồng bộ tức thì 2 chiều khi chính văn xác nhận mẫu sản phẩm hoặc cả BST đã SOLD OUT / cháy hàng
  const soldOutFullRes = syncVentureSoldOutFromStory(state, workingEconomy);
  if (soldOutFullRes.soldOutEvents.length > 0) {
    workingEconomy = soldOutFullRes.nextEconomy;
  }

  const existingReleases = Array.isArray(phone.musicReleases) ? phone.musicReleases : [];
  const releaseTitleKeys = new Set<string>();
  const releaseMapByTitle = new Map<string, ShowbizMusicRelease>();
  const trackOwnerByTitle = new Map<
    string,
    { release: ShowbizMusicRelease; track: ShowbizReleaseTrackItem }
  >();
  const multiTrackProjectTitleKeys = new Set<string>();
  const multiTrackProjectIds = new Set<string>();

  for (const rel of existingReleases) {
    const rk = normalizeMatchKey(rel.title);
    if (rk) {
      releaseTitleKeys.add(rk);
      releaseMapByTitle.set(rk, rel);
    }
    if (isMultiTrackProjectRelease(rel)) {
      if (rk) multiTrackProjectTitleKeys.add(rk);
      multiTrackProjectIds.add(rel.id);
    }
    for (const tr of rel.tracks || []) {
      const tk = normalizeMatchKey(tr.title);
      if (tk) {
        releaseTitleKeys.add(tk);
        if (!trackOwnerByTitle.has(tk)) {
          trackOwnerByTitle.set(tk, { release: rel, track: tr });
        }
      }
    }
  }

  // Dọn các bản Mixtape / Album / EP nhiều bài bị gom cục khỏi BXH Ca khúc (Billboard Hot 100 & Regional)
  const stripLumpedProjectsFromSongBoard = (
    entries: ShowbizMusicChartEntry[],
  ): ShowbizMusicChartEntry[] => {
    const filtered = entries.filter((entry) => {
      if (entry.trackId) return true;
      if (!entry.isStoryArtist) return true;
      const tk = normalizeMatchKey(entry.title);
      if (entry.releaseId && multiTrackProjectIds.has(entry.releaseId)) return false;
      if (tk && multiTrackProjectTitleKeys.has(tk)) return false;
      return true;
    });
    if (filtered.length === entries.length) return entries;
    return filtered.map((e, idx) => ({ ...e, rank: idx + 1 }));
  };
  workingEconomy = {
    ...workingEconomy,
    billboard: stripLumpedProjectsFromSongBoard(workingEconomy.billboard || []),
    billboardDaily: stripLumpedProjectsFromSongBoard(
      workingEconomy.billboardDaily || [],
    ),
    melon: stripLumpedProjectsFromSongBoard(workingEconomy.melon || []),
  };

  // 1) Trích xuất thành tích BXH / Trending / Hot Trending / Viral / Billboard / Album từ cốt truyện gần đây
  const storyAchievements = extractStoryChartAndTrendingAchievements(state, phone);
  for (const ach of storyAchievements) {
    const achTitleKey = normalizeMatchKey(ach.title);
    const matchedRel = releaseMapByTitle.get(achTitleKey);
    const matchedTrackOwner = trackOwnerByTitle.get(achTitleKey);
    const isAlbumAchievement =
      /(billboard\s*200|bxh\s*album|album\s*chart|mixtape|top\s*albums)/i.test(
        ach.chartName || '',
      ) || Boolean(matchedRel && isMultiTrackProjectRelease(matchedRel));

    if (isAlbumAchievement && (ach.scope === 'billboard' || ach.scope === 'regional')) {
      workingEconomy = {
        ...workingEconomy,
        albums: upsertMcEntryIntoChartBoard(workingEconomy.albums || [], 'albums', {
          title: matchedRel?.title || ach.title,
          artist: mcName,
          rank: ach.rank,
          storyNote: `${ach.chartName} #${ach.rank} (${ach.storyDateLabel || clockStamp.dateLabel})`,
          release: matchedRel,
        }),
      };
    } else if (ach.scope === 'billboard') {
      workingEconomy = {
        ...workingEconomy,
        billboard: upsertMcEntryIntoChartBoard(workingEconomy.billboard || [], 'billboard', {
          title: matchedTrackOwner?.track.title || ach.title,
          artist: mcName,
          rank: ach.rank,
          storyNote: `${ach.chartName} #${ach.rank} (${ach.storyDateLabel || clockStamp.dateLabel})`,
          release: matchedTrackOwner?.release || matchedRel,
          track: matchedTrackOwner?.track,
        }),
        billboardDaily: upsertMcEntryIntoChartBoard(
          workingEconomy.billboardDaily || [],
          'billboard_daily',
          {
            title: matchedTrackOwner?.track.title || ach.title,
            artist: mcName,
            rank: ach.rank,
            storyNote: `${ach.chartName} #${ach.rank} (${ach.storyDateLabel || clockStamp.dateLabel})`,
            release: matchedTrackOwner?.release || matchedRel,
            track: matchedTrackOwner?.track,
          },
        ),
      };
    } else if (ach.scope === 'regional') {
      workingEconomy = {
        ...workingEconomy,
        melon: upsertMcEntryIntoChartBoard(workingEconomy.melon || [], 'melon', {
          title: matchedTrackOwner?.track.title || ach.title,
          artist: mcName,
          rank: ach.rank,
          storyNote: `${ach.chartName} #${ach.rank} (${ach.storyDateLabel || clockStamp.dateLabel})`,
          release: matchedTrackOwner?.release || matchedRel,
          track: matchedTrackOwner?.track,
        }),
      };
    }
  }
  const syncedTrendingVideos = upsertMcStoryTrendingAchievements(
    phone.trendingVideos,
    storyAchievements,
    existingReleases,
    mcName,
    mcHandle,
    clockStamp.dateLabel,
  );

  // 2) Đồng bộ thu nhập / bản quyền xác nhận từ truyện (idempotent, chống cộng trùng)
  const storyIncomeRes = extractAndSettleStoryIncomeDeltas(
    state,
    workingEconomy,
    mcKeys,
    clockStamp.dateLabel,
  );
  workingEconomy = storyIncomeRes.nextEconomy;

  // 3) Tiến độ & hạch toán tự động theo ngày trong game cho tất cả Dự án / BST đang chạy (idempotent theo storyDayKey)
  const ventureClockRes = advanceShowbizVenturesByStoryClock(
    state,
    phone,
    workingEconomy,
    clockStamp.dayKey,
    clockStamp.dateLabel,
  );
  workingEconomy = ventureClockRes.nextEconomy;

  const bbByTitle = new Map<string, ShowbizMusicChartEntry>();
  for (const entry of workingEconomy.billboard || []) {
    if (isMcChartEntry(entry, mcKeys, releaseTitleKeys)) {
      bbByTitle.set(normalizeMatchKey(entry.title), entry);
    }
  }
  const regionalByTitle = new Map<string, ShowbizMusicChartEntry>();
  for (const entry of workingEconomy.melon || []) {
    if (isMcChartEntry(entry, mcKeys, releaseTitleKeys)) {
      regionalByTitle.set(normalizeMatchKey(entry.title), entry);
    }
  }
  const albumsByTitle = new Map<string, ShowbizMusicChartEntry>();
  for (const entry of workingEconomy.albums || []) {
    if (isMcChartEntry(entry, mcKeys, releaseTitleKeys)) {
      albumsByTitle.set(normalizeMatchKey(entry.title), entry);
    }
  }

  const changes: string[] = [];
  let totalDeltaRoyaltyUsd = 0;
  let syncedReleasesCount = 0;
  let bestRankAcrossReleases: number | null = null;
  let highestMonthlyListenersFloor = 0;
  let totalYtSubsBoost = 0;
  let totalIgBoost = 0;

  const newArticles: ShowbizNewsArticle[] = [];
  const newPosts: ShowbizPhonePost[] = [];
  const royaltyBreakdownNotes: string[] = [];

  const updatedReleases: ShowbizMusicRelease[] = existingReleases.map((rel) => {
    const titleKey = normalizeMatchKey(rel.title);
    const isProject = isMultiTrackProjectRelease(rel);
    const albumEntry = isProject ? albumsByTitle.get(titleKey) : undefined;
    const bbEntry = !isProject ? bbByTitle.get(titleKey) : undefined;
    const regEntry = !isProject ? regionalByTitle.get(titleKey) : undefined;

    const qualityMult =
      rel.audioQualityScore && rel.audioQualityScore >= 85
        ? 1.15
        : rel.audioQualityScore && rel.audioQualityScore >= 75
          ? 1.07
          : 1;

    let nextTracks: ShowbizReleaseTrackItem[] | undefined = rel.tracks;
    let nextSpotifyStreams = Math.max(0, Number(rel.spotifyStreams) || 0);
    let nextDailyStreams = Math.max(0, Number(rel.spotifyDailyStreams) || 0);
    let nextViews = Math.max(0, Number(rel.viewsCount) || 0);
    let nextLikes = Math.max(0, Number(rel.likesCount) || 0);
    let nextShares = Math.max(0, Number(rel.sharesCount) || 0);

    const prevBbRank = rel.billboardCurrentRank;
    let currentBbRank = bbEntry?.rank ?? rel.billboardCurrentRank;
    let peakBbRank =
      currentBbRank && rel.billboardPeakRank
        ? Math.min(rel.billboardPeakRank, currentBbRank)
        : currentBbRank || rel.billboardPeakRank;

    const prevAlbumRank = rel.albumChartCurrentRank;
    const currentAlbumRank = albumEntry?.rank ?? rel.albumChartCurrentRank;
    const peakAlbumRank =
      currentAlbumRank && rel.albumChartPeakRank
        ? Math.min(rel.albumChartPeakRank, currentAlbumRank)
        : currentAlbumRank || rel.albumChartPeakRank;

    if (isProject && Array.isArray(rel.tracks) && rel.tracks.length > 0) {
      const preparedTracks = ensureReleasePerTrackStats(rel);
      let bestTrackBb: number | undefined;
      let bestTrackPeakBb: number | undefined;

      nextTracks = preparedTracks.map((tr) => {
        const trKey = normalizeMatchKey(tr.title);
        const trBb = bbByTitle.get(trKey);
        const trReg = regionalByTitle.get(trKey);
        let trStreams = Math.max(0, Number(tr.spotifyStreams) || 0);
        let trDaily = Math.max(0, Number(tr.spotifyDailyStreams) || 0);
        let trViews = Math.max(0, Number(tr.viewsCount) || 0);
        const trBbRank = trBb?.rank ?? tr.billboardCurrentRank;
        const trPeakBb =
          trBbRank && tr.billboardPeakRank
            ? Math.min(tr.billboardPeakRank, trBbRank)
            : trBbRank || tr.billboardPeakRank;
        const trRegRank = trReg?.rank ?? tr.melonCurrentRank;

        if (trBbRank && trBbRank >= 1 && trBbRank <= 100) {
          if (bestTrackBb === undefined || trBbRank < bestTrackBb) {
            bestTrackBb = trBbRank;
          }
          if (trPeakBb && (bestTrackPeakBb === undefined || trPeakBb < bestTrackPeakBb)) {
            bestTrackPeakBb = trPeakBb;
          }
          const floor = computeBillboardRankFloorMetrics(trBbRank);
          trStreams = Math.max(trStreams, Math.round(floor.minSpotifyStreams * qualityMult));
          trDaily = Math.max(trDaily, Math.round(floor.minDailyStreams * qualityMult));
          trViews = Math.max(trViews, Math.round(floor.minYoutubeViews * qualityMult));
          highestMonthlyListenersFloor = Math.max(
            highestMonthlyListenersFloor,
            Math.round(floor.minMonthlyListeners * qualityMult),
          );
        } else if (trRegRank && trRegRank >= 1 && trRegRank <= 100) {
          const regFactor = Math.max(1, 101 - trRegRank);
          trStreams = Math.max(
            trStreams,
            Math.round((150_000 + regFactor * 9_000) * qualityMult),
          );
          trDaily = Math.max(
            trDaily,
            Math.round((20_000 + regFactor * 1_050) * qualityMult),
          );
          trViews = Math.max(
            trViews,
            Math.round((95_000 + regFactor * 5_800) * qualityMult),
          );
        }

        return {
          ...tr,
          spotifyStreams: trStreams,
          spotifyDailyStreams: trDaily,
          viewsCount: trViews,
          ...(trBbRank ? { billboardCurrentRank: trBbRank } : {}),
          ...(trPeakBb ? { billboardPeakRank: trPeakBb } : {}),
          ...(trRegRank ? { melonCurrentRank: trRegRank } : {}),
        };
      });

      const sumStreams = nextTracks.reduce((s, t) => s + (t.spotifyStreams || 0), 0);
      const sumDaily = nextTracks.reduce((s, t) => s + (t.spotifyDailyStreams || 0), 0);
      const sumViews = nextTracks.reduce((s, t) => s + (t.viewsCount || 0), 0);
      nextSpotifyStreams = Math.max(nextSpotifyStreams, sumStreams);
      nextDailyStreams = Math.max(nextDailyStreams, sumDaily);
      nextViews = Math.max(nextViews, sumViews);

      if (currentAlbumRank && currentAlbumRank >= 1 && currentAlbumRank <= 100) {
        if (bestRankAcrossReleases === null || currentAlbumRank < bestRankAcrossReleases) {
          bestRankAcrossReleases = currentAlbumRank;
        }
        const floor = computeBillboardRankFloorMetrics(currentAlbumRank);
        const albumFloorStreams = Math.round(floor.minSpotifyStreams * 1.15 * qualityMult);
        const albumFloorDaily = Math.round(floor.minDailyStreams * 1.1 * qualityMult);
        if (nextSpotifyStreams < albumFloorStreams) {
          nextSpotifyStreams = albumFloorStreams;
          nextDailyStreams = Math.max(nextDailyStreams, albumFloorDaily);
          nextTracks = ensureReleasePerTrackStats({
            ...rel,
            tracks: nextTracks,
            spotifyStreams: nextSpotifyStreams,
            spotifyDailyStreams: nextDailyStreams,
            viewsCount: nextViews,
          });
        }
        highestMonthlyListenersFloor = Math.max(
          highestMonthlyListenersFloor,
          Math.round(floor.minMonthlyListeners * qualityMult),
        );
        if (!prevAlbumRank || (prevAlbumRank && currentAlbumRank < prevAlbumRank)) {
          totalYtSubsBoost += Math.round(floor.minYtSubsBoost * 0.45);
          totalIgBoost += Math.round(floor.minIgBoost * 0.45);
        }
      }

      currentBbRank = bestTrackBb;
      peakBbRank = bestTrackPeakBb ?? peakBbRank;
      if (bestTrackBb && (bestRankAcrossReleases === null || bestTrackBb < bestRankAcrossReleases)) {
        bestRankAcrossReleases = bestTrackBb;
      }
      nextLikes = Math.max(nextLikes, Math.round(nextViews * 0.085));
      nextShares = Math.max(nextShares, Math.round(nextViews * 0.018));
    } else {
      const climbedRank =
        Boolean(currentBbRank && prevBbRank && currentBbRank < prevBbRank) ||
        Boolean(bbEntry && bbEntry.prevRank > bbEntry.rank);

      if (currentBbRank && currentBbRank >= 1 && currentBbRank <= 100) {
        if (bestRankAcrossReleases === null || currentBbRank < bestRankAcrossReleases) {
          bestRankAcrossReleases = currentBbRank;
        }
        const floor = computeBillboardRankFloorMetrics(currentBbRank);
        const climbBoost = climbedRank ? 1.16 : 1.0;

        nextSpotifyStreams = Math.max(
          nextSpotifyStreams,
          Math.round(floor.minSpotifyStreams * qualityMult * climbBoost),
        );
        nextDailyStreams = Math.max(
          nextDailyStreams,
          Math.round(floor.minDailyStreams * qualityMult * climbBoost),
        );
        nextViews = Math.max(
          nextViews,
          Math.round(floor.minYoutubeViews * qualityMult * climbBoost),
        );
        nextLikes = Math.max(nextLikes, Math.round(nextViews * 0.085));
        nextShares = Math.max(nextShares, Math.round(nextViews * 0.018));

        highestMonthlyListenersFloor = Math.max(
          highestMonthlyListenersFloor,
          Math.round(floor.minMonthlyListeners * qualityMult),
        );
        if (!prevBbRank || (prevBbRank && currentBbRank < prevBbRank)) {
          totalYtSubsBoost += Math.round(floor.minYtSubsBoost * 0.55);
          totalIgBoost += Math.round(floor.minIgBoost * 0.55);
        }
      } else if (regEntry && regEntry.rank >= 1 && regEntry.rank <= 100) {
        const regFactor = Math.max(1, 101 - regEntry.rank);
        nextSpotifyStreams = Math.max(
          nextSpotifyStreams,
          Math.round((160_000 + regFactor * 9_500) * qualityMult),
        );
        nextDailyStreams = Math.max(
          nextDailyStreams,
          Math.round((22_000 + regFactor * 1_100) * qualityMult),
        );
        nextViews = Math.max(
          nextViews,
          Math.round((110_000 + regFactor * 6_200) * qualityMult),
        );
        nextLikes = Math.max(nextLikes, Math.round(nextViews * 0.08));
      }
    }

    const prevRoyaltyEarned = Math.max(0, Number(rel.royaltyEarnedUsd) || 0);
    // Nếu royaltyPaidUsd đã được ghi nhận rõ ràng thì dùng đúng giá trị đó; nếu chưa từng giải ngân (undefined) mà bài chưa từng đồng bộ, cho phép trả phần chênh lệch chưa thanh toán
    const prevRoyaltyPaid =
      typeof rel.royaltyPaidUsd === 'number' && Number.isFinite(rel.royaltyPaidUsd)
        ? Math.max(0, rel.royaltyPaidUsd)
        : rel.lastRefreshedAt
          ? prevRoyaltyEarned
          : 0;
    const computedRoyalty = computeCumulativeReleaseRoyaltyUsd({
      spotifyStreams: nextSpotifyStreams,
      viewsCount: nextViews,
      billboardCurrentRank: currentBbRank,
      billboardPeakRank: peakBbRank,
      audioQualityScore: rel.audioQualityScore,
    });
    const nextRoyaltyEarned = Math.max(prevRoyaltyEarned, computedRoyalty);
    const deltaRoyalty = Math.max(
      0,
      Number((nextRoyaltyEarned - prevRoyaltyPaid).toFixed(2)),
    );

    if (deltaRoyalty >= 1) {
      totalDeltaRoyaltyUsd = Number((totalDeltaRoyaltyUsd + deltaRoyalty).toFixed(2));
      royaltyBreakdownNotes.push(
        `"${rel.title}"${currentBbRank ? ` (#${currentBbRank} BB)` : ''}: +${formatUsd(deltaRoyalty)}`,
      );
    }

    const existingMilestones = new Set<string>(rel.syncedNewsMilestones || []);
    if (currentBbRank && currentBbRank >= 1 && currentBbRank <= 100) {
      const mMeta = getBillboardMilestoneMeta(currentBbRank);
      if (!existingMilestones.has(mMeta.key)) {
        existingMilestones.add(mMeta.key);
        const outlet =
          currentBbRank <= 10
            ? 'Billboard Global'
            : currentBbRank <= 40
              ? 'Rolling Stone'
              : 'Showbiz Daily';
        const articleId = `sb_news_bb_${rel.id}_${mMeta.key}_${now}`;
        newArticles.push({
          id: articleId,
          headline:
            currentBbRank === 1
              ? `${mcName} chính thức chiếm lĩnh #1 Billboard Hot 100 với "${rel.title}"`
              : `${mcName} đưa "${rel.title}" ${prevBbRank && prevBbRank > currentBbRank ? `thăng hạng mạnh lên #${currentBbRank}` : `lọt Top ${currentBbRank <= 10 ? 10 : currentBbRank <= 40 ? 40 : 100} (#${currentBbRank})`} Billboard Hot 100`,
          subheadline: `Doanh thu bản quyền đồng bộ đạt ${formatUsd(nextRoyaltyEarned)}, lượt stream Spotify chạm mốc ${formatCompactMediaCount(nextSpotifyStreams)} cùng ${formatCompactMediaCount(nextViews)} lượt xem YouTube.`,
          category: 'music',
          sourceOutlet: outlet,
          authorByline: 'Ban Âm Nhạc & BXH Quốc Tế',
          publishedLabel: clockStamp.dateLabel,
          readMinutes: 3,
          bodyParagraphs: [
            `Bảng xếp hạng Billboard Hot 100 vừa công bố cập nhật mới nhất (${clockStamp.dateLabel}): ca khúc "${rel.title}" của ${mcName} (${mcHandle}) chính thức ghi tên tại vị trí #${currentBbRank}${peakBbRank && peakBbRank < currentBbRank ? ` (Peak #${peakBbRank})` : ''}.`,
            `Đà bứt phá được thúc đẩy bởi ${formatCompactMediaCount(nextSpotifyStreams)} lượt stream trên Spotify (trung bình ${formatCompactMediaCount(nextDailyStreams)}/ngày) và ${formatCompactMediaCount(nextViews)} lượt xem trên YouTube.`,
            rel.audioQualityScore
              ? `Giới chuyên môn đánh giá cao chất lượng thu âm/mastering chuẩn phòng thu (${rel.audioQualityScore}/100 điểm) giúp bản thu giữ nhiệt ổn định trên các playlist lớn.`
              : `Cộng đồng người hâm mộ và các nhà phân phối âm nhạc đồng loạt ghi nhận mức doanh thu bản quyền tăng vọt lên ${formatUsd(nextRoyaltyEarned)}.`,
          ],
          relatedCharacters: [mcName],
          quoteHighlight: `"${rel.title}" lập dấu mốc ${mMeta.label} · ${formatCompactMediaCount(nextSpotifyStreams)} stream Spotify.`,
          viewsCount: Math.max(45_000, Math.round(nextDailyStreams * 0.25)),
          isBreaking: mMeta.isBreaking,
          createdAt: now,
          storyClockMinutes: clockStamp.clockMinutes,
          storyDateLabel: clockStamp.dateLabel,
          storyDayKey: clockStamp.dayKey,
        });

        newPosts.push({
          id: `sb_post_bb_${rel.id}_${mMeta.key}_${now}`,
          authorId: 'mc',
          authorName: mcName,
          authorHandle: mcHandle,
          authorRole: 'Nghệ sĩ chính',
          authorType: 'celebrity',
          verified: true,
          isMc: true,
          content: `🔥 "${rel.title}" chính thức đạt #${currentBbRank} Billboard Hot 100! ${formatCompactMediaCount(nextSpotifyStreams)} stream Spotify & ${formatCompactMediaCount(nextViews)} views YouTube — cảm ơn tất cả mọi người đã đồng hành! 🎶✨ #BillboardHot100 #${rel.title.replace(/[^a-zA-Z0-9]+/g, '')}`,
          hashtags: ['BillboardHot100', rel.title.replace(/[^a-zA-Z0-9]+/g, '') || 'NewMusic'],
          likes: Math.max(12_000, Math.round(nextLikes * 0.35)),
          likedByMc: true,
          shares: Math.max(1_200, Math.round(nextShares * 0.25)),
          comments: [
            {
              id: `sb_c_bb_${now}_1`,
              authorId: 'chart_data_official',
              authorName: 'Chart Data Official',
              authorHandle: '@chartdata',
              authorGroup: 'media',
              text: `Chúc mừng ${mcName}! "${rel.title}" đạt #${currentBbRank} Billboard Hot 100 với đà stream cực mạnh.`,
              createdAt: now,
            },
            {
              id: `sb_c_bb_${now}_2`,
              authorId: 'spotify_fans_club',
              authorName: 'Spotify Fans Club',
              authorHandle: '@musicstan_hq',
              authorGroup: 'fan',
              text: `Nghe đi nghe lại không chán luôn, xứng đáng Top 10! 🔥`,
              createdAt: now + 1,
            },
          ],
          createdAt: now,
          storyClockMinutes: clockStamp.clockMinutes,
          storyDateLabel: clockStamp.dateLabel,
          storyDayKey: clockStamp.dayKey,
        });
      }
    }

    const didChange =
      nextSpotifyStreams !== (rel.spotifyStreams || 0) ||
      nextViews !== rel.viewsCount ||
      nextRoyaltyEarned !== prevRoyaltyEarned ||
      currentBbRank !== prevBbRank ||
      currentAlbumRank !== prevAlbumRank;
    if (didChange) {
      syncedReleasesCount += 1;
      const rankSummary = currentAlbumRank
        ? `BXH ${getMusicReleaseProjectLabel(rel.releaseType)} #${currentAlbumRank}${currentBbRank ? ` · Track BB #${currentBbRank}` : ''}`
        : currentBbRank
          ? `Billboard #${currentBbRank}`
          : 'Catalog';
      changes.push(
        `"${rel.title}": ${rankSummary} · Spotify ${formatCompactMediaCount(nextSpotifyStreams)} · YT ${formatCompactMediaCount(nextViews)} · Royalty ${formatUsd(prevRoyaltyEarned)} → ${formatUsd(nextRoyaltyEarned)}`,
      );
    }

    return {
      ...rel,
      ...(nextTracks ? { tracks: nextTracks } : {}),
      spotifyStreams: nextSpotifyStreams,
      spotifyDailyStreams: nextDailyStreams,
      viewsCount: nextViews,
      likesCount: nextLikes,
      sharesCount: nextShares,
      royaltyEarnedUsd: nextRoyaltyEarned,
      royaltyPaidUsd: nextRoyaltyEarned,
      ...(currentBbRank ? { billboardCurrentRank: currentBbRank } : {}),
      ...(peakBbRank ? { billboardPeakRank: peakBbRank } : {}),
      ...(currentAlbumRank ? { albumChartCurrentRank: currentAlbumRank } : {}),
      ...(peakAlbumRank ? { albumChartPeakRank: peakAlbumRank } : {}),
      ...(existingMilestones.size > 0
        ? { syncedNewsMilestones: Array.from(existingMilestones) }
        : {}),
      lastRefreshedAt: now,
    };
  });

  // Kiểm tra các ca khúc Main đã nằm trên Billboard nhưng chưa có trong musicReleases -> vẫn ghi nhận doanh thu đồng bộ nhẹ
  const releaseById = new Map(updatedReleases.map((r) => [r.id, r]));
  const releaseByTitle = new Map(
    updatedReleases.map((r) => [normalizeMatchKey(r.title), r]),
  );

  // Đồng bộ lịch sử Distro (distributionHistory) theo đúng royaltyEarnedUsd mới nhất (không kẹt ở $991)
  const existingDistHistory = Array.isArray(phone.distributionHistory)
    ? phone.distributionHistory
    : [];
  let distroUpdatedCount = 0;
  const updatedDistHistory: ShowbizDistributionRecord[] = existingDistHistory.map((rec) => {
    const matched =
      releaseById.get(rec.releaseId) || releaseByTitle.get(normalizeMatchKey(rec.title));
    if (!matched) return rec;
    const nextEst = Math.max(rec.estimatedRoyaltyUsd || 0, matched.royaltyEarnedUsd || 0);
    if (Math.abs(nextEst - (rec.estimatedRoyaltyUsd || 0)) >= 0.5) {
      distroUpdatedCount += 1;
    }
    return {
      ...rec,
      estimatedRoyaltyUsd: Number(nextEst.toFixed(2)),
    };
  });

  // Cộng phần chênh lệch royalty mới phát sinh vào Ngân hàng kèm sao kê minh bạch
  let nextTransactions: ShowbizBankTransaction[] = workingEconomy.transactions || [];
  let nextPersonalBalance = workingEconomy.personalBalanceUsd;
  if (totalDeltaRoyaltyUsd >= 1) {
    const prevBal = nextPersonalBalance;
    nextPersonalBalance = Number((nextPersonalBalance + totalDeltaRoyaltyUsd).toFixed(2));
    const royaltyTx: ShowbizBankTransaction = {
      id: `sb_tx_royalty_sync_${now}`,
      account: 'personal',
      type: 'income',
      title: `Giải ngân bản quyền nhạc & BXH Billboard (${royaltyBreakdownNotes.length} bài)`,
      amountUsd: totalDeltaRoyaltyUsd,
      note: royaltyBreakdownNotes.slice(0, 3).join(' · ').slice(0, 140),
      createdAt: now,
    };
    nextTransactions = [royaltyTx, ...nextTransactions].slice(0, 120);
    changes.push(
      `Ngân hàng (TK Cá nhân): ${formatUsd(prevBal)} → ${formatUsd(nextPersonalBalance)} (+${formatUsd(totalDeltaRoyaltyUsd)} bản quyền)`,
    );
  }

  // Đồng bộ Creator Stats (Spotify Monthly Listeners, YouTube Subs, Instagram Followers)
  const prevStats: ShowbizCreatorStats = phone.creatorStats || {
    instaFollowers: 25_000,
    youtubeSubscribers: 12_000,
    spotifyMonthlyListeners: 18_000,
  };
  const totalSpotifyStreamsAll = updatedReleases.reduce(
    (sum, r) => sum + (r.spotifyStreams || 0),
    0,
  );
  const nextMonthlyListeners = Math.max(
    prevStats.spotifyMonthlyListeners || 0,
    highestMonthlyListenersFloor,
    Math.round(totalSpotifyStreamsAll * 0.24),
  );
  const nextYoutubeSubs = Math.max(
    prevStats.youtubeSubscribers || 0,
    (prevStats.youtubeSubscribers || 0) + totalYtSubsBoost,
  );
  const nextInstaFollowers = Math.max(
    prevStats.instaFollowers || 0,
    (prevStats.instaFollowers || 0) + totalIgBoost,
  );

  if (
    nextMonthlyListeners !== (prevStats.spotifyMonthlyListeners || 0) ||
    nextYoutubeSubs !== (prevStats.youtubeSubscribers || 0) ||
    nextInstaFollowers !== (prevStats.instaFollowers || 0)
  ) {
    changes.push(
      `Chỉ số nghệ sĩ: Spotify ${formatCompactMediaCount(prevStats.spotifyMonthlyListeners || 0)} → ${formatCompactMediaCount(nextMonthlyListeners)} · YT ${formatCompactMediaCount(prevStats.youtubeSubscribers || 0)} → ${formatCompactMediaCount(nextYoutubeSubs)} · IG ${formatCompactMediaCount(prevStats.instaFollowers || 0)} → ${formatCompactMediaCount(nextInstaFollowers)}`,
    );
  }

  const nextCreatorStats: ShowbizCreatorStats = {
    ...prevStats,
    instaFollowers: nextInstaFollowers,
    instaDelta:
      nextInstaFollowers - (prevStats.instaFollowers || 0) || prevStats.instaDelta,
    youtubeSubscribers: nextYoutubeSubs,
    youtubeDelta:
      nextYoutubeSubs - (prevStats.youtubeSubscribers || 0) || prevStats.youtubeDelta,
    spotifyMonthlyListeners: nextMonthlyListeners,
    spotifyTotalStreams: Math.max(
      prevStats.spotifyTotalStreams || 0,
      totalSpotifyStreamsAll,
    ),
    activeRegion: region,
    lastSyncedAt: now,
  };

  // Đồng bộ lại các mục trên Billboard, Regional & Album/Mixtape của Main (giữ đủ ảnh bìa, streamsLabel theo đúng track hoặc album)
  const updatedTrackLookup = new Map<
    string,
    { release: ShowbizMusicRelease; track: ShowbizReleaseTrackItem }
  >();
  for (const r of updatedReleases) {
    for (const tr of r.tracks || []) {
      updatedTrackLookup.set(normalizeMatchKey(tr.title), { release: r, track: tr });
    }
  }
  const syncSongEntryWithCatalog = (
    entry: ShowbizMusicChartEntry,
  ): ShowbizMusicChartEntry => {
    if (!isMcChartEntry(entry, mcKeys, releaseTitleKeys)) return entry;
    const key = normalizeMatchKey(entry.title);
    const trackHit = updatedTrackLookup.get(key);
    if (trackHit) {
      const { release: rel, track: tr } = trackHit;
      return {
        ...entry,
        releaseId: rel.id,
        trackId: tr.id,
        parentReleaseTitle: rel.title,
        releaseType: rel.releaseType,
        streamsLabel: `${formatCompactMediaCount(tr.spotifyStreams || 0)} streams`,
        ...(tr.featuredArtist || rel.featuringArtist
          ? { featuringArtist: tr.featuredArtist || rel.featuringArtist }
          : {}),
        ...(rel.coverAvatarData ? { coverAvatarData: rel.coverAvatarData } : {}),
        ...(rel.coverThumbData ? { coverThumbData: rel.coverThumbData } : {}),
        ...(rel.coverDescription ? { coverDescription: rel.coverDescription } : {}),
        ...(rel.coverMeta ? { coverMeta: rel.coverMeta } : {}),
      };
    }
    const matched = releaseByTitle.get(key);
    if (!matched) return entry;
    return {
      ...entry,
      releaseId: matched.id,
      releaseType: matched.releaseType,
      streamsLabel: `${formatCompactMediaCount(matched.spotifyStreams || 0)} streams`,
      ...(matched.coverAvatarData ? { coverAvatarData: matched.coverAvatarData } : {}),
      ...(matched.coverThumbData ? { coverThumbData: matched.coverThumbData } : {}),
      ...(matched.coverDescription ? { coverDescription: matched.coverDescription } : {}),
      ...(matched.coverMeta ? { coverMeta: matched.coverMeta } : {}),
    };
  };
  const syncedBillboard = (workingEconomy.billboard || []).map(syncSongEntryWithCatalog);
  const syncedMelon = (workingEconomy.melon || []).map(syncSongEntryWithCatalog);
  const syncedAlbums = (workingEconomy.albums || []).map((entry) => {
    if (!isMcChartEntry(entry, mcKeys, releaseTitleKeys)) return entry;
    const matched = releaseByTitle.get(normalizeMatchKey(entry.title));
    if (!matched) return entry;
    const trackCount = Math.max(matched.tracks?.length || 0, entry.trackCount || 1);
    const weeklyUnits = Math.max(
      6_000,
      Math.round(((matched.spotifyDailyStreams || (matched.spotifyStreams || 0) * 0.14) * 7) / 1_250),
    );
    return {
      ...entry,
      releaseId: matched.id,
      trackCount,
      releaseType: matched.releaseType,
      streamsLabel: `${formatCompactMediaCount(weeklyUnits)} units · ${trackCount} bài`,
      ...(matched.coverAvatarData ? { coverAvatarData: matched.coverAvatarData } : {}),
      ...(matched.coverThumbData ? { coverThumbData: matched.coverThumbData } : {}),
      ...(matched.coverDescription ? { coverDescription: matched.coverDescription } : {}),
      ...(matched.coverMeta ? { coverMeta: matched.coverMeta } : {}),
    };
  });

  if (storyIncomeRes.creditedUsd > 0) {
    changes.push(`Thu nhập đồng bộ từ truyện: ${storyIncomeRes.notes.join(' · ')}`);
  }
  if (ventureClockRes.settledCount > 0) {
    changes.push(
      `Tiến độ Dự án/BST (${clockStamp.dateStr}): ${ventureClockRes.summaryNotes.slice(0, 3).join(' · ')}`,
    );
  }
  if (storyAchievements.length > 0) {
    const topAch = storyAchievements[0];
    changes.push(
      `Thành tích BXH/Trending từ truyện: #${topAch.rank} ${topAch.chartName} ("${topAch.title}")`,
    );
  }

  const summaryParts: string[] = [];
  if (bestRankAcrossReleases !== null) {
    summaryParts.push(`Billboard #${bestRankAcrossReleases}`);
  } else if (storyAchievements.length > 0) {
    summaryParts.push(`#${storyAchievements[0].rank} ${storyAchievements[0].chartName}`);
  }
  if (syncedReleasesCount > 0) {
    summaryParts.push(`${syncedReleasesCount} bài đã đồng bộ`);
  }
  if (totalDeltaRoyaltyUsd >= 1) {
    summaryParts.push(`+${formatUsd(totalDeltaRoyaltyUsd)} bản quyền về Bank`);
  }
  if (storyIncomeRes.creditedUsd > 0) {
    summaryParts.push(`+${formatUsd(storyIncomeRes.creditedUsd)} thu nhập truyện`);
  }
  if (ventureClockRes.settledCount > 0) {
    summaryParts.push(
      `${ventureClockRes.settledCount} BST/dự án (${formatUsd(ventureClockRes.totalNetUsd, { signed: true })})`,
    );
  }
  if (distroUpdatedCount > 0) {
    summaryParts.push(`${distroUpdatedCount} bản ghi Distro`);
  }
  if (newArticles.length > 0) {
    summaryParts.push(`+${newArticles.length} tin báo chí`);
  }
  if (newPosts.length > 0) {
    summaryParts.push(`+${newPosts.length} bài MXH`);
  }
  const summary =
    summaryParts.length > 0
      ? summaryParts.join(' · ')
      : `Đã quét & đồng bộ toàn bộ hệ sinh thái ${regionMeta.shortLabel} (BXH, Trending, BST, Distro, Spotify, YT, Bank).`;

  const rawNextEconomyBeforeFlagship: ShowbizEconomyState = {
    ...workingEconomy,
    billboard: syncedBillboard,
    melon: syncedMelon,
    albums: syncedAlbums,
    personalBalanceUsd: nextPersonalBalance,
    transactions: nextTransactions,
    lastFullShowbizSyncAt: now,
    lastFullShowbizSyncSummary: summary,
  };
  const flagshipSyncRes = settleFlagshipStoresByStoryClock(
    state,
    phone,
    rawNextEconomyBeforeFlagship,
  );
  const rawNextEconomy = flagshipSyncRes.nextEconomy;
  const nextEconomy = recordNetWorthSnapshot(state, rawNextEconomy, {
    prevEconomy: workingEconomy,
    phone,
    eventNote:
      totalDeltaRoyaltyUsd >= 1
        ? 'Doanh thu bản quyền phát hành nhạc'
        : flagshipSyncRes.totalRevenueUsd > 0
          ? 'Doanh thu chuỗi cửa hàng Flagship'
          : storyIncomeRes.creditedUsd > 0
            ? 'Thu nhập & thù lao từ mạch truyện'
            : ventureClockRes.settledCount > 0
              ? 'Doanh thu BST & Dự án kinh doanh'
              : undefined,
  });

  const mergedNews =
    newArticles.length > 0
      ? [...newArticles, ...(phone.newsArticles || [])].slice(0, 60)
      : phone.newsArticles;
  const mergedPosts =
    newPosts.length > 0
      ? [...newPosts, ...(phone.posts || [])].slice(0, 80)
      : phone.posts;

  const mergedSyncedTrending = syncedTrendingVideos
    ? mergePreservedMcCommentsIntoTrendingVideos(
        phone.trendingVideos,
        syncedTrendingVideos,
        phone.youtubeMcCommentsByVideoKey,
      )
    : null;

  const intermediatePhone: ShowbizPhoneState = {
    ...phone,
    activeRegion: region,
    economy: nextEconomy,
    musicReleases: updatedReleases,
    distributionHistory: updatedDistHistory,
    ...(mergedSyncedTrending
      ? {
          trendingVideos: mergedSyncedTrending.mergedVideos,
          youtubeMcCommentsByVideoKey: mergedSyncedTrending.nextArchive,
          lastTrendingUpdatedAt: now,
        }
      : {}),
    ...(storyAchievements.length > 0 ? { storyChartAchievements: storyAchievements } : {}),
    creatorStats: nextCreatorStats,
    newsArticles: mergedNews,
    posts: mergedPosts,
    ...(newArticles.length > 0 ? { lastNewsUpdatedAt: now } : {}),
  };

  const ytReplySync = syncAllTrendingYoutubeCommentsFromStory(state, intermediatePhone);
  const phoneWithYtReplies: ShowbizPhoneState =
    ytReplySync.syncedRepliesCount > 0
      ? {
          ...intermediatePhone,
          ...(ytReplySync.trendingVideos ? { trendingVideos: ytReplySync.trendingVideos } : {}),
          ...(ytReplySync.youtubeMcCommentsByVideoKey
            ? { youtubeMcCommentsByVideoKey: ytReplySync.youtubeMcCommentsByVideoKey }
            : {}),
        }
      : intermediatePhone;

  // Cập nhật lại YouTube Sub Leaderboard & Spotify Charts với dữ liệu mới nhất
  const ytSynced = syncYoutubeSubLeaderboard(state, phoneWithYtReplies, {
    forceRebuildRegion: false,
  });
  const spCharts = buildRegionSpotifyCharts(state, {
    ...phoneWithYtReplies,
    creatorStats: ytSynced.creatorStats,
  });

  // Ghi ngược hạng Spotify riêng của từng Album/Mixtape và từng track lẻ vào musicReleases
  const spAlbumRankByRelId = new Map<string, number>();
  for (const e of spCharts.albums_100 || []) {
    if (e.isMcTrack && e.releaseId) spAlbumRankByRelId.set(e.releaseId, e.rank);
  }
  const spGlobalRankByTrackId = new Map<string, number>();
  for (const e of spCharts.global_100 || []) {
    if (e.isMcTrack && e.trackId) spGlobalRankByTrackId.set(e.trackId, e.rank);
  }
  const spRegionalRankByTrackId = new Map<string, number>();
  for (const e of spCharts.regional_100 || []) {
    if (e.isMcTrack && e.trackId) spRegionalRankByTrackId.set(e.trackId, e.rank);
  }
  const releasesWithSpotifyRanks = updatedReleases.map((rel) => {
    const spAlbumRank = spAlbumRankByRelId.get(rel.id) ?? rel.spotifyAlbumRank;
    const spAlbumPeak =
      spAlbumRank && rel.spotifyAlbumPeakRank
        ? Math.min(rel.spotifyAlbumPeakRank, spAlbumRank)
        : spAlbumRank || rel.spotifyAlbumPeakRank;
    const nextTracksWithSp =
      Array.isArray(rel.tracks) && rel.tracks.length > 0
        ? rel.tracks.map((tr) => {
            const gRank = spGlobalRankByTrackId.get(tr.id) ?? tr.spotifyGlobalRank;
            const rRank = spRegionalRankByTrackId.get(tr.id) ?? tr.spotifyRegionalRank;
            const bestSp =
              gRank && rRank ? Math.min(gRank, rRank) : gRank || rRank;
            const peakSp =
              bestSp && tr.spotifyPeakRank
                ? Math.min(tr.spotifyPeakRank, bestSp)
                : bestSp || tr.spotifyPeakRank;
            return {
              ...tr,
              ...(gRank ? { spotifyGlobalRank: gRank } : {}),
              ...(rRank ? { spotifyRegionalRank: rRank } : {}),
              ...(peakSp ? { spotifyPeakRank: peakSp } : {}),
            };
          })
        : rel.tracks;
    return {
      ...rel,
      ...(nextTracksWithSp ? { tracks: nextTracksWithSp } : {}),
      ...(spAlbumRank ? { spotifyAlbumRank: spAlbumRank } : {}),
      ...(spAlbumPeak ? { spotifyAlbumPeakRank: spAlbumPeak } : {}),
    };
  });

  let nextPhone: ShowbizPhoneState = {
    ...phoneWithYtReplies,
    musicReleases: releasesWithSpotifyRanks,
    creatorStats: {
      ...ytSynced.creatorStats,
      spotifyMonthlyListeners: nextMonthlyListeners,
      spotifyTotalStreams: Math.max(
        ytSynced.creatorStats.spotifyTotalStreams || 0,
        totalSpotifyStreamsAll,
      ),
    },
    youtubeSubLeaderboard: ytSynced.leaderboard,
    spotifyCharts: spCharts,
    lastYoutubeBoardUpdatedAt: now,
    lastSpotifyUpdatedAt: now,
    lastSyncedAt: now,
    lastSyncedStoryDayKey: clockStamp.dayKey,
    lastSyncedStoryClockMinutes: clockStamp.clockMinutes,
    stateRevision: (phone.stateRevision || 0) + 1,
    ...(bestRankAcrossReleases !== null || totalDeltaRoyaltyUsd >= 1
      ? {
          recentPhoneToStoryEvents: appendPhoneToStoryEventsList(
            phone.recentPhoneToStoryEvents,
            {
              id: `p2s_bb_${clockStamp.dayKey}_${bestRankAcrossReleases ?? 0}_${Math.round(totalDeltaRoyaltyUsd)}`,
              kind: 'billboard',
              summary:
                bestRankAcrossReleases !== null
                  ? `BXH Billboard cập nhật (#${bestRankAcrossReleases})${totalDeltaRoyaltyUsd >= 1 ? `, giải ngân thêm ${formatUsd(totalDeltaRoyaltyUsd)} tiền bản quyền` : ''}.`
                  : `Đồng bộ doanh thu bản quyền âm nhạc +${formatUsd(totalDeltaRoyaltyUsd)} vào tài khoản.`,
              storyDateLabel: clockStamp.dateLabel,
              storyClockMinutes: clockStamp.clockMinutes,
              createdAt: now,
            },
          ),
        }
      : {}),
  };

  // Đồng bộ luôn YouTube Reaction, Doanh thu ngày, Threads thế giới, X & Reddit khi đồng bộ toàn hệ sinh thái
  const rxRes = ensureAndRefreshYoutubeReactions(state, nextPhone);
  if (rxRes.changed || !nextPhone.lastYoutubeReactionsDayKey) {
    nextPhone = {
      ...nextPhone,
      youtubeReactionVideos: rxRes.videos,
      lastYoutubeReactionsUpdatedAt: now,
      lastYoutubeReactionsDayKey: clockStamp.dayKey,
    };
  }
  const revRes = syncDailyMusicRevenueReport(state, nextPhone, {
    creditToBank: false,
    forceRecalc: false,
  });
  nextPhone = revRes.nextPhone;

  const xRes = buildSeedOrScanXPosts(state, nextPhone);
  if (xRes.changed || !nextPhone.xLastUpdatedDayKey) {
    nextPhone = {
      ...nextPhone,
      xPosts: xRes.posts,
      xLastUpdatedDayKey: clockStamp.dayKey,
    };
  }
  const rdRes = buildSeedOrScanRedditPosts(state, nextPhone);
  if (rdRes.changed || !nextPhone.redditLastUpdatedDayKey) {
    nextPhone = {
      ...nextPhone,
      redditPosts: rdRes.posts,
      redditLastUpdatedDayKey: clockStamp.dayKey,
    };
  }
  const thRes = processPendingRapidLikesIntoThreads(state, nextPhone, 'reload');
  if (thRes.spawnedPosts.length > 0) {
    nextPhone = thRes.nextPhone;
  }
  const seededTh = ensureStarterThreadsFeed(state, nextPhone);
  if (seededTh.changed) {
    nextPhone = {
      ...nextPhone,
      threadsPosts: seededTh.posts,
    };
  }

  nextPhone = syncCelebrityFollowersWithWorld(state, nextPhone);

  const dailySnap = evaluateDailySystemUpdateSnapshot(state, nextPhone);
  nextPhone = {
    ...nextPhone,
    dailyUpdateLogs: recordDailyUpdateLog(nextPhone, dailySnap),
  };

  return {
    nextPhone,
    summary,
    changes,
    deltaRoyaltyUsd: totalDeltaRoyaltyUsd,
    syncedReleasesCount,
    newsAdded: newArticles.length,
    postsAdded: newPosts.length,
  };
}

// ============================================================================
// 2-WAY SYNC: STORY <-> SHOWBIZ PHONE (24H DAY ROLLOVER & EVENT MIRRORING)
// ============================================================================

function appendPhoneToStoryEventsList(
  existing: ShowbizPhoneToStoryEvent[] | undefined,
  nextEvent: ShowbizPhoneToStoryEvent,
): ShowbizPhoneToStoryEvent[] {
  const prev = Array.isArray(existing) ? existing : [];
  const normSummary = nextEvent.summary.trim().toLowerCase();
  const filtered = prev.filter(
    (ev) => ev.id !== nextEvent.id && ev.summary.trim().toLowerCase() !== normSummary,
  );
  return [nextEvent, ...filtered].slice(0, 20);
}

/**
 * Ghi nhận sự kiện mới từ Showbiz Phone (ký/hoàn thành hợp đồng, thu âm .wav, phát hành Distro,
 * thăng hạng Billboard, đăng bài MXH/đọc báo, DM NPC) để phản ánh ngược về ngữ cảnh Cốt truyện chính.
 */
export function recordPhoneToStoryEvent(
  phone: ShowbizPhoneState,
  state: ArkState,
  payload: {
    kind: ShowbizPhoneToStoryEvent['kind'];
    summary: string;
    dedupKey?: string;
  },
): ShowbizPhoneState {
  const cleanSummary = payload.summary.trim().slice(0, 220);
  if (!cleanSummary) return phone;
  const clockStamp = getStoryClockStamp(state.memory?.storyClock);
  const now = Date.now();
  const ev: ShowbizPhoneToStoryEvent = {
    id:
      payload.dedupKey?.trim() ||
      `p2s_${payload.kind}_${clockStamp.dayKey}_${now.toString(36)}`,
    kind: payload.kind,
    summary: cleanSummary,
    storyDateLabel: clockStamp.dateLabel,
    storyClockMinutes: clockStamp.clockMinutes,
    createdAt: now,
  };
  return {
    ...phone,
    recentPhoneToStoryEvents: appendPhoneToStoryEventsList(
      phone.recentPhoneToStoryEvents,
      ev,
    ),
    stateRevision: (phone.stateRevision || 0) + 1,
  };
}

/**
 * Tự động phát hiện thay đổi quan trọng giữa prevPhone -> nextPhone (Phone -> Story)
 * để tạo bản ghi sự kiện đồng bộ ngược về ngữ cảnh cốt truyện mà không cần gọi tay ở mọi nút bấm.
 */
export function detectAndAttachPhoneToStoryEvents(
  prevPhone: ShowbizPhoneState,
  nextPhone: ShowbizPhoneState,
  state: ArkState,
): ShowbizPhoneState {
  let working = nextPhone;

  // 1. Hợp đồng vừa ký hoặc vừa hoàn thành
  const prevContracts = new Map(
    (prevPhone.economy?.contracts || []).map((c) => [c.id, c]),
  );
  for (const c of nextPhone.economy?.contracts || []) {
    const old = prevContracts.get(c.id);
    if (c.status === 'active' && old?.status !== 'active') {
      working = recordPhoneToStoryEvent(working, state, {
        kind: 'contract',
        dedupKey: `p2s_contract_sign_${c.id}`,
        summary: `Đã ký hợp đồng "${c.roleTitle}" với ${c.partnerName} (tổng giá trị ${formatUsd(c.totalValueUsd)}).`,
      });
    } else if (c.status === 'completed' && old?.status !== 'completed') {
      working = recordPhoneToStoryEvent(working, state, {
        kind: 'contract',
        dedupKey: `p2s_contract_done_${c.id}`,
        summary: `Hoàn tất hợp đồng "${c.roleTitle}" cùng ${c.partnerName} (đã thanh toán ${formatUsd(c.paidUsd || c.totalValueUsd)}).`,
      });
    }
  }

  // 2. File .wav mới thu âm trong Phòng thu Studio
  const prevWavIds = new Set(
    (prevPhone.economy?.studioWavFiles || []).map((w) => w.id),
  );
  for (const w of nextPhone.economy?.studioWavFiles || []) {
    if (!prevWavIds.has(w.id)) {
      working = recordPhoneToStoryEvent(working, state, {
        kind: 'studio',
        dedupKey: `p2s_wav_${w.id}`,
        summary: `Thu âm & xuất file "${w.fileName}" (${w.title}, chất lượng ${w.audioQualityScore}/100) tại Phòng thu Studio.`,
      });
    }
  }

  // 3. Nhạc mới phát hành lên Distro / Catalog
  const prevReleaseIds = new Set((prevPhone.musicReleases || []).map((r) => r.id));
  for (const rel of nextPhone.musicReleases || []) {
    if (!prevReleaseIds.has(rel.id)) {
      const tracks = Array.isArray(rel.tracks) ? rel.tracks : [];
      const epNote =
        tracks.length > 0
          ? ` (${tracks.length} track: ${tracks
              .slice(0, 6)
              .map((t) => `#${t.trackNumber} "${t.title}"`)
              .join(', ')})`
          : '';
      const firstTrackWithLyric = tracks.find((t) => Boolean(t.lyrics?.trim()));
      const verbatimCue = firstTrackWithLyric
        ? extractVerbatimLyricSnippet(firstTrackWithLyric.lyrics, 0.25, 3)
        : extractVerbatimLyricSnippet(rel.lyrics, 0.25, 3);
      const quoteCueText = verbatimCue
        ? firstTrackWithLyric
          ? ` — Trích nguyên văn Track #${firstTrackWithLyric.trackNumber} "${firstTrackWithLyric.title}": "${verbatimCue}" (khi viết cảnh nghe nhạc/reaction, BẮT BUỘC trích nguyên văn cụm 2–4 câu từ đúng Full Lyrics của từng bài trước khi bình phẩm).`
          : ` — Trích nguyên văn: "${verbatimCue}" (khi viết cảnh nghe nhạc/reaction, BẮT BUỘC trích nguyên văn từng cụm 2–4 câu / 4 bar từ Full Lyrics trước khi bình phẩm).`
        : '';
      working = recordPhoneToStoryEvent(working, state, {
        kind: 'music',
        dedupKey: `p2s_rel_${rel.id}`,
        summary: `Phát hành sản phẩm âm nhạc "${rel.title}" (${rel.releaseType.toUpperCase()}, ${rel.genre})${epNote} lên ${rel.distributedPlatforms?.join(', ') || 'Distro'}.${quoteCueText}`,
      });
    }
  }

  // 4. Bài đăng MXH mới của Main
  const prevMcPostIds = new Set(
    (prevPhone.posts || []).filter((p) => p.isMc).map((p) => p.id),
  );
  for (const p of (nextPhone.posts || []).filter((post) => post.isMc).slice(0, 3)) {
    if (!prevMcPostIds.has(p.id)) {
      working = recordPhoneToStoryEvent(working, state, {
        kind: 'social',
        dedupKey: `p2s_post_${p.id}`,
        summary: `Main vừa đăng bài mới trên MXH: "${p.content.slice(0, 90)}${p.content.length > 90 ? '…' : ''}".`,
      });
    }
  }

  // 5. Tin nhắn DM mới gửi/nhận với NPC
  for (const [contactId, msgs] of Object.entries(nextPhone.dmThreads || {})) {
    const prevMsgs = prevPhone.dmThreads?.[contactId] || [];
    if (msgs.length > prevMsgs.length) {
      const latestMsg = msgs[msgs.length - 1];
      const contact = (nextPhone.contacts || []).find((c) => c.id === contactId);
      if (latestMsg && contact && !latestMsg.isSystemNotice) {
        working = recordPhoneToStoryEvent(working, state, {
          kind: 'dm',
          dedupKey: `p2s_dm_${contactId}_${latestMsg.id}`,
          summary: latestMsg.isMc
            ? `Main vừa nhắn DM cho ${contact.name}: "${latestMsg.text.slice(0, 80)}${latestMsg.text.length > 80 ? '…' : ''}".`
            : `${contact.name} vừa nhắn DM cho Main: "${latestMsg.text.slice(0, 80)}${latestMsg.text.length > 80 ? '…' : ''}".`,
        });
      }
    }
  }

  // 6. Sao / Nghệ sĩ mới thực sự Follow tài khoản của Main
  const prevFollowerIds = new Set(
    (prevPhone.celebrityFollowers || []).map((f) => f.id),
  );
  for (const f of (nextPhone.celebrityFollowers || []).slice(0, 6)) {
    if (!prevFollowerIds.has(f.id)) {
      working = recordPhoneToStoryEvent(working, state, {
        kind: 'social',
        dedupKey: `p2s_cfol_${f.id}`,
        summary: `${f.name} (${f.handle}) đã bấm theo dõi tài khoản MXH của Main (${f.reason}).`,
      });
    }
  }

  return working;
}

export interface ShowbizStoryClockSyncResult {
  nextPhone: ShowbizPhoneState;
  changed: boolean;
  dayRolledOver: boolean;
  addedNewsCount: number;
  addedPostsCount: number;
  newNotifications?: ShowbizPhoneNotificationItem[];
}

/**
 * Đồng bộ Truyện -> Showbiz Phone theo mốc đồng hồ trong game (storyClock), địa điểm & diễn biến:
 * - Khi cốt truyện bước sang ngày mới hoặc tua quá 24h:
 *   1) Neo lại nhãn thời gian thực tế cho bài MXH/báo chí cũ (chấm dứt nhãn "vài phút trước / 1 giờ trước" bị kẹt sang hôm sau).
 *   2) Tự tạo bản tin báo chí Showbiz & bài đăng MXH mới mang đúng ngày/giờ in-game hiện tại, phản ánh bối cảnh & trạng thái Main/BXH.
 * - Khi địa điểm hoặc trạng thái truyện thay đổi: cập nhật dấu mốc đồng bộ của Phone.
 */
export function syncShowbizPhoneWithStoryClockAndState(
  state: ArkState,
  phone: ShowbizPhoneState,
): ShowbizStoryClockSyncResult {
  const clock = state.memory?.storyClock;
  if (!clock || clock.enabled === false) {
    const auditedPhone = syncCelebrityFollowersWithWorld(state, phone);
    const followersChanged = auditedPhone !== phone;
    return {
      nextPhone: auditedPhone,
      changed: followersChanged,
      dayRolledOver: false,
      addedNewsCount: 0,
      addedPostsCount: 0,
    };
  }

  const curStamp = getStoryClockStamp(clock);
  const prevDayKey = phone.lastSyncedStoryDayKey;
  const prevClockMinutes = phone.lastSyncedStoryClockMinutes;
  const elapsedMinutes =
    typeof prevClockMinutes === 'number' && Number.isFinite(prevClockMinutes)
      ? curStamp.clockMinutes - prevClockMinutes
      : 0;

  const isFirstAnchor = !prevDayKey;
  const dayRolledOver =
    Boolean(prevDayKey && prevDayKey !== curStamp.dayKey) ||
    (typeof prevClockMinutes === 'number' && elapsedMinutes >= 24 * 60);

  // Tìm địa điểm hiện tại của Main từ characterStates
  const mc = getShowbizMcProfile(state);
  const mcKeys = new Set(
    [mc.name, mc.realName, state.player?.name]
      .map((s) => normalizeMatchKey(s))
      .filter((s) => s.length >= 2),
  );
  const mcCharState = (state.memory?.characterStates || []).find((cs) => {
    const k = normalizeMatchKey(cs.name);
    if (!k) return false;
    for (const mk of mcKeys) {
      if (k === mk || k.includes(mk) || mk.includes(k)) return true;
    }
    return false;
  });
  const currentLocation = mcCharState?.location?.trim() || phone.lastSyncedStoryLocation || '';
  const locationChanged =
    Boolean(currentLocation) && currentLocation !== (phone.lastSyncedStoryLocation || '');

  // Neo thời gian cho các bài cũ chưa có storyClockMinutes (dùng mốc trước khi qua ngày để không bị nhảy thành hôm nay)
  const anchorMinutesForLegacy =
    dayRolledOver && typeof prevClockMinutes === 'number'
      ? prevClockMinutes
      : curStamp.clockMinutes;
  const anchorDayKeyForLegacy =
    dayRolledOver && prevDayKey ? prevDayKey : curStamp.dayKey;

  let postsChanged = false;
  const normalizedPosts = (phone.posts || []).map((post) => {
    if (
      typeof post.storyClockMinutes === 'number' &&
      Number.isFinite(post.storyClockMinutes) &&
      post.storyDayKey
    ) {
      return post;
    }
    postsChanged = true;
    return {
      ...post,
      storyClockMinutes: post.storyClockMinutes ?? anchorMinutesForLegacy,
      storyDayKey: post.storyDayKey || anchorDayKeyForLegacy,
      storyDateLabel: post.storyDateLabel || (dayRolledOver && prevDayKey ? prevDayKey.split('-').reverse().join('/') : curStamp.dateLabel),
    };
  });

  let newsChanged = false;
  const normalizedNews = (phone.newsArticles || []).map((art) => {
    const hasClock =
      typeof art.storyClockMinutes === 'number' &&
      Number.isFinite(art.storyClockMinutes) &&
      Boolean(art.storyDayKey);
    const nextClockMin = art.storyClockMinutes ?? anchorMinutesForLegacy;
    const nextDayKey = art.storyDayKey || anchorDayKeyForLegacy;
    const nextDateLabel =
      art.storyDateLabel ||
      (dayRolledOver && prevDayKey
        ? prevDayKey.split('-').reverse().join('/')
        : curStamp.dateLabel);
    const refreshedPublishedLabel = formatInGameRelativeTime({
      itemClockMinutes: nextClockMin,
      itemDateLabel: nextDateLabel,
      itemDayKey: nextDayKey,
      currentClock: clock,
      fallbackRealTs: art.createdAt,
      fallbackLabel: art.publishedLabel,
    });
    if (hasClock && refreshedPublishedLabel === art.publishedLabel) {
      return art;
    }
    newsChanged = true;
    return {
      ...art,
      storyClockMinutes: nextClockMin,
      storyDayKey: nextDayKey,
      storyDateLabel: nextDateLabel,
      publishedLabel: refreshedPublishedLabel,
    };
  });

  // Quét thêm thành tích BXH/Trending từ lượt truyện mới nhất, thu nhập truyện & tiến độ BST/Dự án theo ngày
  const extractedAchievements = extractStoryChartAndTrendingAchievements(state, phone);
  const prevAchSig = JSON.stringify((phone.storyChartAchievements || []).map((a) => `${a.id}:${a.rank}`));
  const nextAchSig = JSON.stringify(extractedAchievements.map((a) => `${a.id}:${a.rank}`));
  const achievementsChanged = extractedAchievements.length > 0 && nextAchSig !== prevAchSig;

  let syncedEconomy = phone.economy;
  let economyTouched = false;
  if (syncedEconomy) {
    const mcNameForSync = mc.name || mc.realName || 'Nghệ sĩ';
    const relMap = new Map(
      (phone.musicReleases || []).map((r) => [normalizeMatchKey(r.title), r]),
    );
    if (achievementsChanged) {
      for (const ach of extractedAchievements) {
        const matchedRel = relMap.get(normalizeMatchKey(ach.title));
        if (ach.scope === 'billboard') {
          syncedEconomy = {
            ...syncedEconomy,
            billboard: upsertMcEntryIntoChartBoard(syncedEconomy.billboard || [], 'billboard', {
              title: ach.title,
              artist: mcNameForSync,
              rank: ach.rank,
              storyNote: `${ach.chartName} #${ach.rank} (${curStamp.dateLabel})`,
              release: matchedRel,
            }),
          };
          economyTouched = true;
        } else if (ach.scope === 'regional') {
          syncedEconomy = {
            ...syncedEconomy,
            melon: upsertMcEntryIntoChartBoard(syncedEconomy.melon || [], 'melon', {
              title: ach.title,
              artist: mcNameForSync,
              rank: ach.rank,
              storyNote: `${ach.chartName} #${ach.rank} (${curStamp.dateLabel})`,
              release: matchedRel,
            }),
          };
          economyTouched = true;
        }
      }
    }

    const incRes = extractAndSettleStoryIncomeDeltas(
      state,
      syncedEconomy,
      mcKeys,
      curStamp.dateLabel,
    );
    if (incRes.creditedUsd > 0) {
      syncedEconomy = incRes.nextEconomy;
      economyTouched = true;
    }

    if (dayRolledOver || (syncedEconomy.ventures || []).some((v) => v.status === 'active' && v.lastSettledStoryDayKey !== curStamp.dayKey)) {
      const ventRes = advanceShowbizVenturesByStoryClock(
        state,
        phone,
        syncedEconomy,
        curStamp.dayKey,
        curStamp.dateLabel,
      );
      if (ventRes.nextEconomy !== syncedEconomy) {
        syncedEconomy = ventRes.nextEconomy;
        economyTouched = true;
      }
    }

    // Đồng bộ tức thì 2 chiều khi lượt truyện hiện tại xác nhận BST / sản phẩm đã SOLD OUT / cháy hàng
    const soldOutClockRes = syncVentureSoldOutFromStory(state, syncedEconomy);
    if (soldOutClockRes.soldOutEvents.length > 0) {
      syncedEconomy = soldOutClockRes.nextEconomy;
      economyTouched = true;
    }

    // Chốt doanh thu bán lẻ thụ động theo ngày truyện cho chuỗi Cửa hàng Flagship
    let flagshipClockRevenueUsd = 0;
    if (
      dayRolledOver ||
      (syncedEconomy.flagshipStores || []).some(
        (st) => st.lastSettledStoryDayKey !== curStamp.dayKey,
      )
    ) {
      const fsRes = settleFlagshipStoresByStoryClock(
        state,
        phone,
        syncedEconomy,
        curStamp.dayKey,
        curStamp.dateLabel,
      );
      if (fsRes.settledStoresCount > 0 && fsRes.totalRevenueUsd > 0) {
        syncedEconomy = fsRes.nextEconomy;
        flagshipClockRevenueUsd = fsRes.totalRevenueUsd;
        economyTouched = true;
      }
    }

    // Tự động ghi nhận snapshot Tài sản ròng khi qua ngày mới hoặc có biến động tài chính lớn
    if (
      dayRolledOver ||
      economyTouched ||
      (syncedEconomy.netWorthHistory?.length || 0) < 2
    ) {
      const trackedClockEco = recordNetWorthSnapshot(state, syncedEconomy, {
        prevEconomy: phone.economy,
        phone,
        eventNote:
          soldOutClockRes.soldOutEvents.length > 0
            ? `Cháy hàng BST "${soldOutClockRes.soldOutEvents[0].ventureName}"`
            : flagshipClockRevenueUsd > 0
              ? 'Doanh thu chuỗi cửa hàng Flagship'
              : undefined,
      });
      if (trackedClockEco !== syncedEconomy) {
        syncedEconomy = trackedClockEco;
        economyTouched = true;
      }
    }
  }

  const nextTrendingVideos = achievementsChanged
    ? upsertMcStoryTrendingAchievements(
        phone.trendingVideos,
        extractedAchievements,
        phone.musicReleases || [],
        mc.name || mc.realName || 'Nghệ sĩ',
        mc.handle || '@artist',
        curStamp.dateLabel,
      )
    : phone.trendingVideos;

  const hasPendingThreadsOnClock = (phone.rapidLikeEvents || []).some((ev) => {
    if (ev.processedToThreads || ev.count < 2) return false;
    const evDayMoved = Boolean(ev.storyDayKey && ev.storyDayKey !== curStamp.dayKey);
    const evMinsElapsed =
      typeof ev.storyClockMinutes === 'number'
        ? curStamp.clockMinutes - ev.storyClockMinutes >= 120
        : elapsedMinutes >= 120;
    return dayRolledOver || evDayMoved || evMinsElapsed;
  });

  const clockProgressed = elapsedMinutes >= 5;
  const shouldTickStreamsAndBeef = elapsedMinutes >= 30 || dayRolledOver;
  const latestTurn =
    (state.turns || []).length > 0
      ? state.turns[state.turns.length - 1]
      : undefined;

  const latestTurnText = `${latestTurn?.assistant || ''}\n${latestTurn?.user || ''}`;
  const latestTurnMentionsSocialOrReact =
    /\b(streamer|react|reaction|twitter|tweet|retweet|trending\s*x|trên\s*x|mạng\s*x|reddit|subreddit|r\/[a-z0-9_]+|upvote|threads)\b/i.test(
      latestTurnText,
    );
  const missingTodayDailyModules =
    !(phone.dailyUpdateLogs || []).some((l) => l.dayKey === curStamp.dayKey) ||
    phone.lastYoutubeReactionsDayKey !== curStamp.dayKey ||
    phone.xLastUpdatedDayKey !== curStamp.dayKey ||
    phone.redditLastUpdatedDayKey !== curStamp.dayKey ||
    phone.lastDailyRevenueDayKey !== curStamp.dayKey ||
    phone.lastThreadsScannedDayKey !== curStamp.dayKey;

  const auditedFollowersPhone = syncCelebrityFollowersWithWorld(state, phone);
  const celebrityFollowersChanged =
    auditedFollowersPhone.celebrityFollowers !== phone.celebrityFollowers;

  // Nếu đồng hồ chưa tiến lên, chưa sang ngày mới và không có thay đổi nào -> return sớm
  if (
    !isFirstAnchor &&
    !clockProgressed &&
    !dayRolledOver &&
    !locationChanged &&
    !postsChanged &&
    !newsChanged &&
    !achievementsChanged &&
    !economyTouched &&
    !hasPendingThreadsOnClock &&
    !latestTurnMentionsSocialOrReact &&
    !missingTodayDailyModules
  ) {
    if (celebrityFollowersChanged) {
      return {
        nextPhone: auditedFollowersPhone,
        changed: true,
        dayRolledOver: false,
        addedNewsCount: 0,
        addedPostsCount: 0,
        newNotifications: [] as ShowbizPhoneNotificationItem[],
      };
    }
    return {
      nextPhone: phone,
      changed: false,
      dayRolledOver: false,
      addedNewsCount: 0,
      addedPostsCount: 0,
      newNotifications: [] as ShowbizPhoneNotificationItem[],
    };
  }

  let nextPosts = normalizedPosts;
  let nextNews = normalizedNews;
  let addedNewsCount = 0;
  let addedPostsCount = 0;

  // Khi sang ngày mới trong truyện (hoặc nhảy >= 24h): sinh bản tin ngày mới & bài MXH ngày mới đúng mốc storyClock
  if (dayRolledOver) {
    const now = Date.now();
    const region = resolveShowbizRegion(state, phone);
    const regionMeta = getShowbizRegionMeta(region);
    const outlets = regionMeta.mediaOutlets;
    const primaryOutlet = outlets[0] || 'Showbiz Daily';
    const secondaryOutlet = outlets[1] || 'Billboard Global';
    const mcName = mc.name || mc.realName || 'Nghệ sĩ';
    const latestRel = (phone.musicReleases || [])[0];
    const activeContract = (syncedEconomy?.contracts || []).find(
      (c) => c.status === 'active',
    );
    const dailyNewsId = `sb_news_daily_${curStamp.dayKey}`;
    const alreadyHasDailyNews = nextNews.some((a) => a.id === dailyNewsId);

    if (!alreadyHasDailyNews) {
      const dailyArticles: ShowbizNewsArticle[] = [];
      if (latestRel && (latestRel.billboardCurrentRank || (latestRel.spotifyStreams || 0) >= 50_000)) {
        const relTracks = Array.isArray(latestRel.tracks) ? latestRel.tracks : [];
        const focusTrack = relTracks.find((t) => Boolean(t.lyrics?.trim()));
        const dailyLyricQuote = focusTrack
          ? extractVerbatimLyricSnippet(focusTrack.lyrics, 0.25, 3)
          : extractVerbatimLyricSnippet(latestRel.lyrics, 0.25, 3);
        const focusTrackTag = focusTrack
          ? ` (Track #${String(focusTrack.trackNumber).padStart(2, '0')} "${focusTrack.title}")`
          : '';
        dailyArticles.push({
          id: dailyNewsId,
          headline: `Điểm tin ngày ${curStamp.dateStr}: "${latestRel.title}" của ${mcName} duy trì sức nóng tại ${regionMeta.shortLabel}`,
          subheadline: latestRel.billboardCurrentRank
            ? `Ca khúc đang giữ vị trí #${latestRel.billboardCurrentRank} Billboard Hot 100 cùng ${formatCompactMediaCount(latestRel.spotifyStreams || 0)} lượt stream Spotify.`
            : `Sản phẩm mới tiếp tục ghi nhận đà nghe ổn định với ${formatCompactMediaCount(latestRel.viewsCount || 0)} lượt xem và thảo luận tích cực.`,
          category: 'music',
          sourceOutlet: secondaryOutlet,
          authorByline: 'Bản tin Giải trí Sáng',
          publishedLabel: curStamp.dateLabel,
          readMinutes: 2,
          bodyParagraphs: [
            `Cập nhật sáng ${curStamp.dateStr} (${curStamp.shortTime}): bảng xếp hạng âm nhạc tại ${regionMeta.shortLabel} ghi nhận sức trụ hạng ổn định của "${latestRel.title}" do ${mcName} phát hành.`,
            dailyLyricQuote
              ? `Trên các diễn đàn nghe nhạc, cụm ca từ nguyên văn${focusTrackTag}: "${dailyLyricQuote}" đang được cộng đồng trích lại dày đặc cùng nhiều phân tích về nhịp flow và cảm xúc bài hát.`
              : activeContract
                ? `Song song mảng âm nhạc, giới truyền thông cũng chú ý tới lịch trình hợp tác giữa ${mcName} và ${activeContract.partnerName} trong chiến dịch "${activeContract.roleTitle}".`
                : `Nhiều playlist biên tập và diễn đàn người nghe tiếp tục đưa bản thu này vào danh sách gợi ý trong ngày.`,
          ],
          relatedCharacters: [mcName],
          quoteHighlight: dailyLyricQuote
            ? `"${dailyLyricQuote}" — trích đoạn${focusTrackTag} đang được người nghe nhắc lại nhiều nhất sáng ${curStamp.dateStr}.`
            : `Bản tin ${curStamp.dateStr}: "${latestRel.title}" giữ nhiệt tốt trên các nền tảng số.`,
          viewsCount: Math.max(24_000, Math.round((latestRel.spotifyDailyStreams || 40_000) * 0.35)),
          isBreaking: Boolean(latestRel.billboardCurrentRank && latestRel.billboardCurrentRank <= 20),
          createdAt: now,
          storyClockMinutes: curStamp.clockMinutes,
          storyDateLabel: curStamp.dateLabel,
          storyDayKey: curStamp.dayKey,
        });
      } else {
        const hub = regionMeta.hubs[0] || regionMeta.shortLabel;
        dailyArticles.push({
          id: dailyNewsId,
          headline: `Bản tin Showbiz ${curStamp.dateStr}: Nhịp chuyển động mới tại ${hub}`,
          subheadline: `Các hãng đĩa, nhà mốt và nghệ sĩ tại ${regionMeta.shortLabel} đồng loạt khởi động lịch trình tuần mới.`,
          category: 'industry',
          sourceOutlet: primaryOutlet,
          authorByline: 'Ban Thời sự Giải trí',
          publishedLabel: curStamp.dateLabel,
          readMinutes: 2,
          bodyParagraphs: [
            `Bước sang ngày ${curStamp.dateStr}, các phòng thu lớn và trung tâm truyền thông tại ${hub} ghi nhận lịch làm việc dày đặc cho loạt dự án âm nhạc và thời trang mới.`,
            activeContract
              ? `Đáng chú ý trong danh sách chiến dịch đang triển khai có màn kết hợp giữa ${activeContract.partnerName} và ${mcName}.`
              : `Giới quan sát dự đoán tuần này sẽ có nhiều xáo trộn thú vị trên bảng xếp hạng streaming và mạng xã hội.`,
          ],
          relatedCharacters: activeContract ? [mcName, activeContract.partnerName] : [],
          viewsCount: 31_400,
          isBreaking: false,
          createdAt: now,
          storyClockMinutes: curStamp.clockMinutes,
          storyDateLabel: curStamp.dateLabel,
          storyDayKey: curStamp.dayKey,
        });
      }

      nextNews = [...dailyArticles, ...nextNews].slice(0, 40);
      addedNewsCount = dailyArticles.length;
    }

    const dailyPostId = `sb_post_daily_${curStamp.dayKey}`;
    const alreadyHasDailyPost = nextPosts.some((p) => p.id === dailyPostId);
    if (!alreadyHasDailyPost) {
      const postTracks = Array.isArray(latestRel?.tracks) ? latestRel.tracks : [];
      const postFocusTrack = postTracks.find((t) => Boolean(t.lyrics?.trim()));
      const postLyricSnippet = latestRel
        ? postFocusTrack
          ? extractVerbatimLyricSnippet(postFocusTrack.lyrics, 0.35, 3)
          : extractVerbatimLyricSnippet(latestRel.lyrics, 0.35, 3)
        : '';
      const postTrackLabel = postFocusTrack
        ? ` (Track #${String(postFocusTrack.trackNumber).padStart(2, '0')} "${postFocusTrack.title}")`
        : '';
      const dailyPost: ShowbizPhonePost = {
        id: dailyPostId,
        authorId: `media_daily_${region}`,
        authorName: primaryOutlet,
        authorHandle: `@${primaryOutlet.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'showbizdaily'}`,
        authorRole: `Trang tin ${regionMeta.shortLabel}`,
        authorType: 'media',
        verified: true,
        isMc: false,
        content: latestRel
          ? `📰 Điểm tin ngày mới (${curStamp.dateStr}): "${latestRel.title}" của ${mcName} vẫn giữ phong độ ổn định trên các BXH ${regionMeta.shortLabel}${latestRel.billboardCurrentRank ? ` (#${latestRel.billboardCurrentRank} Billboard)` : ''}.${postLyricSnippet ? ` Cụm ca từ đang được share rần rần${postTrackLabel}: "${postLyricSnippet}" 🎧` : ' Bạn đang nghe bài nào hôm nay? 🎧'}`
          : `☀️ Điểm tin ngày mới (${curStamp.dateStr}) tại ${regionMeta.hubs[0] || regionMeta.shortLabel}: Lịch phát hành nhạc và sự kiện giải trí hôm nay đã chính thức lên sóng. #ShowbizDaily #${regionMeta.shortLabel.replace(/[^a-zA-Z0-9]+/g, '')}`,
        hashtags: ['ShowbizDaily', 'DailyUpdate'],
        likes: 4_200 + (curStamp.clockMinutes % 3_500),
        likedByMc: false,
        shares: 320,
        comments: [
          {
            id: `sb_cm_daily_${curStamp.dayKey}_1`,
            authorId: 'netizen_daily_1',
            authorName: 'Daily Music Radar',
            authorHandle: '@musicradar_feed',
            authorGroup: 'netizen',
            text: latestRel
              ? postLyricSnippet
                ? `"${postLyricSnippet}" — sáng ${curStamp.dateStr} mở playlist nghe lại đoạn này${postTrackLabel} trong "${latestRel.title}" vẫn cuốn thực sự 🔥`
                : `Sáng ${curStamp.dateStr} mở playlist vẫn thấy "${latestRel.title}" lên đề xuất đầu tiên luôn 🔥`
              : `Hóng loạt tin tức và dự án mới trong ngày ${curStamp.dateStr} quá!`,
            createdAt: now,
          },
        ],
        createdAt: now,
        storyClockMinutes: curStamp.clockMinutes,
        storyDateLabel: curStamp.dateLabel,
        storyDayKey: curStamp.dayKey,
      };
      nextPosts = [dailyPost, ...nextPosts].slice(0, 80);
      addedPostsCount = 1;
    }
  }

  const mergedClockTrending = nextTrendingVideos
    ? mergePreservedMcCommentsIntoTrendingVideos(
        phone.trendingVideos,
        nextTrendingVideos,
        phone.youtubeMcCommentsByVideoKey,
      )
    : null;

  let nextPhone: ShowbizPhoneState = {
    ...phone,
    posts: nextPosts,
    newsArticles: nextNews,
    ...(syncedEconomy ? { economy: syncedEconomy } : {}),
    ...(mergedClockTrending
      ? {
          trendingVideos: mergedClockTrending.mergedVideos,
          youtubeMcCommentsByVideoKey: mergedClockTrending.nextArchive,
        }
      : {}),
    ...(extractedAchievements.length > 0
      ? { storyChartAchievements: extractedAchievements }
      : {}),
    ...(addedNewsCount > 0 ? { lastNewsUpdatedAt: Date.now() } : {}),
    lastSyncedStoryDayKey: curStamp.dayKey,
    lastSyncedStoryClockMinutes: curStamp.clockMinutes,
    ...(currentLocation ? { lastSyncedStoryLocation: currentLocation } : {}),
    stateRevision: (phone.stateRevision || 0) + 1,
  };

  const clockYtReplySync = syncAllTrendingYoutubeCommentsFromStory(state, nextPhone);
  if (clockYtReplySync.syncedRepliesCount > 0) {
    nextPhone = {
      ...nextPhone,
      ...(clockYtReplySync.trendingVideos
        ? { trendingVideos: clockYtReplySync.trendingVideos }
        : {}),
      ...(clockYtReplySync.youtubeMcCommentsByVideoKey
        ? { youtubeMcCommentsByVideoKey: clockYtReplySync.youtubeMcCommentsByVideoKey }
        : {}),
    };
  }

  if (hasPendingThreadsOnClock || dayRolledOver) {
    const threadsRes = processPendingRapidLikesIntoThreads(
      state,
      nextPhone,
      'clock_advance',
    );
    if (threadsRes.spawnedPosts.length > 0) {
      nextPhone = threadsRes.nextPhone;
    }
  }

  if ((nextPhone.threadsPosts || []).length < 5) {
    const seededThreads = ensureStarterThreadsFeed(state, nextPhone);
    if (seededThreads.changed) {
      nextPhone = {
        ...nextPhone,
        threadsPosts: seededThreads.posts,
      };
    }
  }

  // Advance active Beefs & passive genre/beef-boosted streaming momentum as time flows (including NPC cutscenes!)
  if (shouldTickStreamsAndBeef) {
    const beefTick = advanceShowbizBeefsByStoryClock(
      state,
      nextPhone,
      Math.max(30, elapsedMinutes),
      dayRolledOver,
    );
    if (beefTick.changed) {
      nextPhone = beefTick.nextPhone;
    }

    const activeBeefMeta = computeActiveBeefFameMultiplier(nextPhone);
    const hoursElapsed = Math.min(24, Math.max(0.5, elapsedMinutes / 60));
    if ((nextPhone.musicReleases || []).length > 0) {
      let totalNewStreams = 0;
      const updatedReleases = (nextPhone.musicReleases || []).map((rel, idx) => {
        if (idx > 4) return rel;
        const genreProf = resolveMusicGenreProfile(rel.genre);
        const dailyBase = Math.max(
          1_200,
          rel.spotifyDailyStreams || Math.round((rel.spotifyStreams || 8_000) * 0.08),
        );
        const addStreams = Math.max(
          50,
          Math.round(
            (dailyBase / 24) *
              hoursElapsed *
              genreProf.viralAffinity *
              activeBeefMeta.multiplier *
              (idx === 0 ? 1 : 0.45),
          ),
        );
        totalNewStreams += addStreams;
        return {
          ...rel,
          spotifyStreams: (rel.spotifyStreams || 0) + addStreams,
          viewsCount: (rel.viewsCount || 0) + Math.round(addStreams * 0.48),
          likesCount: (rel.likesCount || 0) + Math.round(addStreams * 0.045),
        };
      });
      nextPhone = {
        ...nextPhone,
        musicReleases: updatedReleases,
        ...(nextPhone.creatorStats && totalNewStreams > 0
          ? {
              creatorStats: {
                ...nextPhone.creatorStats,
                spotifyMonthlyListeners:
                  (nextPhone.creatorStats.spotifyMonthlyListeners || 0) +
                  Math.round(totalNewStreams * 0.16),
                instaFollowers:
                  (nextPhone.creatorStats.instaFollowers || 0) +
                  Math.round(totalNewStreams * 0.018 * activeBeefMeta.multiplier),
              },
            }
          : {}),
      };
    }
  }

  // Khóa cứng 100%: TUYỆT ĐỐI không tự động chèn tin nhắn DM mới từ NPC trong văn bản truyện
  const newNotifications: ShowbizPhoneNotificationItem[] = [];

  // Đồng bộ Threads thế giới, YouTube Streamer Reaction, Doanh thu hàng ngày, X & Reddit theo ngày & mạch truyện
  const threadsWorldSync = processPendingRapidLikesIntoThreads(
    state,
    nextPhone,
    dayRolledOver || hasPendingThreadsOnClock ? 'clock_advance' : 'reload',
  );
  if (threadsWorldSync.spawnedPosts.length > 0) {
    nextPhone = threadsWorldSync.nextPhone;
  } else if (nextPhone.lastThreadsScannedDayKey !== curStamp.dayKey) {
    nextPhone = {
      ...nextPhone,
      lastThreadsScannedDayKey: curStamp.dayKey,
    };
  }

  const rxSync = ensureAndRefreshYoutubeReactions(state, nextPhone);
  if (rxSync.changed || nextPhone.lastYoutubeReactionsDayKey !== curStamp.dayKey) {
    nextPhone = {
      ...nextPhone,
      youtubeReactionVideos: rxSync.videos,
      lastYoutubeReactionsUpdatedAt: Date.now(),
      lastYoutubeReactionsDayKey: curStamp.dayKey,
    };
  }

  if (dayRolledOver || nextPhone.lastDailyRevenueDayKey !== curStamp.dayKey) {
    const revSync = syncDailyMusicRevenueReport(state, nextPhone, {
      creditToBank: false,
      forceRecalc: false,
    });
    nextPhone = revSync.nextPhone;
  }

  const xSync = buildSeedOrScanXPosts(state, nextPhone);
  if (xSync.changed || nextPhone.xLastUpdatedDayKey !== curStamp.dayKey) {
    nextPhone = {
      ...nextPhone,
      xPosts: xSync.posts,
      xLastUpdatedDayKey: curStamp.dayKey,
    };
  }

  const rdSync = buildSeedOrScanRedditPosts(state, nextPhone);
  if (rdSync.changed || nextPhone.redditLastUpdatedDayKey !== curStamp.dayKey) {
    nextPhone = {
      ...nextPhone,
      redditPosts: rdSync.posts,
      redditLastUpdatedDayKey: curStamp.dayKey,
    };
  }

  // Cập nhật danh sách Idol K-Pop & Người nổi tiếng theo dõi Main theo danh tiếng/thành tích thực tế
  nextPhone = syncCelebrityFollowersWithWorld(state, nextPhone);

  // Ghi nhận nhật ký Kiểm tra cập nhật hàng ngày cho mốc ngày hiện tại
  const dailyUpdateSnap = evaluateDailySystemUpdateSnapshot(state, nextPhone);
  nextPhone = {
    ...nextPhone,
    dailyUpdateLogs: recordDailyUpdateLog(nextPhone, dailyUpdateSnap),
  };

  return {
    nextPhone,
    changed: true,
    dayRolledOver,
    addedNewsCount,
    addedPostsCount,
    newNotifications,
  };
}

/**
 * Chạy kiểm tra & đồng bộ đầy đủ toàn bộ 10 mục cập nhật hàng ngày từ mục Cài đặt Điện thoại.
 * Lưu bền vững trạng thái cập nhật theo từng ngày trong `dailyUpdateLogs`.
 */
export function runCompleteDailySystemUpdate(
  state: ArkState,
  phone: ShowbizPhoneState,
  options?: { forceAll?: boolean },
): {
  nextPhone: ShowbizPhoneState;
  log: ShowbizDailySystemUpdateLog;
  updatedLabels: string[];
  summary: string;
} {
  const stamp = getStoryClockStamp(state.memory?.storyClock);
  const now = Date.now();
  const forceAll = Boolean(options?.forceAll);
  const updatedLabels: string[] = [];

  let working: ShowbizPhoneState = { ...phone };

  // 1. Đời tư & Hẹn hò Sao
  if (forceAll || working.lastCelebrityRelationshipDayKey !== stamp.dayKey || (working.celebrityRelationships || []).length === 0) {
    const celebRes = syncCelebrityRelationshipsWithWorld(state, working, {
      forceNewUpdate: forceAll,
      publishGossipPost: false,
    });
    working = celebRes.nextPhone;
    updatedLabels.push('Đời tư & Hẹn hò Sao');
  }

  // 2. BXH & Billboard Ngày + Kinh tế/Dự án/Beef
  const baseEcon = ensureShowbizEconomyState(state, working);
  const bbRes = syncBillboardDailyByStoryCycle(state, working, {
    forceCycle: forceAll || !baseEcon.billboardDaily?.length,
  });
  let nextEcon = bbRes.economy;
  const ventRes = advanceShowbizVenturesByStoryClock(
    state,
    working,
    nextEcon,
    stamp.dayKey,
    stamp.dateLabel,
  );
  nextEcon = ventRes.nextEconomy;
  working = {
    ...working,
    economy: nextEcon,
    lastSyncedStoryDayKey: stamp.dayKey,
    lastSyncedStoryClockMinutes: stamp.clockMinutes,
    lastSyncedAt: now,
  };
  if (bbRes.updated || forceAll) {
    updatedLabels.push('BXH & Billboard Ngày');
  }
  const beefTick = advanceShowbizBeefsByStoryClock(state, working, 60, false);
  if (beefTick.changed) {
    working = beefTick.nextPhone;
  }

  // 3. Threads Toàn cầu (không chỉ đợi Wavy)
  const seededTh = ensureStarterThreadsFeed(state, working);
  if (seededTh.changed) {
    working = { ...working, threadsPosts: seededTh.posts };
  }
  if (forceAll || working.lastThreadsScannedDayKey !== stamp.dayKey) {
    const thRes = processPendingRapidLikesIntoThreads(
      state,
      working,
      forceAll ? 'manual' : 'clock_advance',
    );
    working = {
      ...thRes.nextPhone,
      lastThreadsScannedDayKey: stamp.dayKey,
    };
    updatedLabels.push('Threads Toàn cầu');
  }

  // 4. YouTube & Streamer Reaction
  if (forceAll || working.lastYoutubeReactionsDayKey !== stamp.dayKey || (working.youtubeReactionVideos || []).length === 0) {
    const rxRes = ensureAndRefreshYoutubeReactions(state, working, {
      forceRefresh: forceAll,
    });
    working = {
      ...working,
      youtubeReactionVideos: rxRes.videos,
      lastYoutubeReactionsUpdatedAt: now,
      lastYoutubeReactionsDayKey: stamp.dayKey,
    };
    updatedLabels.push('YouTube Reaction');
  }

  // 5. Doanh thu Phân phối nhạc hàng ngày (không tự double-credit, người chơi có thể bấm Chốt vào Bank trong Distro)
  if (forceAll || working.lastDailyRevenueDayKey !== stamp.dayKey) {
    const revRes = syncDailyMusicRevenueReport(state, working, {
      creditToBank: false,
      forceRecalc: forceAll,
    });
    working = revRes.nextPhone;
    updatedLabels.push('Doanh thu hàng ngày');
  }

  // 6. Mạng xã hội X
  if (forceAll || working.xLastUpdatedDayKey !== stamp.dayKey || (working.xPosts || []).length === 0) {
    const xRes = buildSeedOrScanXPosts(state, working, { forceScan: forceAll });
    working = {
      ...working,
      xPosts: xRes.posts,
      xLastUpdatedDayKey: stamp.dayKey,
      xScanNonce: (working.xScanNonce || 0) + (forceAll ? 1 : 0),
    };
    updatedLabels.push('Mạng xã hội X');
  }

  // 7. Cộng đồng Reddit
  if (forceAll || working.redditLastUpdatedDayKey !== stamp.dayKey || (working.redditPosts || []).length === 0) {
    const rdRes = buildSeedOrScanRedditPosts(state, working, { forceScan: forceAll });
    working = {
      ...working,
      redditPosts: rdRes.posts,
      redditLastUpdatedDayKey: stamp.dayKey,
      redditScanNonce: (working.redditScanNonce || 0) + (forceAll ? 1 : 0),
    };
    updatedLabels.push('Cộng đồng Reddit');
  }

  // 8 & 9. Đảm bảo có điểm tin báo chí & bài MXH cho mốc ngày hiện tại nếu rỗng
  const region = resolveShowbizRegion(state, working);
  const regionMeta = getShowbizRegionMeta(region);
  const primaryOutlet = regionMeta.mediaOutlets[0] || 'Showbiz Daily';
  const dailyNewsId = `sb_news_daily_${stamp.dayKey}`;
  if (!(working.newsArticles || []).some((a) => a.storyDayKey === stamp.dayKey)) {
    const dailyNews: ShowbizNewsArticle = {
      id: dailyNewsId,
      headline: `Bản tin Showbiz ${stamp.dateStr}: Nhịp cập nhật toàn cầu tại ${regionMeta.shortLabel}`,
      subheadline: `BXH âm nhạc, diễn đàn Threads/X/Reddit và giới truyền thông đồng loạt cập nhật loạt chuyển động mới trong ngày.`,
      category: 'industry',
      sourceOutlet: primaryOutlet,
      authorByline: 'Ban Thời sự Giải trí',
      publishedLabel: stamp.dateLabel,
      readMinutes: 2,
      bodyParagraphs: [
        `Tính đến ${stamp.dateLabel}, toàn bộ hệ sinh thái giải trí tại ${regionMeta.shortLabel} ghi nhận sức nóng mới từ cả các nghệ sĩ top đầu quốc tế lẫn làn sóng thảo luận sôi nổi trên Threads, X và Reddit.`,
      ],
      relatedCharacters: [],
      viewsCount: 28_500,
      isBreaking: false,
      createdAt: now,
      storyClockMinutes: stamp.clockMinutes,
      storyDateLabel: stamp.dateLabel,
      storyDayKey: stamp.dayKey,
    };
    working = {
      ...working,
      newsArticles: [dailyNews, ...(working.newsArticles || [])].slice(0, 60),
      lastNewsUpdatedAt: now,
    };
    updatedLabels.push('Báo chí Showbiz');
  }

  if ((working.posts || []).length === 0) {
    const dailyPost: ShowbizPhonePost = {
      id: `sb_post_daily_${stamp.dayKey}`,
      authorId: `media_daily_${region}`,
      authorName: primaryOutlet,
      authorHandle: `@${primaryOutlet.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'showbizdaily'}`,
      authorRole: `Trang tin ${regionMeta.shortLabel}`,
      authorType: 'media',
      verified: true,
      isMc: false,
      content: `📰 Điểm tin ${stamp.dateStr}: Toàn bộ BXH, Threads, X, Reddit và bảng doanh thu ngày đã lên sóng. Bạn đang theo dõi nghệ sĩ nào hôm nay?`,
      hashtags: ['ShowbizDaily', 'DailyUpdate'],
      likes: 4_800,
      likedByMc: false,
      shares: 310,
      comments: [],
      createdAt: now,
      storyClockMinutes: stamp.clockMinutes,
      storyDateLabel: stamp.dateLabel,
      storyDayKey: stamp.dayKey,
    };
    working = {
      ...working,
      posts: [dailyPost],
    };
  }

  const log = evaluateDailySystemUpdateSnapshot(state, working);
  const nextPhone: ShowbizPhoneState = {
    ...working,
    dailyUpdateLogs: recordDailyUpdateLog(working, log),
    stateRevision: (phone.stateRevision || 0) + 1,
  };

  const summary =
    updatedLabels.length > 0
      ? `Đã cập nhật ${log.completedCount}/${log.totalCount} mục ngày ${stamp.dateStr}: ${updatedLabels.join(', ')}.`
      : `Toàn bộ ${log.completedCount}/${log.totalCount} mục ngày ${stamp.dateStr} đã ở trạng thái mới nhất.`;

  return { nextPhone, log, updatedLabels, summary };
}

// ============================================================================
// FIX ASSISTANT SNAPSHOT & UNDO UTILITIES (ROOT ARKSTATE + SHOWBIZ PHONE)
// ============================================================================

export interface RootStateUndoPatch {
  player?: ArkState['player'];
  world?: ArkState['world'];
  memory?: Pick<
    ArkState['memory'],
    'characterStates' | 'entries' | 'rollingSummary' | 'storyClock'
  >;
}

export function createAssistantUndoSnapshot(
  phone: ShowbizPhoneState,
  label: string,
  diffs: string[],
  rootState?: ArkState,
): ShowbizAssistantUndoSnapshot {
  const now = Date.now();
  // Loại bỏ snapshot cũ & chat history để tránh đệ quy phình dung lượng
  const {
    assistantUndoSnapshot: _omitSnap,
    assistantChatHistory: _omitChat,
    ...restPhone
  } = phone;

  let snapshotJson = '{}';
  try {
    snapshotJson = JSON.stringify(restPhone);
    // Nếu ảnh base64 quá nặng (>1.2MB), lược bỏ trường ảnh phụ khi tạo snapshot nhưng giữ nguyên toàn bộ số liệu/state
    if (snapshotJson.length > 1_200_000) {
      const compactClone = {
        ...restPhone,
        artistAvatarUrls: undefined,
        customMcAvatarData: undefined,
        artistProfilePosts: undefined,
      };
      snapshotJson = JSON.stringify(compactClone);
    }
  } catch {
    snapshotJson = '{}';
  }

  let rootStateSnapshotJson: string | undefined;
  if (rootState) {
    try {
      const rootPatch: RootStateUndoPatch = {
        player: rootState.player,
        world: rootState.world,
        memory: {
          characterStates: rootState.memory?.characterStates || [],
          entries: rootState.memory?.entries || [],
          rollingSummary: rootState.memory?.rollingSummary,
          storyClock: rootState.memory?.storyClock,
        },
      };
      const serializedRoot = JSON.stringify(rootPatch);
      if (serializedRoot.length <= 550_000) {
        rootStateSnapshotJson = serializedRoot;
      }
    } catch {
      rootStateSnapshotJson = undefined;
    }
  }

  return {
    id: `undo_${now}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: now,
    label: label.trim().slice(0, 120) || 'Can thiệp trực tiếp của Trợ lý',
    diffs: diffs.slice(0, 24),
    snapshotJson,
    ...(rootStateSnapshotJson ? { rootStateSnapshotJson } : {}),
  };
}

export function restoreAssistantUndoSnapshot(
  currentPhone: ShowbizPhoneState,
):
  | {
      ok: true;
      restoredPhone: ShowbizPhoneState;
      restoredRootPatch?: RootStateUndoPatch;
      snapshotLabel: string;
      restoredDiffs: string[];
    }
  | { ok: false; error: string } {
  const snap = currentPhone.assistantUndoSnapshot;
  if (!snap || !snap.snapshotJson) {
    return {
      ok: false,
      error: 'Hiện chưa có bản sao lưu (snapshot) nào trước lần sửa của Trợ lý để hoàn tác.',
    };
  }
  try {
    const parsed = JSON.parse(snap.snapshotJson) as Partial<ShowbizPhoneState>;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Dữ liệu snapshot không hợp lệ.' };
    }
    let restoredRootPatch: RootStateUndoPatch | undefined;
    if (snap.rootStateSnapshotJson) {
      try {
        const parsedRoot = JSON.parse(snap.rootStateSnapshotJson) as RootStateUndoPatch;
        if (parsedRoot && typeof parsedRoot === 'object') {
          restoredRootPatch = parsedRoot;
        }
      } catch {
        restoredRootPatch = undefined;
      }
    }
    const restoredPhone: ShowbizPhoneState = {
      ...currentPhone,
      ...parsed,
      // Giữ lại lịch sử chat trợ lý hiện tại & ảnh avatar nếu snapshot đã nén gọn
      assistantChatHistory: currentPhone.assistantChatHistory,
      artistAvatarUrls: parsed.artistAvatarUrls ?? currentPhone.artistAvatarUrls,
      customMcAvatarData: parsed.customMcAvatarData ?? currentPhone.customMcAvatarData,
      artistProfilePosts: parsed.artistProfilePosts ?? currentPhone.artistProfilePosts,
      // Xóa snapshot sau khi đã hoàn tác xong
      assistantUndoSnapshot: undefined,
    };
    return {
      ok: true,
      restoredPhone,
      ...(restoredRootPatch ? { restoredRootPatch } : {}),
      snapshotLabel: snap.label,
      restoredDiffs: snap.diffs || [],
    };
  } catch {
    return { ok: false, error: 'Không thể giải mã snapshot để hoàn tác.' };
  }
}

// ============================================================================
// CHART / RELEASE SHARE TO PERSONAL SOCIAL PROFILE (SYNCED 2-WAY STORY <-> PHONE)
// ============================================================================

export interface ChartShareSocialPayload {
  title: string;
  artist: string;
  featuringArtist?: string;
  boardLabel: string;
  rank: number;
  peakRank?: number;
  streamsLabel: string;
  caption?: string;
  coverImage?: string;
  coverThumbData?: string;
  isMcTrack?: boolean;
}

export function createChartShareSocialPost(
  state: ArkState,
  phone: ShowbizPhoneState,
  payload: ChartShareSocialPayload,
): {
  nextPhone: ShowbizPhoneState;
  post: ShowbizPhonePost;
  eventSummary: string;
} {
  const now = Date.now();
  const mc = getShowbizMcProfile(state);
  const mcName = (phone.customDisplayName || mc.name || mc.realName || 'Main').trim();
  const mcHandle = (phone.customHandle || mc.handle || '@artist').trim();
  const clockStamp = getStoryClockStamp(state.memory?.storyClock);
  const featStr = payload.featuringArtist?.trim()
    ? ` (ft. ${payload.featuringArtist.trim()})`
    : '';
  const cleanCaption = (payload.caption || '').trim();
  const defaultThought = payload.isMcTrack
    ? `Cảm ơn mọi người đã đưa "${payload.title}"${featStr} lên hạng #${payload.rank} ${payload.boardLabel} (${payload.streamsLabel})! 🎶🔥`
    : `Đang nghe "${payload.title}"${featStr} — ${payload.artist} (#${payload.rank} ${payload.boardLabel} · ${payload.streamsLabel}) 🎧✨`;

  const chartCardFooter = `🏆 ${payload.boardLabel} #${payload.rank}${payload.peakRank ? ` (Peak #${payload.peakRank})` : ''} · ${payload.title}${featStr} — ${payload.artist} · ${payload.streamsLabel}`;
  const content = cleanCaption
    ? `${cleanCaption}\n\n${chartCardFooter}`
    : `${defaultThought}\n\n${chartCardFooter}`;

  const coverImg = payload.coverImage?.trim() || payload.coverThumbData?.trim() || undefined;
  const thumbImg = payload.coverThumbData?.trim() || (coverImg && coverImg.length <= 26_000 ? coverImg : undefined);

  const post: ShowbizPhonePost = {
    id: `sb_share_chart_${now}_${Math.random().toString(36).slice(2, 6)}`,
    authorId: 'mc',
    authorName: mcName,
    authorHandle: mcHandle,
    authorRole: 'Nghệ sĩ',
    authorType: 'celebrity',
    verified: true,
    isMc: true,
    content,
    ...(coverImg ? { imageData: coverImg } : {}),
    ...(thumbImg ? { coverThumbData: thumbImg } : {}),
    imageCaption: `${payload.boardLabel} #${payload.rank} · "${payload.title}"${featStr} (${payload.streamsLabel})`,
    hashtags: [
      payload.boardLabel.replace(/[^a-zA-Z0-9]+/g, '') || 'MusicChart',
      payload.title.replace(/[^a-zA-Z0-9]+/g, '').slice(0, 22) || 'NowPlaying',
      'Showbiz',
    ],
    likes: payload.isMcTrack ? 1_240 : 420,
    likedByMc: true,
    shares: payload.isMcTrack ? 185 : 36,
    comments: [],
    createdAt: now,
    ...(clockStamp
      ? {
          storyClockMinutes: clockStamp.clockMinutes,
          storyDateLabel: clockStamp.dateLabel,
          storyDayKey: clockStamp.dayKey,
        }
      : {}),
  };

  const eventSummary = `${mcName} vừa chia sẻ thành tích BXH ${payload.boardLabel} #${payload.rank} của "${payload.title}"${featStr} (${payload.streamsLabel}) lên trang cá nhân MXH${cleanCaption ? ` kèm chia sẻ: "${cleanCaption.slice(0, 90)}"` : ''}.`;
  const nextEvent: ShowbizPhoneToStoryEvent = {
    id: `p2s_share_${now}_${Math.random().toString(36).slice(2, 5)}`,
    kind: 'social',
    summary: eventSummary,
    ...(clockStamp
      ? {
          storyDateLabel: clockStamp.dateLabel,
          storyClockMinutes: clockStamp.clockMinutes,
        }
      : {}),
    createdAt: now,
  };

  const nextPhone: ShowbizPhoneState = {
    ...phone,
    posts: [post, ...(phone.posts || [])].slice(0, 90),
    recentPhoneToStoryEvents: [
      nextEvent,
      ...(phone.recentPhoneToStoryEvents || []),
    ].slice(0, 18),
    stateRevision: (phone.stateRevision || 0) + 1,
  };

  return { nextPhone, post, eventSummary };
}

// ============================================================================
// CELEBRITY / TOP ARTIST RELATIONSHIP, DATING, RUMOR & MARRIAGE ENGINE (MXH)
// ============================================================================

export interface CelebrityRelationshipStatusMeta {
  status: ShowbizCelebrityRelationshipStatus;
  shortLabel: string;
  fullLabel: string;
  badgeClass: string;
  compactTag: string;
}

export function getCelebrityRelationshipStatusMeta(
  status: ShowbizCelebrityRelationshipStatus,
): CelebrityRelationshipStatusMeta {
  switch (status) {
    case 'public_dating':
      return {
        status,
        shortLabel: 'Hẹn hò công khai',
        fullLabel: 'Đang hẹn hò công khai',
        badgeClass:
          'bg-rose-500/20 text-rose-100 ring-1 ring-inset ring-rose-400/40',
        compactTag: '♥ Hẹn hò',
      };
    case 'rumored_dating':
      return {
        status,
        shortLabel: 'Tin đồn / Lộ hint',
        fullLabel: 'Tin đồn hẹn hò / lộ hint',
        badgeClass:
          'bg-amber-500/20 text-amber-100 ring-1 ring-inset ring-amber-400/40',
        compactTag: 'Tin đồn',
      };
    case 'married_engaged':
      return {
        status,
        shortLabel: 'Kết hôn / Đính hôn',
        fullLabel: 'Đã kết hôn / Vợ chồng',
        badgeClass:
          'bg-emerald-500/20 text-emerald-100 ring-1 ring-inset ring-emerald-400/40',
        compactTag: 'Kết hôn',
      };
    default:
      return {
        status: 'single_private',
        shortLabel: 'Độc thân / Giữ kín',
        fullLabel: 'Độc thân / Giữ kín đời tư',
        badgeClass:
          'bg-slate-500/20 text-slate-200 ring-1 ring-inset ring-slate-400/35',
        compactTag: 'Độc thân',
      };
  }
}

function doesCatalogRegionMatchShowbizRegion(
  marketRegion: string,
  region: ShowbizRegionId,
): boolean {
  const r = String(region);
  if (r === 'kpop_korea') return marketRegion === 'K-Pop / Korea';
  if (r === 'vpop_vietnam') return marketRegion === 'V-Pop / Vietnam';
  if (r === 'cpop_china') return marketRegion === 'C-Pop / China';
  if (r === 'jpop_japan') return marketRegion === 'J-Pop / Japan';
  if (r === 'uk_europe') return marketRegion === 'UK / Europe';
  if (r === 'us_west_global' || r === 'us_east_global') {
    return marketRegion === 'US / Hollywood';
  }
  return true;
}

function makeRelationshipGossipKey(
  artistName: string,
  status: ShowbizCelebrityRelationshipStatus,
  storyDayKey: string,
): string {
  return `${normalizeMatchKey(artistName)}::${status}::${storyDayKey || 'day0'}`;
}

function createCelebrityGossipPostForRecord(
  state: ArkState,
  record: ShowbizCelebrityRelationshipRecord,
  clockStamp: ReturnType<typeof getStoryClockStamp>,
  options?: {
    publishAsActiveSocialIdentity?: boolean;
  },
): ShowbizPhonePost {
  const now = Date.now();
  const region = resolveShowbizRegion(state, state.showbizPhone);
  const regionMeta = getShowbizRegionMeta(region);
  const activeSocial = options?.publishAsActiveSocialIdentity
    ? getActiveSocialIdentity(state)
    : null;
  const postAsClone = Boolean(
    activeSocial?.isClone ||
      (options?.publishAsActiveSocialIdentity && record.createdByClone),
  );
  const cloneDisplayName =
    activeSocial?.isClone
      ? activeSocial.displayName
      : record.createdByCloneName || 'Ẩn danh';
  const cloneHandle =
    activeSocial?.isClone
      ? activeSocial.handle
      : record.createdByCloneHandle || '@anon';
  const cloneAvatarData =
    activeSocial?.isClone
      ? activeSocial.avatarData
      : record.createdByCloneAvatarData || '';

  const outletName =
    region === 'kpop_korea'
      ? 'Dispatch K-Buzz'
      : region === 'vpop_vietnam'
        ? 'V-Biz Radar 24h'
        : region === 'jpop_japan'
          ? 'Tokyo Showbiz Weekly'
          : regionMeta.mediaOutlets[0] || 'Pop Crave Insider';
  const outletHandle = `@${normalizeMatchKey(outletName).replace(/\s+/g, '') || 'showbizradar'}`;
  const meta = getCelebrityRelationshipStatusMeta(record.status);
  const dramaType = record.dramaType;
  const isScandalDrama = Boolean(
    (dramaType && dramaType !== 'dating_hint') || record.scandalBadgeLabel,
  );
  const displayHeadline = record.scandalHeadline || record.headline;
  const displayDetail = record.scandalDetail || record.detail;
  const badgePrefix = record.scandalBadgeLabel
    ? record.scandalBadgeLabel.toUpperCase()
    : meta.fullLabel.toUpperCase();

  const partnerLine = isScandalDrama
    ? [
        record.partnerName
          ? `Bạn đời / Người yêu hiện tại: ${record.partnerName}${record.partnerRole ? ` (${record.partnerRole})` : ''}`
          : '',
        record.scandalThirdPartyName
          ? `Nhân vật liên đới trong nghi vấn: ${record.scandalThirdPartyName}`
          : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : record.partnerName
      ? `Nhân vật được nhắc tên: ${record.artistName} cùng ${record.partnerName}${record.partnerRole ? ` (${record.partnerRole})` : ''}.`
      : '';
  const dateTag = clockStamp?.dateLabel ? `[${clockStamp.dateLabel}] ` : '';

  const content = `${dateTag}[${badgePrefix}] ${displayHeadline}\n\n${displayDetail}${partnerLine ? `\n${partnerLine}` : ''}`;

  const lowerArtistBlob = `${record.artistName} ${record.artistRole || ''} ${record.partnerName || ''}`.toLowerCase();
  const isKardashianJenner = /(kardashian|jenner|skims|818|kylie|kendall|kim)/i.test(lowerArtistBlob);
  const isKpopStar = /(k-?pop|idol|aespa|ive|blackpink|bts|seoul|hàn quốc|iu|g-dragon|karina|winter|wonyoung|jennie|lisa|rosé|jisoo|jungkook|cha eun-woo|han so-hee|taeyang)/i.test(lowerArtistBlob);
  const isSportsStar = /(bóng đá|nba|mlb|f1|nfl|ronaldo|messi|hamilton|lebron|ohtani|kelce)/i.test(lowerArtistBlob);
  const isRapHipHop = /(rapper|hip-?hop|trap|ovo|cactus jack|drake|travis scott|a\$ap|bad bunny|sza)/i.test(lowerArtistBlob);
  const officialPartner = record.partnerName || 'người yêu hiện tại';
  const thirdParty = record.scandalThirdPartyName || 'người thứ ba bí ẩn';

  const commentTemplates: Array<{
    name: string;
    handle: string;
    badge: string;
    group: ShowbizPhoneComment['authorGroup'];
    text: string;
  }> =
    dramaType === 'affair_cheating'
      ? [
          {
            name: 'Tea Desk 24h',
            handle: '@teadesk24h',
            badge: 'Hóng phốt',
            group: 'netizen',
            text: `Khoan đã, ${record.artistName} đang có ${officialPartner} rồi mà dính nghi vấn ngoại tình với ${thirdParty} thật hả trời?! Sốc ngang luôn!`,
          },
          {
            name: 'Bảo vệ Chính Thất',
            handle: '@team_truth99',
            badge: 'Phẫn nộ',
            group: 'netizen',
            text: `Thương ${officialPartner} quá trời, nếu vụ người thứ ba này là thật thì ${record.artistName} tự tay phá sạch sự nghiệp rồi.`,
          },
          {
            name: 'Check Fact Showbiz',
            handle: '@factcheck_sb',
            badge: 'Phân tích',
            group: 'netizen',
            text: `Chờ phía ${record.artistName} lên tiếng hoặc tung bằng chứng rõ hơn chứ bài bóc phốt kiểu này đánh thẳng vào uy tín nhãn hàng luôn đó.`,
          },
        ]
      : dramaType === 'breakup_rift'
        ? [
            {
              name: 'Couple Watch',
              handle: '@couple_watch',
              badge: 'Soi tin',
              group: 'netizen',
              text: `Ủa ${record.artistName} với ${officialPartner} rộ tin rạn nứt chia tay bí mật thật hả mọi người?! Thảo nào gần đây không thấy tương tác chung.`,
            },
            {
              name: 'Minh Anh',
              handle: '@minhanh_pop',
              badge: 'Fan couple',
              group: 'fan',
              text: `Mong chỉ là tin đồn thất thiệt thôi chứ cặp ${record.artistName} & ${officialPartner} đi với nhau bao lâu nay tiếc lắm 😥`,
            },
            {
              name: 'Showbiz Radar',
              handle: '@sbradar_vn',
              badge: 'Qua đường',
              group: 'netizen',
              text: `Chưa thấy hai bên lên tiếng đính chính, để xem tuần này có xuất hiện cùng nhau để dập tin đồn không.`,
            },
          ]
        : isScandalDrama
          ? [
              {
                name: 'Hot Search Watch',
                handle: '@hotsearch_247',
                badge: 'Hóng biến',
                group: 'netizen',
                text: `Nổ biến lớn liên quan tới ${record.artistName} rồi kìa! Lượt chia sẻ đang tăng chóng mặt luôn.`,
              },
              {
                name: 'Real Talk',
                handle: '@realtalk_biz',
                badge: 'Tranh luận',
                group: 'netizen',
                text: `Bình tĩnh chờ bằng chứng xác thực và văn bản từ công ty của ${record.artistName}, khoan vội kết luận một chiều.`,
              },
              {
                name: 'PR Insider',
                handle: '@pr_insider',
                badge: 'Chuyên môn',
                group: 'netizen',
                text: `Quả khủng hoảng đời tư này mà xử lý chậm quá 24 giờ là các hợp đồng quảng cáo của ${record.artistName} mệt mỏi liền.`,
              },
            ]
          : isKardashianJenner
            ? [
                {
                  name: 'LA Tea Desk',
                  handle: '@latea_bh',
                  badge: 'Hóng tin LA',
                  group: 'netizen',
                  text: `Đúng chất nhà Kardashian-Jenner luôn, chỉ cần ${record.artistName} đi ăn tối ở Beverly Hills hay Malibu thôi là TMZ đã chiếm trọn trang nhất rồi!`,
                },
                {
                  name: 'Chloe Vogue',
                  handle: '@chloe_glam',
                  badge: 'Fan thời trang',
                  group: 'fan',
                  text: `${record.artistName}${record.partnerName ? ` đứng cạnh ${record.partnerName}` : ''} lúc nào cũng sang chảnh và biết cách tạo sóng truyền thông đỉnh thật sự.`,
                },
                {
                  name: 'Calabasas Watch',
                  handle: '@calabasas_99',
                  badge: 'Soi hint',
                  group: 'netizen',
                  text: `Khoan nha, nhìn lịch trình chuyên cơ từ Hidden Hills sang Paris tuần này là biết chuyện của ${record.artistName} không đơn giản đâu 👀`,
                },
              ]
            : isKpopStar
              ? [
                  {
                    name: 'K-Net Radar',
                    handle: '@knet_buzz',
                    badge: 'Diễn đàn Hàn',
                    group: 'netizen',
                    text: `Bài về ${record.artistName} đang nhảy view chóng mặt trên diễn đàn Hàn luôn kìa, mới ${clockStamp?.dateStr || 'hôm nay'} mà đã nóng rần rần!`,
                  },
                  {
                    name: 'Mina Park',
                    handle: '@minapark_vibe',
                    badge: 'Fan bảo vệ',
                    group: 'fan',
                    text: `Dù sao cũng tôn trọng đời tư của ${record.artistName}, lịch trình comeback và sự kiện thời trang dày đặc thế kia mà lúc nào cũng bị soi kỹ quá.`,
                  },
                  {
                    name: 'Seoul Spotter',
                    handle: '@seoul_spot',
                    badge: 'Soi hint',
                    group: 'netizen',
                    text:
                      record.status === 'rumored_dating'
                        ? `Phía công ty mà ra thông báo "khó xác nhận đời tư nghệ sĩ" thì hội fan K-Pop hiểu ý hết rồi đó haha.`
                        : `Khí chất và độ phủ của ${record.artistName} ở cả Seoul lẫn Paris đúng là không đùa được đâu.`,
                  },
                ]
              : isSportsStar
                ? [
                    {
                      name: 'VIP Courtside',
                      handle: '@courtside_hq',
                      badge: 'Thể thao & Sao',
                      group: 'netizen',
                      text: `${record.artistName}${record.partnerName ? ` và ${record.partnerName}` : ''} mỗi lần xuất hiện là truyền thông thể thao lẫn giải trí đều bùng nổ tương tác!`,
                    },
                    {
                      name: 'Leo Sports',
                      handle: '@leo_arena',
                      badge: 'Fan thể thao',
                      group: 'fan',
                      text: `Đẳng cấp siêu sao toàn cầu có khác, giữ hình ảnh quá đẹp cả trong lẫn ngoài sân đấu.`,
                    },
                    {
                      name: 'PopTea Daily',
                      handle: '@popteadaily',
                      badge: 'Tin Showbiz',
                      group: 'netizen',
                      text: `Lượt thả tim cho tin của ${record.artistName} hôm nay vượt mặt cả loạt drama Hollywood luôn rồi.`,
                    },
                  ]
                : isRapHipHop
                  ? [
                      {
                        name: 'Studio Radar',
                        handle: '@beat_radar',
                        badge: 'Hip-Hop Fan',
                        group: 'fan',
                        text: `${record.artistName} mà lên tin đời tư kiểu này thì kiểu gì vài hôm nữa cũng có câu lyric nhắc khéo trong bài mới cho xem 🔥`,
                      },
                      {
                        name: 'Jayden Brooks',
                        handle: '@jayden_b',
                        badge: 'Netizen',
                        group: 'netizen',
                        text: `Giới rap với người mẫu LA lúc nào cũng dày đặc tin đồn sau tiệc đêm, hóng xem ${record.artistName} có phản hồi trên story không.`,
                      },
                      {
                        name: 'ScepticEye',
                        handle: '@scepticeye99',
                        badge: 'Cà khịa',
                        group: 'netizen',
                        text: 'Mỗi lần chuẩn bị ra album hoặc drop merch là báo chí lại réo tên rầm rộ ngay, bài cũ mà vẫn hiệu quả.',
                      },
                    ]
                  : record.status === 'married_engaged'
                    ? [
                        {
                          name: 'Linh Chi',
                          handle: '@linhchi_music',
                          badge: 'Fan lâu năm',
                          group: 'fan',
                          text: `Nhìn ${record.artistName}${record.partnerName ? ` và ${record.partnerName}` : ''} bền chặt vậy mà ngưỡng mộ thật sự, đúng chuẩn cặp đôi đẹp nhất giới giải trí!`,
                        },
                        {
                          name: 'Minh Khôi',
                          handle: '@khoi_charts',
                          badge: 'Qua đường',
                          group: 'netizen',
                          text: 'Ít ồn ào mà vẫn giữ được phong độ sự nghiệp lẫn gia đình, hiếm có ai làm được như vậy.',
                        },
                        {
                          name: 'PopTea Daily',
                          handle: '@popteadaily',
                          badge: 'Tin Showbiz',
                          group: 'netizen',
                          text: `Bài đăng vừa lên chưa đầy 30 phút đã leo top bàn luận rồi, độ phủ của ${record.artistName} vẫn quá khủng.`,
                        },
                      ]
                    : record.status === 'public_dating'
                      ? [
                          {
                            name: 'Hana Kim',
                            handle: '@hanakim_stan',
                            badge: 'Fan cứng',
                            group: 'fan',
                            text: `Công khai yêu đương đàng hoàng thế này nhìn dễ thương quá trời, chúc ${record.artistName}${record.partnerName ? ` & ${record.partnerName}` : ''} luôn hạnh phúc!`,
                          },
                          {
                            name: 'Jayden Brooks',
                            handle: '@jayden_b',
                            badge: 'Netizen',
                            group: 'netizen',
                            text: 'Hai người đứng cạnh nhau visual với khí chất hợp nhau thật, đi sự kiện nào cũng chiếm trọn spotlight.',
                          },
                          {
                            name: 'ScepticEye',
                            handle: '@scepticeye99',
                            badge: 'Cà khịa',
                            group: 'netizen',
                            text: 'Cứ mỗi lần chuẩn bị ra dự án mới là báo chí lại réo tên cặp này liên tục, PR khéo thật.',
                          },
                        ]
                      : record.status === 'rumored_dating'
                        ? [
                            {
                              name: 'Thám tử MXH',
                              handle: '@soihint_247',
                              badge: 'Soi hint',
                              group: 'netizen',
                              text: `Mấy tấm ảnh check-in trùng góc chụp lẫn khung giờ của ${record.artistName} thì khó mà trùng hợp ngẫu nhiên được lắm nha!`,
                            },
                            {
                              name: 'Mina Park',
                              handle: '@minapark_vibe',
                              badge: 'Fan bảo vệ',
                              group: 'fan',
                              text: `Chưa có xác nhận chính thức từ phía ${record.artistName} đâu mọi người ơi, đừng suy diễn quá đà kẻo ảnh hưởng nghệ sĩ.`,
                            },
                            {
                              name: 'Indie Radar',
                              handle: '@indie_radar',
                              badge: 'Qua đường',
                              group: 'netizen',
                              text: 'Phía đại diện giữ im lặng thế này thường là 80% đang tìm hiểu thật rồi đó haha.',
                            },
                          ]
                        : [
                            {
                              name: 'Bảo Ngọc',
                              handle: '@baongoc_playlist',
                              badge: 'Fan âm nhạc',
                              group: 'fan',
                              text: `${record.artistName} cứ giữ kín đời tư rồi tung dự án chất lượng đều đều thế này là fan yên tâm nhất!`,
                            },
                            {
                              name: 'Kevin Tran',
                              handle: '@kevintran_biz',
                              badge: 'Khán giả',
                              group: 'netizen',
                              text: 'Tập trung sự nghiệp ở giai đoạn đỉnh cao là lựa chọn khôn ngoan, tránh thị phi không đáng có.',
                            },
                          ];

  const comments: ShowbizPhoneComment[] = commentTemplates.map((ct, idx) => ({
    id: `sb_celeb_cm_${now}_${idx}`,
    authorId: `celeb_cm_${idx}`,
    authorName: ct.name,
    authorHandle: ct.handle,
    authorGroup: ct.group,
    authorBadge: ct.badge,
    likes: Math.max(12, 180 - idx * 45 + (now % 37)),
    text: ct.text,
    createdAt: now - (commentTemplates.length - idx) * 60_000,
    ...(clockStamp
      ? {
          storyClockMinutes: clockStamp.clockMinutes,
          storyDateLabel: clockStamp.dateLabel,
          storyDayKey: clockStamp.dayKey,
        }
      : {}),
  }));

  const artistTag = record.artistName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '')
    .slice(0, 20);

  return {
    id: `sb_celeb_rel_${now}_${Math.random().toString(36).slice(2, 6)}`,
    authorId: postAsClone
      ? activeSocial?.id || `clone_${normalizeMatchKey(cloneHandle) || 'anon'}`
      : `gossip_${normalizeMatchKey(outletName) || 'radar'}`,
    authorName: postAsClone ? cloneDisplayName : outletName,
    authorHandle: postAsClone ? cloneHandle : outletHandle,
    authorRole: postAsClone ? 'Cư dân mạng ẩn danh' : 'Bản tin Đời tư & Showbiz',
    authorType: postAsClone
      ? 'user'
      : isScandalDrama || record.status === 'rumored_dating'
        ? 'gossip'
        : 'media',
    ...(postAsClone && cloneAvatarData ? { authorAvatarData: cloneAvatarData } : {}),
    verified: postAsClone ? false : true,
    ...(postAsClone ? { isMc: true, isCloneAccount: true } : {}),
    content,
    hashtags: [
      artistTag || 'Showbiz',
      dramaType === 'affair_cheating'
        ? 'ShowbizScandal'
        : dramaType === 'breakup_rift'
          ? 'BreakupRumor'
          : isScandalDrama
            ? 'DramaShowbiz'
            : record.status === 'married_engaged'
              ? 'ShowbizCouple'
              : record.status === 'public_dating'
                ? 'DatingNews'
                : record.status === 'rumored_dating'
                  ? 'RumorRadar'
                  : 'DoiTuSao',
      'ShowbizRadar',
    ],
    likes: isScandalDrama || record.status === 'rumored_dating' ? 4_820 : 3_150,
    shares: isScandalDrama || record.status === 'rumored_dating' ? 910 : 540,
    comments,
    createdAt: now,
    ...(clockStamp
      ? {
          storyClockMinutes: clockStamp.clockMinutes,
          storyDateLabel: clockStamp.dateLabel,
          storyDayKey: clockStamp.dayKey,
        }
      : {}),
  };
}

/**
 * Bộ lọc nghiêm ngặt tên nghệ sĩ cho mục Đời tư & Hẹn hò Sao:
 * loại bỏ hoàn toàn các Nhóm nhạc / Ban nhạc / Kênh tập thể (BLACKPINK, BTS, BANGTANTV...),
 * từ đơn quốc tịch / mảnh chữ gãy vụn ("Hàn", "Mỹ", "âm", "nhạc"...), tên tổ chức/hãng đĩa và thực thể không phải cá nhân thật.
 */
export function isInvalidCelebrityRelationshipName(
  rawName: string,
  rawRole?: string,
): boolean {
  const trimmed = String(rawName || '').trim();
  if (!trimmed || trimmed.length < 2) return true;
  if (isMusicGroupOrCollectiveChannelName(trimmed, rawRole)) return true;
  if (isGenericProseFragmentJunkName(trimmed)) return true;
  if (isOrganizationOrCompanyName(trimmed, rawRole)) return true;
  if (isShowbizStrictNonRealPersonName(trimmed)) return true;
  if (isHardBlacklistedJunkCharacterName(trimmed)) return true;
  return false;
}

const CATALOG_BY_ENTITY_KEY = (() => {
  const map = new Map<string, (typeof GLOBAL_CELEBRITY_RELATIONSHIP_CATALOG)[number]>();
  for (const tpl of GLOBAL_CELEBRITY_RELATIONSHIP_CATALOG) {
    const key = normalizeCelebrityEntityKey(tpl.artistName);
    if (key && !map.has(key)) {
      map.set(key, tpl);
    }
  }
  return map;
})();

function resolveCanonicalCelebrityIdentity(rawName: string): {
  entityKey: string;
  artistName: string;
  catalogMatch?: (typeof GLOBAL_CELEBRITY_RELATIONSHIP_CATALOG)[number];
} {
  const entityKey = normalizeCelebrityEntityKey(rawName);
  const catalogMatch = entityKey ? CATALOG_BY_ENTITY_KEY.get(entityKey) : undefined;
  return {
    entityKey,
    artistName: catalogMatch
      ? catalogMatch.artistName
      : formatCanonicalArtistDisplayName(rawName),
    catalogMatch,
  };
}

function choosePreferredArtistName(
  nameA: string,
  nameB: string,
  catalogName?: string,
): string {
  if (catalogName) return catalogName;
  const cleanA = formatCanonicalArtistDisplayName(nameA);
  const cleanB = formatCanonicalArtistDisplayName(nameB);
  const aAllCaps = isAllCapsArtistDisplayName(nameA);
  const bAllCaps = isAllCapsArtistDisplayName(nameB);
  if (aAllCaps && !bAllCaps) return cleanB;
  if (!aAllCaps && bAllCaps) return cleanA;
  // Ưu tiên tên đầy đủ có gắn nhóm (VD: "Rosé (BLACKPINK)") hơn tên cụt
  const aHasGroup = /\([^)]+\)/.test(cleanA);
  const bHasGroup = /\([^)]+\)/.test(cleanB);
  if (aHasGroup && !bHasGroup) return cleanA;
  if (!aHasGroup && bHasGroup) return cleanB;
  return cleanA.length >= cleanB.length ? cleanA : cleanB;
}

function mergeCelebrityCommentsList(
  listA?: ShowbizMusicComment[],
  listB?: ShowbizMusicComment[],
): ShowbizMusicComment[] | undefined {
  const combined = [...(listA || []), ...(listB || [])];
  if (combined.length === 0) return undefined;
  const seen = new Set<string>();
  const out: ShowbizMusicComment[] = [];
  for (const cm of combined) {
    const dk = cm.id || `${cm.authorHandle}::${cm.text.trim().toLowerCase()}`;
    if (seen.has(dk)) continue;
    seen.add(dk);
    out.push(cm);
  }
  return out
    .sort((a, b) => {
      const mcDiff = (b.isMc ? 1 : 0) - (a.isMc ? 1 : 0);
      if (mcDiff !== 0) return mcDiff;
      return (b.createdAt || 0) - (a.createdAt || 0);
    })
    .slice(0, 40);
}

function mergeDuplicateCelebrityRecords(
  prev: ShowbizCelebrityRelationshipRecord,
  incoming: ShowbizCelebrityRelationshipRecord,
  currentDayKey: string,
): ShowbizCelebrityRelationshipRecord {
  const entityKey = normalizeCelebrityEntityKey(prev.artistName || incoming.artistName);
  const catalogMatch = entityKey ? CATALOG_BY_ENTITY_KEY.get(entityKey) : undefined;
  const scoreRecord = (r: ShowbizCelebrityRelationshipRecord): number => {
    let score = 0;
    if (r.sourceOrigin === 'manual' || r.isManualRumor) score += 100;
    else if (r.sourceOrigin === 'story') score += 40;
    else if (r.sourceOrigin === 'showbiz_roster') score += 30;
    if (r.scandalBadgeLabel) score += 25;
    if (!isAllCapsArtistDisplayName(r.artistName)) score += 10;
    if (/\([^)]+\)/.test(r.artistName)) score += 6;
    if (r.partnerName) score += 5;
    return score;
  };
  const prevScore = scoreRecord(prev);
  const incScore = scoreRecord(incoming);
  const winner =
    incScore > prevScore ||
    (incScore === prevScore && (incoming.updatedAt || 0) >= (prev.updatedAt || 0))
      ? incoming
      : prev;
  const loser = winner === incoming ? prev : incoming;
  const canonicalName = choosePreferredArtistName(
    winner.artistName,
    loser.artistName,
    catalogMatch?.artistName,
  );
  const mergedComments = mergeCelebrityCommentsList(winner.comments, loser.comments);
  return {
    ...loser,
    ...winner,
    id: catalogMatch ? `celeb_seed_${entityKey}` : winner.id || loser.id,
    artistName: canonicalName,
    artistHandle:
      catalogMatch?.artistHandle || winner.artistHandle || loser.artistHandle,
    artistRole:
      winner.artistRole && winner.artistRole !== 'Nghệ sĩ trong cốt truyện'
        ? winner.artistRole
        : catalogMatch?.artistRole || loser.artistRole || winner.artistRole,
    marketRegion:
      catalogMatch?.marketRegion || winner.marketRegion || loser.marketRegion,
    isBreakingToday:
      winner.storyDayKey === currentDayKey &&
      (winner.sourceOrigin === 'story' || winner.sourceOrigin === 'manual'),
    ...(mergedComments ? { comments: mergedComments } : {}),
  };
}

/**
 * Quét cốt truyện gần nhất để phát hiện diễn biến hẹn hò / tin đồn / kết hôn THẬT SỰ xảy ra.
 * KHÓA CHẶT CHỐNG BỊA ĐẶT:
 * - Bắt buộc xuất hiện bằng chứng tình cảm / hẹn hò bí mật rõ ràng ngay trong cùng câu với tên nhân vật.
 * - Từ chối các câu phủ định hoặc giao tiếp, xem BXH, làm nhạc, dự sự kiện bình thường với Main.
 */
const STRICT_ROMANTIC_MARRIED_RE =
  /(?:đã\s*kết\s*hôn|chính\s*thức\s*kết\s*hôn|tổ\s*chức\s*đám\s*cưới|làm\s*đám\s*cưới|cầu\s*hôn\s*thành\s*công|đã\s*đính\s*hôn|xác\s*nhận\s*đính\s*hôn|nên\s*duyên\s*vợ\s*chồng)/i;
const STRICT_ROMANTIC_BREAKUP_RE =
  /(?:xác\s*nhận\s*chia\s*tay|đã\s*chia\s*tay|đường\s*ai\s*nấy\s*đi|ly\s*hôn|xác\s*nhận\s*độc\s*thân|khẳng\s*định\s*đang\s*độc\s*thân|phủ\s*nhận\s*tin\s*đồn\s*hẹn\s*hò)/i;
const STRICT_ROMANTIC_PUBLIC_DATING_RE =
  /(?:công\s*khai\s*(?:hẹn\s*hò|tình\s*cảm|yêu\s*nhau|người\s*yêu|bạn\s*gái|bạn\s*trai|mối\s*quan\s*hệ)|xác\s*nhận\s*(?:đang\s*)?(?:hẹn\s*hò|yêu\s*nhau)|chính\s*thức\s*(?:hẹn\s*hò|yêu\s*nhau|thành\s*đôi)|đang\s*hẹn\s*hò\s*công\s*khai)/i;
const STRICT_ROMANTIC_RUMOR_RE =
  /(?:paparazzi\s*(?:chụp|bắt\s*gặp|tung\s*ảnh)\s*(?:hẹn\s*hò|đi\s*riêng|nắm\s*tay|hôn|vào\s*khách\s*sạn|qua\s*đêm|tình\s*tứ)|chụp\s*lén\s*(?:đi\s*riêng|hẹn\s*hò|nắm\s*tay|hôn|vào\s*khách\s*sạn|qua\s*đêm)|bị\s*bắt\s*gặp\s*(?:hẹn\s*hò|hôn\s*nhau|nắm\s*tay\s*(?:tình\s*tứ|thân\s*mật)?|ôm\s*ấp|đi\s*riêng\s*(?:lúc\s*)?(?:nửa\s*đêm|khuya|đêm\s*muộn)|vào\s*(?:khách\s*sạn|căn\s*hộ\s*riêng|nhà\s*riêng)|qua\s*đêm)|qua\s*đêm\s*(?:tại|ở)\s*(?:khách\s*sạn|căn\s*hộ|nhà\s*riêng)|(?:nắm\s*tay|hôn\s*nhau|ôm\s*ấp)\s*(?:tình\s*tứ|thân\s*mật|giữa\s*đêm|lén\s*lút)|đồ\s*đôi\s*(?:hẹn\s*hò|bị\s*soi|tình\s*cảm)|lovestagram|cư\s*dân\s*mạng\s*(?:nghi\s*vấn|soi\s*ra|đồn)\s*(?:hẹn\s*hò|yêu\s*nhau)|tin\s*đồn\s*(?:hẹn\s*hò|tình\s*ái|yêu\s*nhau)|nghi\s*vấn\s*(?:hẹn\s*hò|yêu\s*nhau|tình\s*cảm)|lộ\s*hint\s*(?:hẹn\s*hò|yêu\s*nhau|tình\s*cảm))/i;
const STRICT_ROMANTIC_NEGATION_RE =
  /(?:không\s*(?:hề\s*)?(?:hẹn\s*hò|yêu\s*nhau|có\s*tình\s*cảm)|chỉ\s*là\s*(?:bạn\s*bè|đồng\s*nghiệp|anh\s*em|chị\s*em|hợp\s*tác)|bắt\s*gặp\s*(?:ở|tại)\s*(?:phòng\s*thu|studio|hậu\s*trường|sân\s*bay|sự\s*kiện|thảm\s*đỏ|show\s*diễn|fashion\s*week)|công\s*khai\s*(?:mv|album|single|track|ca\s*khúc|lịch\s*diễn|doanh\s*thu)|(?:xem|check|kiểm\s*tra|lướt|soi|theo\s*dõi)\s*(?:bxh|bảng\s*xếp\s*hạng|billboard|spotify|youtube|trending|melon|apple\s*music)|(?:làm\s*nhạc|thu\s*âm|phối\s*khí|sáng\s*tác|hợp\s*tác\s*(?:âm\s*nhạc|ca\s*khúc|bài\s*hát|dự\s*án)|featuring|collab|quay\s*mv|tập\s*luyện|tổng\s*duyệt|biểu\s*diễn)|(?:tham\s*dự|dự|góp\s*mặt|ngồi\s*(?:hàng\s*ghế\s*đầu|front\s*row)|chào\s*hỏi|trò\s*chuyện|giao\s*lưu|chụp\s*ảnh\s*chung)\s*(?:tại|ở|trong|cùng)?\s*(?:sự\s*kiện|show|fashion\s*week|thảm\s*đỏ|lễ\s*trao\s*giải|concert|tiệc|after[- ]?party|phòng\s*thu)|đi\s*(?:mua\s*sắm|shopping|cà\s*phê|cafe)\s*(?:cùng|với)\s*(?:bạn|nhóm\s*bạn|đồng\s*nghiệp|ekip)|trêu\s*đùa|cười\s*đùa\s*(?:cùng|với)\s*(?:bạn|đồng\s*nghiệp))/i;

function classifyStrictRomanticSentence(sentence: string): {
  status: ShowbizCelebrityRelationshipStatus;
  statusLabel: string;
} | null {
  if (!sentence || sentence.trim().length < 12) return null;
  if (STRICT_ROMANTIC_NEGATION_RE.test(sentence)) return null;
  if (STRICT_ROMANTIC_MARRIED_RE.test(sentence)) {
    return {
      status: 'married_engaged',
      statusLabel: /đính\s*hôn|cầu\s*hôn/i.test(sentence)
        ? 'Đã đính hôn'
        : 'Đã kết hôn / Vợ chồng',
    };
  }
  if (STRICT_ROMANTIC_BREAKUP_RE.test(sentence)) {
    return {
      status: 'single_private',
      statusLabel: /chia\s*tay|ly\s*hôn/i.test(sentence)
        ? 'Vừa xác nhận chia tay'
        : 'Độc thân / Giữ kín đời tư',
    };
  }
  if (STRICT_ROMANTIC_PUBLIC_DATING_RE.test(sentence)) {
    return {
      status: 'public_dating',
      statusLabel: 'Đang hẹn hò công khai',
    };
  }
  if (
    STRICT_ROMANTIC_RUMOR_RE.test(sentence) &&
    isStrictAutoCelebrityDatingRumorText(sentence)
  ) {
    return {
      status: 'rumored_dating',
      statusLabel: 'Tin đồn hẹn hò / Lộ hint',
    };
  }
  return null;
}

function detectStoryCelebrityRelationshipUpdates(
  state: ArkState,
  phone: ShowbizPhoneState,
  clockStamp: ReturnType<typeof getStoryClockStamp>,
): ShowbizCelebrityRelationshipRecord[] {
  const turns = (state.turns || []).slice(-6);
  if (turns.length === 0) return [];

  const recentText = turns
    .map((t) => `${t.user || ''}\n${t.assistant || ''}`)
    .join('\n');
  if (
    !STRICT_ROMANTIC_MARRIED_RE.test(recentText) &&
    !STRICT_ROMANTIC_BREAKUP_RE.test(recentText) &&
    !STRICT_ROMANTIC_PUBLIC_DATING_RE.test(recentText) &&
    !STRICT_ROMANTIC_RUMOR_RE.test(recentText)
  ) {
    return [];
  }

  const mc = getShowbizMcProfile(state);
  const mcKeySet = new Set(
    [mc.officialName || mc.name, mc.realName, state.player?.name]
      .filter(Boolean)
      .map((s) => normalizeCelebrityEntityKey(s)),
  );

  // ƯU TIÊN NẠP DANH MỤC GỐC TRƯỚC để ROSÉ / JENNIE / LISA luôn ánh xạ về đúng tên chuẩn "Rosé (BLACKPINK)" / "Jennie (BLACKPINK)"
  const candidates = new Map<
    string,
    { name: string; handle?: string; role?: string; marketRegion?: string }
  >();
  for (const tpl of GLOBAL_CELEBRITY_RELATIONSHIP_CATALOG) {
    const k = normalizeCelebrityEntityKey(tpl.artistName);
    if (k && !mcKeySet.has(k) && !candidates.has(k)) {
      candidates.set(k, {
        name: tpl.artistName,
        handle: tpl.artistHandle,
        role: tpl.artistRole,
        marketRegion: tpl.marketRegion,
      });
    }
  }
  for (const c of phone.contacts || []) {
    if (isInvalidCelebrityRelationshipName(c.name, c.role)) continue;
    const k = normalizeCelebrityEntityKey(c.name);
    if (k && !mcKeySet.has(k) && !candidates.has(k)) {
      candidates.set(k, {
        name: formatCanonicalArtistDisplayName(c.name),
        handle: c.handle,
        role: c.role,
      });
    }
  }

  const found: ShowbizCelebrityRelationshipRecord[] = [];
  const now = Date.now();
  const dayKey = clockStamp?.dayKey || 'day0';

  for (const [entityKey, cand] of candidates) {
    const baseName = cand.name.replace(/\s*\([^)]*\)\s*/g, '').trim();
    if (baseName.length < 3) continue;
    const escaped = baseName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const sentenceRe = new RegExp(
      `[^.\\n!?]*(?:^|[^\\p{L}\\p{N}])${escaped}(?:$|[^\\p{L}\\p{N}])[^.\\n!?]*`,
      'giu',
    );
    const matches = recentText.match(sentenceRe);
    if (!matches || matches.length === 0) continue;

    let hitSentence = '';
    let classified: { status: ShowbizCelebrityRelationshipStatus; statusLabel: string } | null = null;
    for (const m of matches) {
      const cls = classifyStrictRomanticSentence(m);
      if (cls) {
        hitSentence = m;
        classified = cls;
        break;
      }
    }
    if (!hitSentence || !classified) continue;

    const cleanSnippet = hitSentence.replace(/\s+/g, ' ').trim().slice(0, 180);
    found.push({
      id: CATALOG_BY_ENTITY_KEY.has(entityKey)
        ? `celeb_seed_${entityKey}`
        : `celeb_story_${entityKey}_${dayKey}`,
      artistName: cand.name,
      ...(cand.handle ? { artistHandle: cand.handle } : {}),
      artistRole: cand.role || 'Nghệ sĩ trong cốt truyện',
      ...(cand.marketRegion ? { marketRegion: cand.marketRegion } : {}),
      status: classified.status,
      statusLabel: classified.statusLabel,
      headline: `${cand.name}: ${classified.statusLabel} (cập nhật từ mạch truyện)`,
      detail: cleanSnippet,
      sourceOrigin: 'story',
      storyDayKey: dayKey,
      storyDateLabel: clockStamp?.dateLabel,
      storyClockMinutes: clockStamp?.clockMinutes,
      updatedAt: now,
      isBreakingToday: true,
    });
    if (found.length >= 4) break;
  }

  return found;
}

/**
 * Xây dựng / đồng bộ thẻ tình trạng đời tư của CHÍNH NHÂN VẬT CHÍNH (Wavy / Main)
 * để luôn hiển thị rõ ràng trong mục "Đời tư & Hẹn hò Sao" và có thể tìm thấy ngay.
 * Mặc định giữ trạng thái Độc thân / Giữ kín đời tư nếu chưa có sự kiện tình cảm xác thực trong truyện hoặc người chơi chưa chỉnh tay.
 */
function buildMcCelebrityRelationshipRecord(
  state: ArkState,
  phone: ShowbizPhoneState,
  existingMc: ShowbizCelebrityRelationshipRecord | undefined,
  clockStamp: ReturnType<typeof getStoryClockStamp>,
): ShowbizCelebrityRelationshipRecord {
  const now = Date.now();
  const mc = getShowbizMcProfile(state);
  const mcName = mc.officialName || mc.name || state.player?.name || 'Wavy';
  const mcHandle = mc.officialHandle || mc.handle || '@wavy';
  const mcRole = mc.role || 'Nghệ sĩ · Nhân vật chính';
  const dayKey = clockStamp?.dayKey || 'day_init';

  // Quét 4 lượt gần nhất xem mạch truyện có sự kiện tình cảm xác thực cho Main không
  const turns = (state.turns || []).slice(-4);
  const recentText = turns.map((t) => `${t.user || ''}\n${t.assistant || ''}`).join('\n');
  const nameTokens = Array.from(
    new Set(
      [mcName, mc.realName, state.player?.name]
        .map((s) => String(s || '').trim())
        .filter((s) => s.length >= 2),
    ),
  );

  let storyDetected: {
    status: ShowbizCelebrityRelationshipStatus;
    statusLabel: string;
    snippet: string;
    partnerName?: string;
  } | null = null;

  for (const token of nameTokens) {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const sentenceRe = new RegExp(
      `[^.\\n!?]*(?:^|[^\\p{L}\\p{N}])${escaped}(?:$|[^\\p{L}\\p{N}])[^.\\n!?]*`,
      'giu',
    );
    const matches = recentText.match(sentenceRe);
    if (!matches) continue;
    for (const s of matches) {
      const cls = classifyStrictRomanticSentence(s);
      if (cls) {
        // Tìm xem trong cùng câu có nhắc tên NPC quen biết hoặc sao quốc tế nào làm đối phương không
        let partnerName: string | undefined;
        const lowerS = s.toLowerCase();
        for (const c of phone.contacts || []) {
          const cn = String(c.name || '').trim();
          if (cn.length >= 2 && normalizeMatchKey(cn) !== normalizeMatchKey(mcName) && lowerS.includes(cn.toLowerCase())) {
            partnerName = cn;
            break;
          }
        }
        storyDetected = {
          status: cls.status,
          statusLabel: cls.statusLabel,
          snippet: s.replace(/\s+/g, ' ').trim().slice(0, 200),
          ...(partnerName ? { partnerName } : {}),
        };
        break;
      }
    }
    if (storyDetected) break;
  }

  // Nếu người chơi đã tự chỉnh trạng thái của Main bằng tay và không có sự kiện truyện mới hơn -> giữ nguyên
  if (existingMc && existingMc.sourceOrigin === 'manual') {
    return {
      ...existingMc,
      id: 'celeb_mc_self',
      artistName: mcName,
      artistHandle: mcHandle,
      artistRole: `${mcRole} · Hồ sơ của bạn`,
      isMcRecord: true,
      isBreakingToday: existingMc.storyDayKey === dayKey,
    };
  }

  if (storyDetected) {
    return {
      id: 'celeb_mc_self',
      artistName: mcName,
      artistHandle: mcHandle,
      artistRole: `${mcRole} · Hồ sơ của bạn`,
      ...(storyDetected.partnerName ? { partnerName: storyDetected.partnerName } : {}),
      status: storyDetected.status,
      statusLabel: storyDetected.statusLabel,
      headline: storyDetected.partnerName
        ? `${mcName} & ${storyDetected.partnerName}: ${storyDetected.statusLabel}`
        : `${mcName}: ${storyDetected.statusLabel} (đồng bộ từ mạch truyện)`,
      detail: storyDetected.snippet,
      sourceOrigin: 'story',
      storyDayKey: dayKey,
      storyDateLabel: clockStamp?.dateLabel,
      storyClockMinutes: clockStamp?.clockMinutes,
      updatedAt: now,
      isBreakingToday: true,
      isMcRecord: true,
      marketRegion: 'Hồ sơ của bạn',
      ...(existingMc?.comments?.length ? { comments: existingMc.comments } : {}),
    };
  }

  return {
    id: 'celeb_mc_self',
    artistName: mcName,
    artistHandle: mcHandle,
    artistRole: `${mcRole} · Hồ sơ của bạn`,
    status: existingMc?.status && existingMc.sourceOrigin === 'story' ? existingMc.status : 'single_private',
    statusLabel:
      existingMc?.statusLabel && existingMc.sourceOrigin === 'story'
        ? existingMc.statusLabel
        : 'Độc thân / Giữ kín đời tư',
    headline:
      existingMc?.headline && existingMc.sourceOrigin === 'story'
        ? existingMc.headline
        : `${mcName} hiện đang giữ trạng thái độc thân kín tiếng, tập trung phát triển sự nghiệp`,
    detail:
      existingMc?.detail && existingMc.sourceOrigin === 'story'
        ? existingMc.detail
        : `Chưa có sự kiện hẹn hò hoặc tin đồn tình cảm xác thực nào của ${mcName} trên truyền thông. Bạn có thể tự cập nhật trạng thái hoặc chủ động tung tin đồn nếu muốn khuấy đảo MXH.`,
    sourceOrigin: existingMc?.sourceOrigin === 'story' ? 'story' : 'showbiz_roster',
    storyDayKey: existingMc?.storyDayKey || dayKey,
    storyDateLabel: existingMc?.storyDateLabel || clockStamp?.dateLabel,
    storyClockMinutes: existingMc?.storyClockMinutes || clockStamp?.clockMinutes,
    updatedAt: existingMc?.updatedAt || now,
    isBreakingToday: false,
    isMcRecord: true,
    marketRegion: 'Hồ sơ của bạn',
    ...(existingMc?.comments?.length ? { comments: existingMc.comments } : {}),
  };
}

/**
 * Tạo tin đồn / bóc phốt / cập nhật đời tư thủ công do người chơi chủ động đăng trên mục Đời tư & Hẹn hò Sao.
 * Hỗ trợ đủ 4 phân loại drama:
 * - dating_hint: Tin đồn hẹn hò / Lộ hint
 * - affair_cheating: Nghi vấn ngoại tình / Người thứ ba (giữ nguyên bạn đời/người yêu hiện tại nếu sao đã có đôi + gắn nhãn cảnh báo Scandal / Ngoại tình)
 * - breakup_rift: Rạn nứt / Chia tay bí mật (giữ nguyên đối phương hiện tại + gắn nhãn Nghi vấn rạn nứt)
 * - other_scandal: Scandal / Đời tư khác (giữ nguyên trạng thái nền + gắn nhãn Scandal đời tư)
 */
export function createManualCelebrityRumorRecord(
  state: ArkState,
  phone: ShowbizPhoneState,
  input: {
    artistName: string;
    partnerName?: string;
    status: ShowbizCelebrityRelationshipStatus;
    dramaType?: ShowbizCelebrityDramaType;
    headline?: string;
    detail: string;
    isMcTarget?: boolean;
  },
): {
  nextPhone: ShowbizPhoneState;
  record: ShowbizCelebrityRelationshipRecord;
} {
  const now = Date.now();
  const clockStamp = getStoryClockStamp(state.memory?.storyClock);
  const mc = getShowbizMcProfile(state);
  const activeSocial = getActiveSocialIdentity(state);
  const dramaType: ShowbizCelebrityDramaType =
    input.dramaType || 'dating_hint';
  const isScandalDrama = dramaType !== 'dating_hint';

  const rawArtistInput = input.isMcTarget
    ? mc.officialName || mc.name
    : input.artistName.trim().slice(0, 72);
  const canonicalResolved = input.isMcTarget
    ? { entityKey: 'celeb_mc_self', artistName: rawArtistInput, catalogMatch: undefined }
    : resolveCanonicalCelebrityIdentity(rawArtistInput);
  const cleanArtist = canonicalResolved.artistName;
  const targetEntityKey = canonicalResolved.entityKey;
  const cleanPartnerInput = String(input.partnerName || '').trim().slice(0, 72);
  const cleanDetail = input.detail.trim().slice(0, 340);

  const existingList = phone.celebrityRelationships || [];
  const existingMatches = existingList.filter((r) =>
    input.isMcTarget
      ? r.isMcRecord || r.id === 'celeb_mc_self'
      : Boolean(targetEntityKey) &&
        normalizeCelebrityEntityKey(r.artistName) === targetEntityKey,
  );
  const existingMatch = existingMatches.reduce<ShowbizCelebrityRelationshipRecord | undefined>(
    (acc, cur) =>
      acc ? mergeDuplicateCelebrityRecords(acc, cur, clockStamp?.dayKey || 'day_init') : cur,
    undefined,
  );
  const hasExistingOfficialCouple = Boolean(
    existingMatch &&
      (existingMatch.status === 'public_dating' ||
        existingMatch.status === 'married_engaged'),
  );

  const scandalBadgeLabel =
    dramaType === 'affair_cheating'
      ? 'Scandal / Ngoại tình'
      : dramaType === 'breakup_rift'
        ? 'Nghi vấn rạn nứt'
        : dramaType === 'other_scandal'
          ? 'Scandal đời tư'
          : undefined;

  // Nếu sao đang công khai hẹn hò / đã kết hôn và dính drama ngoại tình / rạn nứt / scandal khác -> GIỮ NGUYÊN đối phương nền & trạng thái nền, chỉ đính kèm nhãn cảnh báo Scandal!
  const effectiveStatus: ShowbizCelebrityRelationshipStatus =
    isScandalDrama && hasExistingOfficialCouple && existingMatch
      ? existingMatch.status
      : isScandalDrama
        ? existingMatch?.status || 'rumored_dating'
        : input.status;
  const meta = getCelebrityRelationshipStatusMeta(effectiveStatus);

  const preservedPartnerName =
    isScandalDrama && hasExistingOfficialCouple
      ? existingMatch?.partnerName
      : !isScandalDrama
        ? cleanPartnerInput || undefined
        : dramaType === 'breakup_rift'
          ? cleanPartnerInput || existingMatch?.partnerName
          : existingMatch?.partnerName;
  const preservedPartnerRole =
    isScandalDrama && hasExistingOfficialCouple
      ? existingMatch?.partnerRole
      : undefined;
  const thirdPartyName =
    dramaType === 'affair_cheating'
      ? cleanPartnerInput || undefined
      : dramaType === 'other_scandal' && cleanPartnerInput && cleanPartnerInput !== preservedPartnerName
        ? cleanPartnerInput
        : undefined;

  const defaultHeadline =
    dramaType === 'affair_cheating'
      ? `${cleanArtist} bị tố ngoại tình${thirdPartyName ? ` với ${thirdPartyName}` : ''}${preservedPartnerName ? ` sau lưng ${preservedPartnerName}` : ''}`
      : dramaType === 'breakup_rift'
        ? `${cleanArtist}${preservedPartnerName ? ` & ${preservedPartnerName}` : ''}: Nghi vấn rạn nứt / chia tay bí mật`
        : dramaType === 'other_scandal'
          ? `${cleanArtist} vướng lùm xùm scandal đời tư gây bão MXH`
          : cleanPartnerInput
            ? `${cleanArtist} & ${cleanPartnerInput}: ${meta.shortLabel}`
            : `${cleanArtist}: ${meta.shortLabel}`;

  const cleanHeadline =
    String(input.headline || '').trim().slice(0, 160) || defaultHeadline;

  const recordId = input.isMcTarget
    ? 'celeb_mc_self'
    : canonicalResolved.catalogMatch
      ? `celeb_seed_${targetEntityKey}`
      : `celeb_manual_${targetEntityKey || now}_${now.toString(36).slice(-4)}`;

  const record: ShowbizCelebrityRelationshipRecord = {
    id: canonicalResolved.catalogMatch ? `celeb_seed_${targetEntityKey}` : existingMatch?.id || recordId,
    artistName: cleanArtist,
    artistHandle: input.isMcTarget
      ? mc.officialHandle || mc.handle
      : canonicalResolved.catalogMatch?.artistHandle ||
        existingMatch?.artistHandle ||
        `@${(targetEntityKey || normalizeMatchKey(cleanArtist)).replace(/\s+/g, '') || 'showbiz'}`,
    artistRole: input.isMcTarget
      ? `${mc.role || 'Nghệ sĩ'} · Hồ sơ của bạn`
      : canonicalResolved.catalogMatch?.artistRole ||
        existingMatch?.artistRole ||
        'Nhân vật Showbiz',
    ...(preservedPartnerName ? { partnerName: preservedPartnerName } : {}),
    ...(preservedPartnerRole ? { partnerRole: preservedPartnerRole } : {}),
    status: effectiveStatus,
    statusLabel:
      isScandalDrama && hasExistingOfficialCouple && existingMatch
        ? existingMatch.statusLabel
        : scandalBadgeLabel || meta.fullLabel,
    headline: cleanHeadline,
    detail: cleanDetail,
    sourceOrigin: 'manual',
    storyDayKey: clockStamp?.dayKey || 'day_init',
    storyDateLabel: clockStamp?.dateLabel,
    storyClockMinutes: clockStamp?.clockMinutes,
    updatedAt: now,
    isBreakingToday: true,
    isManualRumor: isScandalDrama || input.status === 'rumored_dating' ? true : undefined,
    dramaType,
    ...(scandalBadgeLabel ? { scandalBadgeLabel } : {}),
    ...(thirdPartyName ? { scandalThirdPartyName: thirdPartyName } : {}),
    ...(isScandalDrama
      ? { scandalHeadline: cleanHeadline, scandalDetail: cleanDetail }
      : {}),
    ...(activeSocial.isClone
      ? {
          createdByClone: true,
          createdByCloneName: activeSocial.displayName,
          createdByCloneHandle: activeSocial.handle,
          ...(activeSocial.avatarData
            ? { createdByCloneAvatarData: activeSocial.avatarData }
            : {}),
        }
      : {}),
    ...(input.isMcTarget
      ? { isMcRecord: true, marketRegion: 'Hồ sơ của bạn' }
      : canonicalResolved.catalogMatch?.marketRegion || existingMatch?.marketRegion
        ? {
            marketRegion:
              canonicalResolved.catalogMatch?.marketRegion ||
              existingMatch?.marketRegion,
          }
        : {}),
    // Reset bình luận cũ nếu đang bùng nổ drama mới để không dính câu "đẩy thuyền" cũ
    ...(isScandalDrama
      ? {}
      : existingMatch?.comments?.length
        ? { comments: existingMatch.comments }
        : {}),
  };

  const filtered = existingList.filter((r) =>
    input.isMcTarget
      ? !r.isMcRecord && r.id !== 'celeb_mc_self'
      : normalizeCelebrityEntityKey(r.artistName) !== targetEntityKey,
  );

  const ev: ShowbizPhoneToStoryEvent = {
    id: `p2s_celeb_manual_${now}`,
    kind: 'social',
    summary: activeSocial.isClone
      ? `Tài khoản ẩn danh ${activeSocial.displayName} (${activeSocial.handle}) vừa tung tin ${scandalBadgeLabel || record.statusLabel} về ${record.artistName}: ${record.headline}`
      : `Bản tin Đời tư & Hẹn hò Sao: ${record.artistName}${record.partnerName ? ` & ${record.partnerName}` : ''} (${scandalBadgeLabel || record.statusLabel}) — ${record.headline}`,
    ...(clockStamp
      ? {
          storyDateLabel: clockStamp.dateLabel,
          storyClockMinutes: clockStamp.clockMinutes,
        }
      : {}),
    createdAt: now,
  };

  return {
    record,
    nextPhone: {
      ...phone,
      celebrityRelationships: [record, ...filtered].slice(0, 220),
      recentPhoneToStoryEvents: [ev, ...(phone.recentPhoneToStoryEvents || [])].slice(0, 18),
      stateRevision: (phone.stateRevision || 0) + 1,
    },
  };
}

/**
 * Đồng bộ & cập nhật bảng tình trạng đời tư (hẹn hò, tin đồn, kết hôn, độc thân)
 * của 115+ nghệ sĩ/người nổi tiếng toàn cầu + hồ sơ chính chủ của Main (Wavy).
 * KHÓA CHỐNG BỊA ĐẶT 100%:
 * - Tuyệt đối KHÔNG tự sinh ngẫu nhiên tin đồn hẹn hò từ BXH Billboard hay danh bạ.
 * - Tự động dọn sạch các thẻ Tin đồn ảo cũ (từ chart_ecosystem/showbiz_roster) trong save cũ.
 * - Thẻ ở tab "Tin đồn" chỉ xuất hiện khi có diễn biến tin đồn THẬT trong mạch truyện hoặc người chơi chủ động tạo.
 */
export function syncCelebrityRelationshipsWithWorld(
  state: ArkState,
  phone: ShowbizPhoneState,
  options?: {
    forceNewUpdate?: boolean;
    publishGossipPost?: boolean;
  },
): {
  nextPhone: ShowbizPhoneState;
  addedOrUpdatedCount: number;
  publishedPost?: ShowbizPhonePost;
  summary: string;
} {
  const now = Date.now();
  const region = resolveShowbizRegion(state, phone);
  const clockStamp = getStoryClockStamp(state.memory?.storyClock);
  const currentDayKey = clockStamp?.dayKey || 'day_init';

  const mc = getShowbizMcProfile(state);
  const mcKeySet = new Set(
    [mc.officialName || mc.name, mc.realName, state.player?.name]
      .filter(Boolean)
      .map((s) => normalizeCelebrityEntityKey(s)),
  );

  // 1. Giữ lại dữ liệu hợp lệ, tách riêng thẻ MC, GỘP TRÙNG theo khóa chuẩn (bỏ viết hoa toàn bộ như ROSÉ/JENNIE & bỏ dấu nhóm) và DỌN SẠCH tin đồn bịa
  let existingMcRecord: ShowbizCelebrityRelationshipRecord | undefined;
  const existingMap = new Map<string, ShowbizCelebrityRelationshipRecord>();
  const purgedLinkedPostIds = new Set<string>();

  for (const rec of phone.celebrityRelationships || []) {
    if (rec.isMcRecord || rec.id === 'celeb_mc_self') {
      existingMcRecord = rec;
      continue;
    }
    if (isInvalidCelebrityRelationshipName(rec.artistName, rec.artistRole)) {
      if (rec.linkedPostId) purgedLinkedPostIds.add(rec.linkedPostId);
      continue;
    }
    const { entityKey, artistName: canonicalName, catalogMatch } =
      resolveCanonicalCelebrityIdentity(rec.artistName);
    if (!entityKey) continue;
    if (mcKeySet.has(entityKey)) {
      if (!existingMcRecord) existingMcRecord = { ...rec, isMcRecord: true };
      continue;
    }
    const isManualEntry = Boolean(rec.sourceOrigin === 'manual' || rec.isManualRumor);
    // KHÓA CHỐNG BỊA ĐẶT: xóa sạch các tin đồn hẹn hò tự sinh từ chart/roster cũ HOẶC tin đồn story cũ thiếu bằng chứng hẹn hò thân mật thực sự
    const isFabricatedOldRumor =
      rec.status === 'rumored_dating' &&
      !isManualEntry &&
      (rec.sourceOrigin !== 'story' ||
        !isStrictAutoCelebrityDatingRumorText(`${rec.headline || ''} ${rec.detail || ''}`));
    if (isFabricatedOldRumor) {
      if (rec.linkedPostId) purgedLinkedPostIds.add(rec.linkedPostId);
      continue;
    }
    const normalizedRec: ShowbizCelebrityRelationshipRecord = {
      ...rec,
      id: catalogMatch ? `celeb_seed_${entityKey}` : rec.id,
      artistName: canonicalName,
      artistHandle: catalogMatch?.artistHandle || rec.artistHandle,
      artistRole:
        catalogMatch?.artistRole &&
        (!rec.artistRole || rec.artistRole === 'Nghệ sĩ trong cốt truyện')
          ? catalogMatch.artistRole
          : rec.artistRole,
      marketRegion: catalogMatch?.marketRegion || rec.marketRegion,
      isBreakingToday:
        rec.storyDayKey === currentDayKey &&
        (rec.sourceOrigin === 'story' || rec.sourceOrigin === 'manual'),
    };
    const already = existingMap.get(entityKey);
    existingMap.set(
      entityKey,
      already
        ? mergeDuplicateCelebrityRecords(already, normalizedRec, currentDayKey)
        : normalizedRec,
    );
  }

  const seenSet = new Set<string>(phone.seenCelebrityGossipKeys || []);
  let addedOrUpdatedCount = 0;
  let featuredForPost: ShowbizCelebrityRelationshipRecord | null = null;

  // 2. Cập nhật các sự kiện tình cảm xác thực từ mạch truyện chính (nếu có)
  const storyUpdates = detectStoryCelebrityRelationshipUpdates(
    state,
    phone,
    clockStamp,
  );
  for (const su of storyUpdates) {
    const { entityKey, artistName: canonicalName, catalogMatch } =
      resolveCanonicalCelebrityIdentity(su.artistName);
    if (!entityKey) continue;
    const gossipKey = makeRelationshipGossipKey(
      canonicalName,
      su.status,
      currentDayKey,
    );
    const prev = existingMap.get(entityKey);
    // Không ghi đè nếu người chơi đã tự chỉnh thủ công thẻ này
    if (prev && (prev.sourceOrigin === 'manual' || prev.isManualRumor)) {
      continue;
    }
    if (
      !prev ||
      prev.status !== su.status ||
      prev.detail !== su.detail ||
      !seenSet.has(gossipKey)
    ) {
      const mergedRecord: ShowbizCelebrityRelationshipRecord = prev
        ? {
            ...su,
            id: catalogMatch ? `celeb_seed_${entityKey}` : prev.id || su.id,
            artistName: canonicalName,
            artistHandle:
              catalogMatch?.artistHandle || prev.artistHandle || su.artistHandle,
            artistRole:
              catalogMatch?.artistRole || prev.artistRole || su.artistRole,
            marketRegion: catalogMatch?.marketRegion || prev.marketRegion,
            ...(prev.comments && prev.comments.length > 0
              ? { comments: prev.comments }
              : {}),
          }
        : {
            ...su,
            artistName: canonicalName,
            artistHandle: catalogMatch?.artistHandle || su.artistHandle,
            artistRole: catalogMatch?.artistRole || su.artistRole,
            ...(catalogMatch?.marketRegion
              ? { marketRegion: catalogMatch.marketRegion }
              : {}),
          };
      existingMap.set(entityKey, mergedRecord);
      seenSet.add(gossipKey);
      addedOrUpdatedCount += 1;
      if (!featuredForPost) featuredForPost = mergedRecord;
    }
  }

  // 3. Nạp đầy đủ 115+ nghệ sĩ/ngôi sao toàn cầu (chỉ dùng trạng thái nền thực tế, 0 tin đồn bịa)
  const prioritizedCatalog = [
    ...GLOBAL_CELEBRITY_RELATIONSHIP_CATALOG.filter((s) =>
      doesCatalogRegionMatchShowbizRegion(s.marketRegion, region),
    ),
    ...GLOBAL_CELEBRITY_RELATIONSHIP_CATALOG.filter(
      (s) => !doesCatalogRegionMatchShowbizRegion(s.marketRegion, region),
    ),
  ];

  for (const tpl of prioritizedCatalog) {
    const key = normalizeCelebrityEntityKey(tpl.artistName);
    if (!key || mcKeySet.has(key)) continue;
    const prev = existingMap.get(key);
    if (prev) {
      // Đảm bảo tên hiển thị, handle và marketRegion luôn đồng nhất theo chuẩn danh mục gốc
      if (
        prev.artistName !== tpl.artistName ||
        !prev.marketRegion ||
        !prev.artistHandle
      ) {
        existingMap.set(key, {
          ...prev,
          id: `celeb_seed_${key}`,
          artistName: tpl.artistName,
          artistHandle: prev.artistHandle || tpl.artistHandle,
          marketRegion: prev.marketRegion || tpl.marketRegion,
        });
      }
      continue;
    }
    const statusMeta = getCelebrityRelationshipStatusMeta(tpl.status);
    const rec: ShowbizCelebrityRelationshipRecord = {
      id: `celeb_seed_${key}`,
      artistName: tpl.artistName,
      artistHandle: tpl.artistHandle,
      artistRole: tpl.artistRole,
      ...(tpl.partnerName ? { partnerName: tpl.partnerName } : {}),
      ...(tpl.partnerRole ? { partnerRole: tpl.partnerRole } : {}),
      status: tpl.status,
      statusLabel: statusMeta.fullLabel,
      headline: tpl.headline,
      detail: tpl.detail,
      sourceOrigin: 'showbiz_roster',
      storyDayKey: currentDayKey,
      storyDateLabel: clockStamp?.dateLabel,
      storyClockMinutes: clockStamp?.clockMinutes,
      updatedAt: now - 1000,
      isBreakingToday: false,
      marketRegion: tpl.marketRegion,
    };
    existingMap.set(key, rec);
    addedOrUpdatedCount += 1;
  }

  // 4. Luôn đồng bộ thẻ Đời tư & Hẹn hò của CHÍNH MAIN (Wavy)
  const mcRecord = buildMcCelebrityRelationshipRecord(
    state,
    phone,
    existingMcRecord,
    clockStamp,
  );

  // Sắp xếp: Thẻ Main lên đầu nhóm của mình -> sự kiện từ truyện / người chơi tự tung tin -> còn lại
  const otherRecords = Array.from(existingMap.values()).sort((a, b) => {
    const breakDiff = (b.isBreakingToday ? 1 : 0) - (a.isBreakingToday ? 1 : 0);
    if (breakDiff !== 0) return breakDiff;
    const priorityScore = (r: ShowbizCelebrityRelationshipRecord) =>
      r.sourceOrigin === 'manual' ? 3 : r.sourceOrigin === 'story' ? 2 : 1;
    const pDiff = priorityScore(b) - priorityScore(a);
    if (pDiff !== 0) return pDiff;
    const regDiff =
      (doesCatalogRegionMatchShowbizRegion(b.marketRegion || '', region) ? 1 : 0) -
      (doesCatalogRegionMatchShowbizRegion(a.marketRegion || '', region) ? 1 : 0);
    if (regDiff !== 0) return regDiff;
    return b.updatedAt - a.updatedAt;
  });

  const sortedRecords = [mcRecord, ...otherRecords].slice(0, 220);

  let publishedPost: ShowbizPhonePost | undefined;
  let nextPosts = (phone.posts || []).filter((p) => {
    if (purgedLinkedPostIds.has(p.id)) return false;
    // Dọn bài gossip tự động cũ về nhóm nhạc hoặc mảnh chữ gãy vụn (trừ bài do Main/Clone tự đăng)
    if (!p.isMc && p.id.startsWith('sb_celeb_rel_')) {
      const m = String(p.content || '').match(/\]\s*([^:\n]{2,42})\s*:/);
      if (m && m[1] && isInvalidCelebrityRelationshipName(m[1].trim())) {
        return false;
      }
    }
    return true;
  });
  let nextEvents = phone.recentPhoneToStoryEvents || [];

  const shouldPublish =
    Boolean(options?.publishGossipPost) &&
    Boolean(featuredForPost) &&
    featuredForPost?.sourceOrigin === 'story' &&
    !featuredForPost?.linkedPostId;

  if (shouldPublish && featuredForPost) {
    publishedPost = createCelebrityGossipPostForRecord(
      state,
      featuredForPost,
      clockStamp,
    );
    featuredForPost.linkedPostId = publishedPost.id;
    nextPosts = [publishedPost, ...nextPosts].slice(0, 90);
    const ev: ShowbizPhoneToStoryEvent = {
      id: `p2s_celeb_${now}_${Math.random().toString(36).slice(2, 5)}`,
      kind: 'social',
      summary: `MXH bàn tán tin đời tư sao: ${featuredForPost.artistName} (${featuredForPost.statusLabel}) — ${featuredForPost.headline}`,
      ...(clockStamp
        ? {
            storyDateLabel: clockStamp.dateLabel,
            storyClockMinutes: clockStamp.clockMinutes,
          }
        : {}),
      createdAt: now,
    };
    nextEvents = [ev, ...nextEvents].slice(0, 18);
  }

  const nextPhone: ShowbizPhoneState = {
    ...phone,
    posts: nextPosts,
    celebrityRelationships: sortedRecords,
    lastCelebrityRelationshipDayKey: currentDayKey,
    seenCelebrityGossipKeys: Array.from(seenSet).slice(-120),
    recentPhoneToStoryEvents: nextEvents,
    stateRevision: (phone.stateRevision || 0) + 1,
  };

  const summary = featuredForPost
    ? `Cập nhật từ mạch truyện (${clockStamp?.dateLabel || 'hôm nay'}): ${featuredForPost.artistName} — ${featuredForPost.statusLabel}.`
    : `Đã đồng bộ ${sortedRecords.length} hồ sơ sao toàn cầu & hồ sơ của ${mcRecord.artistName} (đã khóa chống tự bịa tin đồn).`;

  return {
    nextPhone,
    addedOrUpdatedCount,
    publishedPost,
    summary,
  };
}

export function publishCelebrityRelationshipPost(
  state: ArkState,
  phone: ShowbizPhoneState,
  recordId: string,
): {
  ok: true;
  nextPhone: ShowbizPhoneState;
  post: ShowbizPhonePost;
} | { ok: false; error: string } {
  const list = phone.celebrityRelationships || [];
  const target = list.find((r) => r.id === recordId);
  if (!target) {
    return { ok: false, error: 'Không tìm thấy hồ sơ nghệ sĩ để đăng bài.' };
  }
  const clockStamp = getStoryClockStamp(state.memory?.storyClock);
  const currentDayKey = clockStamp?.dayKey || 'day_init';
  if (target.linkedPostId && target.storyDayKey === currentDayKey) {
    const already = (phone.posts || []).find((p) => p.id === target.linkedPostId);
    if (already) {
      return {
        ok: false,
        error: `Tin về ${target.artistName} đã có trên bảng tin MXH trong ngày hôm nay rồi (tránh lặp tin cũ).`,
      };
    }
  }

  const post = createCelebrityGossipPostForRecord(state, target, clockStamp, {
    publishAsActiveSocialIdentity: true,
  });
  const now = Date.now();
  const activeSocial = getActiveSocialIdentity(state);
  const ev: ShowbizPhoneToStoryEvent = {
    id: `p2s_celeb_pub_${now}`,
    kind: 'social',
    summary: activeSocial.isClone
      ? `Tài khoản ẩn danh ${activeSocial.displayName} (${activeSocial.handle}) vừa đăng bài MXH về ${target.artistName} (${target.scandalBadgeLabel || target.statusLabel}): ${target.scandalHeadline || target.headline}`
      : `Bản tin MXH vừa đăng về ${target.artistName} (${target.scandalBadgeLabel || target.statusLabel}): ${target.scandalHeadline || target.headline}`,
    ...(clockStamp
      ? {
          storyDateLabel: clockStamp.dateLabel,
          storyClockMinutes: clockStamp.clockMinutes,
        }
      : {}),
    createdAt: now,
  };

  const nextPhone: ShowbizPhoneState = {
    ...phone,
    posts: [post, ...(phone.posts || [])].slice(0, 90),
    celebrityRelationships: list.map((r) =>
      r.id === recordId
        ? {
            ...r,
            linkedPostId: post.id,
            storyDayKey: currentDayKey,
            storyDateLabel: clockStamp?.dateLabel || r.storyDateLabel,
            isBreakingToday: true,
            updatedAt: now,
          }
        : r,
    ),
    recentPhoneToStoryEvents: [
      ev,
      ...(phone.recentPhoneToStoryEvents || []),
    ].slice(0, 18),
    stateRevision: (phone.stateRevision || 0) + 1,
  };

  return { ok: true, nextPhone, post };
}

export function findArtistRelationshipRecord(
  phone: ShowbizPhoneState | undefined,
  artistName: string,
): ShowbizCelebrityRelationshipRecord | undefined {
  const key = normalizeCelebrityEntityKey(artistName);
  if (!key || !phone?.celebrityRelationships?.length) return undefined;
  return phone.celebrityRelationships.find((r) => {
    const rk = normalizeCelebrityEntityKey(r.artistName);
    if (rk === key) return true;
    const primaryArtist = normalizeCelebrityEntityKey(
      artistName.split(/\s*(?:&|feat\.?|ft\.?|x|,)\s*/i)[0],
    );
    return Boolean(primaryArtist && rk === primaryArtist);
  });
}

export function buildCelebrityRelationshipStoryPrompt(
  record: ShowbizCelebrityRelationshipRecord,
  mcName: string,
  options?: {
    currentPhoneClockLabel?: string;
    liveComments?: ShowbizMusicComment[];
  },
): string {
  const partnerPart = record.partnerName
    ? ` (đối phương hiện tại: ${record.partnerName}${record.partnerRole ? ` — ${record.partnerRole}` : ''})`
    : '';
  const scandalPart = record.scandalBadgeLabel
    ? ` · CẢNH BÁO DRAMA: [${record.scandalBadgeLabel}]${record.scandalThirdPartyName ? ` (liên đới: ${record.scandalThirdPartyName})` : ''}`
    : '';
  const liveTime = (options?.currentPhoneClockLabel || record.storyDateLabel || '').trim();
  const timePart = liveTime ? ` · ${liveTime}` : '';
  const allComments =
    Array.isArray(options?.liveComments) && options.liveComments.length > 0
      ? options.liveComments
      : Array.isArray(record.comments)
        ? record.comments
        : [];
  const mcOfficialComments = allComments.filter((c) => c.isMc && !c.isCloneAccount);
  const cloneComments = allComments.filter((c) => c.isCloneAccount);
  const otherComments = allComments.filter((c) => !c.isMc && !c.isCloneAccount);

  const mcCommentsBlock = mcOfficialComments
    .map((c) => {
      const nested = (c.replies || [])
        .map(
          (r) =>
            `    ↳ ${r.authorName}${r.isArtistOwner ? ' [CHỦ KÊNH/NGHỆ SĨ]' : r.isMc ? ' [MAIN]' : ''}: "${r.text}"`,
        )
        .join('\n');
      return `  - ${c.authorName}${c.authorHandle ? ` (${c.authorHandle})` : ''} [BÌNH LUẬN CHÍNH CHỦ CỦA MAIN · ${c.likes || 0} thích]: "${c.text}"${nested ? `\n${nested}` : ''}`;
    })
    .join('\n');

  const cloneCommentsBlock = cloneComments
    .map((c) => {
      const nested = (c.replies || [])
        .map(
          (r) =>
            `    ↳ ${r.authorName}${r.isArtistOwner ? ' [CHỦ KÊNH/NGHỆ SĨ]' : ''}: "${r.text}"`,
        )
        .join('\n');
      return `  - ${c.authorName}${c.authorHandle ? ` (${c.authorHandle})` : ''} [TÀI KHOẢN ẨN DANH / NICK CLONE — CĐM & NHÂN VẬT KHÔNG BIẾT LÀ MAIN · ${c.likes || 0} thích]: "${c.text}"${nested ? `\n${nested}` : ''}`;
    })
    .join('\n');

  const otherCommentsBlock = otherComments
    .slice(0, 10)
    .map((c) => {
      const tag = c.badgeLabel ? ` [${c.badgeLabel}]` : '';
      const nested = (c.replies || [])
        .slice(0, 4)
        .map(
          (r) =>
            `    ↳ ${r.authorName}${r.isArtistOwner ? ' [CHỦ KÊNH/NGHỆ SĨ]' : r.isMc ? ' [MAIN]' : ''}: "${r.text}"`,
        )
        .join('\n');
      return `  - ${c.authorName}${tag} (${c.likes || 0} thích): "${c.text}"${nested ? `\n${nested}` : ''}`;
    })
    .join('\n');

  const cloneSourceNote = record.createdByClone
    ? `- NGUỒN TUNG TIN (KHÓA BẢO MẬT NICK CLONE): Bài bóc phốt / tin đồn này do tài khoản cư dân mạng ẩn danh ${record.createdByCloneName || 'Ẩn danh'} (${record.createdByCloneHandle || '@anon'}) tung lên mạng. Cộng đồng mạng và mọi nhân vật trong truyện CHỈ xem đây là tài khoản ẩn danh trên mạng, TUYỆT ĐỐI KHÔNG nhận ra người đứng sau là ${mcName}!`
    : '';

  return [
    `[Tin Đời tư Sao trên MXH Showbiz${timePart}]`,
    `${mcName} lướt MXH thấy cộng đồng mạng đang bàn tán về ${record.artistName} — Trạng thái: ${record.statusLabel}${partnerPart}${scandalPart}.`,
    `- Tiêu đề gốc: ${record.scandalHeadline || record.headline}`,
    `- Diễn biến gốc: ${record.scandalDetail || record.detail}`,
    cloneSourceNote,
    mcCommentsBlock
      ? `- NGUYÊN VĂN BÌNH LUẬN CHÍNH CHỦ CỦA ${mcName.toUpperCase()} BÊN DƯỚI TIN NÀY (BẮT BUỘC GIỮ NGUYÊN 100%, TUYỆT ĐỐI CẤM TỰ BỊA CÂU KHÁC):\n${mcCommentsBlock}`
      : '',
    cloneCommentsBlock
      ? `- NGUYÊN VĂN BÌNH LUẬN TỪ TÀI KHOẢN ẨN DANH / NICK CLONE (CĐM & NHÂN VẬT TRONG TRUYỆN KHÔNG ĐƯỢC NHẬN RA LÀ ${mcName.toUpperCase()}):\n${cloneCommentsBlock}`
      : '',
    otherCommentsBlock
      ? `- TOÀN BỘ PHẢN HỒI CỦA NGHỆ SĨ/CHỦ KÊNH & CỘNG ĐỒNG BÊN DƯỚI:\n${otherCommentsBlock}`
      : '',
    record.createdByClone || (cloneComments.length > 0 && mcOfficialComments.length === 0)
      ? `KHÓA BẢO MẬT NICK CLONE: Tin đồn/bình luận trên đến từ tài khoản cư dân mạng ẩn danh trên mạng. Toàn bộ CĐM và các nhân vật trong truyện TUYỆT ĐỐI KHÔNG ĐƯỢC nhận ra hay nghi ngờ đó là ${mcName}! Hãy đưa tin tức và chuỗi phản hồi bên trên vào mạch truyện khớp 100% nguyên văn.`
      : mcOfficialComments.length > 0
        ? `Hãy đưa tin tức showbiz này cùng ĐÚNG NGUYÊN VĂN bình luận thật của ${mcName} và toàn bộ chuỗi phản hồi bên trên vào mạch truyện chính khớp 100%, TUYỆT ĐỐI CẤM tự bịa nội dung bình luận khác.`
        : `Hãy đưa tin tức showbiz bên ngoài này vào câu chuyện một cách tự nhiên (cuộc trò chuyện lướt qua, không khí giới giải trí hoặc phản ứng phù hợp bối cảnh hiện tại).`,
  ]
    .filter(Boolean)
    .join('\n');
}

