import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  AtSign,
  Camera,
  ChevronDown,
  Flame,
  Heart,
  Loader2,
  MessageCircle,
  RefreshCw,
  Repeat2,
  Send,
  Sparkles,
} from 'lucide-react';
import type {
  ArkState,
  ShowbizPhoneState,
  ShowbizThreadsPost,
  ShowbizThreadsReply,
  ShowbizThreadsReplyTone,
} from '../types/ark';
import { formatCompactMediaCount } from '../utils/showbizMediaEngine';
import { getActiveSocialIdentity, getShowbizMcProfile } from '../utils/showbizPhone';
import {
  buildThreadsStoryBridgePrompt,
  ensureStarterThreadsFeed,
  processPendingRapidLikesIntoThreads,
} from '../utils/showbizThreadsEngine';
import {
  computeNaturalMcCommentLikesBoost,
  generateThreadsRepliesWithAi,
  generateThreadsScanPostsWithAi,
  getCleanMcStageName,
} from '../utils/showbizSocialAi';
import {
  formatStoryClock,
  getStoryClockStamp,
  normalizeStoryClock,
} from '../utils/storyClock';

interface ShowbizThreadsViewProps {
  state: ArkState;
  phone: ShowbizPhoneState;
  onUpdatePhone: (updater: (prev: ShowbizPhoneState) => ShowbizPhoneState) => void;
  onBridgeToStory: (
    prompt: string,
    options?: { autoSend?: boolean },
  ) => void;
  onShowBanner?: (message: string, tone?: 'info' | 'err') => void;
  onAdvancePhoneClock?: (deltaMinutes: number, reason: string) => void;
}

const TONE_LABELS: Record<
  ShowbizThreadsReplyTone,
  { label: string; cls: string }
> = {
  spotter: {
    label: 'Soi ảnh',
    cls: 'bg-sky-500/18 text-sky-200',
  },
  rumor: {
    label: 'Hóng tin',
    cls: 'bg-amber-500/18 text-amber-200',
  },
  ship: {
    label: 'Đẩy thuyền',
    cls: 'bg-rose-500/18 text-rose-200',
  },
  tease: {
    label: 'Cà khịa',
    cls: 'bg-violet-500/18 text-violet-200',
  },
  defend: {
    label: 'Bênh vực',
    cls: 'bg-emerald-500/18 text-emerald-200',
  },
  skeptic: {
    label: 'Tỉnh táo',
    cls: 'bg-slate-500/20 text-slate-300',
  },
  mc: {
    label: 'Chính chủ',
    cls: 'bg-sky-500/22 text-sky-100',
  },
};

export const ShowbizThreadsView: React.FC<ShowbizThreadsViewProps> = React.memo(
  ({ state, phone, onUpdatePhone, onBridgeToStory, onShowBanner, onAdvancePhoneClock }) => {
    const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
    const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
    const [composeDraft, setComposeDraft] = useState('');
    const [reloadingThreadId, setReloadingThreadId] = useState<string | null>(null);
    const [replyLoadingThreadId, setReplyLoadingThreadId] = useState<string | null>(null);
    const [scanningThreads, setScanningThreads] = useState(false);
    const [marketFilter, setMarketFilter] = useState<
      'all' | 'us_uk' | 'kpop' | 'asia_jc' | 'eu_us' | 'wavy'
    >('all');
    const [visibleCount, setVisibleCount] = useState(12);

    const mc = useMemo(() => getShowbizMcProfile(state), [state]);
    const activeSocial = useMemo(() => getActiveSocialIdentity(state), [state]);

    const pendingRapidLikes = useMemo(
      () =>
        (phone.rapidLikeEvents || []).filter(
          (ev) => !ev.processedToThreads && ev.count >= 2,
        ),
      [phone.rapidLikeEvents],
    );

    const seededThreadsInfo = useMemo(
      () => ensureStarterThreadsFeed(state, phone),
      [phone, state],
    );
    const threadsPosts = seededThreadsInfo.posts;
    const filteredPosts = useMemo(() => {
      if (marketFilter === 'all') return threadsPosts;
      return threadsPosts.filter((p) => {
        if (marketFilter === 'us_uk') return p.marketTag === 'us_uk';
        if (marketFilter === 'kpop') return p.marketTag === 'kpop';
        if (marketFilter === 'asia_jc') {
          return p.marketTag === 'jpop' || p.marketTag === 'cpop';
        }
        if (marketFilter === 'eu_us') {
          return p.marketTag === 'eu_us' || p.marketTag === 'global';
        }
        if (marketFilter === 'wavy') {
          return (
            p.marketTag === 'wavy' ||
            p.triggerKind === 'rapid_like' ||
            p.triggerKind === 'mc_post'
          );
        }
        return true;
      });
    }, [marketFilter, threadsPosts]);

    // Persist starter multi-market Threads feed into phone state when opening Threads on a fresh/legacy save
    useEffect(() => {
      if ((phone.threadsPosts || []).length >= 6 && phone.lastThreadsScannedDayKey) return;
      onUpdatePhone((prev) => {
        const seeded = ensureStarterThreadsFeed(state, prev);
        const stamp = getStoryClockStamp(state.memory?.storyClock);
        if (!seeded.changed && prev.lastThreadsScannedDayKey) return prev;
        return {
          ...prev,
          threadsPosts: seeded.posts,
          lastThreadsScannedDayKey: prev.lastThreadsScannedDayKey || stamp.dayKey,
          stateRevision: (prev.stateRevision || 0) + 1,
        };
      });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [(phone.threadsPosts || []).length, phone.lastThreadsScannedDayKey]);

    const handleScanThreads = async () => {
      if (scanningThreads) return;
      setScanningThreads(true);
      try {
        let rapidMsg = '';
        onUpdatePhone((prev) => {
          const res = processPendingRapidLikesIntoThreads(state, prev, 'manual');
          rapidMsg = res.summary;
          return res.nextPhone;
        });

        const aiRes = await generateThreadsScanPostsWithAi(state, phone);
        onAdvancePhoneClock?.(6, 'Quét bảng tin Threads mới');
        if (aiRes.ok && aiRes.posts.length > 0) {
          onUpdatePhone((prev) => {
            const base = ensureStarterThreadsFeed(state, prev).posts;
            const existingSigs = new Set(
              base.map((p) => String(p.content || '').slice(0, 44).toLowerCase()),
            );
            const fresh = aiRes.posts.filter(
              (p) => !existingSigs.has(String(p.content || '').slice(0, 44).toLowerCase()),
            );
            return {
              ...prev,
              threadsPosts: [...fresh, ...base].slice(0, 60),
              lastThreadsScannedDayKey: getStoryClockStamp(state.memory?.storyClock).dayKey,
              stateRevision: (prev.stateRevision || 0) + 1,
            };
          });
          onShowBanner?.(
            `Đã quét +${aiRes.posts.length} bài Threads mới từ AI.`,
            'info',
          );
        } else if (rapidMsg) {
          onShowBanner?.(rapidMsg, 'info');
        } else if (aiRes.errorMessage) {
          onShowBanner?.(`Chưa quét được Threads AI: ${aiRes.errorMessage}`, 'err');
        }
      } catch (err) {
        onShowBanner?.(
          err instanceof Error && err.message
            ? `Lỗi khi quét Threads: ${err.message}`
            : 'Không thể quét Threads lúc này.',
          'err',
        );
      } finally {
        setScanningThreads(false);
      }
    };

    const handleReloadThreadReplies = async (post: ShowbizThreadsPost) => {
      if (reloadingThreadId === post.id) return;
      setReloadingThreadId(post.id);
      setExpandedIds((prev) => ({ ...prev, [post.id]: true }));
      try {
        const aiRes = await generateThreadsRepliesWithAi(state, phone, post, {
          mode: 'reload',
        });
        if (aiRes.ok && aiRes.replies.length > 0) {
          let keptMcCount = 0;
          const liveClockStr = formatStoryClock(normalizeStoryClock(state.memory?.storyClock)).shortDateTime;
          const hasOwnerReply = aiRes.replies.some(
            (r) =>
              r.authorTag.toLowerCase() === post.authorTag.toLowerCase() ||
              r.tone === 'spotter',
          );
          onUpdatePhone((prev) => {
            const base = ensureStarterThreadsFeed(state, prev).posts;
            const postContentSig = String(post.content || '').trim().slice(0, 48).toLowerCase();
            return {
              ...prev,
              threadsPosts: base.map((p) => {
                const matched =
                  p.id === post.id ||
                  (postContentSig.length >= 8 &&
                    String(p.content || '').trim().slice(0, 48).toLowerCase() === postContentSig);
                if (!matched) return p;
                const keptMc = (p.replies || [])
                  .filter((r) => r.tone === 'mc')
                  .map((r, idx) => ({
                    ...r,
                    likes: computeNaturalMcCommentLikesBoost({
                      currentLikes: r.likes,
                      newReplyCount: aiRes.replies.length,
                      hasArtistOrOwnerReply: hasOwnerReply,
                      isReload: true,
                      seed: `${post.id}_${r.id}_${Date.now()}_${idx}`,
                    }),
                  }));
                keptMcCount = keptMc.length;
                const seen = new Set<string>();
                const merged: ShowbizThreadsReply[] = [];
                for (const r of [...keptMc, ...aiRes.replies]) {
                  const dk = `${String(r.authorTag || '').toLowerCase()}::${String(r.text || '').trim().toLowerCase().slice(0, 64)}`;
                  if (seen.has(dk)) continue;
                  seen.add(dk);
                  merged.push(r);
                }
                return {
                  ...p,
                  likes: p.likes + 24 + aiRes.replies.length * 14,
                  reposts: p.reposts + 4 + aiRes.replies.length * 3,
                  replies: merged.slice(0, 48),
                };
              }),
              ...(post.triggerKind === 'mc_post' || (post.replies || []).some((r) => r.tone === 'mc')
                ? {
                    recentPhoneToStoryEvents: [
                      {
                        id: `ev_th_rel_${Date.now()}`,
                        kind: 'social' as const,
                        summary: `Threads (${post.authorTag}): "${String(post.content || '').slice(0, 85)}" — Cập nhật +${aiRes.replies.length} phản hồi mới.`,
                        storyDateLabel: liveClockStr,
                        createdAt: Date.now(),
                      },
                      ...(prev.recentPhoneToStoryEvents || []),
                    ].slice(0, 14),
                  }
                : {}),
              stateRevision: (prev.stateRevision || 0) + 1,
            };
          });
          onAdvancePhoneClock?.(4, 'Làm mới bình luận Threads');
          onShowBanner?.(
            keptMcCount > 0
              ? `Đã làm mới +${aiRes.replies.length} bình luận Threads từ AI (giữ nguyên ${keptMcCount} phản hồi của bạn).`
              : `Đã làm mới +${aiRes.replies.length} bình luận mới nhất trên Threads.`,
            'info',
          );
        } else {
          onShowBanner?.(
            aiRes.errorMessage || 'Chưa tải được bình luận Threads mới từ Model Điện thoại.',
            'err',
          );
        }
      } catch (err) {
        onShowBanner?.(
          err instanceof Error && err.message
            ? `Lỗi khi Reload bình luận Threads: ${err.message}`
            : 'Không thể tải bình luận Threads mới lúc này.',
          'err',
        );
      } finally {
        setReloadingThreadId((cur) => (cur === post.id ? null : cur));
      }
    };

    const handleToggleExpand = (postId: string) => {
      setExpandedIds((prev) => ({ ...prev, [postId]: !prev[postId] }));
    };

    const handleToggleLikeThread = (postId: string) => {
      onUpdatePhone((prev) => {
        const base = ensureStarterThreadsFeed(state, prev).posts;
        return {
          ...prev,
          threadsPosts: base.map((p) => {
            if (p.id !== postId) return p;
            const nextLiked = !p.likedByMc;
            return {
              ...p,
              likedByMc: nextLiked,
              likes: Math.max(0, p.likes + (nextLiked ? 1 : -1)),
            };
          }),
          stateRevision: (prev.stateRevision || 0) + 1,
        };
      });
    };

    const handleSubmitReply = async (post: ShowbizThreadsPost) => {
      const text = (replyDrafts[post.id] || '').trim();
      if (!text) return;
      const stamp = getStoryClockStamp(state.memory?.storyClock);
      const now = Date.now();
      const stageName = getCleanMcStageName(state);
      const shortHandle = activeSocial.isClone
        ? activeSocial.handle
        : mc.officialHandle && mc.officialHandle.startsWith('@')
          ? mc.officialHandle
          : `@${stageName.toLowerCase().replace(/[^a-z0-9_]+/g, '') || 'wavy'}`;

      const mcReply: ShowbizThreadsReply = {
        id: `th_mc_rep_${now}`,
        authorTag: shortHandle,
        tone: 'mc',
        text,
        likes: activeSocial.isClone ? 2 + (now % 9) : 34 + (now % 70),
        ...(activeSocial.isClone ? { isCloneAccount: true } : {}),
        createdAt: now,
        storyDateLabel: stamp.dateLabel,
      };

      const optimisticPost: ShowbizThreadsPost = {
        ...post,
        replies: [mcReply, ...(post.replies || [])].slice(0, 26),
      };

      onUpdatePhone((prev) => {
        const base = ensureStarterThreadsFeed(state, prev).posts;
        return {
          ...prev,
          threadsPosts: base.map((p) => {
            if (p.id !== post.id) return p;
            const mcExisting = (p.replies || []).filter((r) => r.tone === 'mc');
            const fanExisting = (p.replies || []).filter((r) => r.tone !== 'mc');
            return {
              ...p,
              replies: [mcReply, ...mcExisting, ...fanExisting].slice(0, 26),
            };
          }),
          stateRevision: (prev.stateRevision || 0) + 1,
        };
      });

      setReplyDrafts((prev) => ({ ...prev, [post.id]: '' }));
      setExpandedIds((prev) => ({ ...prev, [post.id]: true }));
      setReplyLoadingThreadId(post.id);
      onAdvancePhoneClock?.(4, 'Bình luận trên Threads');

      try {
        const aiRes = await generateThreadsRepliesWithAi(state, phone, optimisticPost, {
          mode: 'mc_reply',
          latestMcText: text,
        });
        if (aiRes.ok && aiRes.replies.length > 0) {
          const liveClockStr = formatStoryClock(normalizeStoryClock(state.memory?.storyClock)).shortDateTime;
          const hasOwnerReply = aiRes.replies.some(
            (r) =>
              r.authorTag.toLowerCase() === post.authorTag.toLowerCase() ||
              r.tone === 'spotter',
          );
          const replyPreview = aiRes.replies
            .slice(0, 4)
            .map((r) => `${r.authorTag}: "${r.text}"`)
            .join(' | ');
          onUpdatePhone((prev) => {
            const base = ensureStarterThreadsFeed(state, prev).posts;
            return {
              ...prev,
              threadsPosts: base.map((p) => {
                if (p.id !== post.id) return p;
                const mcExisting = (p.replies || [])
                  .filter((r) => r.tone === 'mc')
                  .map((r, idx) =>
                    r.id === mcReply.id || idx === 0
                      ? {
                          ...r,
                          likes: computeNaturalMcCommentLikesBoost({
                            currentLikes: r.likes,
                            newReplyCount: aiRes.replies.length,
                            hasArtistOrOwnerReply: hasOwnerReply,
                            seed: `${post.id}_${r.id}_${Date.now()}`,
                          }),
                        }
                      : r,
                  );
                const fanExisting = (p.replies || []).filter((r) => r.tone !== 'mc');
                const seen = new Set<string>();
                const merged: ShowbizThreadsReply[] = [];
                for (const r of [...mcExisting, ...aiRes.replies, ...fanExisting]) {
                  const dk = `${String(r.authorTag || '').toLowerCase()}::${String(r.text || '').trim().toLowerCase().slice(0, 64)}`;
                  if (seen.has(dk)) continue;
                  seen.add(dk);
                  merged.push(r);
                }
                return {
                  ...p,
                  replies: merged.slice(0, 26),
                };
              }),
              recentPhoneToStoryEvents: [
                {
                  id: `ev_th_mc_${Date.now()}`,
                  kind: 'social' as const,
                  summary: `Threads (${post.authorTag}: "${String(post.content || '').slice(0, 75)}") — ${
                    activeSocial.isClone
                      ? `[NICK CLONE ẨN DANH ${activeSocial.displayName} ${activeSocial.handle}]`
                      : stageName
                  } bình luận thật: "${text}" → Phản hồi: ${replyPreview}`,
                  storyDateLabel: liveClockStr,
                  createdAt: Date.now(),
                },
                ...(prev.recentPhoneToStoryEvents || []),
              ].slice(0, 14),
              stateRevision: (prev.stateRevision || 0) + 1,
            };
          });
        } else if (aiRes.errorMessage) {
          onShowBanner?.(
            `Đã gửi bình luận Threads (chưa tải được phản hồi AI: ${aiRes.errorMessage}).`,
            'err',
          );
        }
      } catch (err) {
        onShowBanner?.(
          err instanceof Error && err.message
            ? `Lỗi khi tải phản hồi Threads: ${err.message}`
            : 'Không thể tải phản hồi Threads lúc này.',
          'err',
        );
      } finally {
        setReplyLoadingThreadId((cur) => (cur === post.id ? null : cur));
      }
    };

    const handlePublishMcThread = async () => {
      const content = composeDraft.trim();
      if (!content) return;
      const stamp = getStoryClockStamp(state.memory?.storyClock);
      const now = Date.now();
      const stageName = getCleanMcStageName(state);
      const shortHandle = activeSocial.isClone
        ? activeSocial.handle
        : mc.officialHandle && mc.officialHandle.startsWith('@')
          ? mc.officialHandle
          : `@${stageName.toLowerCase().replace(/[^a-z0-9_]+/g, '') || 'wavy'}`;

      const newPost: ShowbizThreadsPost = {
        id: `th_mc_post_${now}`,
        authorTag: shortHandle,
        authorBadge: activeSocial.isClone ? 'Tài khoản ẩn danh' : 'Chính chủ',
        triggerKind: 'mc_post',
        ...(activeSocial.isClone ? {} : { marketTag: 'wavy' as const }),
        content,
        likes: activeSocial.isClone ? 6 + (now % 24) : 95 + (now % 240),
        reposts: activeSocial.isClone ? 1 + (now % 5) : 14 + (now % 45),
        likedByMc: true,
        ...(activeSocial.isClone ? { isCloneAccount: true } : {}),
        replies: [],
        createdAt: now,
        storyClockMinutes: stamp.clockMinutes,
        storyDateLabel: stamp.dateLabel,
        storyDayKey: stamp.dayKey,
      };

      onUpdatePhone((prev) => {
        const base = ensureStarterThreadsFeed(state, prev).posts;
        return {
          ...prev,
          threadsPosts: [newPost, ...base].slice(0, 60),
          stateRevision: (prev.stateRevision || 0) + 1,
        };
      });
      setComposeDraft('');
      setExpandedIds((prev) => ({ ...prev, [newPost.id]: true }));
      setReplyLoadingThreadId(newPost.id);
      onAdvancePhoneClock?.(6, 'Đăng bài mới lên Threads');
      onShowBanner?.('Đã đăng bài lên Threads — đang tải phản ứng cộng đồng từ AI...', 'info');

      try {
        const aiRes = await generateThreadsRepliesWithAi(state, phone, newPost, {
          mode: 'new_post',
        });
        if (aiRes.ok && aiRes.replies.length > 0) {
          onUpdatePhone((prev) => {
            const base = ensureStarterThreadsFeed(state, prev).posts;
            return {
              ...prev,
              threadsPosts: base.map((p) =>
                p.id === newPost.id
                  ? {
                      ...p,
                      likes: p.likes + aiRes.replies.length * 26,
                      reposts: p.reposts + aiRes.replies.length * 4,
                      replies: aiRes.replies.slice(0, 26),
                    }
                  : p,
              ),
              stateRevision: (prev.stateRevision || 0) + 1,
            };
          });
        } else if (aiRes.errorMessage) {
          onShowBanner?.(`Đã đăng bài Threads (chưa sinh được phản hồi AI: ${aiRes.errorMessage}).`, 'err');
        }
      } catch (err) {
        onShowBanner?.(
          err instanceof Error && err.message
            ? `Đã đăng bài Threads (lỗi phản hồi AI: ${err.message}).`
            : 'Đã đăng bài Threads nhưng không thể tải phản hồi AI.',
          'err',
        );
      } finally {
        setReplyLoadingThreadId((cur) => (cur === newPost.id ? null : cur));
      }
    };

    const marketTabs: Array<{
      id: 'all' | 'us_uk' | 'kpop' | 'asia_jc' | 'eu_us' | 'wavy';
      label: string;
    }> = [
      { id: 'all', label: `Tất cả (${threadsPosts.length})` },
      { id: 'us_uk', label: 'US-UK' },
      { id: 'kpop', label: 'K-Pop' },
      { id: 'asia_jc', label: 'J-Pop / C-Pop' },
      { id: 'eu_us', label: 'Hollywood & Quốc tế' },
      { id: 'wavy', label: getCleanMcStageName(state) },
    ];

    return (
      <div className="space-y-3">
        {/* Header & Rapid-Like Queue Status */}
        <div className="space-y-2.5 rounded-2xl bg-[#131d2f]/95 p-3 ring-1 ring-white/[0.08]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <AtSign className="h-4 w-4 text-rose-400" />
              <div>
                <h3 className="text-xs font-bold text-slate-100">
                  Threads · Showbiz Toàn Cầu &amp; Soi Hint ({threadsPosts.length})
                </h3>
                <p className="text-[10.5px] text-slate-400">
                  Cập nhật bàn tán từ sao US-UK, K-Pop, J-Pop, C-Pop, Hollywood, BXH &amp; tin đồn mới nhất mỗi khi quét hoặc sang ngày.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={scanningThreads}
              onClick={() => void handleScanThreads()}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-rose-500/20 px-3 text-[11px] font-semibold text-rose-100 ring-1 ring-inset ring-rose-400/35 hover:bg-rose-500/30 disabled:opacity-60"
            >
              {scanningThreads ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{scanningThreads ? 'Đang quét AI...' : 'Quét Threads mới'}</span>
            </button>
          </div>

          {/* Market Filter Bar */}
          <div className="flex flex-wrap gap-1.5">
            {marketTabs.map((tab) => {
              const active = marketFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMarketFilter(tab.id)}
                  className={`rounded-lg px-2.5 py-1 text-[10.5px] font-semibold transition-colors ${
                    active
                      ? 'bg-rose-500/24 text-rose-100 ring-1 ring-inset ring-rose-400/40'
                      : 'bg-[#0c1322] text-slate-400 ring-1 ring-inset ring-white/[0.06] hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {pendingRapidLikes.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-500/14 px-3 py-2 text-[11px] text-amber-100 ring-1 ring-inset ring-amber-400/30">
              <div className="flex items-center gap-1.5">
                <Flame className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span>
                  Phát hiện{' '}
                  <strong>{pendingRapidLikes.length} đợt thả tim liên tục</strong> (
                  {pendingRapidLikes.map((e) => `${e.targetName} ×${e.count}`).join(', ')}) — hội fan Threads sắp đăng ảnh chụp màn hình!
                </span>
              </div>
              <button
                type="button"
                onClick={handleScanThreads}
                className="rounded-lg bg-amber-500/25 px-2.5 py-1 text-[10.5px] font-bold text-amber-50 hover:bg-amber-500/35"
              >
                Bùng nổ ngay
              </button>
            </div>
          )}

          {/* Lightweight MC Threads Composer */}
          <div className="flex items-center gap-2 pt-0.5">
            <input
              type="text"
              value={composeDraft}
              onChange={(e) => setComposeDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handlePublishMcThread();
                }
              }}
              placeholder={
                activeSocial.isClone
                  ? `Đăng ẩn danh lên Threads bằng Nick Clone ${activeSocial.handle}...`
                  : `Đăng suy nghĩ nhanh lên Threads với tư cách ${activeSocial.handle}...`
              }
              className="min-h-[38px] min-w-0 flex-1 rounded-xl bg-[#0c1322] px-3 text-xs text-slate-100 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.08] focus:outline-none focus:ring-rose-400/45"
            />
            <button
              type="button"
              onClick={handlePublishMcThread}
              disabled={!composeDraft.trim()}
              className="inline-flex h-[38px] shrink-0 items-center gap-1 rounded-xl bg-sky-500/24 px-3 text-xs font-semibold text-sky-100 ring-1 ring-inset ring-sky-400/35 hover:bg-sky-500/32 disabled:opacity-45"
            >
              <Send className="h-3.5 w-3.5 shrink-0" />
              <span>Đăng</span>
            </button>
          </div>
        </div>

        {/* Threads Stream */}
        <div className="space-y-2.5">
          {filteredPosts.length === 0 && (
            <div className="rounded-2xl bg-[#131d2f]/80 p-5 text-center text-xs text-slate-400 ring-1 ring-white/[0.07]">
              Chưa có chủ đề nào trong mục lọc này. Bấm <strong>Quét Threads mới</strong> để cập nhật thêm tin nóng!
            </div>
          )}
          {filteredPosts.slice(0, visibleCount).map((post) => {
            const safeReplies = post.replies || [];
            const isExpanded = Boolean(expandedIds[post.id]);
            const visibleReplies = isExpanded
              ? safeReplies
              : safeReplies.slice(0, 2);
            const hiddenCount = Math.max(0, safeReplies.length - visibleReplies.length);

            return (
              <article
                key={post.id}
                className="space-y-2.5 rounded-2xl bg-[#131d2f]/95 p-3.5 ring-1 ring-white/[0.08]"
              >
                {/* Thread Author Header */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-rose-500/30 to-sky-500/30 text-[11px] font-bold text-white ring-1 ring-white/15">
                      @
                    </span>
                    <span className="text-xs font-bold text-slate-100">
                      {post.authorTag}
                    </span>
                    {post.authorBadge && (
                      <span className="rounded bg-white/[0.07] px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-300">
                        {post.authorBadge}
                      </span>
                    )}
                    {post.targetName && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-rose-500/18 px-1.5 py-0.5 text-[9.5px] font-bold text-rose-200">
                        <Sparkles className="h-2.5 w-2.5 shrink-0" />
                        <span>{post.targetName}</span>
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-500">
                    {post.storyDateLabel || 'Mốc hiện tại'}
                  </span>
                </div>

                {/* Thread Body */}
                <p className="text-[12.5px] leading-relaxed text-slate-100">
                  {post.content}
                </p>

                {post.photoHint && (
                  <div className="flex items-start gap-2 rounded-xl bg-[#0b1220] px-3 py-2 text-[11px] text-sky-200/90 ring-1 ring-inset ring-sky-400/20">
                    <Camera className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                    <span className="leading-snug">{post.photoHint}</span>
                  </div>
                )}

                {/* Thread Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-y border-white/[0.06] py-1.5">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleToggleLikeThread(post.id)}
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold transition-colors ${
                        post.likedByMc
                          ? 'text-rose-400'
                          : 'text-slate-400 hover:text-rose-300'
                      }`}
                    >
                      <Heart
                        className={`h-3.5 w-3.5 ${post.likedByMc ? 'fill-rose-400' : ''}`}
                      />
                      <span className="tabular-nums">
                        {formatCompactMediaCount(post.likes)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleExpand(post.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-sky-300"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span className="tabular-nums">{safeReplies.length}</span>
                    </button>

                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 tabular-nums">
                      <Repeat2 className="h-3.5 w-3.5" />
                      <span>{formatCompactMediaCount(post.reposts)}</span>
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleReloadThreadReplies(post)}
                      disabled={reloadingThreadId === post.id}
                      title="Làm mới bình luận (giữ nguyên bình luận của bạn)"
                      className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-white/[0.06] px-2.5 py-1 text-[10.5px] font-semibold text-slate-200 ring-1 ring-inset ring-white/[0.1] hover:bg-white/[0.12] disabled:opacity-50"
                    >
                      {reloadingThreadId === post.id ? (
                        <Loader2 className="h-3 w-3 shrink-0 animate-spin text-sky-300" />
                      ) : (
                        <RefreshCw className="h-3 w-3 shrink-0 text-sky-300" />
                      )}
                      <span>Reload BL</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onBridgeToStory(
                          buildThreadsStoryBridgePrompt(
                            post,
                            mc.name || 'Wavy',
                            formatStoryClock(normalizeStoryClock(state.memory?.storyClock)).shortDateTime,
                          ),
                          { autoSend: true },
                        )
                      }
                      className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-sky-500/16 px-2.5 py-1 text-[10.5px] font-semibold text-sky-200 ring-1 ring-inset ring-sky-400/30 hover:bg-sky-500/26"
                    >
                      <ArrowUpRight className="h-3 w-3 shrink-0" />
                      <span>Vào truyện</span>
                    </button>
                  </div>
                </div>

                {/* Compact / Expandable Fan Replies */}
                <div className="space-y-1.5">
                  {replyLoadingThreadId === post.id && (
                    <div className="inline-flex items-center gap-1.5 text-[10.5px] font-medium text-sky-300">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      <span>Đang tải phản ứng cộng đồng từ AI...</span>
                    </div>
                  )}
                  {visibleReplies.map((rep) => {
                    const isCloneRep = Boolean(rep.isCloneAccount);
                    const toneMeta = isCloneRep
                      ? {
                          label: 'Cư dân mạng',
                          cls: 'bg-violet-500/20 text-violet-200 ring-1 ring-inset ring-violet-400/35',
                        }
                      : TONE_LABELS[rep.tone] || TONE_LABELS.rumor;
                    return (
                      <div
                        key={rep.id}
                        className="rounded-xl bg-[#0c1322] px-2.5 py-2 ring-1 ring-inset ring-white/[0.05]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-[11px] font-bold ${
                                isCloneRep ? 'text-violet-200' : 'text-sky-200'
                              }`}
                            >
                              {rep.authorTag}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[9px] font-semibold leading-none ${toneMeta.cls}`}
                            >
                              {toneMeta.label}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-500 tabular-nums">
                            ♥ {rep.likes}
                          </span>
                        </div>
                        <p className="mt-1 text-[11.5px] leading-snug text-slate-200">
                          {rep.text}
                        </p>
                      </div>
                    );
                  })}

                  {safeReplies.length > 2 && (
                    <button
                      type="button"
                      onClick={() => handleToggleExpand(post.id)}
                      className="inline-flex w-full items-center justify-center gap-1 rounded-xl bg-white/[0.04] py-1.5 text-[11px] font-semibold text-sky-200 hover:bg-white/[0.08]"
                    >
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                      />
                      <span>
                        {isExpanded
                          ? 'Thu gọn bình luận'
                          : `Xem đủ ${safeReplies.length} bình luận (+${hiddenCount} phản hồi)`}
                      </span>
                    </button>
                  )}

                  {/* Inline MC Reply Input */}
                  <div className="flex items-center gap-1.5 pt-1">
                    <input
                      type="text"
                      value={replyDrafts[post.id] || ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [post.id]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSubmitReply(post);
                        }
                      }}
                      placeholder={
                        activeSocial.isClone
                          ? `Trả lời ẩn danh (${activeSocial.handle})...`
                          : `Trả lời trong chủ đề này (${activeSocial.handle})...`
                      }
                      className="min-h-[34px] min-w-0 flex-1 rounded-lg bg-[#0c1322] px-2.5 text-[11.5px] text-slate-100 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.07] focus:outline-none focus:ring-sky-400/45"
                    />
                    <button
                      type="button"
                      onClick={() => handleSubmitReply(post)}
                      disabled={!(replyDrafts[post.id] || '').trim()}
                      className="inline-flex h-[34px] shrink-0 items-center justify-center rounded-lg bg-sky-500/20 px-2.5 text-[11px] font-semibold text-sky-100 ring-1 ring-inset ring-sky-400/30 hover:bg-sky-500/30 disabled:opacity-40"
                    >
                      <Send className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
          {filteredPosts.length > visibleCount && (
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + 12)}
              className="w-full rounded-xl bg-[#131d2f]/90 py-2.5 text-xs font-semibold text-sky-200 ring-1 ring-inset ring-white/[0.08] transition-colors hover:bg-[#1a2842]"
            >
              Xem thêm chủ đề ({filteredPosts.length - visibleCount} còn lại)
            </button>
          )}
        </div>
      </div>
    );
  },
);
ShowbizThreadsView.displayName = 'ShowbizThreadsView';
