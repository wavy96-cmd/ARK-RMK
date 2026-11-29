import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Music2,
  Share2,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  ShowbizCelebrityFollower,
  ShowbizCelebrityFollowerCategory,
  ShowbizCelebrityFollowerPlatform,
} from '../types/ark';
import {
  CELEBRITY_FOLLOWER_CATEGORY_LABELS,
  CELEBRITY_FOLLOWER_PLATFORM_LABELS,
} from '../utils/showbizCelebrityFollowers';

interface ShowbizCelebrityFollowersModalProps {
  open: boolean;
  onClose: () => void;
  followers: ShowbizCelebrityFollower[];
  initialPlatform?: ShowbizCelebrityFollowerPlatform | 'all';
  onToggleFollowBack: (followerId: string) => void;
  onInteractWithCelebrity: (follower: ShowbizCelebrityFollower) => void;
}

const PAGE_SIZE = 12;

export const ShowbizCelebrityFollowersModal: React.FC<
  ShowbizCelebrityFollowersModalProps
> = ({
  open,
  onClose,
  followers,
  initialPlatform = 'all',
  onToggleFollowBack,
  onInteractWithCelebrity,
}) => {
  const [platformFilter, setPlatformFilter] = useState<
    ShowbizCelebrityFollowerPlatform | 'all'
  >(initialPlatform);
  const [categoryFilter, setCategoryFilter] = useState<
    ShowbizCelebrityFollowerCategory | 'all'
  >('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    if (open) {
      setPlatformFilter(initialPlatform);
      setCategoryFilter('all');
      setVisibleCount(PAGE_SIZE);
    }
  }, [open, initialPlatform]);

  const filtered = useMemo(() => {
    return (followers || []).filter((f) => {
      if (platformFilter !== 'all' && !f.platforms.includes(platformFilter)) {
        return false;
      }
      if (categoryFilter !== 'all' && f.category !== categoryFilter) {
        return false;
      }
      return true;
    });
  }, [followers, platformFilter, categoryFilter]);

  if (!open) return null;

  const shown = filtered.slice(0, visibleCount);
  const hasMore = filtered.length > visibleCount;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[86vh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-slate-700/80 bg-[#0d1018] text-slate-100 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-800/90 bg-slate-900/70">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white truncate">
                Sao & Idol đang theo dõi bạn
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                {followers.length} người nổi tiếng · Chỉ ghi nhận theo tương tác thật trong truyện
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filters */}
        <div className="px-3.5 py-2.5 border-b border-slate-800/70 space-y-2 bg-slate-950/60">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                ['all', 'Tất cả nền tảng'],
                ['social', 'MXH'],
                ['youtube', 'YouTube'],
                ['spotify', 'Spotify'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setPlatformFilter(key);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap border transition-colors ${
                  platformFilter === key
                    ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                    : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                ['all', 'Mọi nhóm'],
                ['kpop', 'Idol K-Pop'],
                ['us_uk', 'US-UK'],
                ['vpop', 'V-Pop'],
                ['actor_model', 'Diễn viên / Model'],
                ['producer_mogul', 'Producer'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setCategoryFilter(key);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`px-2 py-0.5 rounded-md text-[10px] font-medium whitespace-nowrap border transition-colors ${
                  categoryFilter === key
                    ? 'bg-indigo-500/25 border-indigo-400/50 text-indigo-200'
                    : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-2.5">
          {shown.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 text-center space-y-1.5">
              <Users className="w-7 h-7 text-slate-500 mx-auto" />
              <p className="text-xs font-semibold text-slate-200">
                Chưa có người nổi tiếng nào theo dõi ở mục này
              </p>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Idol K-Pop giữ nguyên tắc 0 Following ngoài đời (chỉ theo dõi khi có collab phát hành chung hoặc quan hệ thân thiết / hẹn hò bí mật trực tiếp trong truyện). Nghệ sĩ US-UK &amp; Producer/DJ chỉ bấm follow sau khi làm việc, thu âm, ngồi Front Row hoặc tương tác trực tiếp cùng bạn.
              </p>
            </div>
          ) : (
            shown.map((celeb) => (
              <div
                key={celeb.id}
                className="rounded-xl border border-slate-800/90 bg-slate-900/65 p-3 space-y-2"
              >
                <div className="flex items-start gap-2.5">
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 border border-white/15"
                    style={{ backgroundColor: celeb.avatarSeedColor || '#6366f1' }}
                  >
                    {celeb.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-white truncate">
                        {celeb.name}
                      </span>
                      <span className="text-[10px] text-slate-400 truncate">
                        {celeb.handle}
                      </span>
                      {celeb.unread && (
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700/70">
                        {CELEBRITY_FOLLOWER_CATEGORY_LABELS[celeb.category]}
                      </span>
                      {celeb.groupOrLabel && (
                        <span className="text-[10px] text-slate-400 truncate">
                          {celeb.groupOrLabel}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-500 whitespace-nowrap shrink-0">
                    {celeb.storyDateLabel}
                  </span>
                </div>

                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {celeb.reason}
                </p>

                <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                  <div className="flex items-center gap-1">
                    {celeb.platforms.map((p) => (
                      <span
                        key={p}
                        className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-slate-950/90 border border-slate-800 text-slate-300"
                      >
                        {p === 'spotify' && <Music2 className="w-2.5 h-2.5 text-emerald-400" />}
                        {CELEBRITY_FOLLOWER_PLATFORM_LABELS[p]}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onToggleFollowBack(celeb.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                        celeb.followedBackByMc
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-100'
                      }`}
                    >
                      {celeb.followedBackByMc ? (
                        <>
                          <UserCheck className="w-3 h-3" /> Đã theo dõi lại
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-3 h-3" /> Theo dõi lại
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onInteractWithCelebrity(celeb);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 transition-colors"
                    >
                      <Share2 className="w-3 h-3" /> Đăng bài tương tác
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}

          {hasMore && (
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
              className="w-full py-2 rounded-xl border border-slate-700/80 bg-slate-900/70 hover:bg-slate-800 text-xs font-semibold text-slate-200 transition-colors"
            >
              Xem thêm ({filtered.length - visibleCount} người nổi tiếng khác)
            </button>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 border-t border-slate-800/80 bg-slate-950/70 flex items-center justify-between text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Check className="w-3.5 h-3.5 text-emerald-400" />
            Đã đồng bộ MXH · YouTube · Spotify
          </span>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-300 hover:text-white font-medium"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
