import type {
  ArkState,
  ShowbizAccountType,
  ShowbizFanCommentTone,
  ShowbizMusicComment,
  ShowbizMusicCommentReply,
  ShowbizMusicRelease,
  ShowbizNewsArticle,
  ShowbizNewsCategory,
  ShowbizPhonePost,
  ShowbizPhoneState,
  ShowbizReactionCreatorStyle,
  ShowbizRedditComment,
  ShowbizRedditPost,
  ShowbizThreadsPost,
  ShowbizThreadsReply,
  ShowbizThreadsReplyTone,
  ShowbizTrendingCategory,
  ShowbizTrendingItem,
  ShowbizXPost,
  ShowbizXPostCategory,
  ShowbizXReply,
  ShowbizYoutubeReactionVideo,
} from '../types/ark';
import { callAiJsonOrTextDetailed, emitProxyLog } from './api';
import {
  buildCloneAwareAiIdentityRule,
  buildShowbizPhoneEffectiveState,
  getActiveSocialIdentity,
  getShowbizMcProfile,
  makeShowbizHandle,
  resolveShowbizPhoneRuntimeSummary,
} from './showbizPhone';
import {
  getShowbizRegionMeta,
  resolveShowbizRegion,
} from './showbizRegionEngine';
import { getStoryClockStamp } from './storyClock';

export interface ShowbizPhoneAiCallResult {
  ok: boolean;
  text: string | null;
  parsedJson: unknown;
  usedFallbackMain: boolean;
  modelUsed?: string;
  errorMessage?: string;
}

/**
 * Rút gọn tên nghệ danh sạch (ví dụ "Wavy ( Trần Thiện )" -> "Wavy")
 * để không bị lặp nguyên chuỗi ngoặc đơn cứng nhắc trên X / Threads / YouTube.
 */
export function getCleanMcStageName(state: ArkState): string {
  const mc = getShowbizMcProfile(state);
  const raw = (mc.name || mc.realName || 'Wavy').trim();
  const stripped = raw.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  return stripped || raw || 'Wavy';
}

/**
 * Tính số lượt thích / upvote tăng thêm tự nhiên cho bình luận của Main
 * mỗi khi AI sinh reply của nghệ sĩ/chủ kênh hoặc cộng đồng, hoặc khi người chơi bấm Reload BL.
 */
export function computeNaturalMcCommentLikesBoost(params: {
  currentLikes?: number;
  newReplyCount?: number;
  hasArtistOrOwnerReply?: boolean;
  isReload?: boolean;
  seed?: string;
}): number {
  const base = Math.max(0, Math.floor(Number(params.currentLikes) || 0));
  const replyCount = Math.max(0, Math.floor(Number(params.newReplyCount) || 0));
  const seedStr = String(params.seed || `${base}-${replyCount}-${Date.now()}`);
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const n = Math.abs(h);

  if (replyCount <= 0 && !params.hasArtistOrOwnerReply && !params.isReload) {
    return Math.max(1, base);
  }

  let boost = 0;
  if (params.hasArtistOrOwnerReply) {
    boost += 85 + (n % 296) + replyCount * (18 + ((n >> 3) % 28));
  } else if (replyCount > 0) {
    boost += 24 + (n % 92) + replyCount * (14 + ((n >> 4) % 24));
  } else if (params.isReload) {
    boost += 18 + (n % 68);
  }

  const nextLikes = base + boost;
  if (base <= 5 && (replyCount > 0 || params.hasArtistOrOwnerReply || params.isReload)) {
    const floorMin = params.hasArtistOrOwnerReply ? 96 : Math.max(28, replyCount * 16 + 18);
    return Math.max(nextLikes, floorMin + (n % 35));
  }
  return nextLikes;
}

function normalizeKey(s?: string): string {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Kiểm tra trong lượt truyện gần đây hoặc trạng thái hiện tại có thực sự phát sinh
 * hoạt động / phát hành / tranh chấp / sự kiện liên quan trực tiếp đến Wavy hay không.
 */
export function hasActiveWavyActivityForX(
  state: ArkState,
  phone: ShowbizPhoneState,
): { active: boolean; summary: string } {
  const stageName = getCleanMcStageName(state);
  const mc = getShowbizMcProfile(state);
  const mcTokens = Array.from(
    new Set(
      [stageName, mc.name, mc.realName, String(mc.handle || '').replace(/^@/, '')]
        .map((x) => normalizeKey(x))
        .filter((x) => x.length >= 3),
    ),
  );

  // 1) Active ongoing beef involving Wavy
  const activeBeef = (phone.beefs || []).find(
    (b) => b.status === 'brewing' || b.status === 'escalating' || b.status === 'viral_peak',
  );
  if (activeBeef) {
    return {
      active: true,
      summary: `Đang có beef/tranh chấp với ${activeBeef.targetName}: "${activeBeef.reason}"`,
    };
  }

  // 2) Recent phone-to-story social/music event (last 3 turns or recent)
  const latestTurn = (state.turns || [])[Math.max(0, (state.turns || []).length - 1)];
  const latestText = `${latestTurn?.user || ''}\n${latestTurn?.assistant || ''}`;
  const latestNorm = normalizeKey(latestText);
  const stamp = getStoryClockStamp(state.memory?.storyClock);

  const recentReleaseToday = (phone.musicReleases || []).find(
    (r) =>
      (Boolean(r.storyTimeLabel) && r.storyTimeLabel!.includes(stamp.dateStr)) ||
      (r.title && latestNorm.includes(normalizeKey(r.title)) && normalizeKey(r.title).length >= 3),
  );
  if (recentReleaseToday) {
    return {
      active: true,
      summary: `${stageName} vừa có hoạt động liên quan sản phẩm "${recentReleaseToday.title}"`,
    };
  }

  // 3) Check if latest turn explicitly mentions a public showbiz/music/X event involving Wavy
  const publicCueRe =
    /(?:ra\s*mat|phat\s*hanh|mv|single|album|mixtape|billboard|trending|spotify|youtube|twitter|x\.com|threads|scandal|drama|beef|collab|concert|san\s*khau|livestream|phong\s*van|giai\s*thuong)/i;
  if (
    latestText.trim().length > 20 &&
    publicCueRe.test(latestNorm) &&
    mcTokens.some((tk) => latestNorm.includes(tk))
  ) {
    return {
      active: true,
      summary: `Diễn biến truyện gần nhất có hoạt động công chúng liên quan ${stageName}.`,
    };
  }

  return { active: false, summary: '' };
}

function sanitizeJsonControlChars(input: string): string {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (escaped) {
      out += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\' && inString) {
      out += ch;
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      out += ch;
      continue;
    }
    if (inString) {
      if (ch === '\n') {
        out += '\\n';
        continue;
      }
      if (ch === '\r') {
        continue;
      }
      if (ch === '\t') {
        out += '\\t';
        continue;
      }
    }
    out += ch;
  }
  return out;
}

function tryJsonParseRelaxed(candidate: string): unknown {
  const trimmed = candidate.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    // try sanitized control chars + trailing comma cleanup
  }
  const cleaned = sanitizeJsonControlChars(trimmed).replace(/,\s*([}\]])/g, '$1');
  try {
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

/**
 * Khi model thinking/reasoning bị cắt cụt JSON giữa chừng ở một mảng (comments/replies/posts/viewerReplies),
 * thu hồi tất cả object con đã hoàn chỉnh bên trong mảng đó thay vì trả null gây lỗi trống!
 */
function recoverTruncatedJsonObject(text: string): Record<string, unknown> | null {
  const arrayKeys = [
    'comments',
    'replies',
    'posts',
    'viewerReplies',
    'items',
    'socialPosts',
    'threadsPosts',
    'xPosts',
    'redditPosts',
    'trendingVideos',
    'reactionVideos',
    'newsArticles',
  ];
  const recovered: Record<string, unknown> = {};
  let foundAny = false;

  for (const key of arrayKeys) {
    const keyRe = new RegExp(`"${key}"\\s*:\\s*\\[`, 'i');
    const m = keyRe.exec(text);
    if (!m) continue;
    const arrStart = m.index + m[0].length;
    const items: unknown[] = [];
    let i = arrStart;
    while (i < text.length) {
      while (i < text.length && /[\s,]/.test(text[i])) i += 1;
      if (i >= text.length || text[i] === ']') break;
      if (text[i] !== '{') {
        i += 1;
        continue;
      }
      let depth = 0;
      let inStr = false;
      let esc = false;
      let endIdx = -1;
      for (let j = i; j < text.length; j += 1) {
        const ch = text[j];
        if (esc) {
          esc = false;
          continue;
        }
        if (ch === '\\' && inStr) {
          esc = true;
          continue;
        }
        if (ch === '"') {
          inStr = !inStr;
          continue;
        }
        if (!inStr) {
          if (ch === '{') depth += 1;
          else if (ch === '}') {
            depth -= 1;
            if (depth === 0) {
              endIdx = j;
              break;
            }
          }
        }
      }
      if (endIdx < 0) break; // Object cuối bị cắt cụt — dừng và giữ các object hoàn chỉnh phía trước
      const objSlice = text.slice(i, endIdx + 1);
      const parsedObj = tryJsonParseRelaxed(objSlice);
      if (parsedObj && typeof parsedObj === 'object') {
        items.push(parsedObj);
      }
      i = endIdx + 1;
    }
    if (items.length > 0) {
      recovered[key] = items;
      foundAny = true;
    }
  }

  // Also try recovering single-object fields like artistReply / streamerReply / mcOwnerReply / mcStreamerReply
  const singleObjKeys = ['artistReply', 'streamerReply', 'mcOwnerReply', 'mcStreamerReply'];
  for (const key of singleObjKeys) {
    const keyRe = new RegExp(`"${key}"\\s*:\\s*\\{`, 'i');
    const m = keyRe.exec(text);
    if (!m) continue;
    const objStart = m.index + m[0].length - 1;
    let depth = 0;
    let inStr = false;
    let esc = false;
    let endIdx = -1;
    for (let j = objStart; j < text.length; j += 1) {
      const ch = text[j];
      if (esc) {
        esc = false;
        continue;
      }
      if (ch === '\\' && inStr) {
        esc = true;
        continue;
      }
      if (ch === '"') {
        inStr = !inStr;
        continue;
      }
      if (!inStr) {
        if (ch === '{') depth += 1;
        else if (ch === '}') {
          depth -= 1;
          if (depth === 0) {
            endIdx = j;
            break;
          }
        }
      }
    }
    if (endIdx > objStart) {
      const parsedObj = tryJsonParseRelaxed(text.slice(objStart, endIdx + 1));
      if (parsedObj && typeof parsedObj === 'object') {
        recovered[key] = parsedObj;
        foundAny = true;
      }
    }
  }

  return foundAny ? recovered : null;
}

function tryExtractJson(raw: string): unknown {
  const strippedThinking = String(raw || '')
    .replace(/<(?:think|thought|reasoning)>[\s\S]*?<\/(?:think|thought|reasoning)>/gi, '')
    .trim();
  const text = strippedThinking || String(raw || '').trim();
  if (!text) return null;

  // 1. Direct parse (relaxed)
  const direct = tryJsonParseRelaxed(text);
  if (direct !== null) return direct;

  // 2. Strip ```json ... ``` fences (try all fenced blocks, preferring the last valid JSON block)
  const fenceRegex = /```(?:json)?\s*([\s\S]*?)```/gi;
  let fenceMatch: RegExpExecArray | null = null;
  let lastParsedFence: unknown = null;
  while ((fenceMatch = fenceRegex.exec(text)) !== null) {
    if (fenceMatch[1]) {
      const p = tryJsonParseRelaxed(fenceMatch[1]);
      if (p !== null) lastParsedFence = p;
    }
  }
  if (lastParsedFence !== null) return lastParsedFence;

  // 3. Extract outermost {...} or [...]
  const firstObj = text.indexOf('{');
  const firstArr = text.indexOf('[');
  let start = -1;
  let endChar = '}';
  if (firstObj >= 0 && (firstArr < 0 || firstObj < firstArr)) {
    start = firstObj;
    endChar = '}';
  } else if (firstArr >= 0) {
    start = firstArr;
    endChar = ']';
  }
  if (start >= 0) {
    const end = text.lastIndexOf(endChar);
    if (end > start) {
      const parsedSlice = tryJsonParseRelaxed(text.slice(start, end + 1));
      if (parsedSlice !== null) return parsedSlice;
    }
  }

  // 4. Truncated JSON recovery for thinking/reasoning proxy models that hit max_tokens
  const recovered = recoverTruncatedJsonObject(text);
  if (recovered !== null) return recovered;

  return null;
}

/**
 * Gọi AI trực tiếp qua "Slot Model — Điện thoại Showbiz".
 * Nếu Slot Điện thoại lỗi hoặc trả rỗng, TỰ ĐỘNG fallback sang Model chính đang hoạt động của Proxy.
 * KHÔNG BAO GIỜ throw lỗi chưa bắt ra ngoài (luôn trả về object kết quả có errorMessage rõ ràng).
 */
export async function callShowbizPhoneAiWithMainFallback(
  state: ArkState,
  promptText: string,
  options?: {
    systemPrompt?: string;
    maxTokens?: number;
    temperature?: number;
    timeoutMs?: number;
    logPrefix?: string;
  },
): Promise<ShowbizPhoneAiCallResult> {
  try {
    const runtime = resolveShowbizPhoneRuntimeSummary(state.config);
    const effectiveState = buildShowbizPhoneEffectiveState(state);
    const sysPrompt =
      options?.systemPrompt ||
      'Bạn là bộ máy mô phỏng mạng xã hội & nghệ sĩ Showbiz chân thực. CHỈ trả về JSON hợp lệ theo đúng schema được yêu cầu, không giải thích thừa, không bọc lời dẫn.';
    const maxTokens = Math.max(2600, options?.maxTokens ?? 3200);
    const timeoutMs = options?.timeoutMs ?? 52_000;
    const logPrefix = options?.logPrefix || '[ShowbizPhoneAI]';

    let slotRes = null as Awaited<ReturnType<typeof callAiJsonOrTextDetailed>> | null;
    if (runtime.isReady) {
      slotRes = await callAiJsonOrTextDetailed(effectiveState, promptText, {
        systemPrompt: sysPrompt,
        maxTokens,
        timeoutMs,
        taskSlot: 'showbizPhone',
        disableThinking: true,
        retryOnTruncatedLength: true,
        logPrefix,
      });
      if (slotRes.ok && slotRes.text) {
        const parsed = tryExtractJson(slotRes.text);
        if (parsed !== null) {
          return {
            ok: true,
            text: slotRes.text,
            parsedJson: parsed,
            usedFallbackMain: false,
            modelUsed: slotRes.modelUsed,
          };
        }
        emitProxyLog(
          `${logPrefix} Model Điện thoại (${slotRes.modelUsed || runtime.effectiveModel}) trả về text không tách được JSON -> kiểm tra fallback Model chính.`,
        );
      }
    }

    // Automatic fallback to main Proxy model if Slot Model failed or returned invalid JSON
    const mainUrl = (state.config?.proxyUrl || '').trim();
    const mainModel = (state.config?.model || '').trim();
    const isDifferentFromSlot =
      !runtime.isReady ||
      mainUrl !== runtime.effectiveProxyUrl ||
      mainModel !== runtime.effectiveModel ||
      runtime.hasCustomKey ||
      runtime.hasCustomEndpoint ||
      (state.config?.apiProtocol || 'openai') !== runtime.effectiveProtocol;

    if (mainUrl && (isDifferentFromSlot || !slotRes?.ok || !tryExtractJson(slotRes?.text || ''))) {
      emitProxyLog(
        `${logPrefix} Chuyển fallback sang Model chính (${mainModel || runtime.effectiveModel || 'default'}).`,
      );
      const mainState: ArkState = {
        ...state,
        config: {
          ...state.config,
          proxyUrl: mainUrl,
          model: mainModel || runtime.effectiveModel,
        },
      };
      const fallbackRes = await callAiJsonOrTextDetailed(mainState, promptText, {
        systemPrompt: sysPrompt,
        maxTokens: Math.max(maxTokens, 3600),
        timeoutMs: Math.max(timeoutMs, 55_000),
        modelOverride: mainModel || undefined,
        disableThinking: true,
        retryOnTruncatedLength: true,
        logPrefix: `${logPrefix}[FallbackMain]`,
      });
      if (fallbackRes.ok && fallbackRes.text) {
        const parsed = tryExtractJson(fallbackRes.text);
        if (parsed !== null) {
          return {
            ok: true,
            text: fallbackRes.text,
            parsedJson: parsed,
            usedFallbackMain: true,
            modelUsed: fallbackRes.modelUsed,
          };
        }
      }
      return {
        ok: false,
        text: fallbackRes.text || slotRes?.text || null,
        parsedJson: null,
        usedFallbackMain: true,
        modelUsed: fallbackRes.modelUsed || slotRes?.modelUsed,
        errorMessage:
          fallbackRes.errorMessage ||
          slotRes?.errorMessage ||
          'Không thể phân tích phản hồi JSON từ Model Điện thoại & Model chính.',
      };
    }

    return {
      ok: false,
      text: slotRes?.text || null,
      parsedJson: null,
      usedFallbackMain: false,
      modelUsed: slotRes?.modelUsed,
      errorMessage:
        slotRes?.errorMessage ||
        (slotRes?.ok
          ? 'Model Điện thoại trả về nội dung không đúng định dạng JSON.'
          : 'Chưa cấu hình Proxy URL cho Slot Điện thoại Showbiz.'),
    };
  } catch (err) {
    return {
      ok: false,
      text: null,
      parsedJson: null,
      usedFallbackMain: false,
      errorMessage:
        err instanceof Error && err.message
          ? err.message
          : 'Lỗi kết nối bất ngờ khi gọi Slot Model Điện thoại.',
    };
  }
}

function buildCompactStoryAndArtistContext(
  state: ArkState,
  phone: ShowbizPhoneState,
  focusArtistName?: string,
): string {
  const stageName = getCleanMcStageName(state);
  const mc = getShowbizMcProfile(state);
  const stamp = getStoryClockStamp(state.memory?.storyClock);
  const lines: string[] = [
    `Ngày giờ hiện tại trong truyện: ${stamp.dateLabel}`,
    `Nhân vật chính (người chơi): ${stageName} (${mc.handle})`,
  ];

  if (focusArtistName) {
    const focusKey = normalizeKey(focusArtistName);
    const contact = (phone.contacts || []).find((c) => {
      const ck = normalizeKey(c.name);
      return ck && (ck === focusKey || ck.includes(focusKey) || focusKey.includes(ck));
    });
    if (contact) {
      const notes = (contact.memoryNotes || []).slice(-2).join('; ');
      lines.push(
        `Hồ sơ nghệ sĩ/chủ kênh "${contact.name}" (${contact.handle}): vai trò=${contact.role || 'Nghệ sĩ'}, quan hệ=${contact.relation || 'Đồng nghiệp Showbiz'}, tiểu sử/ghi chú=${contact.bio || notes || 'Chuyên nghiệp'}.`,
      );
      const dmHistory = (phone.dmThreads?.[contact.id] || []).slice(-3);
      if (dmHistory.length > 0) {
        lines.push(
          `Tin nhắn DM gần đây giữa ${stageName} và ${contact.name}: ${dmHistory
            .map((m) => `${m.isMc || m.senderId === 'mc' ? stageName : contact.name}: "${String(m.text || '').slice(0, 90)}"`)
            .join(' | ')}`,
        );
      }
    }
    const memHits = (state.memory?.entries || [])
      .filter((e) => normalizeKey(`${e.title || ''} ${e.content || ''}`).includes(focusKey))
      .slice(-2);
    for (const mh of memHits) {
      lines.push(`Ký ức liên quan ${focusArtistName}: ${mh.title || ''} — ${String(mh.content || '').slice(0, 160)}`);
    }
  }

  const recentTurns = (state.turns || []).slice(-2);
  if (recentTurns.length > 0) {
    const snippet = recentTurns
      .map((t) => (t.assistant || '').replace(/<[^>]+>[\s\S]*?<\/[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(-240))
      .filter(Boolean)
      .join(' // ');
    if (snippet) {
      lines.push(`Tóm tắt diễn biến truyện rất gần đây: ${snippet}`);
    }
  }

  return lines.join('\n');
}

function sanitizeFanTone(raw: unknown): ShowbizFanCommentTone {
  if (
    raw === 'fan' ||
    raw === 'stan' ||
    raw === 'netizen' ||
    raw === 'hater' ||
    raw === 'critic' ||
    raw === 'npc'
  ) {
    return raw;
  }
  return 'netizen';
}

function sanitizeThreadsTone(raw: unknown): ShowbizThreadsReplyTone {
  if (
    raw === 'ship' ||
    raw === 'skeptic' ||
    raw === 'rumor' ||
    raw === 'defend' ||
    raw === 'tease' ||
    raw === 'spotter'
  ) {
    return raw;
  }
  return 'tease';
}

function sanitizeHandle(raw: unknown, fallbackName: string): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  if (s.startsWith('@') && s.length >= 2) return s.slice(0, 36);
  if (s.length >= 2) return `@${s.replace(/^@+/, '').replace(/\s+/g, '').slice(0, 34)}`;
  return makeShowbizHandle(fallbackName);
}

/* =========================================================================
 * 1. YOUTUBE TRENDING & MC RELEASES — ARTIST/OWNER REPLY + VIEWER COMMENTS
 * ========================================================================= */

export async function generateYoutubeOwnerAndCommunityRepliesWithAi(
  state: ArkState,
  phone: ShowbizPhoneState,
  params: {
    videoTitle: string;
    channelName: string;
    channelHandle: string;
    videoSummary?: string;
    isMcVideo: boolean;
    mcCommentText: string;
    parentCommentAuthor?: string;
    parentCommentText?: string;
  },
): Promise<{
  ok: boolean;
  artistHeartedBy?: string;
  replies: ShowbizMusicCommentReply[];
  errorMessage?: string;
}> {
  const stageName = getCleanMcStageName(state);
  const activeSocial = getActiveSocialIdentity(state);
  const actorIsClone = activeSocial.isClone;
  const actorDisplayName = actorIsClone ? activeSocial.displayName : stageName;
  const actorHandle = actorIsClone ? activeSocial.handle : activeSocial.officialHandle;
  const cloneRule = buildCloneAwareAiIdentityRule(state);
  const clockLabel = getStoryClockStamp(state.memory?.storyClock).dateLabel;
  const now = Date.now();
  const context = buildCompactStoryAndArtistContext(
    state,
    phone,
    params.isMcVideo ? params.parentCommentAuthor : params.channelName,
  );

  const prompt = `${context}
${cloneRule ? `\n${cloneRule}\n` : ''}
BỐI CẢNH VIDEO YOUTUBE:
- Tiêu đề video: "${params.videoTitle}"
- Chủ kênh / Nghệ sĩ đăng video: ${params.channelName} (${params.channelHandle})
- Mô tả ngắn: ${params.videoSummary || 'Video âm nhạc / giải trí trên YouTube'}
- Video này có phải của chính ${stageName} không: ${params.isMcVideo ? 'CÓ' : 'KHÔNG (video của nghệ sĩ/kênh khác)'}
${params.parentCommentText ? `- Bình luận gốc đang được trả lời (${params.parentCommentAuthor}): "${params.parentCommentText}"\n` : ''}- Nội dung bình luận THẬT mà tài khoản ${actorDisplayName} (${actorHandle})${actorIsClone ? ' [NICK CLONE ẨN DANH — người xem bình thường không tích xanh]' : ''} vừa gửi: "${params.mcCommentText}"

YÊU CẦU QUAN TRỌNG:
1. Viết phản hồi tự nhiên bằng tiếng Việt (có thể pha chút tiếng Anh/slang mạng nếu hợp nhân vật quốc tế), BÁM SÁT 100% nội dung bình luận thật "${params.mcCommentText}" và tiêu đề video "${params.videoTitle}".
2. TUYỆT ĐỐI KHÔNG dùng câu văn mẫu rập khuôn, KHÔNG tự bịa số liệu Billboard/Spotify nếu bình luận không nhắc tới. Nếu bình luận ngắn/đùa/bâng quơ (như "zzz", "haha", "ok"), phản ứng tự nhiên kiểu thắc mắc/trêu đùa/hưởng ứng đúng câu đó!
3. SỐ LƯỢNG BẮT BUỘC (KHÔNG ĐƯỢC CẮT NGẮN): ${
    params.isMcVideo
      ? 'Vì đây là kênh của chính nhân vật chính, đặt "artistReply": null và BẮT BUỘC sinh ĐỦ 8 đến 10 "viewerReplies" rôm rả từ fan/khán giả thực sự trả lời trực tiếp câu bình luận trên.'
      : `BẮT BUỘC sinh "artistReply" từ chính chủ kênh/nghệ sĩ ${params.channelName} (đúng tính cách; ${actorIsClone ? `xem ${actorDisplayName} như khán giả bình thường, KHÔNG biết là ${stageName}` : `đúng mối quan hệ thật với ${stageName}`}) KÈM ĐỦ 7 đến 9 "viewerReplies" rôm rả từ cộng đồng mạng/fan nhảy vào rep trực tiếp bình luận đó (tổng cộng 8–10 phản hồi).`
  }

TRẢ VỀ DUY NHẤT JSON:
{
  "artistHearted": true,
  "artistReply": ${
    params.isMcVideo
      ? 'null'
      : `{
    "authorName": "${params.channelName}",
    "authorHandle": "${params.channelHandle}",
    "badgeLabel": "Chủ kênh",
    "text": "Nội dung trả lời chân thực, đúng tính cách nghệ sĩ (1-2 câu)"
  }`
  },
  "viewerReplies": [
    {
      "authorName": "Tên người xem hoặc nghệ sĩ liên quan tự nhiên",
      "authorHandle": "@handle",
      "tone": "fan|stan|netizen|critic|hater|npc",
      "badgeLabel": "tùy chọn hoặc bỏ trống",
      "text": "Phản hồi bám sát trực tiếp bình luận của ${actorDisplayName}"
    }
  ]
}`;

  const res = await callShowbizPhoneAiWithMainFallback(state, prompt, {
    maxTokens: 3800,
    temperature: 0.9,
    logPrefix: '[YT-ReplyAI]',
  });

  if (!res.ok || !res.parsedJson || typeof res.parsedJson !== 'object') {
    return { ok: false, replies: [], errorMessage: res.errorMessage };
  }

  const data = res.parsedJson as Record<string, unknown>;
  const replies: ShowbizMusicCommentReply[] = [];
  let artistHeartedBy: string | undefined;

  if (!params.isMcVideo && data.artistReply && typeof data.artistReply === 'object') {
    const ar = data.artistReply as Record<string, unknown>;
    const text = typeof ar.text === 'string' ? ar.text.trim().slice(0, 320) : '';
    if (text) {
      const aName =
        typeof ar.authorName === 'string' && ar.authorName.trim()
          ? ar.authorName.trim().slice(0, 56)
          : params.channelName;
      const aHandle = sanitizeHandle(ar.authorHandle, params.channelHandle || aName);
      if (data.artistHearted !== false) {
        artistHeartedBy = aName;
      }
      replies.push({
        id: `sb_yt_ai_owner_${now}_${Math.random().toString(36).slice(2, 6)}`,
        authorName: aName,
        authorHandle: aHandle,
        tone: 'npc',
        badgeLabel:
          typeof ar.badgeLabel === 'string' && ar.badgeLabel.trim()
            ? ar.badgeLabel.trim().slice(0, 32)
            : 'Chủ kênh · Nghệ sĩ',
        text,
        likes: 340 + (now % 920),
        verified: true,
        isArtistOwner: true,
        createdAt: now + 500,
        storyTimeLabel: clockLabel,
      });
    }
  }

  const rawViewers = Array.isArray(data.viewerReplies) ? data.viewerReplies : [];
  const viewerCap = params.isMcVideo ? 10 : 9;
  rawViewers.slice(0, viewerCap).forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const o = item as Record<string, unknown>;
    const text = typeof o.text === 'string' ? o.text.trim().slice(0, 320) : '';
    if (!text) return;
    const authorName =
      typeof o.authorName === 'string' && o.authorName.trim()
        ? o.authorName.trim().slice(0, 48)
        : `Viewer ${idx + 1}`;
    replies.push({
      id: `sb_yt_ai_vr_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
      authorName,
      authorHandle: sanitizeHandle(o.authorHandle, authorName),
      tone: sanitizeFanTone(o.tone),
      ...(typeof o.badgeLabel === 'string' && o.badgeLabel.trim()
        ? { badgeLabel: o.badgeLabel.trim().slice(0, 28) }
        : {}),
      text,
      likes: 18 + ((now + idx * 73) % 240),
      createdAt: now + 1000 + idx * 400,
      storyTimeLabel: clockLabel,
    });
  });

  return {
    ok: replies.length > 0,
    ...(artistHeartedBy ? { artistHeartedBy } : {}),
    replies,
  };
}

export async function generateYoutubeAudienceCommentsWithAi(
  state: ArkState,
  phone: ShowbizPhoneState,
  video: ShowbizTrendingItem,
  existingComments: ShowbizMusicComment[],
): Promise<{
  ok: boolean;
  audienceComments: ShowbizMusicComment[];
  mcOwnerReply?: {
    targetCommentId: string;
    artistHeartedBy?: string;
    replies: ShowbizMusicCommentReply[];
  };
  errorMessage?: string;
}> {
  const stageName = getCleanMcStageName(state);
  const clockLabel = getStoryClockStamp(state.memory?.storyClock).dateLabel;
  const now = Date.now();
  const context = buildCompactStoryAndArtistContext(state, phone, video.channelName);
  const existingSnippets = (existingComments || [])
    .slice(0, 8)
    .map((c) => `- ${c.authorName || 'Viewer'}: "${String(c.text || '').slice(0, 80)}"`)
    .join('\n');

  const existingMcComments = (existingComments || []).filter((c) => c.isMc);
  const mcTargetComment = existingMcComments[0];
  const targetIsClone = Boolean(mcTargetComment?.isCloneAccount);
  const targetActorName = targetIsClone
    ? mcTargetComment?.authorName || 'Netizen'
    : stageName;
  const cloneRule = targetIsClone
    ? buildCloneAwareAiIdentityRule(state, {
        isClone: true,
        authorName: targetActorName,
        authorHandle: mcTargetComment?.authorHandle,
      })
    : '';
  const mcNeedsOwnerReply = Boolean(
    mcTargetComment &&
      !video.isMcRelated &&
      !(mcTargetComment.replies || []).some((r) => r.isArtistOwner),
  );

  const prompt = `${context}
${cloneRule ? `\n${cloneRule}\n` : ''}
VIDEO YOUTUBE ĐANG LÀM MỚI BÌNH LUẬN (RELOAD BL):
- Tiêu đề: "${video.title}"
- Kênh: ${video.channelName} (${video.channelHandle})
- Danh mục: ${video.category} · Top #${video.rank} Trending
- Mô tả: ${video.summary || 'Không có'}
${existingSnippets ? `- Một số bình luận đã có (KHÔNG ĐƯỢC LẶP LẠI Ý HOẶC CÂU NÀY):\n${existingSnippets}` : ''}
${
  mcTargetComment
    ? `\nƯU TIÊN CAO NHẤT — BÌNH LUẬN THẬT CỦA ${targetActorName}${targetIsClone ? ' [NICK CLONE ẨN DANH — người xem bình thường]' : ''} ĐANG CÓ DƯỚI VIDEO NÀY: "${mcTargetComment.text}"\nHãy ƯU TIÊN sinh phản hồi trực tiếp nhắm vào câu bình luận này: ${mcNeedsOwnerReply ? `gồm "mcOwnerReply" từ chủ kênh ${video.channelName} + ` : ''}5–6 "mcViewerReplies" từ cộng đồng mạng nhảy vào rep thẳng dưới bình luận đó, KÈM 4–5 "comments" mới (tổng cộng 8–10 bình luận/reply rôm rả mới, KHÔNG cắt ngắn còn 4)!`
    : '\nYÊU CẦU SỐ LƯỢNG: BẮT BUỘC sinh ĐỦ 8 đến 10 bình luận khán giả MỚI HOÀN TOÀN trong mảng "comments", rôm rả, đa dạng góc nhìn (khen/phân tích/đùa/soi chi tiết/nhận xét thật), bám sát đúng tiêu đề và chủ đề video.'
}

QUY TẮC BẮT BUỘC:
- KHÔNG dùng câu văn mẫu chung chung lặp lại, KHÔNG bịa số liệu BXH nếu video không phải chủ đề BXH.
- Tổng số bình luận + reply mới sinh ra PHẢI đạt từ 8 đến 10 nội dung sống động.

TRẢ VỀ DUY NHẤT JSON:
{
  "comments": [
    {
      "authorName": "Tên người xem đa dạng (Việt/Quốc tế phù hợp video)",
      "authorHandle": "@handle",
      "tone": "fan|stan|netizen|critic|hater|npc",
      "badgeLabel": "tùy chọn hoặc rỗng",
      "text": "Nội dung bình luận tự nhiên"
    }
  ]${
    mcTargetComment
      ? `,
  "mcArtistHearted": true${
    !video.isMcRelated
      ? `,
  "mcOwnerReply": {
    "text": "Phản hồi đúng tính cách của ${video.channelName} trả lời bình luận '${mcTargetComment.text}' của ${stageName}"
  }`
      : ''
  },
  "mcViewerReplies": [
    {
      "authorName": "Tên fan/cư dân mạng hoặc nghệ sĩ liên quan",
      "authorHandle": "@handle",
      "tone": "fan|stan|netizen|critic|npc",
      "text": "Phản hồi trực tiếp vào bình luận '${mcTargetComment.text}' của ${stageName}"
    }
  ]`
      : ''
  }
}`;

  const res = await callShowbizPhoneAiWithMainFallback(state, prompt, {
    maxTokens: 3800,
    temperature: 0.92,
    logPrefix: '[YT-ReloadAI]',
  });

  if (!res.ok || !res.parsedJson || typeof res.parsedJson !== 'object') {
    return { ok: false, audienceComments: [], errorMessage: res.errorMessage };
  }

  const data = res.parsedJson as Record<string, unknown>;
  const rawList = Array.isArray(data.comments) ? data.comments : [];
  const audienceComments: ShowbizMusicComment[] = rawList
    .slice(0, 10)
    .map((item, idx): ShowbizMusicComment | null => {
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      const text = typeof o.text === 'string' ? o.text.trim().slice(0, 400) : '';
      if (!text) return null;
      const authorName =
        typeof o.authorName === 'string' && o.authorName.trim()
          ? o.authorName.trim().slice(0, 52)
          : `Khán giả ${idx + 1}`;
      return {
        id: `sb_yt_ai_cm_${video.id}_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        authorName,
        authorHandle: sanitizeHandle(o.authorHandle, authorName),
        tone: sanitizeFanTone(o.tone),
        ...(typeof o.badgeLabel === 'string' && o.badgeLabel.trim()
          ? { badgeLabel: o.badgeLabel.trim().slice(0, 30) }
          : {}),
        text,
        likes: Math.max(8, Math.round(((video.likesCount || 1500) / (25 + idx * 14)) + ((now + idx * 41) % 190))),
        createdAt: now - (10 - idx) * 45_000,
        storyTimeLabel: clockLabel,
        isMc: false,
      };
    })
    .filter((x): x is ShowbizMusicComment => Boolean(x));

  let mcOwnerReply:
    | {
        targetCommentId: string;
        artistHeartedBy?: string;
        replies: ShowbizMusicCommentReply[];
      }
    | undefined;

  if (mcTargetComment) {
    const reps: ShowbizMusicCommentReply[] = [];
    let artistHeartedBy: string | undefined;
    if (!video.isMcRelated && data.mcOwnerReply && typeof data.mcOwnerReply === 'object') {
      const orText = typeof (data.mcOwnerReply as Record<string, unknown>).text === 'string'
        ? String((data.mcOwnerReply as Record<string, unknown>).text).trim().slice(0, 320)
        : '';
      if (orText) {
        if (data.mcArtistHearted !== false) artistHeartedBy = video.channelName;
        reps.push({
          id: `sb_yt_ai_or_${now}_${Math.random().toString(36).slice(2, 6)}`,
          authorName: video.channelName,
          authorHandle: video.channelHandle || makeShowbizHandle(video.channelName),
          tone: 'npc',
          badgeLabel: 'Chủ kênh · Nghệ sĩ',
          text: orText,
          likes: 310 + (now % 650),
          verified: true,
          isArtistOwner: true,
          createdAt: now + 300,
          storyTimeLabel: clockLabel,
        });
      }
    }
    const rawVr = Array.isArray(data.mcViewerReplies) ? data.mcViewerReplies : [];
    rawVr.slice(0, 8).forEach((vr, idx) => {
      if (!vr || typeof vr !== 'object') return;
      const o = vr as Record<string, unknown>;
      const text = typeof o.text === 'string' ? o.text.trim().slice(0, 280) : '';
      if (!text) return;
      const name = typeof o.authorName === 'string' && o.authorName.trim() ? o.authorName.trim().slice(0, 48) : `Viewer ${idx + 1}`;
      reps.push({
        id: `sb_yt_ai_mcvr_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        authorName: name,
        authorHandle: sanitizeHandle(o.authorHandle, name),
        tone: sanitizeFanTone(o.tone),
        text,
        likes: 22 + ((now + idx * 53) % 180),
        createdAt: now + 600 + idx * 250,
        storyTimeLabel: clockLabel,
      });
    });
    if (reps.length > 0) {
      mcOwnerReply = {
        targetCommentId: mcTargetComment.id,
        ...(artistHeartedBy ? { artistHeartedBy } : {}),
        replies: reps,
      };
    }
  }

  return {
    ok: audienceComments.length > 0 || Boolean(mcOwnerReply),
    audienceComments,
    ...(mcOwnerReply ? { mcOwnerReply } : {}),
  };
}

/* =========================================================================
 * 2. YOUTUBE REACTION — STREAMER REPLY + VIEWER COMMENTS
 * ========================================================================= */

export async function generateReactionOwnerAndViewerRepliesWithAi(
  state: ArkState,
  phone: ShowbizPhoneState,
  video: ShowbizYoutubeReactionVideo,
  mcCommentText: string,
): Promise<{
  ok: boolean;
  artistHeartedBy?: string;
  replies: ShowbizMusicCommentReply[];
  errorMessage?: string;
}> {
  const stageName = getCleanMcStageName(state);
  const activeSocial = getActiveSocialIdentity(state);
  const actorIsClone = activeSocial.isClone;
  const actorDisplayName = actorIsClone ? activeSocial.displayName : stageName;
  const actorHandle = actorIsClone ? activeSocial.handle : activeSocial.officialHandle;
  const cloneRule = buildCloneAwareAiIdentityRule(state);
  const clockLabel = getStoryClockStamp(state.memory?.storyClock).dateLabel;
  const now = Date.now();
  const context = buildCompactStoryAndArtistContext(state, phone, video.channelName);

  const prompt = `${context}
${cloneRule ? `\n${cloneRule}\n` : ''}
VIDEO YOUTUBE REACTION:
- Kênh Streamer/Creator: ${video.channelName} (${video.channelHandle}) · Phong cách: ${video.creatorStyle} · ${video.subscribersLabel}
- Tiêu đề video reaction: "${video.title}"
- Bài hát đang được react: "${video.targetTrackTitle}" của ${video.targetArtistName} (Thể loại: ${video.genre})
- Điểm streamer chấm: ${video.scoreOutOf10}/10 · Câu quote streamer: "${video.streamerQuote}"
- Bình luận THẬT mà tài khoản ${actorDisplayName} (${actorHandle})${actorIsClone ? ' [NICK CLONE ẨN DANH — khán giả bình thường]' : ''} vừa để lại dưới video reaction này: "${mcCommentText}"

YÊU CẦU:
1. Viết phản hồi ("streamerReply") của chính chủ kênh ${video.channelName} đúng cá tính streamer/creator (${video.creatorStyle}), bám sát nội dung bình luận thật "${mcCommentText}" và bài hát "${video.targetTrackTitle}". ${actorIsClone ? `Tuyệt đối đối xử với ${actorDisplayName} như người xem bình thường, KHÔNG nhận ra là ${stageName}.` : ''} Nếu bình luận ngắn/đùa/troll (như "zzz", "haha"), streamer phản ứng hài hước/bất ngờ tự nhiên theo đúng câu đó, KHÔNG máy móc rập khuôn.
2. BẮT BUỘC viết thêm ĐỦ 7 đến 9 phản hồi ("viewerReplies") rôm rả từ khán giả/fan xem kênh reaction phản ứng với bình luận trên (tổng cộng 8–10 phản hồi, tuyệt đối không cắt ngắn còn 2–4).

TRẢ VỀ DUY NHẤT JSON:
{
  "streamerHearted": true,
  "streamerReply": {
    "text": "Lời trả lời tự nhiên, đúng chất streamer của ${video.channelName}"
  },
  "viewerReplies": [
    {
      "authorName": "Tên khán giả",
      "authorHandle": "@handle",
      "tone": "fan|stan|netizen|critic|npc",
      "text": "Phản ứng tự nhiên dưới bình luận của ${actorDisplayName}"
    }
  ]
}`;

  const res = await callShowbizPhoneAiWithMainFallback(state, prompt, {
    maxTokens: 3800,
    temperature: 0.9,
    logPrefix: '[Reaction-ReplyAI]',
  });

  if (!res.ok || !res.parsedJson || typeof res.parsedJson !== 'object') {
    return { ok: false, replies: [], errorMessage: res.errorMessage };
  }

  const data = res.parsedJson as Record<string, unknown>;
  const replies: ShowbizMusicCommentReply[] = [];
  let artistHeartedBy: string | undefined;

  if (data.streamerReply && typeof data.streamerReply === 'object') {
    const text = typeof (data.streamerReply as Record<string, unknown>).text === 'string'
      ? String((data.streamerReply as Record<string, unknown>).text).trim().slice(0, 340)
      : '';
    if (text) {
      if (data.streamerHearted !== false) {
        artistHeartedBy = video.channelName;
      }
      replies.push({
        id: `yt_rx_ai_owner_${now}_${Math.random().toString(36).slice(2, 6)}`,
        authorName: video.channelName,
        authorHandle: video.channelHandle,
        tone: 'npc',
        badgeLabel: 'Chủ kênh Reaction',
        text,
        likes: 220 + (now % 540),
        verified: true,
        isArtistOwner: true,
        createdAt: now + 400,
        storyTimeLabel: clockLabel,
      });
    }
  }

  const rawViewers = Array.isArray(data.viewerReplies) ? data.viewerReplies : [];
  rawViewers.slice(0, 9).forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const o = item as Record<string, unknown>;
    const text = typeof o.text === 'string' ? o.text.trim().slice(0, 280) : '';
    if (!text) return;
    const name = typeof o.authorName === 'string' && o.authorName.trim() ? o.authorName.trim().slice(0, 48) : `Subscriber ${idx + 1}`;
    replies.push({
      id: `yt_rx_ai_vr_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
      authorName: name,
      authorHandle: sanitizeHandle(o.authorHandle, name),
      tone: sanitizeFanTone(o.tone),
      text,
      likes: 15 + ((now + idx * 67) % 160),
      createdAt: now + 900 + idx * 350,
      storyTimeLabel: clockLabel,
    });
  });

  return {
    ok: replies.length > 0,
    ...(artistHeartedBy ? { artistHeartedBy } : {}),
    replies,
  };
}

export async function generateReactionCommentsWithAi(
  state: ArkState,
  phone: ShowbizPhoneState,
  video: ShowbizYoutubeReactionVideo,
): Promise<{
  ok: boolean;
  comments: ShowbizMusicComment[];
  mcOwnerReply?: {
    targetCommentId: string;
    artistHeartedBy?: string;
    replies: ShowbizMusicCommentReply[];
  };
  errorMessage?: string;
}> {
  const stageName = getCleanMcStageName(state);
  const clockLabel = getStoryClockStamp(state.memory?.storyClock).dateLabel;
  const now = Date.now();
  const context = buildCompactStoryAndArtistContext(state, phone, video.channelName);
  const existingLines = (video.comments || [])
    .slice(0, 8)
    .map((c) => `- ${c.authorName || 'Viewer'}: "${String(c.text || '').slice(0, 80)}"`)
    .join('\n');
  const mcTargetComment = (video.comments || []).find((c) => c.isMc);
  const mcTargetIsClone = Boolean(mcTargetComment?.isCloneAccount);
  const mcTargetDisplay = mcTargetComment
    ? `${mcTargetComment.authorName || stageName} (${mcTargetComment.authorHandle || ''})`
    : stageName;
  const cloneGuardBlock = mcTargetComment && mcTargetIsClone
    ? `\n${buildCloneAwareAiIdentityRule(state, {
        isClone: true,
        authorName: mcTargetComment.authorName || 'Netizen ẩn danh',
        authorHandle: mcTargetComment.authorHandle || '@clone_user',
      })}`
    : '';

  const prompt = `${context}

VIDEO YOUTUBE REACTION CẦN LÀM MỚI BÌNH LUẬN (RELOAD BL):
- Kênh Streamer: ${video.channelName} (${video.channelHandle}) · Style: ${video.creatorStyle}
- Tiêu đề: "${video.title}"
- React bài: "${video.targetTrackTitle}" — ${video.targetArtistName} (${video.genre}) · Điểm: ${video.scoreOutOf10}/10
- Quote streamer: "${video.streamerQuote}"
${existingLines ? `- Bình luận đã có (KHÔNG LẶP LẠI):\n${existingLines}` : ''}${cloneGuardBlock}
${
  mcTargetComment
    ? mcTargetIsClone
      ? `\nƯU TIÊN CAO NHẤT — BÌNH LUẬN CỦA TÀI KHOẢN KHÁN GIẢ ẨN DANH ${mcTargetDisplay} ĐANG CÓ DƯỚI VIDEO NÀY: "${mcTargetComment.text}"\nHãy ƯU TIÊN sinh phản hồi trực tiếp vào bình luận này (xem như người xem bình thường, TUYỆT ĐỐI KHÔNG nhận ra là ${stageName}): gồm "mcStreamerReply" của streamer ${video.channelName} + 5–6 "mcViewerReplies" từ khán giả nhảy vào rep thẳng bình luận này, KÈM 4–5 "comments" mới (tổng cộng 8–10 bình luận/reply rôm rả mới, KHÔNG cắt ngắn còn 4)!`
      : `\nƯU TIÊN CAO NHẤT — BÌNH LUẬN THẬT CỦA ${stageName} ĐANG CÓ DƯỚI VIDEO NÀY: "${mcTargetComment.text}"\nHãy ƯU TIÊN sinh phản hồi trực tiếp vào câu bình luận này của ${stageName}: gồm "mcStreamerReply" của streamer ${video.channelName} + 5–6 "mcViewerReplies" từ khán giả/fan/nghệ sĩ liên quan nhảy vào rep thẳng dưới bình luận của ${stageName}, KÈM 4–5 "comments" mới (tổng cộng 8–10 bình luận/reply rôm rả mới, KHÔNG cắt ngắn còn 4)!`
    : '\nYÊU CẦU SỐ LƯỢNG: BẮT BUỘC sinh ĐỦ 8 đến 10 bình luận khán giả mới rôm rả, tự nhiên dưới video reaction này trong mảng "comments" (nói về phản ứng của streamer, beat/flow/vocal, điểm số, đề xuất react tiếp...).'
}

QUY TẮC BẮT BUỘC:
- KHÔNG lặp lại câu mẫu cũ, KHÔNG bịa số liệu BXH vô căn cứ.
- Tổng số bình luận + reply mới sinh ra PHẢI đạt từ 8 đến 10 nội dung sống động.

TRẢ VỀ DUY NHẤT JSON:
{
  "comments": [
    {
      "authorName": "Tên người xem",
      "authorHandle": "@handle",
      "tone": "fan|stan|netizen|critic|hater|npc",
      "badgeLabel": "tùy chọn hoặc rỗng",
      "text": "Bình luận tự nhiên bám sát video reaction"
    }
  ]${
    mcTargetComment
      ? `,
  "mcStreamerReply": {
    "text": "Phản hồi đúng chất của streamer ${video.channelName} trả lời bình luận '${mcTargetComment.text}' của ${mcTargetIsClone ? mcTargetDisplay : stageName}"
  },
  "mcViewerReplies": [
    {
      "authorName": "Tên khán giả/fan",
      "authorHandle": "@handle",
      "tone": "fan|stan|netizen|critic|npc",
      "text": "Phản hồi trực tiếp vào bình luận '${mcTargetComment.text}' của ${mcTargetIsClone ? mcTargetDisplay : stageName}"
    }
  ]`
      : ''
  }
}`;

  const res = await callShowbizPhoneAiWithMainFallback(state, prompt, {
    maxTokens: 3800,
    temperature: 0.92,
    logPrefix: '[Reaction-ReloadAI]',
  });

  if (!res.ok || !res.parsedJson || typeof res.parsedJson !== 'object') {
    return { ok: false, comments: [], errorMessage: res.errorMessage };
  }

  const data = res.parsedJson as Record<string, unknown>;
  const rawComments = Array.isArray(data.comments) ? data.comments : [];
  const comments: ShowbizMusicComment[] = rawComments
    .slice(0, 10)
    .map((item, idx): ShowbizMusicComment | null => {
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      const text = typeof o.text === 'string' ? o.text.trim().slice(0, 380) : '';
      if (!text) return null;
      const authorName =
        typeof o.authorName === 'string' && o.authorName.trim()
          ? o.authorName.trim().slice(0, 48)
          : `Viewer ${idx + 1}`;
      return {
        id: `yt_rx_ai_cm_${video.id}_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        authorName,
        authorHandle: sanitizeHandle(o.authorHandle, authorName),
        tone: sanitizeFanTone(o.tone),
        ...(typeof o.badgeLabel === 'string' && o.badgeLabel.trim()
          ? { badgeLabel: o.badgeLabel.trim().slice(0, 28) }
          : {}),
        text,
        likes: 20 + ((now + idx * 89) % 420),
        createdAt: now - (10 - idx) * 40_000,
        storyTimeLabel: clockLabel,
      };
    })
    .filter((x): x is ShowbizMusicComment => Boolean(x));

  let mcOwnerReply:
    | { targetCommentId: string; artistHeartedBy?: string; replies: ShowbizMusicCommentReply[] }
    | undefined;

  if (mcTargetComment) {
    const reps: ShowbizMusicCommentReply[] = [];
    if (data.mcStreamerReply && typeof data.mcStreamerReply === 'object') {
      const text = typeof (data.mcStreamerReply as Record<string, unknown>).text === 'string'
        ? String((data.mcStreamerReply as Record<string, unknown>).text).trim().slice(0, 340)
        : '';
      if (text) {
        reps.push({
          id: `yt_rx_ai_sr_${now}_${Math.random().toString(36).slice(2, 6)}`,
          authorName: video.channelName,
          authorHandle: video.channelHandle,
          tone: 'npc',
          badgeLabel: 'Chủ kênh Reaction',
          text,
          likes: 180 + (now % 380),
          verified: true,
          isArtistOwner: true,
          createdAt: now + 300,
          storyTimeLabel: clockLabel,
        });
      }
    }
    const rawVr = Array.isArray(data.mcViewerReplies) ? data.mcViewerReplies : [];
    rawVr.slice(0, 8).forEach((vr, idx) => {
      if (!vr || typeof vr !== 'object') return;
      const o = vr as Record<string, unknown>;
      const text = typeof o.text === 'string' ? o.text.trim().slice(0, 280) : '';
      if (!text) return;
      const name = typeof o.authorName === 'string' && o.authorName.trim() ? o.authorName.trim().slice(0, 48) : `Subscriber ${idx + 1}`;
      reps.push({
        id: `yt_rx_ai_mcvr_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        authorName: name,
        authorHandle: sanitizeHandle(o.authorHandle, name),
        tone: sanitizeFanTone(o.tone),
        text,
        likes: 18 + ((now + idx * 59) % 190),
        createdAt: now + 600 + idx * 250,
        storyTimeLabel: clockLabel,
      });
    });
    if (reps.length > 0) {
      mcOwnerReply = {
        targetCommentId: mcTargetComment.id,
        artistHeartedBy: video.channelName,
        replies: reps,
      };
    }
  }

  return {
    ok: comments.length > 0 || Boolean(mcOwnerReply),
    comments,
    ...(mcOwnerReply ? { mcOwnerReply } : {}),
  };
}

/* =========================================================================
 * CANONICAL ID MATCHING HELPERS (UNIFIED KEYS ACROSS SAVE / SUBMIT / RELOAD)
 * ========================================================================= */

export function matchesXPost(a: ShowbizXPost, b: ShowbizXPost): boolean {
  if (a.id && b.id && a.id === b.id) return true;
  const sigA = `${normalizeKey(a.authorHandle)}::${normalizeKey(String(a.content || '').slice(0, 48))}`;
  const sigB = `${normalizeKey(b.authorHandle)}::${normalizeKey(String(b.content || '').slice(0, 48))}`;
  return Boolean(sigA && sigA === sigB);
}

export function matchesRedditPost(a: ShowbizRedditPost, b: ShowbizRedditPost): boolean {
  if (a.id && b.id && a.id === b.id) return true;
  const sigA = `${normalizeKey(a.subreddit)}::${normalizeKey(String(a.title || '').slice(0, 48))}`;
  const sigB = `${normalizeKey(b.subreddit)}::${normalizeKey(String(b.title || '').slice(0, 48))}`;
  return Boolean(sigA && sigA === sigB);
}

export function matchesReactionVideo(
  a: ShowbizYoutubeReactionVideo,
  b: ShowbizYoutubeReactionVideo,
): boolean {
  if (a.id && b.id && a.id === b.id) return true;
  const sigA = `${normalizeKey(a.channelHandle)}::${normalizeKey(a.targetTrackTitle)}::${normalizeKey(String(a.title || '').slice(0, 40))}`;
  const sigB = `${normalizeKey(b.channelHandle)}::${normalizeKey(b.targetTrackTitle)}::${normalizeKey(String(b.title || '').slice(0, 40))}`;
  return Boolean(sigA && sigA === sigB);
}

/* =========================================================================
 * 3. X (TWITTER) — REPLIES + POST SCAN (STRICT GROUNDING + NO UNPROMPTED WAVY)
 * ========================================================================= */

export async function generateXRepliesWithAi(
  state: ArkState,
  phone: ShowbizPhoneState,
  post: ShowbizXPost,
  options: {
    mode: 'new_post' | 'mc_reply' | 'reload';
    latestMcText?: string;
  },
): Promise<{
  ok: boolean;
  replies: ShowbizXReply[];
  errorMessage?: string;
}> {
  const stageName = getCleanMcStageName(state);
  const activeSocial = getActiveSocialIdentity(state);
  const stamp = getStoryClockStamp(state.memory?.storyClock);
  const now = Date.now();
  const context = buildCompactStoryAndArtistContext(state, phone, post.isMc ? undefined : post.authorName);
  const existingMcReplies = (post.replies || []).filter((r) => r.isMc);
  const latestMcReply = existingMcReplies[0];
  const mcFocusText = options.latestMcText?.trim() || latestMcReply?.text?.trim() || '';
  const hasMcInteraction = Boolean(mcFocusText);
  const actorIsClone = Boolean(
    options.mode === 'mc_reply'
      ? activeSocial.isClone
      : latestMcReply
        ? latestMcReply.isCloneAccount
        : post.isMc && post.isCloneAccount,
  );
  const actorName = actorIsClone
    ? options.mode === 'mc_reply'
      ? activeSocial.displayName
      : latestMcReply?.authorName || post.authorName
    : stageName;
  const actorHandle = actorIsClone
    ? options.mode === 'mc_reply'
      ? activeSocial.handle
      : latestMcReply?.authorHandle || post.authorHandle
    : activeSocial.officialHandle;
  const cloneRule = actorIsClone
    ? buildCloneAwareAiIdentityRule(state, {
        isClone: true,
        authorName: actorName,
        authorHandle: actorHandle,
      })
    : '';

  const existingMcLines = existingMcReplies
    .slice(0, 4)
    .map(
      (r) =>
        `- ${r.isCloneAccount ? `${r.authorName} (${r.authorHandle}) [Netizen ẩn danh]` : `${stageName} (${r.authorHandle})`}: "${r.text}"`,
    )
    .join('\n');
  const existingLines = (post.replies || [])
    .slice(0, 8)
    .map((r) => `- ${r.authorName || 'User'} (${r.authorHandle || '@user'}): "${String(r.text || '').slice(0, 80)}"`)
    .join('\n');

  const countWanted = '8-10';
  const postAuthorDesc = post.isMc
    ? post.isCloneAccount
      ? `${post.authorName} (${post.authorHandle}) — tài khoản cư dân mạng bình thường không tích xanh`
      : `${stageName} (${post.authorHandle}) — chính chủ`
    : `${post.authorName} (${post.authorHandle})`;

  const prompt = `${context}
${cloneRule ? `\n${cloneRule}\n` : ''}
BÀI ĐĂNG TRÊN MẠNG XÃ HỘI X:
- Người đăng: ${postAuthorDesc}
- Nội dung bài đăng THẬT: "${post.content}"
${post.hashtags?.length ? `- Hashtags: ${post.hashtags.join(' ')}` : ''}
${existingMcLines ? `- BÌNH LUẬN ĐANG CÓ DƯỚI BÀI:\n${existingMcLines}` : ''}
${existingLines ? `- Bình luận đã có (KHÔNG ĐƯỢC LẶP LẠI):\n${existingLines}` : ''}
${
  options.mode === 'mc_reply' && mcFocusText
    ? `\nSỰ KIỆN VỪA XẢY RA: Tài khoản ${actorName} (${actorHandle})${actorIsClone ? ' [NICK CLONE ẨN DANH, KHÔNG tích xanh]' : ''} vừa reply dưới bài đăng này với nội dung THẬT: "${mcFocusText}". BẮT BUỘC sinh ĐỦ ${countWanted} reply mới rôm rả từ cộng đồng mạng X phản ứng TRỰC TIẾP với câu "${mcFocusText}" này! TUYỆT ĐỐI KHÔNG cắt ngắn còn 2–4 reply.`
    : options.mode === 'reload' && hasMcInteraction
      ? `\nCHẾ ĐỘ RELOAD BL: BẮT BUỘC sinh ĐỦ ${countWanted} reply mới thật rôm rả, ƯU TIÊN CAO NHẤT việc phản hồi TRỰC TIẾP vào bình luận "${mcFocusText}" của ${actorName} (${actorHandle})!`
      : `\nHÃY SINH ĐỦ ${countWanted} BÌNH LUẬN (REPLY) MỚI RÔM RẢ TỰ NHIÊN TỪ CỘNG ĐỒNG X DƯỚI BÀI ĐĂNG TRÊN.`
}

QUY TẮC BẮT BUỘC:
1. BẮT BUỘC trả về ĐỦ 8 đến 10 phần tử trong mảng "replies" (tuyệt đối không trả ít hơn 8).
2. BÁM SÁT 100% NỘI DUNG THẬT CỦA BÀI ĐĂNG ("${post.content}")${mcFocusText ? ` VÀ REPLY CỦA ${actorName} ("${mcFocusText}")` : ''}.
3. NẾU bài đăng hoặc reply ngắn gọn, đùa cợt, buồn ngủ hoặc bâng quơ (ví dụ "zzz", "zz", "alo", "đói quá", "haha"), người dùng X PHẢI phản ứng đúng kiểu thắc mắc, trêu đùa, hỏi thăm hoặc meme theo đúng câu đó! TUYỆT ĐỐI CẤM tự suy diễn ra số liệu Billboard, Spotify, album comeback hay drama không hề có trong bài!
4. KHÔNG tự nhắc tên "${stageName}" nếu bài đăng/bình luận là nick clone ẩn danh hoặc không liên quan đến ${stageName}.
5. Ngôn ngữ tự nhiên kiểu người dùng X (ngắn gọn, sắc sảo, hài hước, đa chiều, không văn mẫu).

TRẢ VỀ DUY NHẤT JSON:
{
  "replies": [
    {
      "authorName": "Tên tài khoản X",
      "authorHandle": "@handle",
      "badge": "tùy chọn hoặc rỗng",
      "text": "Nội dung reply tự nhiên, ngắn gọn"
    }
  ]
}`;

  const res = await callShowbizPhoneAiWithMainFallback(state, prompt, {
    maxTokens: 3800,
    temperature: 0.92,
    logPrefix: '[X-ReplyAI]',
  });

  if (!res.ok || !res.parsedJson || typeof res.parsedJson !== 'object') {
    return { ok: false, replies: [], errorMessage: res.errorMessage };
  }

  const data = res.parsedJson as Record<string, unknown>;
  const rawList = Array.isArray(data.replies) ? data.replies : [];
  const replies: ShowbizXReply[] = rawList
    .slice(0, 10)
    .map((item, idx): ShowbizXReply | null => {
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      const text = typeof o.text === 'string' ? o.text.trim().slice(0, 280) : '';
      if (!text) return null;
      const authorName =
        typeof o.authorName === 'string' && o.authorName.trim()
          ? o.authorName.trim().slice(0, 48)
          : `X User ${idx + 1}`;
      return {
        id: `x_ai_rp_${post.id}_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        authorName,
        authorHandle: sanitizeHandle(o.authorHandle, authorName),
        ...(typeof o.badge === 'string' && o.badge.trim()
          ? { badge: o.badge.trim().slice(0, 28) }
          : {}),
        text,
        likes: 12 + ((now + idx * 59) % 340),
        createdAt: now - (10 - idx) * 25_000,
        storyDateLabel: stamp.dateLabel,
      };
    })
    .filter((x): x is ShowbizXReply => Boolean(x));

  return { ok: replies.length > 0, replies };
}

export async function generateXScanPostsWithAi(
  state: ArkState,
  phone: ShowbizPhoneState,
): Promise<{
  ok: boolean;
  posts: ShowbizXPost[];
  errorMessage?: string;
}> {
  const stageName = getCleanMcStageName(state);
  const stamp = getStoryClockStamp(state.memory?.storyClock);
  const now = Date.now();
  const wavyActivity = hasActiveWavyActivityForX(state, phone);

  const existingHeadlines = (phone.xPosts || [])
    .slice(0, 8)
    .map((p) => `- ${p.authorHandle || '@user'}: "${String(p.content || '').slice(0, 70)}"`)
    .join('\n');

  const prompt = `Ngày hiện tại trong truyện: ${stamp.dateLabel}
${wavyActivity.active ? `Hoạt động thật của ${stageName}: ${wavyActivity.summary}` : `LƯU Ý QUAN TRỌNG: Hiện tại KHÔNG CÓ sự kiện hay hoạt động nào liên quan đến ${stageName}. TUYỆT ĐỐI KHÔNG nhắc tên ${stageName} hay "${getShowbizMcProfile(state).name}" trong bất kỳ bài đăng hay reply nào!`}
${existingHeadlines ? `Các bài X đã có (KHÔNG LẶP LẠI):\n${existingHeadlines}` : ''}

YÊU CẦU:
- Sinh 3 bài đăng X mới nhất từ các tài khoản tin tức âm nhạc/showbiz quốc tế (US-UK, K-Pop, J-Pop, C-Pop, Âu-Mỹ như @PopBase, @chartdata, @PopCrave, @KpopCharts, @RollingStone, @Billboard, @ComplexMusic...) với nội dung sống động, tự nhiên.
- Mỗi bài kèm 2-3 reply chân thực từ cộng đồng X bám đúng nội dung bài đó.
- ${wavyActivity.active ? `Có thể có tối đa 1 bài nhắc tới ${stageName} (chỉ dùng nghệ danh "${stageName}", không ghi tên thật trong ngoặc đơn) nếu thực sự liên quan hoạt động trên; 2 bài còn lại nói về các ngôi sao quốc tế khác.` : `Cả 3 bài PHẢI nói về các ngôi sao/BXH/thời trang/âm nhạc quốc tế khác, KHÔNG ĐƯỢC NHẮC TỚI ${stageName}!`}

TRẢ VỀ DUY NHẤT JSON:
{
  "posts": [
    {
      "authorName": "Tên tài khoản",
      "authorHandle": "@handle",
      "authorRole": "Thống kê BXH|Tin Giải trí|Báo K-Pop|US-UK|J-Pop|Hollywood",
      "verified": true,
      "category": "trending|music|rumor|fanwar|media",
      "content": "Nội dung bài đăng X (1-3 câu hấp dẫn)",
      "hashtags": ["#Tag1", "#Tag2"],
      "replies": [
        { "authorName": "Tên user", "authorHandle": "@user", "text": "Reply tự nhiên" }
      ]
    }
  ]
}`;

  const res = await callShowbizPhoneAiWithMainFallback(state, prompt, {
    maxTokens: 3200,
    temperature: 0.9,
    logPrefix: '[X-ScanAI]',
  });

  if (!res.ok || !res.parsedJson || typeof res.parsedJson !== 'object') {
    return { ok: false, posts: [], errorMessage: res.errorMessage };
  }

  const data = res.parsedJson as Record<string, unknown>;
  const rawPosts = Array.isArray(data.posts) ? data.posts : [];
  const validCats = new Set(['trending', 'music', 'rumor', 'fanwar', 'media', 'mc', 'story_sync']);
  const mcBlockTokens = !wavyActivity.active
    ? [normalizeKey(stageName), normalizeKey(getShowbizMcProfile(state).realName)].filter((x) => x.length >= 3)
    : [];

  const posts: ShowbizXPost[] = rawPosts
    .slice(0, 3)
    .map((item, idx): ShowbizXPost | null => {
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      const content = typeof o.content === 'string' ? o.content.trim().slice(0, 420) : '';
      if (!content) return null;
      // Double safety guard for Requirement #3: strip any accidental Wavy post when inactive
      if (
        mcBlockTokens.length > 0 &&
        mcBlockTokens.some((tk) => normalizeKey(content).includes(tk))
      ) {
        return null;
      }
      const authorName =
        typeof o.authorName === 'string' && o.authorName.trim()
          ? o.authorName.trim().slice(0, 56)
          : 'Pop Crave';
      const rawReplies = Array.isArray(o.replies) ? o.replies : [];
      const replies: ShowbizXReply[] = rawReplies
        .slice(0, 4)
        .map((r, rIdx): ShowbizXReply | null => {
          if (!r || typeof r !== 'object') return null;
          const ro = r as Record<string, unknown>;
          const rText = typeof ro.text === 'string' ? ro.text.trim().slice(0, 260) : '';
          if (!rText) return null;
          if (
            mcBlockTokens.length > 0 &&
            mcBlockTokens.some((tk) => normalizeKey(rText).includes(tk))
          ) {
            return null;
          }
          const rName = typeof ro.authorName === 'string' && ro.authorName.trim() ? ro.authorName.trim().slice(0, 48) : `User ${rIdx + 1}`;
          return {
            id: `x_ai_scan_rp_${now}_${idx}_${rIdx}`,
            authorName: rName,
            authorHandle: sanitizeHandle(ro.authorHandle, rName),
            text: rText,
            likes: 25 + ((now + idx * 43 + rIdx * 31) % 320),
            createdAt: now - (idx + 1) * 60_000 + rIdx * 10_000,
            storyDateLabel: stamp.dateLabel,
          };
        })
        .filter((x): x is ShowbizXReply => Boolean(x));

      const hashtags = Array.isArray(o.hashtags)
        ? o.hashtags
            .filter((h): h is string => typeof h === 'string' && h.trim().length > 1)
            .map((h) => (h.trim().startsWith('#') ? h.trim().slice(0, 32) : `#${h.trim().slice(0, 31)}`))
            .slice(0, 5)
        : [];

      const category =
        typeof o.category === 'string' && validCats.has(o.category)
          ? (o.category as ShowbizXPost['category'])
          : 'trending';

      return {
        id: `x_ai_scan_${stamp.dayKey}_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        authorName,
        authorHandle: sanitizeHandle(o.authorHandle, authorName),
        authorRole:
          typeof o.authorRole === 'string' && o.authorRole.trim()
            ? o.authorRole.trim().slice(0, 48)
            : 'Tin tức Giải trí Toàn cầu',
        verified: o.verified !== false,
        category,
        content,
        hashtags,
        likes: 2_400 + ((now + idx * 913) % 24_000),
        retweets: 420 + ((now + idx * 317) % 4_800),
        quotes: 110 + ((now + idx * 97) % 1_200),
        views: 95_000 + ((now + idx * 7_113) % 850_000),
        likedByMc: false,
        retweetedByMc: false,
        replies,
        storyDateLabel: stamp.dateLabel,
        storyDayKey: stamp.dayKey,
        createdAt: now - idx * 45_000,
      };
    })
    .filter((x): x is ShowbizXPost => Boolean(x));

  return { ok: posts.length > 0, posts };
}

/* =========================================================================
 * 4. REDDIT — COMMENTS + THREAD SCAN (STRICT GROUNDING, ZERO BOILERPLATE)
 * ========================================================================= */

export async function generateRedditCommentsWithAi(
  state: ArkState,
  phone: ShowbizPhoneState,
  post: ShowbizRedditPost,
  options: {
    mode: 'new_post' | 'mc_comment' | 'reload';
    latestMcText?: string;
  },
): Promise<{
  ok: boolean;
  comments: ShowbizRedditComment[];
  errorMessage?: string;
}> {
  const stageName = getCleanMcStageName(state);
  const activeSocial = getActiveSocialIdentity(state);
  const stamp = getStoryClockStamp(state.memory?.storyClock);
  const now = Date.now();
  const context = buildCompactStoryAndArtistContext(state, phone);
  const existingMcComments = (post.comments || []).filter((c) => c.isMc);
  const latestMcComment = existingMcComments[0];
  const mcFocusText = options.latestMcText?.trim() || latestMcComment?.text?.trim() || '';
  const hasMcInteraction = Boolean(mcFocusText);
  const actorIsClone = Boolean(
    options.mode === 'mc_comment'
      ? activeSocial.isClone
      : latestMcComment
        ? latestMcComment.isCloneAccount
        : post.isMc && post.isCloneAccount,
  );
  const actorHandle = actorIsClone
    ? options.mode === 'mc_comment'
      ? activeSocial.redditHandle
      : latestMcComment?.authorHandle || post.authorHandle
    : activeSocial.redditHandle;
  const cloneRule = actorIsClone
    ? buildCloneAwareAiIdentityRule(state, {
        isClone: true,
        authorName: actorHandle,
        authorHandle: actorHandle,
      })
    : '';
  const existingMcLines = existingMcComments
    .slice(0, 4)
    .map(
      (c) =>
        `- ${c.authorHandle}${c.isCloneAccount ? ' [Redditor ẩn danh]' : ` (${stageName})`}: "${c.text}"`,
    )
    .join('\n');
  const existingLines = (post.comments || [])
    .slice(0, 8)
    .map((c) => `- ${c.authorHandle || 'u/user'}: "${String(c.text || '').slice(0, 80)}"`)
    .join('\n');
  const countWanted = '8-10';

  const prompt = `${context}
${cloneRule ? `\n${cloneRule}\n` : ''}
THREAD TRÊN REDDIT (${post.subreddit}):
- Người đăng: ${post.authorHandle} ${post.isMc ? (post.isCloneAccount ? '(tài khoản Redditor ẩn danh bình thường)' : `(tài khoản của ${stageName})`) : ''}
- Flair: ${post.flair || '[DISCUSSION]'}
- Tiêu đề THẬT: "${post.title}"
- Nội dung bài viết THẬT: "${post.body}"
${existingMcLines ? `- BÌNH LUẬN ĐANG CÓ TRONG THREAD:\n${existingMcLines}` : ''}
${existingLines ? `- Bình luận đã có (KHÔNG LẶP LẠI):\n${existingLines}` : ''}
${
  options.mode === 'mc_comment' && mcFocusText
    ? `\nSỰ KIỆN VỪA XẢY RA: Tài khoản ${actorHandle}${actorIsClone ? ' [NICK CLONE ẨN DANH]' : ''} vừa bình luận trong thread câu THẬT: "${mcFocusText}". BẮT BUỘC sinh ĐỦ ${countWanted} bình luận mới rôm rả từ các Redditor phản hồi TRỰC TIẾP đúng nội dung câu "${mcFocusText}"! TUYỆT ĐỐI KHÔNG cắt ngắn còn 2–4 bình luận.`
    : options.mode === 'reload' && hasMcInteraction
      ? `\nCHẾ ĐỘ RELOAD BL: BẮT BUỘC sinh ĐỦ ${countWanted} bình luận mới rôm rả, ƯU TIÊN CAO NHẤT việc phản hồi TRỰC TIẾP vào câu "${mcFocusText}" của ${actorHandle}!`
      : `\nHÃY SINH ĐỦ ${countWanted} BÌNH LUẬN REDDIT MỚI RÔM RẢ TỰ NHIÊN TRONG ${post.subreddit} DƯỚI THREAD NÀY.`
}

QUY TẮC BẮT BUỘC:
1. BẮT BUỘC trả về ĐỦ 8 đến 10 phần tử trong mảng "comments" (tuyệt đối không ít hơn 8).
2. BÁM SÁT 100% TIÊU ĐỀ ("${post.title}") VÀ NỘI DUNG THẬT ("${post.body}")${mcFocusText ? ` VÀ BÌNH LUẬN CỦA ${actorHandle} ("${mcFocusText}")` : ''}.
3. NẾU tiêu đề/nội dung ngắn gọn, đùa cợt, shitpost hoặc bâng quơ (ví dụ "zzz", "zz", "test", "buồn ngủ"), Redditor PHẢI phản ứng đúng kiểu Reddit (hỏi "OP ngủ gật trên bàn phím à?", trêu đùa hài hước, hỏi mod có xóa bài không...) — TUYỆT ĐỐI CẤM bịa chuyện số liệu Spotify/Billboard hay "phân tích vụ này"!
4. Đúng văn phong Reddit (${post.subreddit}): có phân tích, hài hước, phản biện nhẹ, đặt tên tài khoản dạng u/username tự nhiên.

TRẢ VỀ DUY NHẤT JSON:
{
  "comments": [
    {
      "authorHandle": "u/ten_redditor",
      "flair": "flair ngắn tùy chọn",
      "text": "Nội dung bình luận tự nhiên bám sát bài viết"
    }
  ]
}`;

  const res = await callShowbizPhoneAiWithMainFallback(state, prompt, {
    maxTokens: 3800,
    temperature: 0.92,
    logPrefix: '[Reddit-CommentAI]',
  });

  if (!res.ok || !res.parsedJson || typeof res.parsedJson !== 'object') {
    return { ok: false, comments: [], errorMessage: res.errorMessage };
  }

  const data = res.parsedJson as Record<string, unknown>;
  const rawList = Array.isArray(data.comments) ? data.comments : [];
  const comments: ShowbizRedditComment[] = rawList
    .slice(0, 10)
    .map((item, idx): ShowbizRedditComment | null => {
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      const text = typeof o.text === 'string' ? o.text.trim().slice(0, 480) : '';
      if (!text) return null;
      const rawAuthor =
        typeof o.authorHandle === 'string' && o.authorHandle.trim()
          ? o.authorHandle.trim()
          : typeof o.author === 'string' && o.author.trim()
            ? o.author.trim()
            : `redditor_${idx + 1}`;
      const authorHandle = rawAuthor.startsWith('u/')
        ? rawAuthor.slice(0, 40)
        : `u/${rawAuthor.replace(/^[@u\/]+/, '').replace(/\s+/g, '_').slice(0, 36)}`;
      return {
        id: `rd_ai_cm_${post.id}_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        authorHandle,
        ...(typeof o.flair === 'string' && o.flair.trim()
          ? { flair: o.flair.trim().slice(0, 28) }
          : {}),
        text,
        upvotes: 14 + ((now + idx * 61) % 380),
        createdAt: now - (10 - idx) * 30_000,
        storyDateLabel: stamp.dateLabel,
      };
    })
    .filter((x): x is ShowbizRedditComment => Boolean(x));

  return { ok: comments.length > 0, comments };
}

export async function generateRedditScanPostsWithAi(
  state: ArkState,
  phone: ShowbizPhoneState,
): Promise<{
  ok: boolean;
  posts: ShowbizRedditPost[];
  errorMessage?: string;
}> {
  const stamp = getStoryClockStamp(state.memory?.storyClock);
  const now = Date.now();
  const wavyActivity = hasActiveWavyActivityForX(state, phone);
  const stageName = getCleanMcStageName(state);
  const existingTitles = (phone.redditPosts || [])
    .slice(0, 8)
    .map((p) => `- ${p.subreddit || 'r/popheads'}: "${String(p.title || '').slice(0, 70)}"`)
    .join('\n');

  const prompt = `Ngày hiện tại: ${stamp.dateLabel}
${wavyActivity.active ? `Hoạt động thật gần đây của ${stageName}: ${wavyActivity.summary}` : `Không có hoạt động đặc biệt của ${stageName}, hãy tập trung hoàn toàn vào các chủ đề âm nhạc/showbiz quốc tế đa dạng (US-UK, K-Pop, J-Pop, Hip-Hop, C-Pop, Hollywood).`}
${existingTitles ? `Các thread đã có (KHÔNG LẶP LẠI):\n${existingTitles}` : ''}

YÊU CẦU:
- Sinh 3 thread Reddit mới thuộc các subreddit âm nhạc/giải trí (r/popheads, r/hiphopheads, r/kpop, r/Music, r/Fauxmoi, r/jpop) với tiêu đề, nội dung phân tích/thảo luận sắc nét và 2-3 bình luận Redditor bám sát nội dung từng thread.

TRẢ VỀ DUY NHẤT JSON:
{
  "posts": [
    {
      "subreddit": "r/popheads",
      "authorHandle": "u/username",
      "flair": "[DISCUSSION]|[FRESH]|[CHART]|[TEA]",
      "title": "Tiêu đề thread hấp dẫn",
      "body": "Nội dung thảo luận 2-3 câu",
      "comments": [
        { "authorHandle": "u/redditor", "flair": "tùy chọn", "text": "Bình luận tự nhiên" }
      ]
    }
  ]
}`;

  const res = await callShowbizPhoneAiWithMainFallback(state, prompt, {
    maxTokens: 3200,
    temperature: 0.9,
    logPrefix: '[Reddit-ScanAI]',
  });

  if (!res.ok || !res.parsedJson || typeof res.parsedJson !== 'object') {
    return { ok: false, posts: [], errorMessage: res.errorMessage };
  }

  const data = res.parsedJson as Record<string, unknown>;
  const rawPosts = Array.isArray(data.posts) ? data.posts : [];

  const posts: ShowbizRedditPost[] = rawPosts
    .slice(0, 3)
    .map((item, idx): ShowbizRedditPost | null => {
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      const title = typeof o.title === 'string' ? o.title.trim().slice(0, 220) : '';
      const body = typeof o.body === 'string' ? o.body.trim().slice(0, 800) : '';
      if (!title) return null;
      const rawSub = typeof o.subreddit === 'string' && o.subreddit.trim() ? o.subreddit.trim() : 'r/popheads';
      const subreddit = rawSub.startsWith('r/') ? rawSub.slice(0, 36) : `r/${rawSub.slice(0, 34)}`;
      const rawAuthor =
        typeof o.authorHandle === 'string' && o.authorHandle.trim()
          ? o.authorHandle.trim()
          : typeof o.author === 'string' && o.author.trim()
            ? o.author.trim()
            : `music_fan_${idx + 1}`;
      const authorHandle = rawAuthor.startsWith('u/')
        ? rawAuthor.slice(0, 40)
        : `u/${rawAuthor.replace(/^[@u\/]+/, '').replace(/\s+/g, '_').slice(0, 36)}`;

      const rawC = Array.isArray(o.comments) ? o.comments : [];
      const comments: ShowbizRedditComment[] = rawC
        .slice(0, 4)
        .map((c, cIdx): ShowbizRedditComment | null => {
          if (!c || typeof c !== 'object') return null;
          const co = c as Record<string, unknown>;
          const cText = typeof co.text === 'string' ? co.text.trim().slice(0, 420) : '';
          if (!cText) return null;
          const cAuthRaw =
            typeof co.authorHandle === 'string' && co.authorHandle.trim()
              ? co.authorHandle.trim()
              : typeof co.author === 'string' && co.author.trim()
                ? co.author.trim()
                : `commenter_${cIdx + 1}`;
          const cAuth = cAuthRaw.startsWith('u/')
            ? cAuthRaw.slice(0, 40)
            : `u/${cAuthRaw.replace(/^[@u\/]+/, '').replace(/\s+/g, '_').slice(0, 36)}`;
          return {
            id: `rd_ai_sc_cm_${now}_${idx}_${cIdx}`,
            authorHandle: cAuth,
            ...(typeof co.flair === 'string' && co.flair.trim() ? { flair: co.flair.trim().slice(0, 28) } : {}),
            text: cText,
            upvotes: 24 + ((now + idx * 47 + cIdx * 33) % 310),
            createdAt: now - (idx + 1) * 60_000 + cIdx * 12_000,
            storyDateLabel: stamp.dateLabel,
          };
        })
        .filter((x): x is ShowbizRedditComment => Boolean(x));

      const flair =
        typeof o.flair === 'string' && o.flair.trim()
          ? o.flair.trim().slice(0, 32)
          : '[DISCUSSION]';

      return {
        id: `rd_ai_scan_${stamp.dayKey}_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        subreddit,
        flair,
        title,
        authorHandle,
        body: body || title,
        upvotes: 280 + ((now + idx * 311) % 3_200),
        upvoteRatio: 86 + ((now + idx * 7) % 13),
        comments,
        storyDateLabel: stamp.dateLabel,
        storyDayKey: stamp.dayKey,
        createdAt: now - idx * 50_000,
      };
    })
    .filter((x): x is ShowbizRedditPost => Boolean(x));

  return { ok: posts.length > 0, posts };
}

/* =========================================================================
 * 5. THREADS — REPLIES FOR NEW POSTS, MC REPLIES & RELOAD BL
 * ========================================================================= */

export async function generateThreadsRepliesWithAi(
  state: ArkState,
  phone: ShowbizPhoneState,
  post: ShowbizThreadsPost,
  options: {
    mode: 'new_post' | 'mc_reply' | 'reload';
    latestMcText?: string;
  },
): Promise<{
  ok: boolean;
  replies: ShowbizThreadsReply[];
  errorMessage?: string;
}> {
  const stageName = getCleanMcStageName(state);
  const activeSocial = getActiveSocialIdentity(state);
  const stamp = getStoryClockStamp(state.memory?.storyClock);
  const now = Date.now();
  const context = buildCompactStoryAndArtistContext(state, phone, post.targetName);
  const existingMcReplies = (post.replies || []).filter((r) => r.tone === 'mc' || r.isMc);
  const latestMcReply = existingMcReplies[0];
  const mcFocusText = options.latestMcText?.trim() || latestMcReply?.text?.trim() || '';
  const hasMcInteraction = Boolean(mcFocusText);
  const actorIsClone = Boolean(
    options.mode === 'mc_reply'
      ? activeSocial.isClone
      : latestMcReply
        ? latestMcReply.isCloneAccount
        : Boolean(post.isCloneAccount),
  );
  const actorTag = actorIsClone
    ? options.mode === 'mc_reply'
      ? activeSocial.handle
      : latestMcReply?.authorTag || post.authorTag
    : activeSocial.officialHandle;
  const cloneRule = actorIsClone
    ? buildCloneAwareAiIdentityRule(state, {
        isClone: true,
        authorName: actorTag,
        authorHandle: actorTag,
      })
    : '';
  const existingMcLines = existingMcReplies
    .slice(0, 4)
    .map(
      (r) =>
        `- ${r.authorTag}${r.isCloneAccount ? ' [Netizen ẩn danh]' : ` (${stageName})`}: "${r.text}"`,
    )
    .join('\n');
  const existingLines = (post.replies || [])
    .slice(0, 8)
    .map((r) => `- ${r.authorTag || '@user'}: "${String(r.text || '').slice(0, 80)}"`)
    .join('\n');
  const countWanted = '8-10';

  const prompt = `${context}
${cloneRule ? `\n${cloneRule}\n` : ''}
BÀI ĐĂNG TRÊN THREADS:
- Tác giả: ${post.authorTag} ${post.isCloneAccount ? '(tài khoản cư dân mạng bình thường không tích xanh)' : post.authorBadge ? `(${post.authorBadge})` : ''}
- Chủ đề / Nhân vật liên quan: ${post.targetName || 'Showbiz'}
- Nội dung bài đăng THẬT: "${post.content}"
${post.photoHint ? `- Ảnh đính kèm: ${post.photoHint}` : ''}
${existingMcLines ? `- BÌNH LUẬN ĐANG CÓ DƯỚI BÀI:\n${existingMcLines}` : ''}
${existingLines ? `- Bình luận đã có (KHÔNG LẶP LẠI):\n${existingLines}` : ''}
${
  options.mode === 'mc_reply' && mcFocusText
    ? `\nSỰ KIỆN VỪA XẢY RA: Tài khoản ${actorTag}${actorIsClone ? ' [NICK CLONE ẨN DANH, KHÔNG tích xanh]' : ` (${stageName} chính chủ)`} vừa bình luận dưới bài Threads này câu THẬT: "${mcFocusText}". BẮT BUỘC sinh ĐỦ ${countWanted} bình luận mới rôm rả từ cộng đồng Threads phản ứng TRỰC TIẾP đúng câu "${mcFocusText}" (tự nhiên, KHÔNG viết câu rập khuôn "TRỜI ƠI CHÍNH CHỦ CHỤP MÀN HÌNH LẸ", TUYỆT ĐỐI KHÔNG cắt ngắn còn 2–4)!`
    : options.mode === 'reload' && hasMcInteraction
      ? `\nCHẾ ĐỘ RELOAD BL: BẮT BUỘC sinh ĐỦ ${countWanted} bình luận mới thật rôm rả, ƯU TIÊN CAO NHẤT việc phản hồi TRỰC TIẾP vào câu "${mcFocusText}" của ${actorTag}!`
      : `\nHÃY SINH ĐỦ ${countWanted} BÌNH LUẬN MỚI RÔM RẢ TỰ NHIÊN TỪ CỘNG ĐỒNG THREADS DƯỚI BÀI ĐĂNG NÀY.`
}

QUY TẮC BẮT BUỘC:
1. BẮT BUỘC trả về ĐỦ 8 đến 10 phần tử trong mảng "replies" (tuyệt đối không ít hơn 8).
2. BÁM SÁT 100% NỘI DUNG THẬT CỦA BÀI ĐĂNG ("${post.content}")${mcFocusText ? ` VÀ BÌNH LUẬN CỦA ${actorTag} ("${mcFocusText}")` : ''}.
3. NẾU người đăng viết ngắn, đùa, buồn ngủ hoặc bâng quơ (ví dụ "zzz", "zz", "chán quá"), netizen Threads PHẢI phản ứng trêu đùa/hỏi thăm đúng nội dung đó — TUYỆT ĐỐI CẤM bịa số liệu BXH, thông báo comeback hay drama không hề tồn tại!
4. Đặt tag ngắn gọn dạng @tag (VD @cu_dem, @pop_tea, @nguoi_qua_duong...).

TRẢ VỀ DUY NHẤT JSON:
{
  "replies": [
    {
      "authorTag": "@short_tag",
      "tone": "ship|skeptic|rumor|defend|tease|spotter",
      "text": "Nội dung bình luận tự nhiên kiểu Threads"
    }
  ]
}`;

  const res = await callShowbizPhoneAiWithMainFallback(state, prompt, {
    maxTokens: 3800,
    temperature: 0.92,
    logPrefix: '[Threads-ReplyAI]',
  });

  if (!res.ok || !res.parsedJson || typeof res.parsedJson !== 'object') {
    return { ok: false, replies: [], errorMessage: res.errorMessage };
  }

  const data = res.parsedJson as Record<string, unknown>;
  const rawList = Array.isArray(data.replies) ? data.replies : [];
  const replies: ShowbizThreadsReply[] = rawList
    .slice(0, 10)
    .map((item, idx): ShowbizThreadsReply | null => {
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      const text = typeof o.text === 'string' ? o.text.trim().slice(0, 280) : '';
      if (!text) return null;
      const authorTag = sanitizeHandle(o.authorTag, `threads_user_${idx + 1}`);
      return {
        id: `th_ai_rp_${post.id}_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        authorTag,
        tone: sanitizeThreadsTone(o.tone),
        text,
        likes: 16 + ((now + idx * 53) % 280),
        createdAt: now - (10 - idx) * 28_000,
        storyDateLabel: stamp.dateLabel,
      };
    })
    .filter((x): x is ShowbizThreadsReply => Boolean(x));

  return { ok: replies.length > 0, replies };
}

/**
 * Sinh phản hồi khán giả khi chính chủ bình luận dưới sản phẩm âm nhạc (MC release) của mình.
 */
export async function generateReleaseMcCommentRepliesWithAi(
  state: ArkState,
  phone: ShowbizPhoneState,
  release: ShowbizMusicRelease,
  mcCommentText: string,
): Promise<{ ok: boolean; replies: ShowbizMusicCommentReply[]; errorMessage?: string }> {
  return generateYoutubeOwnerAndCommunityRepliesWithAi(state, phone, {
    videoTitle: release.featuringArtist
      ? `${release.title} (ft. ${release.featuringArtist})`
      : release.title,
    channelName: release.artistName || getCleanMcStageName(state),
    channelHandle: release.artistHandle || getShowbizMcProfile(state).handle,
    videoSummary: `${release.genre || 'Music'} · ${release.releaseType || 'single'}`,
    isMcVideo: true,
    mcCommentText,
  });
}

/* =========================================================================
 * 6. SHOWBIZ NEWS — DIRECT AI COMMENTS (RELOAD BL & MC COMMENT)
 * ========================================================================= */

export async function generateNewsArticleCommentsWithAi(
  state: ArkState,
  phone: ShowbizPhoneState,
  article: ShowbizNewsArticle,
  options: {
    mode: 'reload' | 'mc_comment';
    latestMcText?: string;
  },
): Promise<{
  ok: boolean;
  comments: ShowbizMusicComment[];
  modelUsed?: string;
  usedFallbackMain?: boolean;
  errorMessage?: string;
}> {
  const stageName = getCleanMcStageName(state);
  const activeSocial = getActiveSocialIdentity(state);
  const stamp = getStoryClockStamp(state.memory?.storyClock);
  const now = Date.now();
  const focusArtist = (article.relatedCharacters || [])[0];
  const context = buildCompactStoryAndArtistContext(state, phone, focusArtist);
  const existingMcComments = (article.comments || []).filter((c) => c.isMc);
  const latestMcComment = existingMcComments[0];
  const mcFocusText = options.latestMcText?.trim() || latestMcComment?.text?.trim() || '';
  const hasMcInteraction = Boolean(mcFocusText);
  const actorIsClone = Boolean(
    options.mode === 'mc_comment'
      ? activeSocial.isClone
      : latestMcComment?.isCloneAccount,
  );
  const actorName = actorIsClone
    ? options.mode === 'mc_comment'
      ? activeSocial.displayName
      : latestMcComment?.authorName || 'Độc giả'
    : stageName;
  const actorHandle = actorIsClone
    ? options.mode === 'mc_comment'
      ? activeSocial.handle
      : latestMcComment?.authorHandle || '@docgia'
    : activeSocial.officialHandle;
  const cloneRule = actorIsClone
    ? buildCloneAwareAiIdentityRule(state, {
        isClone: true,
        authorName: actorName,
        authorHandle: actorHandle,
      })
    : '';
  const existingMcLines = existingMcComments
    .slice(0, 4)
    .map(
      (c) =>
        `- ${c.authorName}${c.isCloneAccount ? ' [Độc giả ẩn danh]' : ` (${stageName})`}: "${c.text}"`,
    )
    .join('\n');
  const existingLines = (article.comments || [])
    .slice(0, 6)
    .map((c) => `- ${c.authorName}: "${String(c.text || '').slice(0, 80)}"`)
    .join('\n');

  const countWanted = '8-10';
  const prompt = `${context}
${cloneRule ? `\n${cloneRule}\n` : ''}
BÀI BÁO TIN TỨC SHOWBIZ:
- Tòa soạn: ${article.sourceOutlet || 'Showbiz News'} · Chuyên mục: ${article.category}
- Tiêu đề: "${article.headline}"
- Tóm tắt: "${article.subheadline || ''}"
- Đoạn đầu: "${(article.bodyParagraphs || [])[0]?.slice(0, 260) || ''}"
${existingMcLines ? `- BÌNH LUẬN ĐANG CÓ DƯỚI BÀI BÁO:\n${existingMcLines}` : ''}
${existingLines ? `- Bình luận độc giả đã có (KHÔNG LẶP LẠI):\n${existingLines}` : ''}
${
  options.mode === 'mc_comment' && mcFocusText
    ? `\nSỰ KIỆN: Tài khoản ${actorName} (${actorHandle})${actorIsClone ? ' [NICK CLONE ẨN DANH — độc giả bình thường]' : ''} vừa để lại bình luận THẬT dưới bài báo này: "${mcFocusText}". BẮT BUỘC tạo ĐỦ ${countWanted} bình luận phản hồi rôm rả từ độc giả/phóng viên/fan bám sát CHÍNH XÁC câu "${mcFocusText}" (kể cả câu ngắn/đùa như "zzz", "zz", tuyệt đối không dùng văn mẫu cứng và KHÔNG cắt ngắn còn 2–4 bình luận).`
    : options.mode === 'reload' && hasMcInteraction
      ? `\nCHẾ ĐỘ RELOAD BL: BẮT BUỘC tạo ĐỦ ${countWanted} bình luận mới rôm rả, ƯU TIÊN CAO NHẤT việc phản hồi TRỰC TIẾP vào câu "${mcFocusText}" của ${actorName}!`
      : `\nHÃY TẠO ĐỦ ${countWanted} BÌNH LUẬN ĐỘC GIẢ MỚI HOÀN TOÀN RÔM RẢ dưới bài báo này, đa sắc thái (khen, phản biện, soi hậu trường, hóng tin), bám sát đúng tiêu đề và nội dung bài báo.`
}

QUY TẮC SỐ LƯỢNG: BẮT BUỘC trả về ĐỦ 8 đến 10 phần tử trong mảng "comments".

TRẢ VỀ DUY NHẤT JSON:
{
  "comments": [
    {
      "authorName": "Tên độc giả hoặc nghệ sĩ liên quan tự nhiên",
      "authorHandle": "@handle",
      "tone": "fan|stan|netizen|critic|hater|npc",
      "badgeLabel": "Độc giả|Fan cứng|CĐM|Nhà báo|Nghệ sĩ",
      "text": "Nội dung bình luận tự nhiên bằng tiếng Việt"
    }
  ]
}`;

  const res = await callShowbizPhoneAiWithMainFallback(state, prompt, {
    maxTokens: 3800,
    temperature: 0.9,
    logPrefix: options.mode === 'mc_comment' ? '[News-CommentAI]' : '[News-ReloadAI]',
  });

  if (!res.ok || !res.parsedJson || typeof res.parsedJson !== 'object') {
    return {
      ok: false,
      comments: [],
      modelUsed: res.modelUsed,
      usedFallbackMain: res.usedFallbackMain,
      errorMessage: res.errorMessage,
    };
  }

  const data = res.parsedJson as Record<string, unknown>;
  const rawList = Array.isArray(data.comments) ? data.comments : [];
  const comments: ShowbizMusicComment[] = rawList
    .slice(0, 10)
    .map((item, idx): ShowbizMusicComment | null => {
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      const text = typeof o.text === 'string' ? o.text.trim().slice(0, 320) : '';
      if (!text) return null;
      const authorName =
        typeof o.authorName === 'string' && o.authorName.trim()
          ? o.authorName.trim().slice(0, 48)
          : `Độc giả ${idx + 1}`;
      return {
        id: `sb_news_ai_cm_${article.id}_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        authorName,
        authorHandle: sanitizeHandle(o.authorHandle, authorName),
        tone: sanitizeFanTone(o.tone),
        badgeLabel:
          typeof o.badgeLabel === 'string' && o.badgeLabel.trim()
            ? o.badgeLabel.trim().slice(0, 28)
            : 'Độc giả',
        text,
        likes: 12 + ((now + idx * 43) % 210),
        createdAt: now - (10 - idx) * 20_000,
        storyTimeLabel: stamp.dateLabel,
        isMc: false,
      };
    })
    .filter((x): x is ShowbizMusicComment => Boolean(x));

  return {
    ok: comments.length > 0,
    comments,
    modelUsed: res.modelUsed,
    usedFallbackMain: res.usedFallbackMain,
    errorMessage: comments.length ? undefined : 'Model trả về danh sách bình luận rỗng.',
  };
}

/* =========================================================================
 * 7. THREADS — DIRECT AI FEED SCAN
 * ========================================================================= */

export async function generateThreadsScanPostsWithAi(
  state: ArkState,
  phone: ShowbizPhoneState,
): Promise<{
  ok: boolean;
  posts: ShowbizThreadsPost[];
  modelUsed?: string;
  usedFallbackMain?: boolean;
  errorMessage?: string;
}> {
  const stageName = getCleanMcStageName(state);
  const stamp = getStoryClockStamp(state.memory?.storyClock);
  const region = resolveShowbizRegion(state, phone);
  const regionMeta = getShowbizRegionMeta(region);
  const now = Date.now();
  const context = buildCompactStoryAndArtistContext(state, phone);
  const contactNames = (phone.contacts || [])
    .slice(0, 8)
    .map((c) => c.name)
    .join(', ');

  const prompt = `${context}
Thị trường/khu vực: ${regionMeta.label} (${regionMeta.shortLabel}).
Một số nhân vật quen biết trong save: ${contactNames || 'Nghệ sĩ trong giới'}.

HÃY QUÉT VÀ SINH 3 BÀI THREADS MỚI NHẤT ĐANG BÀN TÁN SÔI NỔI LÚC ${stamp.dateLabel}:
- 100% bám sát showbiz hiện đại & diễn biến truyện gần nhất (có thể gồm 1 bài đời thường/nghệ sĩ, 1 bài hóng hậu trường/streetstyle, 1 bài cộng đồng âm nhạc).
- Mỗi bài kèm 2-3 reply tự nhiên kiểu Threads (tag ngắn @..., giọng đời thật, KHÔNG văn mẫu).
- Nếu ${stageName} chưa có sự kiện công khai lớn gần đây, không ép cả 3 bài đều xoay quanh ${stageName}.

TRẢ VỀ DUY NHẤT JSON:
{
  "posts": [
    {
      "authorTag": "@tea_showbiz",
      "authorBadge": "Hóng Showbiz",
      "targetName": "Tên nghệ sĩ / chủ đề chính",
      "content": "Nội dung ngắn gọn, tự nhiên như người thật viết trên Threads",
      "photoHint": "Mô tả 1 dòng ngắn nếu có ảnh chụp vội (hoặc chuỗi rỗng)",
      "likes": 860,
      "reposts": 115,
      "replies": [
        { "authorTag": "@cu_dem", "tone": "tease|ship|skeptic|rumor|defend|spotter", "text": "Bình luận tự nhiên" }
      ]
    }
  ]
}`;

  const res = await callShowbizPhoneAiWithMainFallback(state, prompt, {
    maxTokens: 3200,
    temperature: 0.92,
    logPrefix: '[Threads-ScanAI]',
  });

  if (!res.ok || !res.parsedJson || typeof res.parsedJson !== 'object') {
    return {
      ok: false,
      posts: [],
      modelUsed: res.modelUsed,
      usedFallbackMain: res.usedFallbackMain,
      errorMessage: res.errorMessage,
    };
  }

  const data = res.parsedJson as Record<string, unknown>;
  const rawList = Array.isArray(data.posts) ? data.posts : [];
  const posts: ShowbizThreadsPost[] = rawList
    .slice(0, 4)
    .map((item, idx): ShowbizThreadsPost | null => {
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      const content = typeof o.content === 'string' ? o.content.trim().slice(0, 420) : '';
      if (!content) return null;
      const authorTag = sanitizeHandle(o.authorTag, `threads_tea_${idx + 1}`);
      const targetName =
        typeof o.targetName === 'string' && o.targetName.trim()
          ? o.targetName.trim().slice(0, 56)
          : regionMeta.shortLabel;
      const postId = `th_ai_scan_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`;
      const rawReps = Array.isArray(o.replies) ? o.replies : [];
      const replies: ShowbizThreadsReply[] = rawReps
        .slice(0, 4)
        .map((r, rIdx): ShowbizThreadsReply | null => {
          if (!r || typeof r !== 'object') return null;
          const ro = r as Record<string, unknown>;
          const text = typeof ro.text === 'string' ? ro.text.trim().slice(0, 260) : '';
          if (!text) return null;
          return {
            id: `${postId}_r_${rIdx}`,
            authorTag: sanitizeHandle(ro.authorTag, `user_${rIdx + 1}`),
            tone: sanitizeThreadsTone(ro.tone),
            text,
            likes: 18 + ((now + rIdx * 47) % 190),
            createdAt: now - (4 - rIdx) * 20_000,
            storyDateLabel: stamp.dateLabel,
          };
        })
        .filter((x): x is ShowbizThreadsReply => Boolean(x));

      const rawLikes = typeof o.likes === 'number' ? o.likes : typeof o.likesCount === 'number' ? o.likesCount : 420 + idx * 280;
      const rawReposts = typeof o.reposts === 'number' ? o.reposts : typeof o.repostsCount === 'number' ? o.repostsCount : 62 + idx * 34;

      return {
        id: postId,
        triggerKind: 'story_buzz',
        marketTag:
          region === 'kpop_korea'
            ? 'kpop'
            : region === 'us_west_global' ||
                region === 'us_east_global' ||
                region === 'uk_europe'
              ? 'us_uk'
              : 'global',
        authorTag,
        authorBadge:
          typeof o.authorBadge === 'string' && o.authorBadge.trim()
            ? o.authorBadge.trim().slice(0, 32)
            : 'Threads',
        targetName,
        content,
        ...(typeof o.photoHint === 'string' && o.photoHint.trim()
          ? { photoHint: o.photoHint.trim().slice(0, 140) }
          : {}),
        likes: Number.isFinite(rawLikes) ? Math.max(45, Math.round(rawLikes)) : 420 + idx * 280,
        reposts: Number.isFinite(rawReposts) ? Math.max(8, Math.round(rawReposts)) : 62 + idx * 34,
        replies,
        createdAt: now - idx * 40_000,
        storyClockMinutes: stamp.clockMinutes,
        storyDateLabel: stamp.dateLabel,
        storyDayKey: stamp.dayKey,
      };
    })
    .filter((x): x is ShowbizThreadsPost => Boolean(x));

  return {
    ok: posts.length > 0,
    posts,
    modelUsed: res.modelUsed,
    usedFallbackMain: res.usedFallbackMain,
    errorMessage: posts.length ? undefined : 'Không có bài Threads mới nào được tạo.',
  };
}

/* =========================================================================
 * 8. ONE-TAP BUNDLED TEXT SYNC — 1 SINGLE JSON REQUEST FOR ALL PHONE TEXT APPS
 * ========================================================================= */

export interface OneTapShowbizBundleResult {
  ok: boolean;
  socialPosts: ShowbizPhonePost[];
  threadsPosts: ShowbizThreadsPost[];
  xPosts: ShowbizXPost[];
  redditPosts: ShowbizRedditPost[];
  trendingVideos: ShowbizTrendingItem[];
  reactionVideos: ShowbizYoutubeReactionVideo[];
  newsArticles: ShowbizNewsArticle[];
  usedFallbackMain: boolean;
  modelUsed?: string;
  errorMessage?: string;
}

export async function generateOneTapShowbizBundleWithAi(
  state: ArkState,
  phone: ShowbizPhoneState,
): Promise<OneTapShowbizBundleResult> {
  const stageName = getCleanMcStageName(state);
  const mc = getShowbizMcProfile(state);
  const stamp = getStoryClockStamp(state.memory?.storyClock);
  const region = resolveShowbizRegion(state, phone);
  const regionMeta = getShowbizRegionMeta(region);
  const wavyActivity = hasActiveWavyActivityForX(state, phone);
  const now = Date.now();
  const context = buildCompactStoryAndArtistContext(state, phone);

  const npcList = (phone.contacts || [])
    .slice(0, 10)
    .map((c) => `${c.name} (${c.handle}, ${c.role || 'Nghệ sĩ'})`)
    .join('; ');

  const recentReleases = (phone.musicReleases || [])
    .slice(0, 3)
    .map((r) => {
      const tracks = Array.isArray(r.tracks) ? r.tracks : [];
      if (tracks.length > 0) {
        const trSnippets = tracks
          .slice(0, 5)
          .map((t) => {
            const cleanLines = String(t.lyrics || '')
              .split(/\r?\n/)
              .map((l) => l.trim())
              .filter((l) => l.length >= 4 && !/^\[.*\]$/.test(l));
            const snippet = cleanLines.slice(0, 3).join(' / ');
            return `Track #${t.trackNumber} "${t.title}"${snippet ? ` [Lyric riêng: "${snippet}"]` : ''}`;
          })
          .join('; ');
        return `"${r.title}" (${r.releaseType.toUpperCase()} · ${r.genre} · ${tracks.length} track: ${trSnippets})`;
      }
      const cleanLines = String(r.lyrics || '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length >= 4 && !/^\[.*\]$/.test(l));
      const snippet = cleanLines.slice(0, 4).join(' / ');
      return `"${r.title}" (${r.genre || 'Music'}${snippet ? ` · Trích nguyên văn: "${snippet}"` : ''})`;
    })
    .join('\n  - ');

  const xWavyRule = wavyActivity.active
    ? `- X (Twitter): Lượt hiện tại CÓ sự kiện/hoạt động liên quan tới ${stageName} (${wavyActivity.summary}) -> có thể có tối đa 1 bài nhắc ${stageName}, 1 bài còn lại về thế giới âm nhạc/giải trí ${regionMeta.shortLabel}.`
    : `- X (Twitter) — QUY TẮC NGHIÊM NGẶT: Lượt hiện tại KHÔNG có hoạt động công khai trực tiếp của ${stageName}. TUYỆT ĐỐI KHÔNG nhắc tên "${stageName}", "${mc.name}" hay "${mc.handle}" trong bất kỳ bài X nào! 100% bài X phải về nghệ sĩ/sự kiện/chart của thị trường ${regionMeta.shortLabel}.`;

  const prompt = `${context}
Thị trường/Khu vực Showbiz: ${regionMeta.label} (${regionMeta.shortLabel}).
Danh bạ NPC tiêu biểu: ${npcList || 'Nghệ sĩ trong thị trường'}.
Sản phẩm nhạc gần đây của ${stageName}: ${recentReleases ? `\n  - ${recentReleases}` : 'Chưa có sản phẩm mới'}.

NHIỆM VỤ: Trong DUY NHẤT 1 JSON GỘP, hãy sinh dữ liệu chữ MỚI NHẤT, bám sát diễn biến truyện lúc ${stamp.dateLabel} cho toàn bộ 7 mục ứng dụng chữ của Điện thoại Showbiz (KHÔNG cần URL ảnh, hệ thống tự giữ nguyên ảnh Wiki/iTunes sẵn có):
1. "socialPosts": 2 bài đăng Bảng tin MXH (kèm 2 bình luận mỗi bài).
2. "threadsPosts": 2 bài Threads ngắn gọn kiểu đời thật (kèm 2 reply mỗi bài).
3. "xPosts": 2 bài X/Twitter (kèm 2 reply mỗi bài). ${xWavyRule}
4. "redditPosts": 2 topic Reddit (r/popheads, r/hiphopheads, r/music hoặc subreddit phù hợp khu vực ${regionMeta.shortLabel}, kèm 2 comment mỗi bài).
5. "trendingVideos": 2 video YouTube Trending đang hot tại ${regionMeta.shortLabel} (kèm 2 comment khán giả mỗi video).
6. "reactionVideos": 2 video YouTube Reaction (streamer/reactor nổi tiếng phân tích MV/sân khấu/ca khúc hot).
7. "newsArticles": 2 bài Tin tức Showbiz ngắn gọn (tòa soạn thuộc ${regionMeta.shortLabel}, 2 đoạn ngắn mỗi bài, kèm 2 bình luận độc giả).

QUY TẮC CHUNG:
- 100% bối cảnh showbiz & đời thường hiện đại, tiếng Việt tự nhiên (giữ nguyên tên riêng quốc tế). KHÔNG yếu tố tu tiên/kiếm hiệp, KHÔNG văn mẫu rập khuôn.
- QUY TẮC NHẮC NHẠC PHÁT HÀNH: Bất kỳ bài đăng MXH, bình luận, video Reaction hoặc bài báo nào nhận xét về sản phẩm âm nhạc của ${stageName} BẮT BUỘC trích dẫn trực tiếp nguyên văn cụm 2–4 câu (tương đương 4 bar) từ phần Lyric riêng của đúng bài hát đó ngay trước khi bình phẩm (CẤM khen/chê chung chung không có câu lyric thật; với EP/Album CẤM trộn lời giữa các track khác nhau).
- Trả về DUY NHẤT 1 JSON hợp lệ gọn gàng, đúng cấu trúc sau:
{
  "socialPosts": [
    {
      "authorName": "Tên tài khoản",
      "authorHandle": "@handle",
      "authorRole": "Vai trò",
      "authorType": "artist|media|gossip|fanpage|npc",
      "content": "Nội dung bài đăng MXH",
      "locationTag": "Địa điểm ngắn",
      "hashtags": ["#Tag1"],
      "likes": 1450,
      "shares": 180,
      "comments": [
        { "authorName": "Tên", "authorGroup": "fan|netizen|media|npc", "text": "Bình luận" }
      ]
    }
  ],
  "threadsPosts": [
    {
      "authorTag": "@tag",
      "authorBadge": "Threads",
      "targetName": "Chủ đề",
      "content": "Nội dung Threads",
      "likes": 680,
      "reposts": 75,
      "replies": [
        { "authorTag": "@reply1", "tone": "tease|ship|skeptic|rumor|defend|spotter", "text": "Reply" }
      ]
    }
  ],
  "xPosts": [
    {
      "authorName": "Tên tài khoản X",
      "authorHandle": "@handle",
      "authorRole": "Music Chart|Journalist|Artist|Fan",
      "verified": true,
      "category": "trending|music|rumor|fanwar|media",
      "content": "Nội dung bài X",
      "hashtags": ["#Music"],
      "likes": 3200,
      "retweets": 620,
      "views": 95000,
      "replies": [
        { "authorName": "Tên", "authorHandle": "@u1", "text": "Reply X" }
      ]
    }
  ],
  "redditPosts": [
    {
      "subreddit": "r/popheads",
      "flair": "Discussion",
      "authorHandle": "u/music_nerd",
      "title": "Tiêu đề topic Reddit",
      "body": "Nội dung phân tích ngắn",
      "upvotes": 840,
      "comments": [
        { "authorHandle": "u/cmt1", "flair": "Listener", "text": "Bình luận Reddit", "upvotes": 120 }
      ]
    }
  ],
  "trendingVideos": [
    {
      "title": "Tiêu đề video YouTube",
      "channelName": "Tên kênh",
      "channelHandle": "@channel",
      "category": "music|drama|stage|variety|vlog|interview",
      "viewsCount": 1250000,
      "likesCount": 98000,
      "durationLabel": "3:42",
      "summary": "Mô tả 1 câu",
      "storyReason": "Lý do lọt Trending",
      "comments": [
        { "authorName": "Viewer", "authorHandle": "@viewer1", "tone": "fan|netizen|critic", "text": "Bình luận video" }
      ]
    }
  ],
  "reactionVideos": [
    {
      "channelName": "Tên kênh reactor/streamer",
      "channelHandle": "@reactor",
      "creatorStyle": "streamer|producer_react|vocal_coach|hiphop_head|kpop_reactor",
      "title": "Tiêu đề video Reaction",
      "targetTrackTitle": "Tên bài hát/sự kiện được react",
      "targetArtistName": "Tên nghệ sĩ được react",
      "genre": "Pop / Hip-Hop",
      "viewsCount": 420000,
      "likesCount": 36000,
      "durationLabel": "11:24",
      "streamerQuote": "Câu cảm thán nổi bật",
      "verdict": "Nhận định tổng kết 1-2 câu",
      "scoreOutOf10": 8.9,
      "comments": [
        { "authorName": "Viewer", "authorHandle": "@v1", "tone": "fan|netizen", "text": "Bình luận" }
      ]
    }
  ],
  "newsArticles": [
    {
      "headline": "Tiêu đề bài báo",
      "subheadline": "Sapo ngắn",
      "category": "music|drama|fashion|interview|industry",
      "sourceOutlet": "${regionMeta.mediaOutlets[0] || 'Variety'}",
      "authorByline": "Tên phóng viên",
      "bodyParagraphs": ["Đoạn 1...", "Đoạn 2..."],
      "quoteHighlight": "Trích dẫn ngắn",
      "isBreaking": false,
      "comments": [
        { "authorName": "Độc giả", "authorHandle": "@reader1", "tone": "netizen|fan|critic", "text": "Bình luận độc giả" }
      ]
    }
  ]
}`;

  const res = await callShowbizPhoneAiWithMainFallback(state, prompt, {
    systemPrompt: `Bạn là tổng đài dữ liệu chữ trọn gói cho Điện thoại Showbiz (${regionMeta.label}). Chỉ trả về đúng 1 JSON hợp lệ gọn gàng, bám sát mạch truyện lúc ${stamp.dateLabel}.`,
    maxTokens: 4096,
    temperature: 0.88,
    timeoutMs: 72_000,
    logPrefix: '[ShowbizPhone:OneTapSync]',
  });

  if (!res.ok || !res.parsedJson || typeof res.parsedJson !== 'object') {
    return {
      ok: false,
      socialPosts: [],
      threadsPosts: [],
      xPosts: [],
      redditPosts: [],
      trendingVideos: [],
      reactionVideos: [],
      newsArticles: [],
      usedFallbackMain: res.usedFallbackMain,
      modelUsed: res.modelUsed,
      errorMessage: res.errorMessage || 'Không nhận được dữ liệu đồng bộ JSON từ AI.',
    };
  }

  const data = res.parsedJson as Record<string, unknown>;
  const contacts = phone.contacts || [];
  const mcTokensForX = Array.from(
    new Set(
      [stageName, mc.name, mc.realName, String(mc.handle || '').replace(/^@/, '')]
        .map((x) => normalizeKey(x))
        .filter((x) => x.length >= 3),
    ),
  );

  // 1. Social Feed posts (preserve existing contact avatar if matched)
  const validAcctTypes = new Set<ShowbizAccountType>([
    'npc',
    'artist',
    'celebrity',
    'gossip',
    'media',
    'paparazzi',
    'fanpage',
    'brand',
    'user',
  ]);
  const rawSocial = Array.isArray(data.socialPosts) ? data.socialPosts : [];
  const socialPosts: ShowbizPhonePost[] = rawSocial
    .slice(0, 3)
    .map((item, idx): ShowbizPhonePost | null => {
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      const content = typeof o.content === 'string' ? o.content.trim().slice(0, 520) : '';
      if (!content) return null;
      const authorName =
        typeof o.authorName === 'string' && o.authorName.trim()
          ? o.authorName.trim().slice(0, 56)
          : `Showbiz Feed #${idx + 1}`;
      const matchedContact = contacts.find(
        (c) => normalizeKey(c.name) === normalizeKey(authorName),
      );
      const rawType = typeof o.authorType === 'string' ? o.authorType : '';
      const authorType: ShowbizAccountType = validAcctTypes.has(rawType as ShowbizAccountType)
        ? (rawType as ShowbizAccountType)
        : matchedContact
          ? 'npc'
          : 'media';
      const postId = `sb_ot_post_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`;
      const rawCms = Array.isArray(o.comments) ? o.comments : [];
      const comments = rawCms
        .slice(0, 4)
        .map((cm, cIdx) => {
          if (!cm || typeof cm !== 'object') return null;
          const co = cm as Record<string, unknown>;
          const text = typeof co.text === 'string' ? co.text.trim().slice(0, 260) : '';
          if (!text) return null;
          const cName =
            typeof co.authorName === 'string' && co.authorName.trim()
              ? co.authorName.trim().slice(0, 44)
              : `Cư dân mạng ${cIdx + 1}`;
          return {
            id: `${postId}_cm_${cIdx}`,
            authorId: `ot_cm_${now}_${idx}_${cIdx}`,
            authorName: cName,
            authorGroup: (co.authorGroup === 'fan' ||
            co.authorGroup === 'netizen' ||
            co.authorGroup === 'media' ||
            co.authorGroup === 'paparazzi' ||
            co.authorGroup === 'brand' ||
            co.authorGroup === 'npc'
              ? co.authorGroup
              : 'netizen') as 'fan' | 'netizen' | 'media' | 'paparazzi' | 'brand' | 'npc',
            authorBadge:
              co.authorGroup === 'fan'
                ? 'Fan'
                : co.authorGroup === 'media'
                  ? 'Trang tin'
                  : 'Cư dân mạng',
            text,
            likes: 12 + ((now + cIdx * 29) % 95),
            createdAt: now - (4 - cIdx) * 15_000,
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      return {
        id: postId,
        authorId: matchedContact?.id || `ot_author_${now}_${idx}`,
        authorName: matchedContact?.name || authorName,
        authorHandle: matchedContact?.handle || sanitizeHandle(o.authorHandle, authorName),
        authorRole:
          typeof o.authorRole === 'string' && o.authorRole.trim()
            ? o.authorRole.trim().slice(0, 48)
            : matchedContact?.role || 'Showbiz',
        authorType,
        ...(matchedContact?.avatarData ? { authorAvatarData: matchedContact.avatarData } : {}),
        verified: Boolean(matchedContact) || authorType === 'artist' || authorType === 'media',
        isMc: false,
        content,
        ...(typeof o.locationTag === 'string' && o.locationTag.trim()
          ? { locationTag: o.locationTag.trim().slice(0, 48) }
          : {}),
        hashtags: Array.isArray(o.hashtags)
          ? o.hashtags
              .map((h) => String(h || '').trim())
              .filter(Boolean)
              .slice(0, 4)
          : [],
        likes:
          typeof o.likes === 'number' && Number.isFinite(o.likes)
            ? Math.max(40, Math.round(o.likes))
            : 820 + idx * 310,
        shares:
          typeof o.shares === 'number' && Number.isFinite(o.shares)
            ? Math.max(5, Math.round(o.shares))
            : 95 + idx * 42,
        likedByMc: false,
        comments,
        createdAt: now - idx * 35_000,
        storyDateLabel: stamp.dateLabel,
      };
    })
    .filter((x): x is ShowbizPhonePost => Boolean(x));

  // 2. Threads posts
  const rawThreads = Array.isArray(data.threadsPosts) ? data.threadsPosts : [];
  const threadsPosts: ShowbizThreadsPost[] = rawThreads
    .slice(0, 3)
    .map((item, idx): ShowbizThreadsPost | null => {
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      const content = typeof o.content === 'string' ? o.content.trim().slice(0, 420) : '';
      if (!content) return null;
      const postId = `th_ot_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`;
      const rawReps = Array.isArray(o.replies) ? o.replies : [];
      const replies: ShowbizThreadsReply[] = rawReps
        .slice(0, 4)
        .map((r, rIdx): ShowbizThreadsReply | null => {
          if (!r || typeof r !== 'object') return null;
          const ro = r as Record<string, unknown>;
          const text = typeof ro.text === 'string' ? ro.text.trim().slice(0, 260) : '';
          if (!text) return null;
          return {
            id: `${postId}_r_${rIdx}`,
            authorTag: sanitizeHandle(ro.authorTag, `th_u_${rIdx + 1}`),
            tone: sanitizeThreadsTone(ro.tone),
            text,
            likes: 15 + ((now + rIdx * 37) % 160),
            createdAt: now - (4 - rIdx) * 18_000,
            storyDateLabel: stamp.dateLabel,
          };
        })
        .filter((x): x is ShowbizThreadsReply => Boolean(x));

      const rawLikes = typeof o.likes === 'number' ? o.likes : typeof o.likesCount === 'number' ? o.likesCount : 540 + idx * 210;
      const rawReposts = typeof o.reposts === 'number' ? o.reposts : typeof o.repostsCount === 'number' ? o.repostsCount : 58 + idx * 26;

      return {
        id: postId,
        triggerKind: 'story_buzz',
        marketTag:
          region === 'kpop_korea'
            ? 'kpop'
            : region === 'us_west_global' ||
                region === 'us_east_global' ||
                region === 'uk_europe'
              ? 'us_uk'
              : 'global',
        authorTag: sanitizeHandle(o.authorTag, `threads_sync_${idx + 1}`),
        authorBadge:
          typeof o.authorBadge === 'string' && o.authorBadge.trim()
            ? o.authorBadge.trim().slice(0, 32)
            : 'Threads',
        targetName:
          typeof o.targetName === 'string' && o.targetName.trim()
            ? o.targetName.trim().slice(0, 56)
            : regionMeta.shortLabel,
        content,
        likes: Number.isFinite(rawLikes) ? Math.max(40, Math.round(rawLikes)) : 540 + idx * 210,
        reposts: Number.isFinite(rawReposts) ? Math.max(8, Math.round(rawReposts)) : 58 + idx * 26,
        replies,
        createdAt: now - idx * 30_000,
        storyClockMinutes: stamp.clockMinutes,
        storyDateLabel: stamp.dateLabel,
        storyDayKey: stamp.dayKey,
      };
    })
    .filter((x): x is ShowbizThreadsPost => Boolean(x));

  // 3. X posts (strictly drop accidental Main mentions if wavyActivity.active === false)
  const validXCats = new Set<ShowbizXPostCategory>([
    'trending',
    'music',
    'rumor',
    'fanwar',
    'media',
    'mc',
    'story_sync',
  ]);
  const rawX = Array.isArray(data.xPosts) ? data.xPosts : [];
  const xPosts: ShowbizXPost[] = rawX
    .slice(0, 3)
    .map((item, idx): ShowbizXPost | null => {
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      const content = typeof o.content === 'string' ? o.content.trim().slice(0, 420) : '';
      if (!content) return null;
      if (!wavyActivity.active) {
        const contentNorm = normalizeKey(`${o.authorName || ''} ${content}`);
        if (mcTokensForX.some((tk) => contentNorm.includes(tk))) {
          return null;
        }
      }
      const authorName =
        typeof o.authorName === 'string' && o.authorName.trim()
          ? o.authorName.trim().slice(0, 52)
          : `Music Pulse ${idx + 1}`;
      const postId = `sb_x_ot_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`;
      const rawReps = Array.isArray(o.replies) ? o.replies : [];
      const replies: ShowbizXReply[] = rawReps
        .slice(0, 4)
        .map((r, rIdx): ShowbizXReply | null => {
          if (!r || typeof r !== 'object') return null;
          const ro = r as Record<string, unknown>;
          const text = typeof ro.text === 'string' ? ro.text.trim().slice(0, 260) : '';
          if (!text) return null;
          const rName =
            typeof ro.authorName === 'string' && ro.authorName.trim()
              ? ro.authorName.trim().slice(0, 44)
              : `X User ${rIdx + 1}`;
          return {
            id: `${postId}_r_${rIdx}`,
            authorName: rName,
            authorHandle: sanitizeHandle(ro.authorHandle, rName),
            text,
            likes: 14 + ((now + rIdx * 31) % 140),
            createdAt: now - (4 - rIdx) * 15_000,
            storyDateLabel: stamp.dateLabel,
          };
        })
        .filter((x): x is ShowbizXReply => Boolean(x));

      const rawCat = typeof o.category === 'string' ? o.category : 'trending';
      const category: ShowbizXPostCategory = validXCats.has(rawCat as ShowbizXPostCategory)
        ? (rawCat as ShowbizXPostCategory)
        : 'trending';
      const rawLikes = typeof o.likes === 'number' ? o.likes : typeof o.likesCount === 'number' ? o.likesCount : 2400 + idx * 900;
      const rawRetweets = typeof o.retweets === 'number' ? o.retweets : typeof o.repostsCount === 'number' ? o.repostsCount : 410 + idx * 140;
      const rawViews = typeof o.views === 'number' ? o.views : typeof o.viewsCount === 'number' ? o.viewsCount : 68_000 + idx * 24_000;

      return {
        id: postId,
        authorName,
        authorHandle: sanitizeHandle(o.authorHandle, authorName),
        authorRole:
          typeof o.authorRole === 'string' && o.authorRole.trim()
            ? o.authorRole.trim().slice(0, 36)
            : 'Music Media',
        verified: o.verified !== false,
        category,
        content,
        hashtags: Array.isArray(o.hashtags)
          ? o.hashtags
              .map((h) => String(h || '').trim().replace(/^#/, ''))
              .filter(Boolean)
              .slice(0, 4)
          : [],
        likes: Number.isFinite(rawLikes) ? Math.max(80, Math.round(rawLikes)) : 2400 + idx * 900,
        retweets: Number.isFinite(rawRetweets) ? Math.max(15, Math.round(rawRetweets)) : 410 + idx * 140,
        quotes: 38 + idx * 19,
        views: Number.isFinite(rawViews) ? Math.max(1200, Math.round(rawViews)) : 68_000 + idx * 24_000,
        replies,
        storyDateLabel: stamp.dateLabel,
        storyDayKey: stamp.dayKey,
        createdAt: now - idx * 30_000,
      };
    })
    .filter((x): x is ShowbizXPost => Boolean(x));

  // 4. Reddit posts
  const rawReddit = Array.isArray(data.redditPosts) ? data.redditPosts : [];
  const redditPosts: ShowbizRedditPost[] = rawReddit
    .slice(0, 3)
    .map((item, idx): ShowbizRedditPost | null => {
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      const title = typeof o.title === 'string' ? o.title.trim().slice(0, 220) : '';
      const body = typeof o.body === 'string' ? o.body.trim().slice(0, 720) : '';
      if (!title) return null;
      const postId = `sb_rd_ot_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`;
      const rawCms = Array.isArray(o.comments) ? o.comments : [];
      const comments: ShowbizRedditComment[] = rawCms
        .slice(0, 4)
        .map((cm, cIdx): ShowbizRedditComment | null => {
          if (!cm || typeof cm !== 'object') return null;
          const co = cm as Record<string, unknown>;
          const text = typeof co.text === 'string' ? co.text.trim().slice(0, 340) : '';
          if (!text) return null;
          const rawHandle =
            typeof co.authorHandle === 'string' && co.authorHandle.trim()
              ? co.authorHandle.trim()
              : typeof co.authorName === 'string' && co.authorName.trim()
                ? co.authorName.trim()
                : `u/listener_${cIdx + 1}`;
          return {
            id: `${postId}_c_${cIdx}`,
            authorHandle: rawHandle.startsWith('u/')
              ? rawHandle.slice(0, 36)
              : `u/${rawHandle.replace(/^@+/, '').slice(0, 34)}`,
            flair:
              typeof co.flair === 'string' && co.flair.trim()
                ? co.flair.trim().slice(0, 28)
                : 'Listener',
            text,
            upvotes:
              typeof co.upvotes === 'number' && Number.isFinite(co.upvotes)
                ? Math.max(4, Math.round(co.upvotes))
                : 64 + cIdx * 28,
            createdAt: now - (4 - cIdx) * 18_000,
            storyDateLabel: stamp.dateLabel,
          };
        })
        .filter((x): x is ShowbizRedditComment => Boolean(x));

      const rawSub = typeof o.subreddit === 'string' ? o.subreddit.trim() : 'r/popheads';
      const subreddit = rawSub.startsWith('r/') ? rawSub : `r/${rawSub.replace(/^\/+/, '')}`;
      const rawAuthor =
        typeof o.authorHandle === 'string' && o.authorHandle.trim()
          ? o.authorHandle.trim()
          : typeof o.authorName === 'string' && o.authorName.trim()
            ? o.authorName.trim()
            : `u/showbiz_${idx + 1}`;
      return {
        id: postId,
        subreddit,
        flair:
          typeof o.flair === 'string' && o.flair.trim()
            ? o.flair.trim().slice(0, 28)
            : 'Discussion',
        authorHandle: rawAuthor.startsWith('u/')
          ? rawAuthor.slice(0, 36)
          : `u/${rawAuthor.replace(/^@+/, '').slice(0, 34)}`,
        title,
        body: body || title,
        upvotes:
          typeof o.upvotes === 'number' && Number.isFinite(o.upvotes)
            ? Math.max(30, Math.round(o.upvotes))
            : 620 + idx * 190,
        upvoteRatio: 92,
        comments,
        storyDateLabel: stamp.dateLabel,
        storyDayKey: stamp.dayKey,
        createdAt: now - idx * 35_000,
      };
    })
    .filter((x): x is ShowbizRedditPost => Boolean(x));

  // 5. YouTube Trending videos
  const validYtCats = new Set<ShowbizTrendingCategory>([
    'music',
    'drama',
    'stage',
    'variety',
    'vlog',
    'interview',
  ]);
  const rawTrending = Array.isArray(data.trendingVideos) ? data.trendingVideos : [];
  const trendingVideos: ShowbizTrendingItem[] = rawTrending
    .slice(0, 3)
    .map((item, idx): ShowbizTrendingItem | null => {
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      const title = typeof o.title === 'string' ? o.title.trim().slice(0, 140) : '';
      const channelName =
        typeof o.channelName === 'string' && o.channelName.trim()
          ? o.channelName.trim().slice(0, 56)
          : '';
      if (!title || !channelName) return null;
      const videoId = `sb_yt_ot_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`;
      const catRaw = typeof o.category === 'string' ? o.category : 'music';
      const category: ShowbizTrendingCategory = validYtCats.has(catRaw as ShowbizTrendingCategory)
        ? (catRaw as ShowbizTrendingCategory)
        : 'music';
      const rawCms = Array.isArray(o.comments) ? o.comments : [];
      const comments: ShowbizMusicComment[] = rawCms
        .slice(0, 4)
        .map((cm, cIdx): ShowbizMusicComment | null => {
          if (!cm || typeof cm !== 'object') return null;
          const co = cm as Record<string, unknown>;
          const text = typeof co.text === 'string' ? co.text.trim().slice(0, 280) : '';
          if (!text) return null;
          const aName =
            typeof co.authorName === 'string' && co.authorName.trim()
              ? co.authorName.trim().slice(0, 48)
              : `Viewer ${cIdx + 1}`;
          return {
            id: `${videoId}_cm_${cIdx}`,
            authorName: aName,
            authorHandle: sanitizeHandle(co.authorHandle, aName),
            tone: sanitizeFanTone(co.tone),
            text,
            likes: 24 + ((now + cIdx * 37) % 210),
            createdAt: now - (4 - cIdx) * 18_000,
            storyTimeLabel: stamp.dateLabel,
            isMc: false,
          };
        })
        .filter((x): x is ShowbizMusicComment => Boolean(x));

      return {
        id: videoId,
        rank: idx + 1,
        title,
        channelName,
        channelHandle: sanitizeHandle(o.channelHandle, channelName),
        verified: true,
        category,
        viewsCount:
          typeof o.viewsCount === 'number' && Number.isFinite(o.viewsCount)
            ? Math.max(25_000, Math.round(o.viewsCount))
            : 920_000 + idx * 340_000,
        likesCount:
          typeof o.likesCount === 'number' && Number.isFinite(o.likesCount)
            ? Math.max(1500, Math.round(o.likesCount))
            : 74_000 + idx * 21_000,
        commentsCount: Math.max(comments.length, 1450 + idx * 620),
        durationLabel:
          typeof o.durationLabel === 'string' && o.durationLabel.trim()
            ? o.durationLabel.trim().slice(0, 12)
            : '3:48',
        publishedLabel: `Vừa lên sóng · ${stamp.dateLabel}`,
        summary:
          typeof o.summary === 'string' && o.summary.trim()
            ? o.summary.trim().slice(0, 220)
            : title,
        storyReason:
          typeof o.storyReason === 'string' && o.storyReason.trim()
            ? o.storyReason.trim().slice(0, 140)
            : `Đang thịnh hành tại ${regionMeta.shortLabel}`,
        accentGradient:
          idx % 2 === 0
            ? 'linear-gradient(135deg, #1e293b 0%, #312e81 55%, #0f172a 100%)'
            : 'linear-gradient(135deg, #3b0764 0%, #9f1239 55%, #0f172a 100%)',
        isMcRelated: false,
        comments,
        updatedAt: now - idx * 30_000,
      };
    })
    .filter((x): x is ShowbizTrendingItem => Boolean(x));

  // 6. YouTube Reaction videos
  const validStyles = new Set<ShowbizReactionCreatorStyle>([
    'streamer',
    'producer_react',
    'vocal_coach',
    'hiphop_head',
    'kpop_reactor',
  ]);
  const rawReactions = Array.isArray(data.reactionVideos) ? data.reactionVideos : [];
  const reactionVideos: ShowbizYoutubeReactionVideo[] = rawReactions
    .slice(0, 3)
    .map((item, idx): ShowbizYoutubeReactionVideo | null => {
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      const title = typeof o.title === 'string' ? o.title.trim().slice(0, 140) : '';
      const channelName =
        typeof o.channelName === 'string' && o.channelName.trim()
          ? o.channelName.trim().slice(0, 52)
          : typeof o.reactorName === 'string' && o.reactorName.trim()
            ? o.reactorName.trim().slice(0, 52)
            : '';
      if (!title || !channelName) return null;
      const vidId = `sb_react_ot_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`;
      const styleRaw = typeof o.creatorStyle === 'string' ? o.creatorStyle : 'streamer';
      const creatorStyle: ShowbizReactionCreatorStyle = validStyles.has(
        styleRaw as ShowbizReactionCreatorStyle,
      )
        ? (styleRaw as ShowbizReactionCreatorStyle)
        : 'streamer';
      const rawCms = Array.isArray(o.comments) ? o.comments : [];
      const comments: ShowbizMusicComment[] = rawCms
        .slice(0, 4)
        .map((cm, cIdx): ShowbizMusicComment | null => {
          if (!cm || typeof cm !== 'object') return null;
          const co = cm as Record<string, unknown>;
          const text = typeof co.text === 'string' ? co.text.trim().slice(0, 260) : '';
          if (!text) return null;
          const aName =
            typeof co.authorName === 'string' && co.authorName.trim()
              ? co.authorName.trim().slice(0, 44)
              : `Viewer ${cIdx + 1}`;
          return {
            id: `${vidId}_cm_${cIdx}`,
            authorName: aName,
            authorHandle: sanitizeHandle(co.authorHandle, aName),
            tone: sanitizeFanTone(co.tone),
            text,
            likes: 18 + ((now + cIdx * 41) % 180),
            createdAt: now - (4 - cIdx) * 18_000,
            storyTimeLabel: stamp.dateLabel,
            isMc: false,
          };
        })
        .filter((x): x is ShowbizMusicComment => Boolean(x));

      const targetTrackTitle =
        typeof o.targetTrackTitle === 'string' && o.targetTrackTitle.trim()
          ? o.targetTrackTitle.trim().slice(0, 88)
          : typeof o.targetReleaseTitle === 'string' && o.targetReleaseTitle.trim()
            ? o.targetReleaseTitle.trim().slice(0, 88)
            : title.slice(0, 64);
      const targetArtistName =
        typeof o.targetArtistName === 'string' && o.targetArtistName.trim()
          ? o.targetArtistName.trim().slice(0, 56)
          : regionMeta.shortLabel;
      const verdict =
        typeof o.verdict === 'string' && o.verdict.trim()
          ? o.verdict.trim().slice(0, 220)
          : typeof o.reactionSummary === 'string' && o.reactionSummary.trim()
            ? o.reactionSummary.trim().slice(0, 220)
            : title;
      const streamerQuote =
        typeof o.streamerQuote === 'string' && o.streamerQuote.trim()
          ? o.streamerQuote.trim().slice(0, 160)
          : typeof o.quoteHighlight === 'string' && o.quoteHighlight.trim()
            ? o.quoteHighlight.trim().slice(0, 160)
            : '“Đoạn drop và xử lý vocal cuốn thật sự!”';

      return {
        id: vidId,
        channelName,
        channelHandle: sanitizeHandle(o.channelHandle || o.reactorHandle, channelName),
        creatorStyle,
        subscribersLabel: `${(1.2 + idx * 0.9).toFixed(1)}M sub`,
        title,
        targetTrackTitle,
        targetArtistName,
        genre:
          typeof o.genre === 'string' && o.genre.trim()
            ? o.genre.trim().slice(0, 40)
            : 'Pop / Hip-Hop',
        durationLabel:
          typeof o.durationLabel === 'string' && o.durationLabel.trim()
            ? o.durationLabel.trim().slice(0, 12)
            : '10:35',
        viewsCount:
          typeof o.viewsCount === 'number' && Number.isFinite(o.viewsCount)
            ? Math.max(12_000, Math.round(o.viewsCount))
            : 340_000 + idx * 140_000,
        likesCount:
          typeof o.likesCount === 'number' && Number.isFinite(o.likesCount)
            ? Math.max(800, Math.round(o.likesCount))
            : 29_000 + idx * 11_000,
        emotionHighlights: ['Hook bắt tai', 'Bản phối sạch', 'Replay cao'],
        breakdown: {
          beat: 'Bản phối giàu năng lượng, chuyển đoạn gọn.',
          flowOrVocal: 'Xử lý nhịp và cảm xúc rõ nét ở đoạn cao trào.',
          stageOrVisual: 'Tổng thể hình ảnh & màu sắc đồng nhất concept.',
          verdict,
        },
        streamerQuote,
        scoreOutOf10:
          typeof o.scoreOutOf10 === 'number' && Number.isFinite(o.scoreOutOf10)
            ? Math.max(5.5, Math.min(9.9, Number(o.scoreOutOf10.toFixed(1))))
            : 8.7,
        comments,
        createdAt: now - idx * 30_000,
        storyClockMinutes: stamp.clockMinutes,
        storyDateLabel: stamp.dateLabel,
        storyDayKey: stamp.dayKey,
      };
    })
    .filter((x): x is ShowbizYoutubeReactionVideo => Boolean(x));

  // 7. Showbiz News articles
  const validNewsCats = new Set<ShowbizNewsCategory>([
    'drama',
    'interview',
    'music',
    'fashion',
    'industry',
  ]);
  const rawNews = Array.isArray(data.newsArticles) ? data.newsArticles : [];
  const newsArticles: ShowbizNewsArticle[] = rawNews
    .slice(0, 3)
    .map((item, idx): ShowbizNewsArticle | null => {
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      const headline = typeof o.headline === 'string' ? o.headline.trim().slice(0, 160) : '';
      if (!headline) return null;
      const artId = `sb_news_ot_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`;
      const catRaw = typeof o.category === 'string' ? o.category : 'music';
      const category: ShowbizNewsCategory = validNewsCats.has(catRaw as ShowbizNewsCategory)
        ? (catRaw as ShowbizNewsCategory)
        : 'music';
      const bodyParagraphs = Array.isArray(o.bodyParagraphs)
        ? o.bodyParagraphs
            .map((p) => String(p || '').trim())
            .filter(Boolean)
            .slice(0, 4)
        : [headline];
      const rawCms = Array.isArray(o.comments) ? o.comments : [];
      const comments: ShowbizMusicComment[] = rawCms
        .slice(0, 4)
        .map((cm, cIdx): ShowbizMusicComment | null => {
          if (!cm || typeof cm !== 'object') return null;
          const co = cm as Record<string, unknown>;
          const text = typeof co.text === 'string' ? co.text.trim().slice(0, 260) : '';
          if (!text) return null;
          const aName =
            typeof co.authorName === 'string' && co.authorName.trim()
              ? co.authorName.trim().slice(0, 44)
              : `Độc giả ${cIdx + 1}`;
          return {
            id: `${artId}_cm_${cIdx}`,
            authorName: aName,
            authorHandle: sanitizeHandle(co.authorHandle, aName),
            tone: sanitizeFanTone(co.tone),
            badgeLabel: 'Độc giả',
            text,
            likes: 15 + ((now + cIdx * 33) % 150),
            createdAt: now - (4 - cIdx) * 15_000,
            storyTimeLabel: stamp.dateLabel,
            isMc: false,
          };
        })
        .filter((x): x is ShowbizMusicComment => Boolean(x));

      return {
        id: artId,
        headline,
        subheadline:
          typeof o.subheadline === 'string' && o.subheadline.trim()
            ? o.subheadline.trim().slice(0, 200)
            : bodyParagraphs[0]?.slice(0, 140) || headline,
        category,
        sourceOutlet:
          typeof o.sourceOutlet === 'string' && o.sourceOutlet.trim()
            ? o.sourceOutlet.trim().slice(0, 48)
            : regionMeta.mediaOutlets[idx % Math.max(1, regionMeta.mediaOutlets.length)] ||
              'Showbiz Wire',
        authorByline:
          typeof o.authorByline === 'string' && o.authorByline.trim()
            ? o.authorByline.trim().slice(0, 44)
            : 'Ban Biên Tập Giải Trí',
        publishedLabel: stamp.dateLabel,
        readMinutes: 2,
        bodyParagraphs,
        relatedCharacters: [],
        ...(typeof o.quoteHighlight === 'string' && o.quoteHighlight.trim()
          ? { quoteHighlight: o.quoteHighlight.trim().slice(0, 180) }
          : {}),
        viewsCount: 64_000 + idx * 31_000,
        comments,
        isBreaking: Boolean(o.isBreaking),
        createdAt: now - idx * 25_000,
        storyClockMinutes: stamp.clockMinutes,
        storyDateLabel: stamp.dateLabel,
        storyDayKey: stamp.dayKey,
      };
    })
    .filter((x): x is ShowbizNewsArticle => Boolean(x));

  const totalCreated =
    socialPosts.length +
    threadsPosts.length +
    xPosts.length +
    redditPosts.length +
    trendingVideos.length +
    reactionVideos.length +
    newsArticles.length;

  return {
    ok: totalCreated > 0,
    socialPosts,
    threadsPosts,
    xPosts,
    redditPosts,
    trendingVideos,
    reactionVideos,
    newsArticles,
    usedFallbackMain: res.usedFallbackMain,
    modelUsed: res.modelUsed,
    errorMessage:
      totalCreated > 0
        ? undefined
        : 'Model trả về JSON trống, không có bài viết mới nào để đồng bộ.',
  };
}

/**
 * AI tự chia danh sách bài & lyric gộp (Batch Track Parser) cho EP / Mixtape / Album.
 * Hữu ích khi người chơi dán một đoạn văn dài không đúng định dạng Track 1 / 1.
 */
export async function splitBatchEpTracksWithAi(
  state: ArkState,
  rawText: string,
): Promise<{
  ok: boolean;
  tracks: Array<{ title: string; featuredArtist: string; lyrics: string }>;
  errorMessage?: string;
}> {
  const cleanText = String(rawText || '').trim().slice(0, 18000);
  if (!cleanText) {
    return { ok: false, tracks: [], errorMessage: 'Vui lòng dán nội dung track & lyric trước.' };
  }
  const prompt = `Bạn là trợ lý biên tập EP/Album âm nhạc. Người dùng vừa dán gộp toàn bộ danh sách bài hát và lời bài hát (lyric) vào một khối văn bản duy nhất dưới đây.

HÃY PHÂN TÁCH CHÍNH XÁC THÀNH TỪNG BÀI HÁT RIÊNG BIỆT:
- Giữ nguyên 100% nguyên văn lời bài hát (lyric) của từng bài (bao gồm các dòng [Verse], [Chorus], [Hook], [Bridge], [Intro], [Outro]...; KHÔNG được tách các thẻ [Verse]/[Chorus] thành bài riêng).
- Nếu tiêu đề bài có nghệ sĩ góp giọng dạng (ft. X) / (feat. X), tách tên nghệ sĩ đó vào "featuredArtist" và giữ tên bài sạch trong "title".
- Nếu văn bản không có lyric cho một số bài mà chỉ có tên bài, để "lyrics": "".

VĂN BẢN NGƯỜI DÙNG DÁN:
"""
${cleanText}
"""

TRẢ VỀ DUY NHẤT JSON HỢP LỆ:
{
  "tracks": [
    {
      "title": "Tên bài hát",
      "featuredArtist": "",
      "lyrics": "Nguyên văn toàn bộ lyric của bài này"
    }
  ]
}`;

  const res = await callShowbizPhoneAiWithMainFallback(state, prompt, {
    maxTokens: 4000,
    temperature: 0.2,
    logPrefix: '[BatchTrack-AI]',
  });

  if (!res.ok || !res.parsedJson || typeof res.parsedJson !== 'object') {
    return { ok: false, tracks: [], errorMessage: res.errorMessage };
  }

  const data = res.parsedJson as Record<string, unknown>;
  const rawTracks = Array.isArray(data.tracks) ? data.tracks : [];
  const tracks = rawTracks
    .slice(0, 30)
    .map((item, idx) => {
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      const title =
        typeof o.title === 'string' && o.title.trim()
          ? o.title.trim().slice(0, 88)
          : `Track ${idx + 1}`;
      const featuredArtist =
        typeof o.featuredArtist === 'string' ? o.featuredArtist.trim().slice(0, 64) : '';
      const lyrics =
        typeof o.lyrics === 'string' ? o.lyrics.trim().slice(0, 4200) : '';
      return { title, featuredArtist, lyrics };
    })
    .filter((x): x is { title: string; featuredArtist: string; lyrics: string } => Boolean(x));

  return {
    ok: tracks.length > 0,
    tracks,
    ...(tracks.length === 0 ? { errorMessage: 'AI không tách được bài hát nào từ đoạn văn bản trên.' } : {}),
  };
}


