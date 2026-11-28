import type {
  ArkState,
  ShowbizPhoneComment,
  ShowbizPhoneContact,
  ShowbizPhoneMessage,
  ShowbizPhoneNotificationItem,
  ShowbizPhoneState,
  Turn,
} from '../types/ark';
import {
  isGenericProseFragmentJunkName,
  isHardBlacklistedJunkCharacterName,
  normalizeCharacterKey,
} from './characterUtils';
import { SHOWBIZ_NPC_DIRECTORY } from './showbizNpcDirectory';
import {
  getShowbizMcProfile,
  isOrganizationOrCompanyName,
  resolveShowbizMcGender,
  resolveShowbizPersonGender,
  sanitizeDmTextForPersonGender,
} from './showbizPhone';
import { getStoryClockStamp } from './storyClock';

const DM_ACTION_VERB_RE =
  /(?:nhắn\s*tin|gửi\s*tin\s*nhắn|gửi\s*dm|nhắn\s*dm|nhắn\s*riêng|inbox|nhắn\s*qua\s*(?:điện\s*thoại|máy|app|instagram|ig|imessage|zalo|kakao)|gửi\s*(?:một\s*)?tin\s*(?:tới|cho|đến)|texted|sent\s+a\s+(?:text|dm|message))/i;

const DM_NEGATED_OR_HYPOTHETICAL_RE =
  /(?:chưa\s*(?:nhắn|gửi|inbox|dm)|không\s*(?:nhắn|gửi|inbox|dm)|định\s*(?:nhắn|gửi)|muốn\s*(?:nhắn|gửi)|tính\s*(?:nhắn|gửi)|suýt\s*(?:nhắn|gửi)|ngần\s*ngại|đừng\s*(?:nhắn|gửi)|nếu\s*[^.\n]{0,20}(?:nhắn|gửi)|giá\s*mà)/i;

const POST_COMMENT_CUE_RE =
  /(?:bình\s*luận\s*(?:dưới|vào|trên|lại)?\s*bài|comment\s*(?:dưới|vào|trên|bài|lại)|để\s*lại\s*bình\s*luận|trả\s*lời\s*(?:dưới\s*)?bài\s*(?:đăng|viết)|thả\s*comment|commented\s+on|left\s+a\s+comment)/i;

export interface ShowbizPhoneUnreadCounts {
  dmUnread: number;
  groupUnread: number;
  commentUnread: number;
  beefUnread: number;
  totalInboxUnread: number;
  totalAllUnread: number;
  latestUnreadNotification: ShowbizPhoneNotificationItem | null;
}

export function countShowbizPhoneUnread(
  phone: ShowbizPhoneState | undefined,
): ShowbizPhoneUnreadCounts {
  if (!phone) {
    return {
      dmUnread: 0,
      groupUnread: 0,
      commentUnread: 0,
      beefUnread: 0,
      totalInboxUnread: 0,
      totalAllUnread: 0,
      latestUnreadNotification: null,
    };
  }
  const dmUnread = (phone.contacts || []).reduce(
    (sum, c) => sum + Math.max(0, c.unreadCount || 0),
    0,
  );
  const groupUnread = (phone.groups || []).reduce(
    (sum, g) => sum + Math.max(0, g.unreadCount || 0),
    0,
  );
  const postCommentUnread = (phone.posts || []).reduce(
    (sum, p) => sum + (p.isMc ? Math.max(0, p.unreadCommentCount || 0) : 0),
    0,
  );
  const unreadNotifs = (phone.phoneNotifications || []).filter((n) => !n.read);
  const notifCommentUnread = unreadNotifs.filter(
    (n) => n.kind === 'post_comment',
  ).length;
  const commentUnread = Math.max(postCommentUnread, notifCommentUnread);
  const beefUnread = unreadNotifs.filter((n) => n.kind === 'beef').length;
  const totalInboxUnread = dmUnread + groupUnread + commentUnread;
  const totalAllUnread = totalInboxUnread + beefUnread;

  const sortedUnread = [...unreadNotifs].sort(
    (a, b) => (b.createdAt || 0) - (a.createdAt || 0),
  );

  return {
    dmUnread,
    groupUnread,
    commentUnread,
    beefUnread,
    totalInboxUnread,
    totalAllUnread,
    latestUnreadNotification: sortedUnread[0] || null,
  };
}

interface CandidateNpcInfo {
  name: string;
  handle: string;
  role: string;
  contactId?: string;
  avatarData?: string;
  verified?: boolean;
  followers?: number;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function collectPersonalNpcCandidates(
  state: ArkState,
  phone: ShowbizPhoneState,
  mcName: string,
): CandidateNpcInfo[] {
  const mcKey = normalizeCharacterKey(mcName);
  const out: CandidateNpcInfo[] = [];
  const seen = new Set<string>();

  const pushUnique = (cand: CandidateNpcInfo) => {
    const clean = (cand.name || '').trim();
    if (clean.length < 2) return;
    const key = normalizeCharacterKey(clean);
    if (!key || key === mcKey || seen.has(key)) return;
    if (
      isOrganizationOrCompanyName(clean, cand.role) ||
      isGenericProseFragmentJunkName(clean) ||
      isHardBlacklistedJunkCharacterName(clean)
    ) {
      return;
    }
    seen.add(key);
    out.push({ ...cand, name: clean });
  };

  for (const c of phone.contacts || []) {
    if (c.contactChannel === 'page') continue;
    pushUnique({
      name: c.name,
      handle: c.handle,
      role: c.role || 'Nghệ sĩ / Showbiz',
      contactId: c.id,
      avatarData: c.avatarData,
      verified: c.verified,
      followers: c.followers,
    });
  }

  for (const pt of state.portraitBank?.portraits || []) {
    if (pt.isMc) continue;
    const n = (pt.name || '').trim();
    if (n.length < 2) continue;
    pushUnique({
      name: n,
      handle: `@${n.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 18) || 'npc'}`,
      role: pt.role || 'Nhân vật trong truyện',
      avatarData: pt.imageData,
      verified: true,
    });
  }

  for (const cs of state.memory?.characterStates || []) {
    const n = (cs.name || '').trim();
    if (n.length < 2) continue;
    pushUnique({
      name: n,
      handle: `@${n.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 18) || 'npc'}`,
      role: cs.status || 'Nhân vật trong truyện',
      verified: true,
    });
  }

  for (const npc of SHOWBIZ_NPC_DIRECTORY) {
    const shortName = npc.name.split('(')[0].trim();
    pushUnique({
      name: shortName,
      handle: npc.handle,
      role: npc.role,
      verified: npc.verified,
      followers: npc.followers,
    });
  }

  return out;
}

function extractExactQuotedMessage(windowText: string): string | null {
  const m = /["“«]([^"”»\n]{3,220})["”»]/.exec(windowText);
  if (m && m[1].trim().length >= 3) {
    return m[1].trim();
  }
  const colonLine = /(?:nội\s*dung|tin\s*nhắn|nhắn\s*(?:rằng|vỏn\s*vẹn|ngắn\s*gọn)?)\s*:\s*([^\n]{4,180})/i.exec(
    windowText,
  );
  if (colonLine && colonLine[1].trim().length >= 4) {
    return colonLine[1].trim().replace(/^["“«']+|["”»']+$/g, '').trim();
  }
  return null;
}

/**
 * Tìm ĐÚNG nhân vật thực sự thực hiện hành động nhắn tin trực tiếp tới Main trong câu văn
 * của lượt truyện HIỆN TẠI, kèm nội dung tin nhắn thực tế (tuyệt đối KHÔNG tự bịa tin nhắn mẫu
 * hoặc bắt nhầm nhân vật chỉ được nhắc thoáng qua ở đoạn khác).
 */
function detectExplicitDirectDmInAssistantText(
  assistantText: string,
  candidates: CandidateNpcInfo[],
  mcNames: string[],
): { npc: CandidateNpcInfo; messageText: string } | null {
  const paragraphs = assistantText
    .split(/\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 10);

  const mcTargetPattern = mcNames
    .filter((n) => n.length >= 2)
    .map(escapeRegExp)
    .concat(['main', 'cậu', 'anh', 'em', 'bạn', 'tôi', 'máy', 'điện thoại'])
    .join('|');

  for (let pIdx = 0; pIdx < paragraphs.length; pIdx += 1) {
    const para = paragraphs[pIdx];
    const nextPara = paragraphs[pIdx + 1] || '';
    const hasDmCueInPara =
      DM_ACTION_VERB_RE.test(para) ||
      /(?:tin\s*nhắn\s*(?:mới\s*)?(?:từ|của)|thông\s*báo\s*(?:tin\s*nhắn|dm)\s*(?:từ|của))/i.test(
        para,
      );
    if (!hasDmCueInPara) continue;

    const sentences = para
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 8);

    for (let sIdx = 0; sIdx < sentences.length; sIdx += 1) {
      const sent = sentences[sIdx];
      if (DM_NEGATED_OR_HYPOTHETICAL_RE.test(sent)) continue;

      const sentHasDmAction =
        DM_ACTION_VERB_RE.test(sent) ||
        /(?:tin\s*nhắn\s*(?:mới\s*)?(?:từ|của)|thông\s*báo\s*(?:tin\s*nhắn|dm)\s*(?:từ|của))/i.test(
          sent,
        );
      if (!sentHasDmAction) continue;

      for (const npc of candidates) {
        const escaped = escapeRegExp(npc.name);
        // Phải có quan hệ chủ ngữ -> hành động nhắn tin trực tiếp HOẶC "tin nhắn từ <Tên>" trong CÙNG 1 câu
        const directSenderRe = new RegExp(
          `(?:(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])[^.!?\\n]{0,42}(?:nhắn\\s*tin|gửi\\s*tin\\s*nhắn|gửi\\s*dm|nhắn\\s*dm|nhắn\\s*riêng|inbox|texted|sent\\s+a\\s+(?:text|dm|message))|(?:tin\\s*nhắn|dm|thông\\s*báo\\s*tin\\s*nhắn)\\s*(?:mới\\s*)?(?:từ|của)\\s*(?:(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])))`,
          'iu',
        );
        if (!directSenderRe.test(sent)) continue;

        // Tránh trường hợp Main mới là người nhắn CHO NPC ("Wavy nhắn tin cho Jennie")
        const mcSendingToNpcRe = new RegExp(
          `(?:${mcTargetPattern})\\s+(?:vừa\\s+|đã\\s+|liền\\s+|chủ\\s*động\\s+)?(?:nhắn\\s*tin|gửi\\s*tin\\s*nhắn|gửi\\s*dm|nhắn\\s*dm|nhắn\\s*riêng|inbox)\\s*(?:cho|tới|đến)\\s*${escaped}`,
          'iu',
        );
        if (mcSendingToNpcRe.test(sent)) continue;

        // Bắt buộc phải trích được nội dung tin nhắn thực tế trong câu này hoặc câu/đoạn liền kề (KHÔNG bịa văn mẫu!)
        const localWindow = [sent, sentences[sIdx + 1] || '', nextPara.slice(0, 220)]
          .filter(Boolean)
          .join('\n');
        const quoted = extractExactQuotedMessage(localWindow);
        if (!quoted) continue;

        return { npc, messageText: quoted };
      }
    }
  }

  return null;
}

function detectExplicitPostCommentInAssistantText(
  assistantText: string,
  candidates: CandidateNpcInfo[],
): { npc: CandidateNpcInfo; commentText: string } | null {
  if (!POST_COMMENT_CUE_RE.test(assistantText)) return null;
  const sentences = assistantText
    .split(/(?<=[.!?\n])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 10);

  for (let i = 0; i < sentences.length; i += 1) {
    const sent = sentences[i];
    if (!POST_COMMENT_CUE_RE.test(sent)) continue;
    for (const npc of candidates) {
      const escaped = escapeRegExp(npc.name);
      const actorRe = new RegExp(`(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])`, 'iu');
      if (!actorRe.test(sent)) continue;
      const localWindow = `${sent}\n${sentences[i + 1] || ''}`;
      const quoted = extractExactQuotedMessage(localWindow);
      if (!quoted) continue;
      return { npc, commentText: quoted };
    }
  }
  return null;
}

/**
 * ĐÃ KHÓA CỨNG 100%: Tuyệt đối KHÔNG tự động chèn tin nhắn DM hay liên hệ NPC từ văn bản truyện
 * khi người chơi chuyển trang, tải lại trang, chat truyện chính hoặc bấm "Đồng bộ 1 lượt".
 * Tin nhắn DM từ NPC chỉ được sinh ra khi:
 *  (a) Người chơi mở khung DM và nhắn trước cho NPC, hoặc
 *  (b) Người chơi bấm nút "[+ Nhận tin nhắn NPC]" trong tab Tin nhắn DM và xác nhận gửi.
 */
export function detectAndIngestStoryNpcPhoneActivity(
  _state: ArkState,
  phone: ShowbizPhoneState,
  _latestTurn: Turn | undefined,
): {
  nextPhone: ShowbizPhoneState;
  changed: boolean;
  newNotifications: ShowbizPhoneNotificationItem[];
} {
  return { nextPhone: phone, changed: false, newNotifications: [] };
}

export function markPostCommentsAsRead(
  phone: ShowbizPhoneState,
  postId?: string,
): ShowbizPhoneState {
  const nextPosts = (phone.posts || []).map((p) => {
    if (!p.unreadCommentCount) return p;
    if (postId && p.id !== postId) return p;
    return { ...p, unreadCommentCount: undefined };
  });
  const nextNotifs = (phone.phoneNotifications || []).map((n) => {
    if (n.kind !== 'post_comment' || n.read) return n;
    if (postId && n.targetId !== postId) return n;
    return { ...n, read: true };
  });
  return {
    ...phone,
    posts: nextPosts,
    phoneNotifications: nextNotifs,
  };
}

export function markAllPhoneNotificationsAsRead(
  phone: ShowbizPhoneState,
): ShowbizPhoneState {
  return {
    ...phone,
    contacts: (phone.contacts || []).map((c) =>
      c.unreadCount ? { ...c, unreadCount: undefined } : c,
    ),
    groups: (phone.groups || []).map((g) =>
      g.unreadCount ? { ...g, unreadCount: undefined } : g,
    ),
    posts: (phone.posts || []).map((p) =>
      p.unreadCommentCount ? { ...p, unreadCommentCount: undefined } : p,
    ),
    phoneNotifications: (phone.phoneNotifications || []).map((n) =>
      n.read ? n : { ...n, read: true },
    ),
  };
}
