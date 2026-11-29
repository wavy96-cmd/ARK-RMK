import type {
  ArkState,
  CompanionProfile,
  ShowbizMusicRelease,
  ShowbizPhoneContact,
  ShowbizPhoneState,
  ShowbizRegionId,
  ShowbizYoutubeMcCommentActivity,
} from '../types/ark';
import { normalizeCharacterKey } from './characterUtils';
import { formatCompactCountDot } from './currencyFormat';
import {
  buildRegionYoutubeTop100Seeds,
  ensureReleasePerTrackStats,
  evaluateSubMilestoneStatus,
  getMusicReleaseProjectLabel,
  getShowbizRegionMeta,
  isForeignCreatorForRegion,
  isMultiTrackProjectRelease,
  resolveShowbizRegion,
} from './showbizRegionEngine';
import { resolveShowbizContactFamiliarityAndProximity } from './showbizPhone';
import {
  COMPANY_INDUSTRY_LABELS,
  computeVentureFinancialSnapshot,
  FASHION_EDITION_TIER_LABELS,
  formatVisualImageMetaSummary,
  formatUsd,
  SHOWBIZ_FASHION_LINE_LABELS,
} from './showbizEconomy';
import { computeActiveBeefFameMultiplier } from './showbizBeefEngine';
import { resolveMusicGenreProfile } from './showbizMusicGenres';
import {
  WARDROBE_SLOT_LABELS,
  WARDROBE_SLOT_ORDER,
} from './showbizWardrobeShop';
import { getStoryBoundCompanionFromState } from './storage';
import {
  formatPhoneElapsedDurationVi,
  formatStoryClock,
  normalizeStoryClock,
} from './storyClock';
import {
  CELEBRITY_FOLLOWER_PLATFORM_LABELS,
  findMatchingCelebrityFollower,
  getVerifiedCelebrityFollowersForStory,
} from './showbizCelebrityFollowers';

export interface ShowbizPovMainSwitchInput {
  isSwitched: boolean;
  activeMainName: string;
  formerMainNames: string[];
}

interface ResolvedPovTarget {
  key: string;
  name: string;
  handle?: string;
  role?: string;
  contact?: ShowbizPhoneContact;
  youtubeRank?: number | null;
  youtubeSubs?: number;
  spotifyRank?: number | null;
  followers?: number;
  sourcePriority: number;
  explicitlyMentionedInTurn: boolean;
  isSwitchedPovTarget: boolean;
}

const POV_SWITCH_CUE_RE =
  /(?:cắt\s*cảnh|chuyển\s*cảnh|chuyển\s*góc\s*nhìn|đổi\s*góc\s*nhìn|góc\s*nhìn\s*của|góc\s*nhìn\s*(?:phía|bên)|ở\s*phía\s*(?:bên)?|phía\s*bên|bên\s*phía|trong\s*lúc\s*đó|cùng\s*lúc\s*đó|đầu\s*dây\s*bên\s*kia|xem\s*phản\s*ứng\s*của|tại\s*(?:phòng\s*thu|nhà|hậu\s*trường|studio|biệt\s*thự|khách\s*sạn)\s*của|\bpov\b|scene\s*cut|cut\s*to|meanwhile|switch\s*(?:pov|to))/i;

const ANCIENT_WORLD_CUE_RE =
  /(?:tu\s*tiên|tiên\s*hiệp|huyền\s*huyễn|kiếm\s*hiệp|võ\s*lâm|giang\s*hồ|tông\s*môn|linh\s*khí|tu\s*luyện|cảnh\s*giới|trúc\s*cơ|kim\s*đan|nguyên\s*anh|hoàng\s*triều|cổ\s*đại|triều\s*đình)/i;

const MODERN_SHOWBIZ_CUE_RE =
  /(?:showbiz|idol|ca\s*sĩ|rapper|producer|nghệ\s*sĩ|streamer|youtuber|spotify|billboard|youtube|instagram|insta|album|single|mv\b|phòng\s*thu|studio|concert|tour|hollywood|los\s*angeles|bờ\s*tây|k-?pop|v-?pop|us-?uk|hiện\s*đại|đời\s*thường|truyền\s*thông|báo\s*chí|hãng\s*đĩa|label|tiktok|viral)/i;

function compactClip(text: string | undefined | null, maxChars: number): string {
  const clean = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '';
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(12, maxChars - 1)).trim()}…`;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function textMentionsNameOrHandle(
  haystackRaw: string,
  name: string,
  handle?: string,
): boolean {
  const hay = haystackRaw.toLowerCase();
  if (!hay) return false;
  const cleanHandle = String(handle || '')
    .trim()
    .toLowerCase();
  if (cleanHandle && cleanHandle.length >= 3) {
    const bare = cleanHandle.replace(/^@+/, '');
    if (hay.includes(`@${bare}`) || (bare.length >= 5 && hay.includes(bare))) {
      return true;
    }
  }
  const cleanName = String(name || '').trim();
  if (cleanName.length < 2) return false;
  const nameLower = cleanName.toLowerCase();
  if (nameLower.length >= 3 && hay.includes(nameLower)) {
    // Avoid matching very short 2-3 char substrings inside unrelated words
    if (nameLower.length <= 4) {
      const re = new RegExp(`(?:^|[^\\p{L}\\p{N}])${escapeRegExp(nameLower)}(?:$|[^\\p{L}\\p{N}])`, 'iu');
      return re.test(haystackRaw);
    }
    return true;
  }
  // Normalized accent-insensitive fallback for names >= 4 chars
  const normHay = normalizeCharacterKey(haystackRaw);
  const normName = normalizeCharacterKey(cleanName);
  if (normName.length >= 4 && normHay.includes(normName)) {
    return true;
  }
  return false;
}

const ARTIST_GROUP_AFFINITY_CLUSTERS: string[][] = [
  ['blackpink', 'lisa', 'lalisa', 'lloud', 'jennie', 'oddatelier', 'rose', 'rosé', 'jisoo', 'blissoo'],
  ['bts', 'jungkook', 'jimin', 'taehyung', 'suga', 'agust d', 'j-hope', 'jhope', 'jin', 'namjoon'],
  ['aespa', 'karina', 'winter', 'ningning', 'giselle'],
  ['newjeans', 'njz', 'minji', 'hanni', 'danielle', 'haerin', 'hyein'],
  ['twice', 'nayeon', 'momo', 'sana', 'jihyo', 'mina', 'tzuyu', 'dahyun', 'chaeyoung', 'jeongyeon'],
  ['ive', 'wonyoung', 'yujin', 'gaeul', 'rei', 'liz', 'leeseo'],
  ['le sserafim', 'lesserafim', 'chaewon', 'sakura', 'yunjin', 'kazuha', 'eunchae'],
  ['g-idle', 'gidle', '(g)i-dle', 'soyeon', 'miyeon', 'minnie', 'yuqi', 'shuhua'],
  ['stray kids', 'straykids', 'bang chan', 'hyunjin', 'felix', 'lee know', 'changbin', 'han', 'seungmin'],
  ['bigbang', 'g-dragon', 'gdragon', 'taeyang', 'daesung'],
  ['babymonster', 'ahyeon', 'pharita', 'asa', 'rami', 'rora', 'chiquita', 'ruka'],
  ['red velvet', 'redvelvet', 'irene', 'seulgi', 'wendy', 'joy', 'yeri'],
  ['exo', 'baekhyun', 'kai', 'chanyeol', 'sehun', 'suho'],
  ['seventeen', 'scoups', 'mingyu', 'wonwoo', 'hoshi', 'woozi', 'jeonghan'],
  ['illit', 'wonhee', 'minju', 'yunah', 'moka', 'iroha'],
  ['katseye', 'sophia', 'lara', 'daniela', 'megan', 'manon', 'yoonchae'],
  ['kardashian', 'jenner', 'kim kardashian', 'kylie jenner', 'kendall jenner', 'khloe kardashian'],
  ['tde', 'kendrick lamar', 'sza', 'schoolboy q'],
  ['opium', 'playboi carti', 'ken carson', 'destroy lonely'],
  ['cactus jack', 'travis scott', 'don toliver', 'sheck wes'],
  ['ovo', 'drake', 'partynextdoor'],
];

const NORMALIZED_AFFINITY_CLUSTERS: string[][] = ARTIST_GROUP_AFFINITY_CLUSTERS.map(
  (cluster) => cluster.map((item) => normalizeCharacterKey(item)).filter(Boolean),
);

function expandAffinityKeysForText(text: string): Set<string> {
  const norm = normalizeCharacterKey(text);
  const out = new Set<string>();
  if (!norm) return out;
  out.add(norm);
  for (const cluster of NORMALIZED_AFFINITY_CLUSTERS) {
    const matched = cluster.some((token) => {
      if (token.length <= 3) {
        return new RegExp(`(?:^|\\s)${escapeRegExp(token)}(?:$|\\s)`, 'i').test(norm);
      }
      return norm.includes(token);
    });
    if (matched) {
      for (const member of cluster) {
        out.add(member);
      }
    }
  }
  return out;
}

function doesYoutubeCommentMatchEntity(
  activity: ShowbizYoutubeMcCommentActivity,
  entityName: string,
  entityHandle?: string,
): boolean {
  const activityHaystack = [
    activity.channelName,
    activity.channelHandle || '',
    activity.videoTitle,
    activity.commentText,
  ].join(' ');
  if (textMentionsNameOrHandle(activityHaystack, entityName, entityHandle)) {
    return true;
  }
  const entityNorm = normalizeCharacterKey(entityName);
  if (!entityNorm || entityNorm.length < 2) return false;

  const actKeys = expandAffinityKeysForText(
    `${activity.channelName} ${activity.channelHandle || ''} ${activity.videoTitle}`,
  );
  const entKeys = expandAffinityKeysForText(`${entityName} ${entityHandle || ''}`);
  for (const k of entKeys) {
    if (k.length < 3) continue;
    if (actKeys.has(k)) return true;
  }
  return false;
}

function collectMainYoutubeCommentActivities(
  phone: ShowbizPhoneState,
  mc: { realName: string; displayName: string; handle: string; keySet: Set<string> },
): ShowbizYoutubeMcCommentActivity[] {
  const out: ShowbizYoutubeMcCommentActivity[] = [];
  const seen = new Set<string>();

  const trendingList = phone.trendingVideos || [];
  const liveMcTrending = trendingList.find((v) => v.isMcRelated);

  const pushUnique = (entry: ShowbizYoutubeMcCommentActivity) => {
    const textKey = normalizeCharacterKey(entry.commentText).slice(0, 64);
    const dedupId = entry.commentId || `${entry.videoId}::${textKey}`;
    const contentKey = `${normalizeCharacterKey(entry.channelName)}::${normalizeCharacterKey(entry.videoTitle).slice(0, 48)}::${textKey}`;
    if (seen.has(dedupId) || seen.has(contentKey)) return;
    seen.add(dedupId);
    seen.add(contentKey);
    out.push(entry);
  };

  // 1. Structured history persisted in ShowbizPhoneState
  for (const h of phone.youtubeMcCommentHistory || []) {
    if (!h || !h.commentText?.trim()) continue;
    pushUnique({
      ...h,
      mcTrendingRank: h.mcTrendingRank ?? liveMcTrending?.rank,
      mcTrendingTitle: h.mcTrendingTitle ?? liveMcTrending?.title,
    });
  }

  // 2. Fallback & live harvest from trendingVideos[].comments (covers comments made before structured history existed)
  for (const v of trendingList) {
    for (const cm of v.comments || []) {
      const isMainComment =
        Boolean(cm.isMc) || mc.keySet.has(normalizeCharacterKey(cm.authorName));
      if (!isMainComment || !cm.text?.trim()) continue;
      pushUnique({
        id: `yt_live_${v.id}_${cm.id}`,
        commentId: cm.id,
        source: 'trending',
        videoId: v.id,
        videoTitle: v.title,
        channelName: v.channelName,
        channelHandle: v.channelHandle,
        videoRank: v.rank,
        ...(liveMcTrending && liveMcTrending.id !== v.id
          ? {
              mcTrendingRank: liveMcTrending.rank,
              mcTrendingTitle: liveMcTrending.title,
            }
          : {}),
        commentText: cm.text.trim(),
        mcName: cm.authorName || mc.displayName,
        mcHandle: cm.authorHandle || mc.handle,
        storyDateLabel: cm.storyTimeLabel,
        createdAt: cm.createdAt || 0,
      });
    }
  }

  // 3. Fallback harvest from musicReleases[].comments
  for (const rel of phone.musicReleases || []) {
    for (const cm of rel.comments || []) {
      const isMainComment =
        Boolean(cm.isMc) || mc.keySet.has(normalizeCharacterKey(cm.authorName));
      if (!isMainComment || !cm.text?.trim()) continue;
      pushUnique({
        id: `yt_rel_${rel.id}_${cm.id}`,
        commentId: cm.id,
        source: 'music_release',
        videoId: rel.id,
        videoTitle: rel.featuringArtist
          ? `${rel.title} (ft. ${rel.featuringArtist})`
          : rel.title,
        channelName: rel.featuringArtist || rel.artistName || mc.displayName,
        channelHandle: rel.artistHandle || mc.handle,
        ...(rel.trendingRank ? { videoRank: rel.trendingRank } : {}),
        commentText: cm.text.trim(),
        mcName: cm.authorName || mc.displayName,
        mcHandle: cm.authorHandle || mc.handle,
        storyDateLabel: cm.storyTimeLabel,
        createdAt: cm.createdAt || 0,
      });
    }
  }

  // 4. Fallback harvest from youtubeMcCommentsByVideoKey archive (for videos that rotated off Trending)
  for (const [archiveKey, list] of Object.entries(
    phone.youtubeMcCommentsByVideoKey || {},
  )) {
    if (!archiveKey.includes('::') || archiveKey.startsWith('rel::')) continue;
    const [rawChannel, rawTitle] = archiveKey.split('::');
    const channelName = (rawChannel || '').trim();
    const videoTitle = (rawTitle || '').trim();
    if (!channelName || !videoTitle || !Array.isArray(list)) continue;
    for (const cm of list) {
      if (!cm || !cm.text?.trim()) continue;
      pushUnique({
        id: `yt_arch_${cm.id}`,
        commentId: cm.id,
        source: 'trending',
        videoId: archiveKey,
        videoTitle,
        channelName,
        ...(liveMcTrending
          ? {
              mcTrendingRank: liveMcTrending.rank,
              mcTrendingTitle: liveMcTrending.title,
            }
          : {}),
        commentText: cm.text.trim(),
        mcName: cm.authorName || mc.displayName,
        mcHandle: cm.authorHandle || mc.handle,
        storyDateLabel: cm.storyTimeLabel,
        createdAt: cm.createdAt || 0,
      });
    }
  }

  return out.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 16);
}

function hasShowbizPhoneActivity(phone?: ShowbizPhoneState): boolean {
  if (!phone) return false;
  if ((phone.musicReleases || []).length > 0) return true;
  if ((phone.posts || []).length > 0) return true;
  if ((phone.newsArticles || []).length > 0) return true;
  if ((phone.trendingVideos || []).length > 0) return true;
  if ((phone.youtubeMcCommentHistory || []).length > 0) return true;
  if (Object.keys(phone.youtubeMcCommentsByVideoKey || {}).length > 0) return true;
  if ((phone.contacts || []).length > 0) return true;
  if ((phone.celebrityFollowers || []).length > 0) return true;
  if (
    phone.dmThreads &&
    Object.values(phone.dmThreads).some((list) => Array.isArray(list) && list.length > 0)
  ) {
    return true;
  }
  if (
    (phone.groups || []).some((g) => Array.isArray(g.messages) && g.messages.length > 0)
  ) {
    return true;
  }
  return false;
}

function isShowbizPhoneRelevantForState(
  state: ArkState,
  activeComp: CompanionProfile | undefined,
): boolean {
  const phone = state.showbizPhone;
  const hasPhoneActivity = hasShowbizPhoneActivity(phone);
  const worldBlob = [
    state.world?.name,
    state.world?.genreLabel,
    state.world?.setting,
    state.player?.role,
    state.player?.description,
    activeComp?.name,
    activeComp?.worldSetting,
  ]
    .filter(Boolean)
    .join(' ');

  if (state.memory?.cultivation?.enabled && !hasPhoneActivity) {
    return false;
  }
  if (
    ANCIENT_WORLD_CUE_RE.test(worldBlob) &&
    !MODERN_SHOWBIZ_CUE_RE.test(worldBlob) &&
    !hasPhoneActivity
  ) {
    return false;
  }
  if (
    hasPhoneActivity ||
    Boolean(state.player?.region) ||
    Boolean(state.world?.region) ||
    Boolean(phone?.activeRegion) ||
    MODERN_SHOWBIZ_CUE_RE.test(worldBlob)
  ) {
    return true;
  }
  return false;
}

function resolveMainIdentityLightweight(
  state: ArkState,
  activeComp: CompanionProfile | undefined,
  phone: ShowbizPhoneState,
): {
  realName: string;
  displayName: string;
  handle: string;
  keySet: Set<string>;
} {
  const realName = (
    state.player?.name ||
    activeComp?.mc?.name ||
    'Nhân vật chính'
  ).trim();
  const displayName = (phone.customDisplayName || realName).trim();
  const handle = (
    phone.customHandle ||
    state.player?.handle ||
    `@${normalizeCharacterKey(displayName).replace(/\s+/g, '') || 'main'}`
  ).trim();
  const keySet = new Set<string>(
    [realName, displayName, handle.replace(/^@+/, '')]
      .map((s) => normalizeCharacterKey(s))
      .filter(Boolean),
  );
  return { realName, displayName, handle, keySet };
}

function formatFullLyricsForPov(lyrics: string, maxChars = 2400): string {
  const clean = (lyrics || '').replace(/\r\n/g, '\n').trim();
  if (!clean) return '';
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, maxChars).trim()}\n[...còn tiếp]`;
}

function formatReleaseCompactLine(rel: ShowbizMusicRelease, includeFullLyrics = false): string {
  const isMultiTrack = isMultiTrackProjectRelease(rel);
  const projectLabel = getMusicReleaseProjectLabel(rel.releaseType);
  const statsParts: string[] = [];
  if (rel.viewsCount > 0) {
    statsParts.push(`${formatCompactCountDot(rel.viewsCount)} view YT`);
  }
  if ((rel.spotifyStreams || 0) > 0) {
    statsParts.push(`${formatCompactCountDot(rel.spotifyStreams || 0)} tổng stream Spotify`);
  }
  if (isMultiTrack) {
    if (rel.albumChartCurrentRank) {
      statsParts.push(`BXH Album/Mixtape #${rel.albumChartCurrentRank}`);
    }
    if (rel.spotifyAlbumRank) {
      statsParts.push(`Spotify Albums #${rel.spotifyAlbumRank}`);
    }
  } else if (rel.billboardCurrentRank) {
    statsParts.push(`Billboard #${rel.billboardCurrentRank}`);
  }
  if (rel.audioQualityScore) {
    statsParts.push(`Âm thanh ${rel.audioQualityScore}/100`);
  }
  const featTag = rel.featuringArtist
    ? ` ft. ${rel.featuringArtist}${rel.featuringRole ? ` (${compactClip(rel.featuringRole, 40)})` : ''}`
    : '';
  const epTracks =
    Array.isArray(rel.tracks) && rel.tracks.length > 0
      ? ensureReleasePerTrackStats(rel)
      : [];
  const epTag =
    epTracks.length > 0 ? ` · ${projectLabel} ${epTracks.length} bài (tách riêng từng bài trên BXH nhạc)` : '';
  const perTrackLyricBudget =
    includeFullLyrics && epTracks.length > 0
      ? Math.max(480, Math.min(1150, Math.floor(4200 / Math.min(epTracks.length, 8))))
      : 0;
  const perTrackDetailLines =
    epTracks.length > 0
      ? '\n' +
        epTracks
          .slice(0, 12)
          .map((t) => {
            const trFeat = t.featuredArtist ? ` ft. ${t.featuredArtist}` : '';
            const trStats: string[] = [];
            if ((t.spotifyStreams || 0) > 0) {
              trStats.push(
                `${formatCompactCountDot(t.spotifyStreams || 0)} stream${t.spotifyDailyStreams ? ` (${formatCompactCountDot(t.spotifyDailyStreams)}/ngày)` : ''}`,
              );
            }
            if ((t.viewsCount || 0) > 0) {
              trStats.push(`${formatCompactCountDot(t.viewsCount || 0)} view`);
            }
            if (t.billboardCurrentRank) {
              trStats.push(`Billboard #${t.billboardCurrentRank}`);
            }
            if (t.spotifyGlobalRank) {
              trStats.push(`Spotify Global #${t.spotifyGlobalRank}`);
            } else if (t.spotifyRegionalRank) {
              trStats.push(`Spotify Khu vực #${t.spotifyRegionalRank}`);
            }
            if (t.melonCurrentRank) {
              trStats.push(`BXH Khu vực #${t.melonCurrentRank}`);
            }
            const trLyricBlock =
              includeFullLyrics && perTrackLyricBudget > 0 && t.lyrics?.trim()
                ? `\n    [FULL LYRICS RIÊNG CỦA TRACK #${t.trackNumber} "${compactClip(t.title, 48)}" — CHỈ trích nguyên văn từ đây khi nhắc bài này, CẤM trộn track khác]:\n${formatFullLyricsForPov(t.lyrics, perTrackLyricBudget)}`
                : '';
            return `  • Track #${t.trackNumber} "${compactClip(t.title, 48)}"${trFeat}${trStats.length ? ` — ${trStats.join(' · ')}` : ''}${trLyricBlock}`;
          })
          .join('\n')
      : '';

  const coverMetaSummary = formatVisualImageMetaSummary(
    rel.coverMeta,
    rel.coverDescription || rel.coverPrompt,
  );
  const coverLine = coverMetaSummary
    ? `\n  • Ảnh bìa thật (PHẢI miêu tả/nhận diện đúng chi tiết này, không tự bịa ảnh khác): ${compactClip(coverMetaSummary, 320)}`
    : rel.coverAvatarData || rel.coverThumbData
      ? `\n  • Ảnh bìa thật: Đã đính kèm ảnh bìa chính thức cho "${rel.title}" (không tự bịa chi tiết trái concept).`
      : '';
  const fullLyricsBlock =
    includeFullLyrics && epTracks.length === 0 && rel.lyrics?.trim()
      ? `\n  • FULL LYRICS CHÍNH THỨC (BẮT BUỘC trích nguyên văn cụm 2–4 câu / 4 bar trước khi NPC/khán giả phản ứng):\n${formatFullLyricsForPov(rel.lyrics, 2800)}`
      : '';

  const conceptCompact = compactClip(rel.description, 120);
  const distTag = rel.distributorName ? ` · ${rel.distributorName}` : '';
  const wavTag = rel.sourceWavFileName ? ` · file ${rel.sourceWavFileName}` : '';
  const baseLine = `- "${rel.title}"${featTag} — ${rel.artistName} (${rel.genre}${epTag}${distTag}${wavTag}${statsParts.length ? ` · ${statsParts.join(', ')}` : ''})${conceptCompact ? ` | Concept: ${conceptCompact}` : ''}`;
  return `${baseLine}${perTrackDetailLines}${coverLine}${fullLyricsBlock}`;
}

function collectMainNpcInteractionMemory(
  state: ArkState,
  phone: ShowbizPhoneState,
  target: ResolvedPovTarget,
  mc: { realName: string; displayName: string; keySet: Set<string> },
  mainYoutubeActivities: ShowbizYoutubeMcCommentActivity[] = [],
): string[] {
  const lines: string[] = [];
  const targetKey = target.key;
  const contact = target.contact;

  // 1. DM history (Showbiz Phone)
  if (contact && phone.dmThreads && Array.isArray(phone.dmThreads[contact.id])) {
    const msgs = phone.dmThreads[contact.id].filter((m) => !m.isSystemNotice);
    if (msgs.length > 0) {
      const lastMsg = msgs[msgs.length - 1];
      const isLastFromMc = Boolean(lastMsg.isMc || lastMsg.senderId === 'mc');
      const recent = msgs
        .slice(-3)
        .map((m) => {
          const fromMc = Boolean(m.isMc || m.senderId === 'mc');
          const who = fromMc ? mc.displayName : m.senderName || contact.name;
          const likeMark = m.liked ? ' [đã thả tim]' : '';
          return `${who}: "${compactClip(m.text, 80)}"${likeMark}`;
        })
        .join(' → ');
      const deliveryHint = lastMsg.deliveryNote
        ? ` (${compactClip(lastMsg.deliveryNote, 45)})`
        : '';
      const statusHint = isLastFromMc
        ? `Main là người nhắn sau cùng (NPC đã thấy/đang cân nhắc hồi âm hoặc bận lịch)${deliveryHint}`
        : `gần nhất ${contact.name} đã hồi âm${deliveryHint}`;
      lines.push(`  • DM (${msgs.length} tin · ${statusHint}): ${recent}`);
    }
  }

  // 2. Shared Group Chats
  const groupMentions: string[] = [];
  for (const grp of phone.groups || []) {
    const isMember =
      Boolean(contact && (grp.memberIds || []).includes(contact.id)) ||
      (grp.messages || []).some(
        (m) => normalizeCharacterKey(m.senderName) === targetKey,
      );
    if (!isMember) continue;
    const relevantMsgs = (grp.messages || [])
      .filter(
        (m) =>
          m.senderId === 'mc' ||
          normalizeCharacterKey(m.senderName) === targetKey ||
          (contact && m.senderId === contact.id),
      )
      .slice(-2);
    if (relevantMsgs.length > 0) {
      const snippet = relevantMsgs
        .map((m) => `${m.senderId === 'mc' ? mc.displayName : m.senderName}: "${compactClip(m.text, 70)}"`)
        .join(' | ');
      groupMentions.push(`Nhóm "${grp.name}": ${snippet}`);
    }
    if (groupMentions.length >= 2) break;
  }
  if (groupMentions.length > 0) {
    lines.push(`  • Chat nhóm chung: ${groupMentions.join(' ; ')}`);
  }

  // 3. Social Media Posts & Comments (Main <-> Target)
  const socialInteractions: string[] = [];
  for (const post of phone.posts || []) {
    const postAuthorKey = normalizeCharacterKey(post.authorName);
    const isTargetPost =
      postAuthorKey === targetKey ||
      Boolean(contact && post.authorId === contact.id);
    const isMcPost = Boolean(post.isMc || post.authorId === 'mc' || mc.keySet.has(postAuthorKey));

    if (isTargetPost) {
      const mcComments = (post.comments || []).filter(
        (cm) =>
          cm.isMc ||
          cm.authorId === 'mc' ||
          mc.keySet.has(normalizeCharacterKey(cm.authorName)),
      );
      if (mcComments.length > 0) {
        const lastCm = mcComments[mcComments.length - 1];
        socialInteractions.push(
          `Main từng bình luận dưới bài của ${target.name} ("${compactClip(post.content, 50)}"): "${compactClip(lastCm.text, 75)}"`,
        );
      } else if (post.likedByMc) {
        socialInteractions.push(
          `Main từng thả tim bài đăng của ${target.name} ("${compactClip(post.content, 55)}")`,
        );
      }
    } else if (isMcPost) {
      const targetComments = (post.comments || []).filter(
        (cm) =>
          normalizeCharacterKey(cm.authorName) === targetKey ||
          Boolean(contact && cm.authorId === contact.id),
      );
      if (targetComments.length > 0) {
        const lastCm = targetComments[targetComments.length - 1];
        socialInteractions.push(
          `${target.name} từng bình luận bài MXH của Main: "${compactClip(lastCm.text, 75)}"`,
        );
      }
    }
    if (socialInteractions.length >= 2) break;
  }
  if (socialInteractions.length > 0) {
    lines.push(`  • Tương tác MXH: ${socialInteractions.join(' ; ')}`);
  }

  // 4. Comments on Music Releases (Track / MV / Demo)
  const musicInteractions: string[] = [];
  for (const rel of phone.musicReleases || []) {
    const targetCm = (rel.comments || []).find(
      (cm) =>
        normalizeCharacterKey(cm.authorName) === targetKey ||
        Boolean(contact && cm.authorHandle && contact.handle && cm.authorHandle.toLowerCase() === contact.handle.toLowerCase()),
    );
    if (targetCm) {
      musicInteractions.push(
        `từng để lại bình luận ở bài "${rel.title}" của Main: "${compactClip(targetCm.text, 80)}"`,
      );
    }
    if (musicInteractions.length >= 2) break;
  }
  if (musicInteractions.length > 0) {
    lines.push(`  • Bình luận nhạc/video: ${musicInteractions.join(' ; ')}`);
  }

  // 4b. Main's YouTube Comments on Target's / Related Group's Videos (Trending & Music Releases)
  const matchedYtComments = mainYoutubeActivities
    .filter((act) =>
      doesYoutubeCommentMatchEntity(act, target.name, target.handle),
    )
    .slice(0, 3);
  if (matchedYtComments.length > 0) {
    const ytLines = matchedYtComments.map((act) => {
      const rankPart = act.videoRank ? `Top #${act.videoRank} Trending` : 'YouTube';
      const mcRankPart = act.mcTrendingRank
        ? ` (bối cảnh lúc bình luận: Main đang giữ Top #${act.mcTrendingRank} Trending${act.mcTrendingTitle ? ` với "${compactClip(act.mcTrendingTitle, 42)}"` : ''})`
        : '';
      const timePart = act.storyDateLabel ? ` · mốc ${act.storyDateLabel}` : '';
      return `Video "${compactClip(act.videoTitle, 72)}" [ID:${act.videoId}] của kênh ${act.channelName}${act.channelHandle ? ` (${act.channelHandle})` : ''} (${rankPart}${mcRankPart}${timePart}) — ${act.mcName} (${act.mcHandle}) đã bình luận nguyên văn: "${compactClip(act.commentText, 180)}"`;
    });
    lines.push(
      `  • BÌNH LUẬN YOUTUBE CHÍNH CHỦ CỦA MAIN TRÊN VIDEO CỦA ${target.name.toUpperCase()} / NHÓM LIÊN QUAN (BẮT BUỘC NHẬN RA & PHẢN HỒI ĐÚNG NỘI DUNG KHI XEM YOUTUBE/BXH): ${ytLines.join(' ; ')}`,
    );
  }

  // 5. Long-Term Memory entries mentioning this target
  const importanceWeight = (imp?: number | string): number => {
    if (typeof imp === 'number' && Number.isFinite(imp)) return imp;
    if (imp === 'critical') return 4;
    if (imp === 'high') return 3;
    if (imp === 'normal') return 2;
    return 1;
  };
  const memEntries = (state.memory?.entries || [])
    .filter((entry) => {
      if (!entry) return false;
      const inEntities = (entry.entities || []).some(
        (ent) => normalizeCharacterKey(ent) === targetKey,
      );
      if (inEntities) return true;
      return textMentionsNameOrHandle(
        `${entry.title || ''} ${entry.content || ''}`,
        target.name,
        target.handle,
      );
    })
    .sort(
      (a, b) =>
        (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) ||
        importanceWeight(b.importance) - importanceWeight(a.importance) ||
        (b.updatedAt || 0) - (a.updatedAt || 0),
    )
    .slice(0, 2);
  if (memEntries.length > 0) {
    const memStr = memEntries
      .map((e) => compactClip(e.content || e.title, 95))
      .filter(Boolean)
      .join(' | ');
    if (memStr) {
      lines.push(`  • Trí nhớ truyện liên quan: ${memStr}`);
    }
  }

  if (lines.length === 0) {
    lines.push(
      `  • Lịch sử tương tác với Main: Chưa từng nhắn DM, bình luận hay tương tác trực tiếp trên Showbiz Phone — không tự bịa ký ức thân quen giả tạo.`,
    );
  }

  return lines;
}

/**
 * Xây dựng khối ngữ cảnh Showbiz Phone gọn nhẹ (giới hạn token chặt chẽ) cho chính văn,
 * đặc biệt kích hoạt sâu khi cắt cảnh / chuyển góc nhìn (POV switch / scene cut) sang
 * idol, nghệ sĩ, streamer hoặc NPC nổi tiếng khác:
 * - Nạp toàn cảnh Showbiz Phone theo đúng khu vực địa lý (tin nóng, drama, nhạc mới + 4-bar, BXH 1–100).
 * - Truy xuất chính xác ký ức tương tác trước đó giữa Main và idol/NPC mục tiêu (DM, nhóm, MXH, bình luận nhạc, trí nhớ dài hạn).
 * - Giữ nguyên trạng thái trung thực (Mục tiêu triệu sub thay vì thứ hạng ảo) và phong thái độc lập của từng nhân vật.
 */
export function buildShowbizPovContextBlock(
  state: ArkState,
  turnIndex: number,
  options?: {
    mainSwitchCtx?: ShowbizPovMainSwitchInput;
    sceneNpcNames?: string[];
  },
): string {
  const activeComp = getStoryBoundCompanionFromState(state);
  if (!isShowbizPhoneRelevantForState(state, activeComp)) {
    return '';
  }

  const phone: ShowbizPhoneState = state.showbizPhone || {
    contacts: [],
    dmThreads: {},
    groups: [],
    posts: [],
  };
  const region: ShowbizRegionId = resolveShowbizRegion(state, phone);
  const regionMeta = getShowbizRegionMeta(region);
  const mc = resolveMainIdentityLightweight(state, activeComp, phone);

  const curTurn = state.turns[turnIndex];
  const prevTurn = turnIndex > 0 ? state.turns[turnIndex - 1] : undefined;
  const curUserText = [curTurn?.user || '', curTurn?.imageCaption || '']
    .filter(Boolean)
    .join('\n');
  const prevAiTail = compactClip(prevTurn?.assistant || '', 700);

  const isPovSwitchTurn = Boolean(
    options?.mainSwitchCtx?.isSwitched ||
      (curUserText && POV_SWITCH_CUE_RE.test(curUserText)),
  );

  // 1. Resolve Main's realistic standing (strict anti-privilege & "Mục tiêu triệu sub")
  const ytBoardRaw =
    phone.youtubeSubLeaderboard && phone.youtubeSubLeaderboard.length >= 20
      ? phone.youtubeSubLeaderboard
      : buildRegionYoutubeTop100Seeds(region);
  const ytBoardClean = ytBoardRaw.filter(
    (ch) =>
      ch.isMain ||
      !isForeignCreatorForRegion(`${ch.name} ${ch.handle} ${ch.category || ''}`, region),
  );
  const ytCutoff =
    ytBoardClean[ytBoardClean.length - 1]?.subscribers ||
    regionMeta.youtubeTop100CutoffSubs;
  const mainYtSubs =
    phone.creatorStats?.youtubeSubscribers ??
    state.player?.startingStats?.youtubeSubscribers ??
    0;
  const mainInsta =
    phone.creatorStats?.instaFollowers ??
    state.player?.startingStats?.instaFollowers ??
    0;
  const mainSpotify =
    phone.creatorStats?.spotifyMonthlyListeners ??
    state.player?.startingStats?.spotifyMonthlyListeners ??
    0;
  const mainYtRank =
    typeof phone.creatorStats?.mainYoutubeRankInTop100 === 'number' &&
    mainYtSubs >= ytCutoff
      ? phone.creatorStats.mainYoutubeRankInTop100
      : null;
  const mainMilestone = evaluateSubMilestoneStatus(mainYtSubs, ytCutoff, mainYtRank);

  // 2. Build candidate pool of Idols / Artists / Streamers / Famous NPCs to detect POV target(s)
  const targetByKey = new Map<string, ResolvedPovTarget>();
  const formerMainKeySet = new Set(
    (options?.mainSwitchCtx?.formerMainNames || [])
      .map((n) => normalizeCharacterKey(n))
      .filter(Boolean),
  );
  const switchedActiveKey = options?.mainSwitchCtx?.isSwitched
    ? normalizeCharacterKey(options.mainSwitchCtx.activeMainName)
    : '';

  const upsertCandidate = (
    name: string,
    patch: Partial<Omit<ResolvedPovTarget, 'key' | 'name'>>,
  ) => {
    const clean = String(name || '').trim();
    const key = normalizeCharacterKey(clean);
    if (!key || clean.length < 2) return;
    // Skip active MC unless switched POV explicitly targets former MC
    if (mc.keySet.has(key) && !formerMainKeySet.has(key)) return;
    const prev = targetByKey.get(key);
    const mentionedInTurn =
      prev?.explicitlyMentionedInTurn ||
      Boolean(patch.explicitlyMentionedInTurn) ||
      textMentionsNameOrHandle(curUserText, clean, patch.handle || prev?.handle);
    const isSwitchedTarget =
      Boolean(switchedActiveKey && key === switchedActiveKey) ||
      Boolean(prev?.isSwitchedPovTarget);

    targetByKey.set(key, {
      key,
      name: prev?.name || clean,
      handle: patch.handle || prev?.handle,
      role: patch.role || prev?.role,
      contact: patch.contact || prev?.contact,
      youtubeRank: patch.youtubeRank ?? prev?.youtubeRank ?? null,
      youtubeSubs: patch.youtubeSubs ?? prev?.youtubeSubs,
      spotifyRank: patch.spotifyRank ?? prev?.spotifyRank ?? null,
      followers: patch.followers ?? prev?.followers,
      sourcePriority: Math.max(prev?.sourcePriority || 0, patch.sourcePriority || 0),
      explicitlyMentionedInTurn: mentionedInTurn,
      isSwitchedPovTarget: isSwitchedTarget,
    });
  };

  for (const c of phone.contacts || []) {
    if (!c?.name?.trim()) continue;
    if (c.contactChannel === 'fan') continue;
    upsertCandidate(c.name, {
      handle: c.handle,
      role: c.role,
      contact: c,
      followers: c.followers,
      sourcePriority: 30,
    });
  }
  for (const npc of activeComp?.npcs || []) {
    if (!npc?.name?.trim()) continue;
    upsertCandidate(npc.name, {
      role: npc.role,
      sourcePriority: 25,
    });
  }
  for (const ch of ytBoardClean.slice(0, 100)) {
    if (ch.isMain || !ch.name) continue;
    // Only add chart celebrities if already in contacts OR mentioned in current turn / recent text
    const k = normalizeCharacterKey(ch.name);
    if (
      targetByKey.has(k) ||
      textMentionsNameOrHandle(curUserText, ch.name, ch.handle) ||
      textMentionsNameOrHandle(prevAiTail, ch.name, ch.handle)
    ) {
      upsertCandidate(ch.name, {
        handle: ch.handle,
        role: ch.category,
        youtubeRank: ch.rank,
        youtubeSubs: ch.subscribers,
        followers: ch.instaFollowers,
        sourcePriority: 20,
      });
    }
  }
  const spotifyGlobal = phone.spotifyCharts?.global_100 || [];
  for (const sp of spotifyGlobal.slice(0, 40)) {
    if (!sp.artist || sp.isMcTrack) continue;
    if (isForeignCreatorForRegion(`${sp.artist} ${sp.title}`, region)) continue;
    const k = normalizeCharacterKey(sp.artist);
    if (
      targetByKey.has(k) ||
      textMentionsNameOrHandle(curUserText, sp.artist)
    ) {
      upsertCandidate(sp.artist, {
        spotifyRank: sp.rank,
        sourcePriority: 18,
      });
    }
  }

  const mainYoutubeActivities = collectMainYoutubeCommentActivities(phone, mc);
  for (const act of mainYoutubeActivities) {
    if (!act.channelName) continue;
    const matchedInTurn =
      textMentionsNameOrHandle(curUserText, act.channelName, act.channelHandle) ||
      textMentionsNameOrHandle(prevAiTail, act.channelName, act.channelHandle) ||
      doesYoutubeCommentMatchEntity(act, curUserText) ||
      Boolean(
        (options?.sceneNpcNames || []).some((n) =>
          doesYoutubeCommentMatchEntity(act, n),
        ),
      );
    if (matchedInTurn) {
      upsertCandidate(act.channelName, {
        handle: act.channelHandle,
        role: act.videoRank
          ? `Chủ kênh video Top #${act.videoRank} Trending mà Main vừa bình luận`
          : 'Chủ kênh video YouTube mà Main vừa bình luận',
        sourcePriority: 48,
        explicitlyMentionedInTurn: true,
      });
    }
  }

  // Boost scene NPCs from isolationCtx
  const sceneKeySet = new Set(
    (options?.sceneNpcNames || [])
      .map((n) => normalizeCharacterKey(n))
      .filter(Boolean),
  );
  if (switchedActiveKey && options?.mainSwitchCtx?.activeMainName) {
    upsertCandidate(options.mainSwitchCtx.activeMainName, {
      sourcePriority: 100,
      isSwitchedPovTarget: true,
      explicitlyMentionedInTurn: true,
    });
  }

  const rankedTargets = Array.from(targetByKey.values())
    .map((t) => {
      let score = t.sourcePriority;
      if (t.isSwitchedPovTarget) score += 200;
      if (t.explicitlyMentionedInTurn) score += 120;
      if (sceneKeySet.has(t.key)) score += 60;
      if (t.contact && (phone.dmThreads?.[t.contact.id]?.length || 0) > 0) {
        score += 35;
      }
      if (
        mainYoutubeActivities.some((act) =>
          doesYoutubeCommentMatchEntity(act, t.name, t.handle),
        )
      ) {
        score += 55;
      }
      return { target: t, score };
    })
    .filter(
      ({ target }) =>
        target.isSwitchedPovTarget ||
        target.explicitlyMentionedInTurn ||
        sceneKeySet.has(target.key),
    )
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.target);

  // Collect ALL recent verbatim Main comments / posts + original post/news + community/artist replies across ALL Showbiz Phone apps
  interface VerbatimSocialInteraction {
    sortAt: number;
    platform: string;
    timeLabel: string;
    originalTitleOrAuthor: string;
    originalBody: string;
    mcEntries: string[];
    replyEntries: string[];
  }

  const verbatimSocialInteractions: VerbatimSocialInteraction[] = [];
  const liveClockLabel = formatStoryClock(normalizeStoryClock(state.memory?.storyClock)).shortDateTime;

  const formatMusicReplies = (replies?: Array<{ authorName: string; text: string; isArtistOwner?: boolean; isMc?: boolean }>): string[] =>
    (replies || [])
      .filter((r) => r?.text?.trim())
      .map(
        (r) =>
          `    ↳ ${r.authorName}${r.isArtistOwner ? ' [CHỦ KÊNH/NGHỆ SĨ]' : r.isMc ? ' [MAIN]' : ''}: "${compactClip(r.text, 240)}"`,
      );

  // 1) Đời tư & Hẹn hò Sao (celebrityRelationships)
  for (const rec of phone.celebrityRelationships || []) {
    const comments = rec.comments || [];
    const mcCms = comments.filter((c) => c.isMc && c.text?.trim());
    if (mcCms.length === 0) continue;
    const latestAt = Math.max(
      rec.updatedAt || 0,
      ...mcCms.map((c) => c.createdAt || 0),
    );
    const partnerPart = rec.partnerName ? ` (đối phương: ${rec.partnerName})` : '';
    const mcEntries = mcCms.map((c) => {
      const nested = formatMusicReplies(c.replies);
      const cloneTag = c.isCloneAccount ? ' [DÙNG NICK CLONE ẨN DANH — CĐM KHÔNG BIẾT LÀ MAIN]' : '';
      return `  • ${c.authorName}${c.authorHandle ? ` (${c.authorHandle})` : ''}${cloneTag} [${c.likes || 0} thích]: "${compactClip(c.text, 280)}"${nested.length ? `\n${nested.join('\n')}` : ''}`;
    });
    const replyEntries = comments
      .filter((c) => !c.isMc && c.text?.trim())
      .slice(0, 10)
      .map((c) => {
        const tag = c.badgeLabel ? ` [${c.badgeLabel}]` : '';
        const nested = formatMusicReplies(c.replies);
        return `  • ${c.authorName}${tag} (${c.likes || 0} thích): "${compactClip(c.text, 220)}"${nested.length ? `\n${nested.join('\n')}` : ''}`;
      });
    verbatimSocialInteractions.push({
      sortAt: latestAt,
      platform: 'Đời tư & Hẹn hò Sao',
      timeLabel: rec.storyDateLabel || liveClockLabel,
      originalTitleOrAuthor: `${rec.artistName} — ${rec.statusLabel}${partnerPart} | Tiêu đề: ${compactClip(rec.headline, 160)}`,
      originalBody: compactClip(rec.detail, 260),
      mcEntries,
      replyEntries,
    });
  }

  // 2) Bảng tin MXH & Trang cá nhân Sao (posts + artistProfilePosts)
  const seenPostIds = new Set<string>();
  const allSocialPosts = [
    ...(phone.posts || []),
    ...Object.values(phone.artistProfilePosts || {}).flat(),
  ];
  for (const p of allSocialPosts) {
    if (!p?.id || seenPostIds.has(p.id)) continue;
    seenPostIds.add(p.id);
    const comments = p.comments || [];
    const mcCms = comments.filter((c) => c.isMc && c.text?.trim());
    if (!p.isMc && mcCms.length === 0) continue;
    const latestAt = Math.max(
      p.createdAt || 0,
      ...mcCms.map((c) => c.createdAt || 0),
    );
    const mcEntries: string[] = [];
    if (p.isMc) {
      mcEntries.push(
        `  • [${p.isCloneAccount ? `BÀI ĐĂNG BẰNG NICK CLONE ẨN DANH ${p.authorName} (${p.authorHandle}) — CĐM KHÔNG BIẾT LÀ MAIN` : 'BÀI ĐĂNG THẬT CỦA MAIN'} · ${p.likes || 0} thích]: "${compactClip(p.content || '(Bài đăng ảnh)', 300)}"`,
      );
    }
    for (const c of mcCms) {
      mcEntries.push(
        `  • ${c.authorName}${c.authorHandle ? ` (${c.authorHandle})` : ''} [${c.isCloneAccount ? 'BÌNH LUẬN BẰNG NICK CLONE ẨN DANH — CĐM KHÔNG BIẾT LÀ MAIN' : 'BÌNH LUẬN THẬT CỦA MAIN'} · ${c.likes || 0} thích]: "${compactClip(c.text, 280)}"`,
      );
    }
    const replyEntries = comments
      .filter((c) => !c.isMc && c.text?.trim())
      .slice(-10)
      .map(
        (c) =>
          `  • ${c.authorName}${c.authorHandle ? ` (${c.authorHandle})` : ''}${c.authorBadge ? ` [${c.authorBadge}]` : ''} (${c.likes || 0} thích): "${compactClip(c.text, 220)}"`,
      );
    verbatimSocialInteractions.push({
      sortAt: latestAt,
      platform: 'Bảng tin MXH Showbiz',
      timeLabel: p.storyDateLabel || liveClockLabel,
      originalTitleOrAuthor: `${p.authorName}${p.authorHandle ? ` (${p.authorHandle})` : ''}${p.authorRole ? ` · ${p.authorRole}` : ''}`,
      originalBody: compactClip(p.content || p.imageCaption || '(Bài đăng ảnh)', 260),
      mcEntries,
      replyEntries,
    });
  }

  // 3) Threads
  for (const tp of phone.threadsPosts || []) {
    const replies = tp.replies || [];
    const mcReps = replies.filter((r) => r.tone === 'mc' && r.text?.trim());
    const isMcPost = tp.triggerKind === 'mc_post';
    if (!isMcPost && mcReps.length === 0) continue;
    const latestAt = Math.max(
      tp.createdAt || 0,
      ...mcReps.map((r) => r.createdAt || 0),
    );
    const mcEntries: string[] = [];
    if (isMcPost) {
      mcEntries.push(
        `  • [${tp.isCloneAccount ? `BÀI ĐĂNG THREADS BẰNG NICK CLONE ẨN DANH ${tp.authorTag} — CĐM KHÔNG BIẾT LÀ MAIN` : 'BÀI ĐĂNG THREADS THẬT CỦA MAIN'} · ${tp.likes || 0} thích]: "${compactClip(tp.content, 300)}"`,
      );
    }
    for (const r of mcReps) {
      mcEntries.push(
        `  • ${r.authorTag} [${r.isCloneAccount ? 'BÌNH LUẬN BẰNG NICK CLONE ẨN DANH — CĐM KHÔNG BIẾT LÀ MAIN' : 'BÌNH LUẬN THẬT CỦA MAIN'} · ${r.likes || 0} thích]: "${compactClip(r.text, 280)}"`,
      );
    }
    const replyEntries = replies
      .filter((r) => r.tone !== 'mc' && r.text?.trim())
      .slice(0, 10)
      .map((r) => `  • ${r.authorTag} (${r.likes || 0} thích): "${compactClip(r.text, 220)}"`);
    verbatimSocialInteractions.push({
      sortAt: latestAt,
      platform: 'Threads',
      timeLabel: tp.storyDateLabel || liveClockLabel,
      originalTitleOrAuthor: `${tp.authorTag}${tp.targetName ? ` (liên quan ${tp.targetName})` : ''}`,
      originalBody: compactClip(tp.content, 260),
      mcEntries,
      replyEntries,
    });
  }

  // 4) X (Twitter)
  for (const xp of phone.xPosts || []) {
    const replies = xp.replies || [];
    const mcReps = replies.filter((r) => r.isMc && r.text?.trim());
    if (!xp.isMc && mcReps.length === 0) continue;
    const latestAt = Math.max(
      xp.createdAt || 0,
      ...mcReps.map((r) => r.createdAt || 0),
    );
    const mcEntries: string[] = [];
    if (xp.isMc) {
      mcEntries.push(
        `  • [${xp.isCloneAccount ? `BÀI ĐĂNG X BẰNG NICK CLONE ẨN DANH ${xp.authorName} (${xp.authorHandle}) — CĐM KHÔNG BIẾT LÀ MAIN` : 'BÀI ĐĂNG X THẬT CỦA MAIN'} · ${xp.likes || 0} thích]: "${compactClip(xp.content, 300)}"`,
      );
    }
    for (const r of mcReps) {
      mcEntries.push(
        `  • ${r.authorName} (${r.authorHandle}) [${r.isCloneAccount ? 'BÌNH LUẬN BẰNG NICK CLONE ẨN DANH — CĐM KHÔNG BIẾT LÀ MAIN' : 'BÌNH LUẬN THẬT CỦA MAIN'} · ${r.likes || 0} thích]: "${compactClip(r.text, 280)}"`,
      );
    }
    const replyEntries = replies
      .filter((r) => !r.isMc && r.text?.trim())
      .slice(0, 10)
      .map(
        (r) =>
          `  • ${r.authorName} (${r.authorHandle} · ${r.likes || 0} thích): "${compactClip(r.text, 220)}"`,
      );
    verbatimSocialInteractions.push({
      sortAt: latestAt,
      platform: 'Mạng xã hội X',
      timeLabel: xp.storyDateLabel || liveClockLabel,
      originalTitleOrAuthor: `${xp.authorName} (${xp.authorHandle}) · ${xp.authorRole}`,
      originalBody: compactClip(xp.content, 260),
      mcEntries,
      replyEntries,
    });
  }

  // 5) Reddit
  for (const rp of phone.redditPosts || []) {
    const comments = rp.comments || [];
    const mcCms = comments.filter((c) => c.isMc && c.text?.trim());
    if (!rp.isMc && mcCms.length === 0) continue;
    const latestAt = Math.max(
      rp.createdAt || 0,
      ...mcCms.map((c) => c.createdAt || 0),
    );
    const mcEntries: string[] = [];
    if (rp.isMc) {
      mcEntries.push(
        `  • [${rp.isCloneAccount ? `THREAD REDDIT BẰNG NICK CLONE ẨN DANH ${rp.authorHandle} — CĐM KHÔNG BIẾT LÀ MAIN` : 'THREAD REDDIT THẬT CỦA MAIN'} · ${rp.upvotes} upvotes]: "${compactClip(rp.title, 180)}" — ${compactClip(rp.body, 220)}`,
      );
    }
    for (const c of mcCms) {
      mcEntries.push(
        `  • ${c.authorHandle} [${c.isCloneAccount ? 'BÌNH LUẬN BẰNG NICK CLONE ẨN DANH — CĐM KHÔNG BIẾT LÀ MAIN' : 'BÌNH LUẬN THẬT CỦA MAIN'} · ${c.upvotes} upvotes]: "${compactClip(c.text, 280)}"`,
      );
    }
    const replyEntries = comments
      .filter((c) => !c.isMc && c.text?.trim())
      .slice(0, 10)
      .map((c) => `  • ${c.authorHandle} (${c.upvotes} upvotes): "${compactClip(c.text, 220)}"`);
    verbatimSocialInteractions.push({
      sortAt: latestAt,
      platform: `Reddit (${rp.subreddit})`,
      timeLabel: rp.storyDateLabel || liveClockLabel,
      originalTitleOrAuthor: `${rp.flair} ${compactClip(rp.title, 150)} (bởi ${rp.authorHandle})`,
      originalBody: compactClip(rp.body, 240),
      mcEntries,
      replyEntries,
    });
  }

  // 6) YouTube Reaction, YouTube Trending & Nhạc của Main (comments + nested replies)
  for (const rx of phone.youtubeReactionVideos || []) {
    const comments = rx.comments || [];
    const mcCms = comments.filter(
      (c) =>
        (c.isMc && c.text?.trim()) ||
        (c.replies || []).some((r) => r.isMc && r.text?.trim()),
    );
    if (mcCms.length === 0) continue;
    const latestAt = Math.max(
      rx.createdAt || 0,
      ...mcCms.map((c) => c.createdAt || 0),
    );
    const mcEntries = mcCms.map((c) => {
      const nested = formatMusicReplies(c.replies);
      const tag = c.isMc
        ? c.isCloneAccount
          ? ` [BÌNH LUẬN BẰNG NICK CLONE ẨN DANH ${c.authorHandle || ''} — CĐM KHÔNG BIẾT LÀ MAIN · ${c.likes || 0} thích]`
          : ` [BÌNH LUẬN THẬT CỦA MAIN · ${c.likes || 0} thích]`
        : '';
      return `  • ${c.authorName}${tag}: "${compactClip(c.text, 280)}"${nested.length ? `\n${nested.join('\n')}` : ''}`;
    });
    const replyEntries = comments
      .filter((c) => !mcCms.includes(c) && c.text?.trim())
      .slice(0, 8)
      .map((c) => {
        const nested = formatMusicReplies(c.replies);
        return `  • ${c.authorName} (${c.likes || 0} thích): "${compactClip(c.text, 220)}"${nested.length ? `\n${nested.join('\n')}` : ''}`;
      });
    verbatimSocialInteractions.push({
      sortAt: latestAt,
      platform: 'YouTube Reaction',
      timeLabel: rx.storyDateLabel || liveClockLabel,
      originalTitleOrAuthor: `${rx.channelName} (${rx.channelHandle}) — "${compactClip(rx.title, 140)}"`,
      originalBody: `React "${rx.targetTrackTitle}" (${rx.targetArtistName}) · Quote: "${compactClip(rx.streamerQuote, 180)}"`,
      mcEntries,
      replyEntries,
    });
  }

  for (const rel of phone.musicReleases || []) {
    const comments = rel.comments || [];
    const mcCms = comments.filter(
      (c) =>
        (c.isMc && c.text?.trim()) ||
        (c.replies || []).some((r) => r.isMc && r.text?.trim()),
    );
    if (mcCms.length === 0) continue;
    const latestAt = Math.max(
      rel.createdAt || 0,
      ...mcCms.map((c) => c.createdAt || 0),
    );
    const mcEntries = mcCms.map((c) => {
      const nested = formatMusicReplies(c.replies);
      const tag = c.isMc
        ? c.isCloneAccount
          ? ` [BÌNH LUẬN BẰNG NICK CLONE ẨN DANH ${c.authorHandle || ''} — CĐM KHÔNG BIẾT LÀ MAIN · ${c.likes || 0} thích]`
          : ` [BÌNH LUẬN THẬT CỦA MAIN · ${c.likes || 0} thích]`
        : '';
      return `  • ${c.authorName}${tag}: "${compactClip(c.text, 280)}"${nested.length ? `\n${nested.join('\n')}` : ''}`;
    });
    const replyEntries = comments
      .filter((c) => !mcCms.includes(c) && c.text?.trim())
      .slice(0, 8)
      .map((c) => `  • ${c.authorName} (${c.likes || 0} thích): "${compactClip(c.text, 220)}"`);
    verbatimSocialInteractions.push({
      sortAt: latestAt,
      platform: 'YouTube / Âm nhạc của Main',
      timeLabel: rel.storyTimeLabel || liveClockLabel,
      originalTitleOrAuthor: `"${rel.title}" — ${rel.artistName} (${rel.genre})`,
      originalBody: compactClip(rel.fanBuzzSummary || rel.description || rel.title, 200),
      mcEntries,
      replyEntries,
    });
  }

  // 7) Tin tức Showbiz (newsArticles comments)
  for (const art of phone.newsArticles || []) {
    const comments = art.comments || [];
    const mcCms = comments.filter((c) => c.isMc && c.text?.trim());
    if (mcCms.length === 0) continue;
    const latestAt = Math.max(
      art.createdAt || 0,
      ...mcCms.map((c) => c.createdAt || 0),
    );
    const mcEntries = mcCms.map((c) => {
      const nested = formatMusicReplies(c.replies);
      const tag = c.isCloneAccount
        ? `BÌNH LUẬN BẰNG NICK CLONE ẨN DANH ${c.authorHandle || ''} — CĐM KHÔNG BIẾT LÀ MAIN`
        : 'BÌNH LUẬN THẬT CỦA MAIN';
      return `  • ${c.authorName} [${tag} · ${c.likes || 0} thích]: "${compactClip(c.text, 280)}"${nested.length ? `\n${nested.join('\n')}` : ''}`;
    });
    const replyEntries = comments
      .filter((c) => !c.isMc && c.text?.trim())
      .slice(0, 10)
      .map((c) => `  • ${c.authorName} (${c.likes || 0} thích): "${compactClip(c.text, 220)}"`);
    verbatimSocialInteractions.push({
      sortAt: latestAt,
      platform: `Tin tức Showbiz (${art.sourceOutlet})`,
      timeLabel: art.publishedLabel || liveClockLabel,
      originalTitleOrAuthor: compactClip(art.headline, 160),
      originalBody: compactClip(art.subheadline || art.quoteHighlight || '', 240),
      mcEntries,
      replyEntries,
    });
  }

  verbatimSocialInteractions.sort((a, b) => b.sortAt - a.sortAt);
  const topVerbatimInteractions = verbatimSocialInteractions.slice(0, 6);

  const verifiedCelebrityFollowers = getVerifiedCelebrityFollowersForStory(state, phone);

  // If NOT a POV switch AND no famous NPC/idol is focused AND phone has almost no dynamic data, skip to keep prompt light
  const hasDynamicPhoneData =
    (phone.musicReleases || []).length > 0 ||
    (phone.newsArticles || []).length > 0 ||
    (phone.trendingVideos || []).length > 0 ||
    mainYoutubeActivities.length > 0 ||
    topVerbatimInteractions.length > 0 ||
    verifiedCelebrityFollowers.length > 0 ||
    (phone.posts || []).length > 0 ||
    (phone.economy?.contracts || []).some((c) => c.status === 'active' || c.status === 'completed') ||
    (phone.economy?.studioWavFiles || []).length > 0 ||
    (phone.economy?.wardrobe || []).some((w) => w.equipped) ||
    (phone.economy?.publishedFashionShopProducts || []).length > 0 ||
    Boolean(phone.economy?.companyFounded) ||
    Boolean(state.player?.startingCompany?.enabled) ||
    (phone.recentPhoneToStoryEvents || []).length > 0 ||
    Object.values(phone.dmThreads || {}).some((l) => l.length > 0);
  if (!isPovSwitchTurn && rankedTargets.length === 0 && !hasDynamicPhoneData) {
    return '';
  }

  const prioritySections: string[] = [];
  const backgroundSections: string[] = [];
  const sections = backgroundSections;

  prioritySections.push(
    isPovSwitchTurn
      ? `[ĐỒNG BỘ SHOWBIZ PHONE & KÝ ỨC KHI CẮT CẢNH / CHUYỂN GÓC NHÌN (POV) — ${regionMeta.shortLabel}]`
      : `[NHẬN THỨC BỐI CẢNH SHOWBIZ PHONE HIỆN HÀNH — ${regionMeta.shortLabel}]`,
  );

  // A0. Danh sách Sao / Nghệ sĩ THỰC SỰ ĐANG FOLLOW Main (Ưu tiên cao — KHÔNG BAO GIỜ bị cắt cụt)
  if (verifiedCelebrityFollowers.length > 0) {
    const followerLines = verifiedCelebrityFollowers.slice(0, 18).map((f) => {
      const platLabels = f.platforms
        .map((p) => CELEBRITY_FOLLOWER_PLATFORM_LABELS[p] || p)
        .join('/');
      const groupTag = f.groupOrLabel ? ` · ${f.groupOrLabel}` : '';
      const mutualTag = f.followedBackByMc ? ' · Follow chéo (mutual)' : '';
      return `- ${f.name} (${f.handle}${groupTag} · ${platLabels}${mutualTag}) — Lý do/Sự kiện thật: ${compactClip(f.reason, 150)}`;
    });
    prioritySections.push(
      [
        `[DANH SÁCH SAO / NGHỆ SĨ ĐANG THỰC SỰ FOLLOW ${mc.displayName.toUpperCase()} TRÊN MXH — ĐỒNG BỘ TRÍ NHỚ BẮT BUỘC]:`,
        ...followerLines,
        `RÀNG BUỘC NHẬN THỨC NPC: Mọi ngôi sao/NPC có tên trong danh sách trên ĐỀU ĐANG FOLLOW tài khoản của ${mc.displayName} trên MXH ngoài đời thực. Khi nhân vật đó xuất hiện trong chính văn hoặc cảnh cắt song song, họ BẮT BUỘC nhận thức rõ mình đã theo dõi ${mc.displayName}, biết rõ ${mc.displayName} là ai và từng thấy bài đăng/hoạt động của ${mc.displayName} — TUYỆT ĐỐI CẤM viết kiểu ngơ ngác không biết ${mc.displayName} là ai!`,
      ].join('\n'),
    );
  }

  // A. Region & Main's honest standing (including synced story/trending/billboard chart achievements)
  const storyAchievements = (phone.storyChartAchievements || []).slice(0, 4);
  const mcChartSummaryParts: string[] = [];
  const mcBbBest = (phone.economy?.billboard || []).find((e) => e.isStoryArtist);
  if (mcBbBest) {
    mcChartSummaryParts.push(`Billboard #${mcBbBest.rank} ("${mcBbBest.title}")`);
  }
  for (const ach of storyAchievements) {
    const tag = `${ach.chartName} #${ach.rank} ("${ach.title}")`;
    if (!mcChartSummaryParts.some((s) => s.toLowerCase().includes(ach.chartName.toLowerCase()))) {
      mcChartSummaryParts.push(tag);
    }
  }
  const hasRealChartAchievement = mcChartSummaryParts.length > 0 || mainMilestone.inTop100;

  prioritySections.push(
    `Môi trường & Thị trường: ${regionMeta.label} (báo chí/nguồn chuẩn: ${regionMeta.mediaOutlets.slice(0, 5).join(', ')}).`,
  );
  prioritySections.push(
    `Chỉ số & Thành tích BXH thực tế của Main (${mc.displayName} ${mc.handle}): Insta ${formatCompactCountDot(mainInsta)} · YouTube ${formatCompactCountDot(mainYtSubs)} (${mainMilestone.badgeLabel}) · Spotify ${formatCompactCountDot(mainSpotify)}/tháng${mcChartSummaryParts.length > 0 ? ` · Thành tích BXH/Trending hiện tại: ${mcChartSummaryParts.join(' | ')}` : ''}. ${hasRealChartAchievement ? 'Giữ nhất quán đúng các thứ hạng BXH/Trending đã xác lập ở trên.' : 'TUYỆT ĐỐI KHÔNG thổi phồng thứ hạng ảo trong Top 100 cho Main khi chưa đủ mốc.'}`,
  );
  if (phone.economy?.companyFounded || state.player?.startingCompany?.enabled) {
    const eco = phone.economy;
    const sc = state.player?.startingCompany;
    const coName = eco?.companyName || sc?.name || 'Công ty riêng';
    const coTicker = eco?.companyTicker || sc?.ticker || 'CO';
    const coIndustry =
      COMPANY_INDUSTRY_LABELS[eco?.companyIndustry || sc?.industry || 'record_label'];
    const isIpo = Boolean(eco?.companyIsPublicListed);
    const valUsd = eco?.companyPrivateValuationUsd || sc?.charterCapitalUsd || 0;
    const eqPct = eco?.companyFounderEquityPct ?? 100;
    prioritySections.push(
      `Tư cách CEO / Founder của ${mc.displayName}: Chủ sở hữu công ty "${coName}" (${coTicker}) · Lĩnh vực: ${coIndustry} · Trạng thái: ${isIpo ? `ĐÃ NIÊM YẾT IPO công khai trên sàn chứng khoán (${coTicker})` : `Công ty Tư nhân (CHƯA IPO — Định giá nội bộ ${formatUsd(valUsd)} · Main nắm ${eqPct}% cổ phần · Quỹ công ty ${formatUsd(eco?.companyBalanceUsd ?? sc?.charterCapitalUsd ?? 0)})`}.`,
    );
  }

  // A2. HIGH-PRIORITY: Main's YouTube Comments Sync (never truncated, prioritized for POV & NPC Cutscenes)
  if (mainYoutubeActivities.length > 0) {
    const scoredYtActivities = [...mainYoutubeActivities]
      .map((act) => {
        let relevance = 0;
        if (
          rankedTargets.some((t) =>
            doesYoutubeCommentMatchEntity(act, t.name, t.handle),
          )
        ) {
          relevance += 100;
        }
        if (
          (options?.sceneNpcNames || []).some((n) =>
            doesYoutubeCommentMatchEntity(act, n),
          )
        ) {
          relevance += 80;
        }
        if (
          curUserText &&
          (doesYoutubeCommentMatchEntity(act, curUserText) ||
            /(?:youtube|bình\s*luận|comment|cmt|trending|top\s*1|top\s*2|bxh)/i.test(
              curUserText,
            ))
        ) {
          relevance += 60;
        }
        return { act, relevance };
      })
      .sort(
        (a, b) =>
          b.relevance - a.relevance ||
          (b.act.createdAt || 0) - (a.act.createdAt || 0),
      )
      .slice(0, 6);

    const ytCommentLines = scoredYtActivities.map(({ act }) => {
      const rankLabel = act.videoRank ? `Top #${act.videoRank} Trending` : 'YouTube';
      const mcRankLabel = act.mcTrendingRank
        ? ` | Bối cảnh BXH: ${mc.displayName} đang giữ Top #${act.mcTrendingRank} Trending${act.mcTrendingTitle ? ` ("${compactClip(act.mcTrendingTitle, 45)}")` : ''}`
        : '';
      const timeLabel = act.storyDateLabel ? ` | Mốc thời gian: ${act.storyDateLabel}` : '';
      const matchedVideo = (phone.trendingVideos || []).find((v) => v.id === act.videoId);
      const liveCm = matchedVideo?.comments?.find(
        (cm) => cm.id === act.commentId || (cm.isMc && cm.text.trim() === act.commentText.trim()),
      );
      const heartPart = liveCm?.artistHeartedBy
        ? ` · ❤️ Được ${liveCm.artistHeartedBy} thả tim`
        : '';
      const replyPreview =
        liveCm?.replies && liveCm.replies.length > 0
          ? `\n  • Toàn bộ phản hồi bên dưới bình luận của Main (${liveCm.likes} tim, ${liveCm.replies.length} reply):\n${liveCm.replies
              .slice(0, 10)
              .map(
                (r) =>
                  `    ↳ ${r.authorName}${r.isArtistOwner ? ' [CHỦ KÊNH/NGHỆ SĨ]' : r.isMc ? ' [MAIN]' : ''}: "${compactClip(r.text, 220)}"`,
              )
              .join('\n')}`
          : '';
      return `- [Video ID: ${act.videoId} · ${rankLabel}${mcRankLabel}${timeLabel}]\n  • Kênh / Nghệ sĩ chủ video: ${act.channelName}${act.channelHandle ? ` (${act.channelHandle})` : ''} | Tiêu đề gốc: "${compactClip(act.videoTitle, 120)}"\n  • NGUYÊN VĂN bình luận chính chủ của ${act.mcName} (${act.mcHandle})${heartPart}: "${compactClip(act.commentText, 320)}"${replyPreview}`;
    });

    prioritySections.push(
      `[BÌNH LUẬN YOUTUBE CHÍNH CHỦ CỦA MAIN (${mc.displayName} ${mc.handle}) — ĐỒNG BỘ HAI CHIỀU VÀO TRUYỆN & CẮT CẢNH NPC]\n${ytCommentLines.join('\n')}\n→ QUY TẮC BẮT BUỘC KHI CẮT CẢNH / NHẮC TỚI YOUTUBE: Khi cắt cảnh sang nghệ sĩ chủ video ở trên HOẶC các thành viên/nhóm nhạc liên quan (ví dụ Lisa ↔ BLACKPINK / Jennie / Rosé / Jisoo / LLOUD, hoặc thành viên cùng nhóm/công ty) đang lướt YouTube, xem MV, kiểm tra BXH Trending hay đọc mục bình luận — hoặc khi người chơi nhắc/gợi ý tới bình luận — các NPC PHẢI nhìn thấy tài khoản ${mc.displayName} (${mc.handle}), nhận ra và phản hồi TRỰC TIẾP đúng nội dung & sắc thái bình luận nguyên văn ở trên (khen ngợi, trêu đùa, tôn trọng, cà khịa...) chứ TUYỆT ĐỐI KHÔNG bỏ qua để chỉ phân tích lời bài hát hay nhắc suông vị trí Top 1 / Top 2 trên BXH.`,
    );
  }

  // B. Hot News / Drama / Trending (strictly region-clean, max 2+2 compact items)
  const cleanNews = (phone.newsArticles || [])
    .filter(
      (a) =>
        a?.headline &&
        !isForeignCreatorForRegion(`${a.sourceOutlet} ${a.headline}`, region),
    )
    .slice(0, 2);
  const cleanTrending = (phone.trendingVideos || [])
    .filter(
      (v) =>
        v?.title &&
        !isForeignCreatorForRegion(`${v.channelName} ${v.title}`, region),
    )
    .slice(0, 2);
  if (cleanNews.length > 0 || cleanTrending.length > 0) {
    const buzzLines: string[] = [];
    for (const a of cleanNews) {
      buzzLines.push(
        `- [Báo ${a.sourceOutlet}${a.isBreaking ? ' · NÓNG' : ''}] ${compactClip(a.headline, 95)}`,
      );
    }
    for (const v of cleanTrending) {
      buzzLines.push(
        `- [Trending #${v.rank}] "${compactClip(v.title, 70)}" — ${v.channelName} (${formatCompactCountDot(v.viewsCount)} view)`,
      );
    }
    sections.push(`Chủ đề / Drama / Tin tức đang hot trên Showbiz Phone:\n${buzzLines.join('\n')}`);
  }

  // C. Recent Music Releases & Unreleased Studio .wav files (FULL lyrics + exact cover art metadata + ft. info)
  const recentReleases = (phone.musicReleases || []).slice(0, 2);
  const hasMultiTrackLyrics = recentReleases.some((r) =>
    (r.tracks || []).some((t) => Boolean(t.lyrics?.trim())),
  );
  const hasFullLyricsData =
    hasMultiTrackLyrics || recentReleases.some((r) => Boolean(r.lyrics?.trim()));
  if (recentReleases.length > 0) {
    sections.push(
      `Nhạc mới phát hành gần đây (đầy đủ Full Lyrics từng bài, thông tin ft. & mô tả ảnh bìa thật — khi viết cảnh nghe nhạc/reaction BẮT BUỘC trích nguyên văn cụm 2–4 câu / 4 bar từ đúng track trước khi nhân vật bình phẩm):\n${recentReleases.map((r, idx) => formatReleaseCompactLine(r, idx === 0)).join('\n')}`,
    );
  }
  const unreleasedWavs = (phone.economy?.studioWavFiles || [])
    .filter((w) => !w.releasedToDistro)
    .slice(0, 1);
  if (unreleasedWavs.length > 0) {
    const w = unreleasedWavs[0];
    const wavFeat = w.featuringArtist
      ? ` ft. ${w.featuringArtist}${w.featuringRole ? ` (${compactClip(w.featuringRole, 40)})` : ''}`
      : '';
    const wavCover = w.coverDescription?.trim()
      ? `\n  • Ảnh bìa thật: ${compactClip(w.coverDescription, 220)}`
      : '';
    const wavLyrics = w.lyrics?.trim()
      ? `\n  • FULL LYRICS (.wav Studio):\n${formatFullLyricsForPov(w.lyrics, 2000)}`
      : '';
    sections.push(
      `Bản thu .wav mới trong Phòng thu Studio:\n- ${w.fileName} ("${w.title}"${wavFeat} · ${w.genre} · Chất lượng ${w.audioQualityScore}/100 · Mix: ${w.mixStatus === 'mixed' ? 'Đã mix' : 'Thô'} / Master: ${w.masterStatus === 'mastered' ? 'Đã master' : 'Chưa'} / Phối khí: ${w.arrangementStatus === 'arranged' ? 'Hoàn chỉnh' : 'Nháp'})${wavCover}${wavLyrics}`,
    );
  }

  // C1.5. Đồng bộ ngược MỐC THỜI GIAN ĐIỆN THOẠI -> MẠCH TRUYỆN CHÍNH (chống giật lùi giờ sau khi nhắn tin / lướt MXH)
  const phoneElapsedMins = Math.max(0, Math.round(phone.phoneClockAccumulatedMinutes || 0));
  if (state.memory?.storyClock?.enabled !== false && phoneElapsedMins > 0) {
    const curClockFmt = formatStoryClock(normalizeStoryClock(state.memory?.storyClock));
    const elapsedText = formatPhoneElapsedDurationVi(phoneElapsedMins);
    const startClockLabel = phone.phoneClockStartLabel
      ? ` (từ lúc ${phone.phoneClockStartLabel})`
      : '';
    const lastPhoneAct = phone.phoneClockLastActionSummary
      ? ` — thao tác gần nhất: ${compactClip(phone.phoneClockLastActionSummary, 90)}`
      : '';
    prioritySections.push(
      [
        `[ĐỒNG BỘ THỜI GIAN ĐIỆN THOẠI → MẠCH TRUYỆN CHÍNH]`,
        `- Thời gian HIỆN TẠI trên Điện thoại Showbiz sau khi ${mc.displayName} sử dụng điện thoại: ${curClockFmt.timeStr} · ${curClockFmt.dateStr} (${curClockFmt.period}).`,
        `- Tổng thời gian đã trôi qua trong lúc thao tác điện thoại (DM/MXH/YouTube): +${elapsedText}${startClockLabel}${lastPhoneAct}.`,
        `- QUY TẮC BẮT BUỘC: Hãy kể tiếp mạch truyện TỪ ĐÚNG MỐC ${curClockFmt.timeStr} · ${curClockFmt.dateStr} này (tự nhiên phản ánh khoảng thời gian ${elapsedText} đã trôi qua). TUYỆT ĐỐI KHÔNG giật lùi đồng hồ hay viết bối cảnh quay về khung giờ cũ trước khi dùng điện thoại!`,
      ].join('\n'),
    );
  }

  // C1.6. HIGH-PRIORITY: TỰ ĐỘNG ĐỒNG BỘ NGUYÊN VĂN BÀI ĐĂNG / BÌNH LUẬN THẬT CỦA MAIN & TOÀN BỘ REPLY BÊN DƯỚI TRÊN MỌI APP ĐIỆN THOẠI
  if (topVerbatimInteractions.length > 0) {
    const interBlocks = topVerbatimInteractions.map((it, idx) => {
      const parts = [
        `${idx + 1}) [${it.platform} · ${it.timeLabel}]`,
        `- Bài đăng / Tin tức gốc: ${it.originalTitleOrAuthor}${it.originalBody ? ` — "${it.originalBody}"` : ''}`,
        `- NGUYÊN VĂN bài đăng / bình luận THẬT của ${mc.displayName}:\n${it.mcEntries.join('\n')}`,
        it.replyEntries.length > 0
          ? `- NGUYÊN VĂN toàn bộ phản hồi của nghệ sĩ/chủ kênh & cộng đồng bên dưới:\n${it.replyEntries.join('\n')}`
          : '',
      ].filter(Boolean);
      return parts.join('\n');
    });

    prioritySections.push(
      [
        `[NGUYÊN VĂN TƯƠNG TÁC MXH / BÌNH LUẬN THẬT CỦA MAIN (${mc.displayName} ${mc.handle}) & PHẢN HỒI BÊN DƯỚI — ĐỒNG BỘ TỰ ĐỘNG TỪ ĐIỆN THOẠI SHOWBIZ]`,
        interBlocks.join('\n\n'),
        `→ QUY TẮC BẮT BUỘC TUYỆT ĐỐI: Nếu mạch truyện hiện tại hoặc phản ứng của NPC/netizen/nghệ sĩ đề cập tới bất kỳ bài đăng, tin tức hay bình luận nào ở trên, BẮT BUỘC phải giữ đúng 100% NGUYÊN VĂN bài gốc, câu bình luận/bài đăng thật của ${mc.displayName} và các phản hồi bên dưới. TUYỆT ĐỐI CẤM tự bịa nội dung bình luận khác hoặc làm sai lệch lời ${mc.displayName} đã gõ trên điện thoại!`,
      ].join('\n'),
    );
  }

  // C2. Đồng bộ ngược Phone -> Truyện (Hợp đồng / kèo ft. đang làm & diễn biến gần nhất trên Điện thoại Showbiz)
  const activeContracts = (phone.economy?.contracts || [])
    .filter((c) => c.status === 'active')
    .slice(0, 4);
  const recentPhoneEvents = (phone.recentPhoneToStoryEvents || []).slice(0, 6);
  if (activeContracts.length > 0 || recentPhoneEvents.length > 0) {
    const syncLines: string[] = [];
    for (const c of activeContracts) {
      const ftInfo = c.featuringArtist
        ? ` · Ft. ${c.featuringArtist}${c.linkedTrackTitle ? ` ("${c.linkedTrackTitle}")` : ''}`
        : '';
      syncLines.push(
        `- [Hợp đồng đang thực hiện] ${c.partnerName} — ${c.roleTitle}${ftInfo} (tiến độ ${c.progressPct}%)`,
      );
    }
    for (const ev of recentPhoneEvents) {
      syncLines.push(
        `- [${ev.storyDateLabel || liveClockLabel}] ${compactClip(ev.summary, 420)}`,
      );
    }
    prioritySections.push(
      `Đồng bộ Phone → Cốt truyện (trạng thái & sự kiện mới phát sinh trên Showbiz Phone):\n${syncLines.join('\n')}`,
    );
  }

  // C3. Recent MC MXH Posts with Images & Structured Visual Metadata (so NPCs & narrator accurately see shoes/outfits/scenes)
  const recentMcImagePosts = (phone.posts || [])
    .filter((p) => p.isMc && (p.imageData || p.imageMeta || p.imageCaption))
    .slice(0, 3);
  if (recentMcImagePosts.length > 0) {
    const postImgLines = recentMcImagePosts.map((p) => {
      const vis = formatVisualImageMetaSummary(p.imageMeta, p.imageCaption);
      return `- [${p.storyDateLabel || 'MXH'}] "${compactClip(p.content, 90)}"${vis ? ` → CHI TIẾT ẢNH THẬT: ${compactClip(vis, 240)}` : ' (có đính kèm ảnh)'} (${p.likes} likes, ${p.comments.length} cmt)`;
    });
    sections.push(
      `Bài đăng MXH có ảnh gần đây của ${mc.displayName} (NPC & lời kể PHẢI bám đúng chi tiết vật thể/màu sắc/thiết kế dưới đây khi nhắc tới ảnh):\n${postImgLines.join('\n')}`,
    );
  }

  // C4. Active Company Projects & Fashion Collections (BST) with Item Catalog & Visual Metadata
  const activeVentures = (phone.economy?.ventures || [])
    .filter((v) => v.status === 'active')
    .slice(0, 4);
  if (activeVentures.length > 0) {
    const ventureLines = activeVentures.map((v) => {
      const snap = computeVentureFinancialSnapshot(v);
      const codeTag = v.dropCode ? `[${v.dropCode}] ` : '';
      const lineTag = v.fashionLine ? ` · ${SHOWBIZ_FASHION_LINE_LABELS[v.fashionLine]}` : '';
      const houseTag = v.fashionHouseName ? ` · Nhà mốt phân phối: ${v.fashionHouseName}` : '';
      const coverVis = formatVisualImageMetaSummary(v.imageMeta);
      const capTag =
        v.maxProductSlots || v.maxTotalUnitsCap
          ? ` · Giới hạn dự án: ${(v.items || []).length}/${v.maxProductSlots || 8} mẫu, ${snap.totalBatchQty}/${v.maxTotalUnitsCap || 3000} sp`
          : '';
      const itemLines = (v.items || []).slice(0, 8).map((it) => {
        const itVis = formatVisualImageMetaSummary(it.imageMeta);
        const originLabel = it.origin === 'custom_design' ? '[Tự thiết kế] ' : '';
        const itemHouseTag =
          it.fashionHouseName && it.fashionHouseName !== v.fashionHouseName
            ? ` [Shop: ${it.fashionHouseName}]`
            : '';
        const designBits = [
          it.material ? `Chất liệu: ${it.material}` : '',
          it.colorPattern ? `Màu: ${it.colorPattern}` : '',
          it.styleVibe ? `Vibe: ${it.styleVibe}` : '',
        ]
          .filter(Boolean)
          .join(' / ');
        const reviewTag = it.expertReview
          ? ` · Chuyên gia thẩm định ${it.expertReview.overallScore}/100 (Hạng ${it.expertReview.grade}: ${it.expertReview.verdictLabel})`
          : '';
        const conceptTag = it.conceptNote ? ` · Ý tưởng: ${compactClip(it.conceptNote, 110)}` : '';
        const tierBadge = `[${FASHION_EDITION_TIER_LABELS[it.editionTier || 'gr']}] `;
        const soldOutTag = it.soldOut || it.soldQty >= it.batchQty ? ' [🔥 SOLD OUT]' : '';
        return `    · ${tierBadge}${originLabel}${it.name}${it.subStyle ? ` (${it.subStyle})` : ''}${itemHouseTag}: ${formatUsd(it.unitPriceUsd)}/sp (vốn ${formatUsd(it.unitCostUsd)}) · đã bán ${it.soldQty}/${it.batchQty}${soldOutTag}${designBits ? ` · ${compactClip(designBits, 150)}` : ''}${itVis && !designBits ? ` · Thiết kế: ${compactClip(itVis, 150)}` : ''}${reviewTag}${conceptTag}`;
      });
      const finSummary = snap.hasItems
        ? `Tiến độ bán ${snap.totalSoldQty}/${snap.totalBatchQty} sp (${snap.sellThroughPct}%) · Doanh thu ${formatUsd(snap.actualGrossRevenueUsd)} / dự kiến ${formatUsd(snap.projectedGrossRevenueUsd)} · Lãi ròng ${formatUsd(snap.netProfitUsd, { signed: true })}${capTag}`
        : `Vốn ${formatUsd(v.investedUsd)} · Định giá ${formatUsd(v.valuationUsd)} · Lãi lũy kế ${formatUsd(v.totalProfitUsd, { signed: true })}${capTag}`;
      return [
        `- ${codeTag}${v.name}${lineTag}${houseTag} (${finSummary})${coverVis ? ` | Hình ảnh BST: ${compactClip(coverVis, 160)}` : ''}`,
        ...itemLines,
      ].join('\n');
    });
    sections.push(
      `Dự án Công ty & Bộ Sưu Tập Thời trang (BST) đang vận hành của ${mc.displayName} (đã niêm yết trên Shop nhà mốt tương ứng — NPC & truyền thông nhận diện đúng tên mẫu, nhà mốt, chất liệu, phối màu, đánh giá chuyên gia, giá bán & sức tiêu thụ):\n${ventureLines.join('\n')}`,
    );
  }

  // C4b. Main's Equipped 7-Slot Wardrobe / Outfit Loadout (Tủ đồ & Trang bị trên người Main)
  const equippedWardrobe = (phone.economy?.wardrobe || []).filter((w) => w.equipped);
  if (equippedWardrobe.length > 0) {
    const slotLines: string[] = [];
    for (const slot of WARDROBE_SLOT_ORDER) {
      const slotItems = equippedWardrobe.filter((w) => w.slot === slot);
      if (slotItems.length === 0) continue;
      const formatted = slotItems
        .map((it) => {
          const ownTag = it.source === 'mc_venture_release' ? ' [Thiết kế riêng của Main]' : '';
          const details = [it.colorPattern, it.material].filter(Boolean).join(', ');
          return `${it.brandName} ${it.name}${ownTag}${details ? ` (${compactClip(details, 80)})` : ''}`;
        })
        .join(' + ');
      slotLines.push(`- ${WARDROBE_SLOT_LABELS[slot]}: ${formatted}`);
    }
    if (slotLines.length > 0) {
      prioritySections.push(
        `[TRANG PHỤC & TRANG BỊ HIỆN TẠI TRÊN NGƯỜI ${mc.displayName.toUpperCase()} (${equippedWardrobe.length} món đang mặc/đeo)]\n${slotLines.join('\n')}\n→ Khi miêu tả ngoại hình, xuất hiện sự kiện, gặp gỡ NPC hoặc paparazzi chụp ảnh, ưu tiên bám đúng outfit/giày/kính/dây chuyền/đồng hồ/trang sức/phụ kiện ở trên (trừ khi cảnh truyện chủ động thay đồ).`,
      );
    }
  }

  // C5. Owned Ultra-Luxury & International Real Estate Portfolio (LA, Hàn Quốc, Nhật Bản, Trung Quốc, Châu Âu...)
  const ownedRe = phone.economy?.realEstate || [];
  if (ownedRe.length > 0) {
    const recentSceneText = [
      (state.turns || []).slice(-3).map((t) => `${t.user || ''} ${t.assistant || ''}`).join(' '),
      phone.lastSyncedStoryLocation || '',
      state.world?.setting || '',
    ]
      .join(' ')
      .toLowerCase();

    const matchedCountryProps = ownedRe.filter((p) => {
      const hay = `${p.country || ''} ${p.city || ''} ${p.location || ''}`.toLowerCase();
      if (/(hàn quốc|seoul|hannam|cheongdam|gangnam|korea)/i.test(recentSceneText) && /(hàn quốc|seoul|korea|hannam|cheongdam)/i.test(hay)) return true;
      if (/(nhật bản|tokyo|minato|roppongi|shibuya|japan)/i.test(recentSceneText) && /(nhật bản|tokyo|japan|minato|roppongi|shibuya)/i.test(hay)) return true;
      if (/(trung quốc|thượng hải|bắc kinh|hồng kông|shanghai|beijing|hong kong|china)/i.test(recentSceneText) && /(trung quốc|thượng hải|bắc kinh|hồng kông|shanghai|beijing|hong kong|china)/i.test(hay)) return true;
      if (/(los angeles|beverly|holmby|hidden hills|bel air|malibu|hollywood|\bla\b)/i.test(recentSceneText) && /(los angeles|beverly|holmby|hidden hills|bel air|malibu|hollywood|mỹ)/i.test(hay)) return true;
      if (/(paris|pháp|london|anh)/i.test(recentSceneText) && /(paris|pháp|london|anh)/i.test(hay)) return true;
      return false;
    });

    const reLines = ownedRe.slice(0, 8).map((p) => {
      const locTag = [p.city, p.country].filter(Boolean).join(', ') || p.location;
      const lawTag = p.lawyerDelegated ? ' [Mua qua ủy quyền luật sư bảo mật]' : '';
      return `- ${p.name} (${locTag} · ${p.location}) — Định giá ${formatUsd(p.estimatedValueUsd)}${lawTag}`;
    });
    const activeCountryHint =
      matchedCountryProps.length > 0
        ? `\n  → LƯU Ý BỐI CẢNH HIỆN TẠI: ${mc.displayName} ĐANG SỞ HỮU tư dinh ngay tại khu vực đang diễn ra truyện (${matchedCountryProps.map((x) => `"${x.name}" tại ${x.location}`).join('; ')}), hãy ưu tiên dùng làm nơi lưu trú/tiếp khách/sinh hoạt tự nhiên thay vì ở khách sạn trừ khi cốt truyện yêu cầu.`
        : '';
    sections.push(
      `Danh mục Bất động sản sở hữu của ${mc.displayName} (LA siêu sang & quốc tế):\n${reLines.join('\n')}${activeCountryHint}`,
    );
  }

  // D. Compact Chart Leaders Snapshot (YouTube 1-100 & Spotify)
  const topYtStr = ytBoardClean
    .filter((c) => !c.isMain)
    .slice(0, 3)
    .map((c) => `#${c.rank} ${c.name} (${formatCompactCountDot(c.subscribers)})`)
    .join(', ');
  const topSpStr = spotifyGlobal
    .filter((s) => !isForeignCreatorForRegion(`${s.artist} ${s.title}`, region))
    .slice(0, 3)
    .map((s) => `#${s.rank} "${s.title}" - ${s.artist}`)
    .join(', ');
  const albumChartBoard = phone.economy?.albums || [];
  const mainAlbumEntries = albumChartBoard
    .filter((a) => a.isStoryArtist || mc.keySet.has(normalizeCharacterKey(a.artist)))
    .slice(0, 2);
  const topAlbumStr = (
    mainAlbumEntries.length > 0 ? mainAlbumEntries : albumChartBoard.slice(0, 2)
  )
    .map(
      (a) =>
        `#${a.rank} "${a.title}" (${getMusicReleaseProjectLabel(a.releaseType)}${a.trackCount ? ` ${a.trackCount} bài` : ''}) - ${a.artist}`,
    )
    .join(', ');
  const mainSpotifyAlbum = (phone.spotifyCharts?.albums_100 || []).find(
    (a) => a.isMcTrack,
  );
  const albumNote =
    topAlbumStr || mainSpotifyAlbum
      ? ` | BXH Album/Mixtape riêng (${topAlbumStr || ''}${mainSpotifyAlbum ? `${topAlbumStr ? '; ' : ''}Spotify Albums #${mainSpotifyAlbum.rank} "${mainSpotifyAlbum.title}"` : ''})`
      : '';
  const dailyBbBoard = phone.economy?.billboardDaily || [];
  const mainDailyBb = dailyBbBoard
    .filter((e) => e.isStoryArtist || mc.keySet.has(normalizeCharacterKey(e.artist)))
    .slice(0, 2);
  const dailyBbItems = (
    mainDailyBb.length > 0 ? mainDailyBb : dailyBbBoard.slice(0, 2)
  ).map((e) => {
    const pct =
      typeof e.streamDeltaPct === 'number'
        ? `${e.streamDeltaPct >= 0 ? '+' : ''}${e.streamDeltaPct.toFixed(1)}%`
        : '';
    const absDelta =
      typeof e.streamDelta === 'number' && e.streamDelta !== 0
        ? `${e.streamDelta > 0 ? '+' : '-'}${formatCompactCountDot(Math.abs(e.streamDelta))}`
        : '';
    const moveStr = pct ? ` [${absDelta ? `${absDelta} / ` : ''}${pct}]` : '';
    return `#${e.rank} "${e.title}" - ${e.artist} (${e.streamsLabel}${moveStr})`;
  });
  const dailyBbNote =
    dailyBbItems.length > 0
      ? ` | Billboard Ngày${phone.economy?.lastDailyBillboardCycleLabel ? ` (${phone.economy.lastDailyBillboardCycleLabel})` : ''}: ${dailyBbItems.join(', ')}`
      : '';
  const mainIgRankEntry = (phone.instagramTop100 || []).find((e) => e.isMain);
  const igRankNote = mainIgRankEntry
    ? ` | Top 100 Instagram Followers (${mc.displayName} hạng #${mainIgRankEntry.rank}/100 · ${formatCompactCountDot(mainIgRankEntry.followers)} follow)`
    : '';
  if (topYtStr || topSpStr || dailyBbNote || albumNote || igRankNote) {
    sections.push(
      `Diễn biến BXH khu vực (lưu ý: Mixtape/Album/EP xếp ở BXH Album/Mixtape riêng, còn từng bài lẻ bên trong xếp riêng trên BXH bài hát): YouTube (${topYtStr || 'Top 100'})${topSpStr ? ` | Spotify Global (${topSpStr})` : ''}${dailyBbNote}${albumNote}${igRankNote}.`,
    );
  }

  // D2. Celebrity Relationship & Gossip Status Radar (MXH -> Story continuity)
  const celebRels = (phone.celebrityRelationships || []).slice(0, 8);
  if (celebRels.length > 0) {
    const relLines = celebRels.map((r) => {
      const partnerPart = r.partnerName ? ` cùng ${r.partnerName}` : '';
      const datePart = r.storyDateLabel ? ` [${r.storyDateLabel}]` : '';
      return `- ${r.artistName}: ${r.statusLabel}${partnerPart}${datePart} — ${compactClip(r.headline || r.detail, 110)}`;
    });
    sections.push(
      `Tình trạng hẹn hò / tin đồn / kết hôn của nghệ sĩ top trên MXH (đồng bộ theo in-game time, không lặp tin cũ như tin mới):\n${relLines.join('\n')}`,
    );
  }

  // D3. Threads Global World & Fan Rumor Buzz
  const hotThreads = (phone.threadsPosts || []).slice(0, 4);
  if (hotThreads.length > 0) {
    const thLines = hotThreads.map(
      (t) =>
        `- ${t.authorTag}${t.marketTag ? ` [${t.marketTag.toUpperCase()}]` : ''}${t.targetName ? ` (${t.targetName})` : ''}: "${compactClip(t.content, 120)}" (${t.replies.length} bình luận)`,
    );
    sections.push(
      `Thảo luận & tin đồn đang nóng trên Threads (đa thị trường & Showbiz):\n${thLines.join('\n')}`,
    );
  }

  // D3b. YouTube Streamer / Creator Music Reactions
  const recentReactions = (phone.youtubeReactionVideos || []).slice(0, 3);
  if (recentReactions.length > 0) {
    const rxLines = recentReactions.map(
      (v) =>
        `- ${v.channelName} (${v.channelHandle}) react "${v.targetTrackTitle}" (${v.targetArtistName} · ${v.genre}) [${v.scoreOutOf10}/10 · ${formatCompactCountDot(v.viewsCount)} views]: "${compactClip(v.streamerQuote, 115)}"`,
    );
    sections.push(
      `Video Streamer / Creator Reaction âm nhạc mới nhất trên YouTube:\n${rxLines.join('\n')}`,
    );
  }

  // D3c. X (Twitter) & Reddit Buzz synced with Story
  const hotXPosts = (phone.xPosts || []).slice(0, 3);
  const hotRedditPosts = (phone.redditPosts || []).slice(0, 2);
  if (hotXPosts.length > 0 || hotRedditPosts.length > 0) {
    const xrLines: string[] = [];
    for (const xp of hotXPosts) {
      xrLines.push(
        `- [X] ${xp.authorName} (${xp.authorHandle}): "${compactClip(xp.content, 120)}" (${formatCompactCountDot(xp.likes)} likes · ${formatCompactCountDot(xp.retweets)} RT)`,
      );
    }
    for (const rp of hotRedditPosts) {
      xrLines.push(
        `- [Reddit ${rp.subreddit}] "${compactClip(rp.title, 100)}" (${rp.upvotes} upvotes · ${rp.comments.length} bình luận phân tích)`,
      );
    }
    sections.push(
      `Dòng thời gian X & Thảo luận chuyên sâu Reddit đang chú ý:\n${xrLines.join('\n')}`,
    );
  }

  // D3d. Latest Daily Music Distribution Revenue Summary
  const latestRev = (phone.dailyRevenueReports || [])[0];
  if (latestRev && latestRev.totalUsd > 0) {
    const sign = latestRev.deltaUsd >= 0 ? '+' : '-';
    const topRel = latestRev.releases[0];
    sections.push(
      `Doanh thu phân phối nhạc ngày gần nhất (${latestRev.dateLabel}): Tổng $${latestRev.totalUsd.toLocaleString('en-US', { maximumFractionDigits: 2 })} (${sign}$${Math.abs(latestRev.deltaUsd).toLocaleString('en-US', { maximumFractionDigits: 2 })} / ${latestRev.deltaPct >= 0 ? '+' : ''}${latestRev.deltaPct}% vs ngày trước; Spotify $${latestRev.spotifyTotalUsd.toFixed(0)}, YouTube $${latestRev.youtubeTotalUsd.toFixed(0)}, DSP khác $${latestRev.appleOtherTotalUsd.toFixed(0)})${topRel ? ` · Dẫn đầu: "${topRel.title}" ($${topRel.totalUsd.toFixed(0)})` : ''}.`,
    );
  }

  // D4. Active Showbiz Beefs & Two-Way Fame / PR Acceleration
  const activeBeefs = (phone.beefs || [])
    .filter((b) => b.status !== 'ended')
    .slice(0, 3);
  if (activeBeefs.length > 0) {
    const beefMeta = computeActiveBeefFameMultiplier(phone);
    const beefLines = activeBeefs.map((b) => {
      const latestRound = b.rounds[0];
      const dissNote = b.dissTrackTitle
        ? ` · Diss Track "${b.dissTrackTitle}" (${b.dissGenre ? resolveMusicGenreProfile(b.dissGenre).shortLabel : 'Hip-Hop'})`
        : '';
      const sentimentText =
        b.publicSentiment === 'mc_favored'
          ? 'dư luận nghiêng về Main'
          : b.publicSentiment === 'backlash_risk'
            ? 'tranh cãi gay gắt / áp lực PR cao'
            : 'dư luận chia hai phe';
      return `- Beef với ${b.targetName} (${b.targetHandle}) [Độ nóng ${b.heatLevel}/100 · Fame ×${b.fameVelocityMultiplier} · Áp lực PR ${b.imagePressure}/100 · ${sentimentText}${dissNote}]: ${compactClip(latestRound?.content || b.reason, 130)}`;
    });
    sections.push(
      `Các vụ BEEF Showbiz đang nóng của ${mc.displayName} (Tổng hệ số tăng tốc Fame/Streams hiện tại: ×${beefMeta.multiplier} — tạo hiệu ứng hai chiều: fan hype/chế meme, đối thủ đáp trả, báo chí bùng nổ & áp lực hình ảnh):\n${beefLines.join('\n')}`,
    );
  }

  // E. Per-target Idol / Artist / Streamer / NPC Profile & Prior Interaction Memory
  if (rankedTargets.length > 0) {
    const targetBlocks: string[] = [];
    const charStates = state.memory?.characterStates || [];
    const compNpcs = activeComp?.npcs || [];

    for (const t of rankedTargets) {
      const st = charStates.find((s) => normalizeCharacterKey(s.name) === t.key);
      const compNpc = compNpcs.find((n) => normalizeCharacterKey(n.name) === t.key);
      const matchedContact = (phone.contacts || []).find(
        (c) => normalizeCharacterKey(c.name) === t.key,
      );
      const famProx = resolveShowbizContactFamiliarityAndProximity(
        {
          id: matchedContact?.id || t.contact?.id || `pov_${t.key}`,
          name: t.name,
          relation: matchedContact?.relation || compNpc?.relationships || '',
          contactChannel: matchedContact?.contactChannel,
          memoryNotes: matchedContact?.memoryNotes,
          role: t.role || compNpc?.role || '',
        },
        state,
      );

      const estSubs =
        t.youtubeSubs ??
        (t.followers ? Math.round(t.followers * 0.36) : 0);
      const tMilestone = evaluateSubMilestoneStatus(
        estSubs,
        ytCutoff,
        t.youtubeRank ?? null,
      );
      const standingParts = [
        t.role || compNpc?.role || '',
        t.followers ? `IG ${formatCompactCountDot(t.followers)}` : '',
        estSubs > 0 ? `YT ${formatCompactCountDot(estSubs)} (${tMilestone.badgeLabel})` : '',
        t.spotifyRank ? `Spotify #${t.spotifyRank}` : '',
      ].filter(Boolean);

      const matchedFollowingStar =
        findMatchingCelebrityFollower(verifiedCelebrityFollowers, t.name) ||
        (t.handle
          ? findMatchingCelebrityFollower(verifiedCelebrityFollowers, t.handle)
          : undefined);

      const effectiveFamiliarityLabel = matchedFollowingStar
        ? `ĐÃ BIẾT & ĐANG FOLLOW MXH CỦA MAIN (${matchedFollowingStar.handle} · ${matchedFollowingStar.platforms.map((p) => CELEBRITY_FOLLOWER_PLATFORM_LABELS[p] || p).join('/')} — Lý do thật: ${compactClip(matchedFollowingStar.reason, 110)})`
        : famProx.familiarityLabel;

      const stateParts = [
        `Mức độ quen biết với Main: ${effectiveFamiliarityLabel}`,
        `Vị trí/Khoảng cách: ${famProx.proximityLabel}`,
        st?.location ? `Vị trí hiện tại: ${compactClip(st.location, 45)}` : '',
        st?.mood ? `Tâm trạng: ${compactClip(st.mood, 40)}` : '',
        st?.status ? `Trạng thái: ${compactClip(st.status, 55)}` : '',
        compNpc?.personality ? `Tính cách: ${compactClip(compNpc.personality, 65)}` : '',
      ].filter(Boolean);

      const header = `- ${t.name}${t.handle ? ` (${t.handle})` : ''}${t.isSwitchedPovTarget ? ' [POV ĐANG CẮT CẢNH]' : ''}${matchedFollowingStar ? ' [ĐANG FOLLOW MAIN TRÊN MXH]' : ''}${standingParts.length ? ` — ${standingParts.join(' · ')}` : ''}${stateParts.length ? `\n  • Bối cảnh riêng: ${stateParts.join(' | ')}` : ''}`;
      const memLines = collectMainNpcInteractionMemory(
        state,
        phone,
        t,
        mc,
        mainYoutubeActivities,
      );
      if (matchedFollowingStar) {
        memLines.unshift(
          `  • TRẠNG THÁI MXH BẮT BUỘC NHỚ: ${t.name} ĐANG FOLLOW tài khoản của ${mc.displayName} (${matchedFollowingStar.reason}) — BẮT BUỘC biết rõ ${mc.displayName} là ai và từng thấy hoạt động của ${mc.displayName}, TUYỆT ĐỐI CẤM tỏ vẻ xa lạ/không biết.`,
        );
      }
      targetBlocks.push(`${header}\n${memLines.join('\n')}`);
    }

    prioritySections.push(
      `Hồ sơ & Ký ức tương tác trước đó với Idol / Nghệ sĩ / Streamer / NPC trong cảnh:\n${targetBlocks.join('\n')}`,
    );
  }

  // F. Independent POV & Continuity Rules
  prioritySections.push(
    [
      'Quy tắc nhập vai khi cắt cảnh / chuyển góc nhìn Showbiz:',
      `- Thế giới vận hành độc lập theo đúng khu vực ${regionMeta.shortLabel}: Idol/nghệ sĩ/streamer có lịch trình, cá tính, vị thế và câu chuyện riêng (tour, thu âm, stream, báo chí) — KHÔNG viết như thể mọi suy nghĩ hay cuộc trò chuyện của họ đều xoay quanh Main.`,
      '- KIỂM CHỨNG GẶP GỠ & KHOẢNG CÁCH: Nếu hồ sơ trên ghi "Chưa từng gặp / Chưa quen biết" hoặc "KHÔNG ở cùng nơi", TUYỆT ĐỐI CẤM tự giả định nhân vật đang ở cạnh Main hay đã quen thân với Main.',
      '- QUY TẮC NHẬN THỨC SAO ĐANG FOLLOW MAIN & THỰC TẾ NGÀNH GIẢI TRÍ: (1) Nếu một ngôi sao/NPC có tên trong [DANH SÁCH SAO / NGHỆ SĨ ĐANG THỰC SỰ FOLLOW] ở trên, nhân vật đó BẮT BUỘC nhận thức rõ mình đã follow tài khoản MXH của Main, biết Main là ai và từng thấy hoạt động của Main — TUYỆT ĐỐI CẤM viết kiểu ngơ ngác không biết Main là ai; (2) Ngược lại, Idol K-Pop top đầu (như BLACKPINK, BTS, IVE...) ngoài đời giữ nguyên tắc 0 Following — KHÔNG tự viết họ bấm follow Main chỉ vì lọt BXH hay ra nhạc mới trừ khi đã collab chung hoặc thân thiết/hẹn hò bí mật thật trong chính văn.',
      '- Nối tiếp ký ức tự nhiên: Nếu ở trên có lịch sử DM, chat nhóm, bình luận MXH/nhạc, bình luận YouTube chính chủ hoặc trí nhớ truyện với Main, nhân vật ĐƯỢC PHÉP và PHẢI nhớ chính xác chi tiết đó mà không tự mâu thuẫn.',
      '- QUY TẮC PHẢN HỒI BÌNH LUẬN YOUTUBE CỦA MAIN: Nếu ở mục [BÌNH LUẬN YOUTUBE CHÍNH CHỦ CỦA MAIN] có bình luận của Main dưới video của NPC đó (hoặc nghệ sĩ cùng nhóm như BLACKPINK / Lisa), khi cắt cảnh sang họ đang xem YouTube/BXH hoặc khi người chơi nhắc tới, PHẢI để họ nhận ra và bàn luận trực tiếp về nội dung bình luận đó chứ không chỉ phân tích lời bài hát hay nhắc thứ hạng Top 1 / Top 2.',
      '- QUY TẮC NGHE NHẠC, TRÍCH DẪN NGUYÊN VĂN 2–4 CÂU (4 BAR) & ĐÚNG ẢNH BÌA THẬT: Mỗi khi có cảnh NPC / Idol / producer / đồng nghiệp nghe nhạc, reaction, bình luận trên MXH/YouTube/Spotify hoặc cắt cảnh sang nhân vật khác đang bật bài hát đã phát hành / bản thu .wav của Main, AI BẮT BUỘC trích dẫn trực tiếp NGUYÊN VĂN từng cụm 2–4 câu (tương đương 4 bar) từ Full Lyrics ở trên (đặt rõ trong ngoặc kép "..." hoặc blockquote `> ...`) NGAY TRƯỚC KHI nhân vật nêu cảm nghĩ. Hãy giữ nhịp nghe sống động: nghe tới cụm 2–4 câu (4 bar) -> hiện nguyên văn cụm đó -> NPC/khán giả phản ứng, biểu cảm & bình phẩm ngay đoạn đó (lặp lại qua 2–3 đoạn đắt giá của bài hát), kết hợp nhận xét giai điệu, vibe, phối khí, âm thanh và nghệ sĩ ft. TUYỆT ĐỐI CẤM chỉ tóm tắt chung chung kiểu "lời rap buồn và sâu lắng" mà không hiện nguyên văn ca từ, CẤM sửa chữ/cắt cụt "..."/bịa lời, KHÔNG yêu cầu người chơi dán lại lyric/ảnh bìa, và TUYỆT ĐỐI KHÔNG tự bịa ảnh bìa khác với mô tả ảnh bìa thật ở trên. Với EP / Mixtape / Album nhiều bài: mỗi track được nhắc tới BẮT BUỘC trích nguyên văn từ ĐÚNG khối Full Lyrics riêng của chính track đó — TUYỆT ĐỐI KHÔNG trộn lời giữa các track khác nhau.',
      '- Nếu chưa có tương tác trước đó và Main vẫn ở giai đoạn Mục tiêu triệu sub / Ngoài Top 100, tuyệt đối không cho siêu sao tự nhiên biết rõ hay săn đón Main vô lý.',
    ].join('\n'),
  );

  // Enforce token/char cap while NEVER truncating high-priority Verbatim Main Social Interactions, YouTube Main Comments, Target NPC Memory, Phone->Story Events, or POV Rules
  const MAX_SHOWBIZ_POV_CHARS = hasMultiTrackLyrics
    ? topVerbatimInteractions.length > 0 || mainYoutubeActivities.length > 0
      ? 10400
      : 8200
    : hasFullLyricsData || unreleasedWavs.length > 0
      ? topVerbatimInteractions.length > 0 || mainYoutubeActivities.length > 0
        ? 8600
        : 6200
      : topVerbatimInteractions.length > 0
        ? 6400
        : recentPhoneEvents.length > 0 || mainYoutubeActivities.length > 0
          ? 4200
          : 2400;

  const priorityHead = prioritySections.slice(0, -1);
  const priorityRulesTail = prioritySections[prioritySections.length - 1];
  const fullJoined = [
    ...priorityHead,
    ...backgroundSections,
    priorityRulesTail,
  ]
    .filter(Boolean)
    .join('\n\n');

  if (fullJoined.length <= MAX_SHOWBIZ_POV_CHARS) {
    return fullJoined;
  }

  // Keep ALL priority sections intact and fit as many background sections as budget allows
  const coreText = [...priorityHead, priorityRulesTail].filter(Boolean).join('\n\n');
  const remainingBudget = MAX_SHOWBIZ_POV_CHARS - coreText.length - 24;
  if (remainingBudget <= 200) {
    return coreText;
  }

  const keptBackground: string[] = [];
  let usedBg = 0;
  for (const bg of backgroundSections) {
    if (!bg) continue;
    if (usedBg + bg.length + 2 <= remainingBudget) {
      keptBackground.push(bg);
      usedBg += bg.length + 2;
    } else {
      const avail = remainingBudget - usedBg;
      if (avail >= 260) {
        keptBackground.push(`${bg.slice(0, avail - 18).trim()}\n[...đã rút gọn]`);
      }
      break;
    }
  }

  return [...priorityHead, ...keptBackground, priorityRulesTail]
    .filter(Boolean)
    .join('\n\n');
}
