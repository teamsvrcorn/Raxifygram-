import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Eye,
  Flag,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Music,
  Pause,
  Play,
  Plus,
  Repeat2,
  Send,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { RaxifyPost, RaxifyUser } from '../types/raxify';
import { Avatar, BlueTick, formatInstagramCount } from './BlueTick';

function isVideoPost(post: RaxifyPost) {
  return post.mediaType === 'video' || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(post.mediaUrl);
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function ReelsView({
  reels,
  currentUser,
  token,
  playingSongTitle,
  onToggleSong,
  onLike,
  onSave,
  onComment,
  onOpenProfile,
  onOpenCreateReel,
  onReport,
  onFollowChanged,
  onViewed,
}: {
  reels: RaxifyPost[];
  currentUser: RaxifyUser;
  token: string;
  playingSongTitle: string | null;
  onToggleSong: (songTitle: string, audioUrl?: string) => void;
  onLike: (postId: string) => void;
  onSave: (postId: string) => void;
  onComment: (postId: string, text: string) => Promise<void>;
  onOpenProfile: (username: string) => void;
  onOpenCreateReel: () => void;
  onReport: (targetType: 'user' | 'post' | 'reel', targetId: string, targetUsername: string) => void;
  onFollowChanged: () => void;
  onViewed?: (postId: string, viewsCount: number) => void;
}) {
  const [index, setIndex] = useState(0);
  const [tab, setTab] = useState<'reels' | 'friends'>('reels');
  const [burstKey, setBurstKey] = useState(0);
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [followingMap, setFollowingMap] = useState<Record<string, boolean>>({});
  const [repostedMap, setRepostedMap] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const tapTimerRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const viewedIdsRef = useRef<Set<string>>(new Set());

  const reelList = tab === 'friends' ? reels.filter((r) => followingMap[r.authorUsername] || r.authorUid === currentUser.uid) : reels;
  const activeList = reelList.length > 0 ? reelList : reels;
  const reel = activeList[index] || activeList[0];
  const videoMode = reel ? isVideoPost(reel) : false;
  const isPlayingMusic = Boolean(reel?.songTitle && playingSongTitle === reel.songTitle);

  useEffect(() => {
    if (!reel) return;
    setIsPaused(false);
    setMenuOpen(false);

    if (!viewedIdsRef.current.has(reel.id)) {
      viewedIdsRef.current.add(reel.id);
      fetch(`/api/posts/${reel.id}/view`, { method: 'POST' })
        .then((r) => r.json())
        .then((d) => {
          if (typeof d.viewsCount === 'number' && onViewed) {
            onViewed(reel.id, d.viewsCount);
          }
        })
        .catch(() => {});
    }

    if (followingMap[reel.authorUsername] === undefined && reel.authorUid !== currentUser.uid) {
      fetch(`/api/profiles/${encodeURIComponent(reel.authorUsername)}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((r) => r.json())
        .then((d) => {
          if (typeof d.isFollowing === 'boolean') {
            setFollowingMap((prev) => ({ ...prev, [reel.authorUsername]: d.isFollowing }));
          }
        })
        .catch(() => {});
    }

    if (videoMode && videoRef.current) {
      const v = videoRef.current;
      v.currentTime = 0;
      v.volume = 1.0;
      v.muted = isMuted;
      v.play().catch(() => {
        v.muted = true;
        setIsMuted(true);
        v.play().catch(() => {});
      });
      if (reel.audioUrl && !isMuted) {
        onToggleSong(reel.songTitle || 'Original Audio', reel.audioUrl);
      }
    } else if (reel.songTitle || reel.audioUrl) {
      if (!isMuted && playingSongTitle !== (reel.songTitle || 'Original Audio')) {
        onToggleSong(reel.songTitle || 'Original Audio', reel.audioUrl);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reel?.id]);

  if (reels.length === 0) {
    return (
      <div className="h-[calc(100dvh-56px)] md:h-[82vh] max-w-[420px] mx-auto bg-black text-white flex flex-col items-center justify-center p-6 text-center space-y-4">
        <p className="text-lg font-bold">No Reels yet</p>
        <p className="text-sm text-neutral-400">Upload a vertical video or record with your camera to create your first Reel.</p>
        <button
          type="button"
          onClick={onOpenCreateReel}
          className="px-5 py-2.5 rounded-full bg-[#0095F6] text-white text-sm font-semibold"
        >
          Create Reel
        </button>
      </div>
    );
  }

  const handleNext = () => {
    setShowComments(false);
    setIndex((i) => (i + 1) % activeList.length);
  };

  const handlePrev = () => {
    setShowComments(false);
    setIndex((i) => (i - 1 + activeList.length) % activeList.length);
  };

  const handleToggleSound = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);

    if (videoMode && videoRef.current) {
      videoRef.current.muted = nextMuted;
      videoRef.current.volume = 1.0;
      if (!nextMuted && videoRef.current.paused) {
        videoRef.current.play().catch(() => {});
      }
    }

    if (nextMuted) {
      if (playingSongTitle) onToggleSong('');
    } else if (reel.songTitle || reel.audioUrl) {
      onToggleSong(reel.songTitle || 'Original Audio', reel.audioUrl);
    }
  };

  const handleFollowToggle = async () => {
    if (!reel || reel.authorUid === currentUser.uid) return;
    try {
      const resp = await fetch(`/api/profiles/${encodeURIComponent(reel.authorUsername)}/follow`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await resp.json();
      if (resp.ok) {
        setFollowingMap((prev) => ({ ...prev, [reel.authorUsername]: Boolean(data.following) }));
        onFollowChanged();
      }
    } catch {
      // ignore
    }
  };

  const handleShareReel = () => {
    if (!reel) return;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(`${window.location.origin}/?u=${encodeURIComponent(reel.authorUsername)}`).catch(() => {});
    }
    setCopiedId(reel.id);
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  const handleViewportTap = () => {
    if (tapTimerRef.current) {
      window.clearTimeout(tapTimerRef.current);
      tapTimerRef.current = null;
      setBurstKey((k) => k + 1);
      if (!reel.likedByMe) onLike(reel.id);
      return;
    }

    tapTimerRef.current = window.setTimeout(() => {
      tapTimerRef.current = null;
      if (isMuted) {
        handleToggleSound();
        return;
      }
      if (videoMode && videoRef.current) {
        if (videoRef.current.paused) {
          videoRef.current.play().catch(() => {});
          setIsPaused(false);
        } else {
          videoRef.current.pause();
          setIsPaused(true);
        }
      } else if (reel.songTitle || reel.audioUrl) {
        onToggleSong(isPlayingMusic ? '' : reel.songTitle || 'Original Audio', reel.audioUrl);
      }
    }, 240);
  };

  const submitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || postingComment) return;
    const text = commentText.trim();
    setCommentText('');
    setPostingComment(true);
    try {
      await onComment(reel.id, text);
    } finally {
      setPostingComment(false);
    }
  };

  const audioActive = videoMode ? !isMuted : isPlayingMusic && !isMuted;
  const isFollowingAuthor = Boolean(followingMap[reel.authorUsername]);

  return (
    <div className="flex items-center justify-center md:py-5">
      <div
        onTouchStart={(e) => {
          touchStartYRef.current = e.touches[0]?.clientY ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartYRef.current === null || activeList.length <= 1) return;
          const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current;
          const diff = touchStartYRef.current - endY;
          touchStartYRef.current = null;
          if (diff > 65) handleNext();
          else if (diff < -65) handlePrev();
        }}
        className="relative w-full h-[calc(100dvh-56px)] md:max-w-[420px] md:h-[82vh] md:max-h-[780px] md:rounded-2xl overflow-hidden bg-black shadow-2xl select-none"
      >
        <div onClick={handleViewportTap} className="relative w-full h-full cursor-pointer">
          {videoMode ? (
            <video
              ref={videoRef}
              src={reel.mediaUrl}
              playsInline
              loop
              autoPlay
              muted={isMuted}
              className="w-full h-full object-cover bg-black"
            />
          ) : (
            <img
              src={reel.mediaUrl}
              alt={reel.caption || 'Reel'}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          )}

          {/* Subtle cinematic bottom/top scrim matching Screenshot 3 */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/35 pointer-events-none" />

          {isPaused && videoMode && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-16 h-16 rounded-full bg-black/50 backdrop-blur-xs flex items-center justify-center text-white">
                <Play className="w-7 h-7 fill-white ml-0.5" />
              </div>
            </div>
          )}

          {burstKey > 0 && (
            <div key={burstKey} className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <Heart className="w-24 h-24 text-white fill-white animate-heart-burst" />
            </div>
          )}

          {/* Top Bar Matching Screenshot 3 (+ | Reels  Friends [ooo] | Audio) */}
          <div className="absolute top-3.5 left-4 right-4 flex items-center justify-between text-white z-10" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={onOpenCreateReel}
              className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-white/10"
              aria-label="Create Reel"
            >
              <Plus className="w-7 h-7" />
            </button>

            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={() => {
                  setTab('reels');
                  setIndex(0);
                }}
                className={`text-[19px] font-bold tracking-tight drop-shadow transition-opacity ${
                  tab === 'reels' ? 'text-white' : 'text-white/55'
                }`}
              >
                Reels
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('friends');
                  setIndex(0);
                }}
                className={`flex items-center gap-1.5 text-[19px] font-bold tracking-tight drop-shadow transition-opacity ${
                  tab === 'friends' ? 'text-white' : 'text-white/60'
                }`}
              >
                <span>Friends</span>
                <span className="flex items-center -space-x-2">
                  {[0, 1, 2].map((slot) => {
                    const friendPost = reels[slot];
                    return (
                      <span
                        key={slot}
                        className="w-5 h-5 rounded-full bg-white/85 border border-black/30 overflow-hidden flex items-center justify-center text-[9px] font-bold text-neutral-900"
                      >
                        {friendPost?.authorAvatar ? (
                          <img src={friendPost.authorAvatar} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                        ) : (
                          (friendPost?.authorUsername || 'R').charAt(0).toUpperCase()
                        )}
                      </span>
                    );
                  })}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleToggleSound}
              className="w-9 h-9 rounded-full bg-black/35 backdrop-blur-xs flex items-center justify-center hover:bg-black/60"
              aria-label={audioActive ? 'Mute reel audio' : 'Unmute reel audio'}
            >
              {audioActive ? <Volume2 className="w-5 h-5 text-white" /> : <VolumeX className="w-5 h-5 text-white/80" />}
            </button>
          </div>

          {/* Right Vertical Action Rail Matching Screenshot 3 */}
          <div className="absolute right-3 bottom-6 flex flex-col items-center gap-4 text-white z-10" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => onLike(reel.id)} className="flex flex-col items-center gap-1">
              <Heart className={`w-7 h-7 drop-shadow ${reel.likedByMe ? 'text-rose-500 fill-rose-500' : 'text-white'}`} />
              <span className="text-xs font-semibold tabular-nums drop-shadow">{formatInstagramCount(reel.likesCount)}</span>
            </button>

            <button type="button" onClick={() => setShowComments((s) => !s)} className="flex flex-col items-center gap-1">
              <MessageCircle className="w-7 h-7 drop-shadow" />
              <span className="text-xs font-semibold tabular-nums drop-shadow">{formatInstagramCount(reel.commentsCount)}</span>
            </button>

            <button
              type="button"
              onClick={() => setRepostedMap((prev) => ({ ...prev, [reel.id]: !prev[reel.id] }))}
              className="flex flex-col items-center gap-1"
            >
              <Repeat2 className={`w-6 h-6 drop-shadow ${repostedMap[reel.id] ? 'text-emerald-400' : 'text-white'}`} />
              <span className="text-xs font-semibold tabular-nums drop-shadow">{repostedMap[reel.id] ? 1 : 0}</span>
            </button>

            <button type="button" onClick={handleShareReel} className="flex flex-col items-center gap-1">
              <Send className="w-6 h-6 drop-shadow" />
              <span className="text-[11px] font-semibold drop-shadow">{copiedId === reel.id ? 'Copied' : 'Share'}</span>
            </button>

            <button type="button" onClick={() => onSave(reel.id)} className="flex flex-col items-center gap-1">
              <Bookmark className={`w-6 h-6 drop-shadow ${reel.savedByMe ? 'fill-white' : ''}`} />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="w-8 h-8 flex items-center justify-center"
                aria-label="More reel options"
              >
                <MoreHorizontal className="w-5 h-5 drop-shadow" />
              </button>
              {menuOpen && (
                <div className="absolute right-9 bottom-0 w-40 rounded-xl bg-neutral-900 border border-neutral-800 py-1 shadow-xl text-left">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onReport('reel', reel.id, reel.authorUsername);
                    }}
                    className="w-full px-3 py-2 text-xs font-semibold text-rose-400 hover:bg-neutral-800 flex items-center gap-2"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>Report Reel</span>
                  </button>
                  {videoMode && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        if (!videoRef.current) return;
                        if (videoRef.current.paused) {
                          videoRef.current.play().catch(() => {});
                          setIsPaused(false);
                        } else {
                          videoRef.current.pause();
                          setIsPaused(true);
                        }
                      }}
                      className="w-full px-3 py-2 text-xs font-medium text-white hover:bg-neutral-800 flex items-center gap-2"
                    >
                      {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                      <span>{isPaused ? 'Play' : 'Pause'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleToggleSound}
              className={`w-8 h-8 rounded-lg border border-white/60 bg-black/50 overflow-hidden flex items-center justify-center ${
                audioActive ? 'animate-spin-slow rounded-full' : ''
              }`}
              aria-label="Reel audio track"
            >
              {reel.authorAvatar ? (
                <img src={reel.authorAvatar} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              ) : (
                <Music className="w-4 h-4 text-white" />
              )}
            </button>
          </div>

          {/* Bottom-Left Overlay Matching Screenshot 3 */}
          <div className="absolute bottom-5 left-4 right-16 text-white space-y-2 z-10" onClick={(e) => e.stopPropagation()}>
            <div className="flex flex-wrap items-center gap-2">
              {(reel.songTitle || videoMode) && (
                <button
                  type="button"
                  onClick={handleToggleSound}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-white bg-black/45 backdrop-blur-xs px-3 py-1 rounded-full border border-white/15"
                >
                  <Music className="w-3 h-3 shrink-0" />
                  <span className="truncate max-w-[180px]">
                    {reel.songTitle || 'Original audio'}
                    {reel.songArtist ? ` · ${reel.songArtist}` : ''}
                  </span>
                </button>
              )}
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-white/90 bg-black/40 backdrop-blur-xs px-2.5 py-1 rounded-full tabular-nums">
                <Eye className="w-3 h-3" />
                <span>{formatInstagramCount(reel.viewsCount || 0)} views</span>
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <Avatar
                src={reel.authorAvatar}
                username={reel.authorUsername}
                size="sm"
                hasStory
                onClick={() => onOpenProfile(reel.authorUsername)}
              />
              <button
                type="button"
                onClick={() => onOpenProfile(reel.authorUsername)}
                className="text-sm font-semibold flex items-center gap-1 hover:underline truncate"
              >
                <span className="truncate">{reel.authorUsername}</span>
                {reel.authorVerified && <BlueTick size={14} />}
              </button>

              {reel.authorUid !== currentUser.uid && (
                <button
                  type="button"
                  onClick={handleFollowToggle}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-colors shrink-0 ${
                    isFollowingAuthor
                      ? 'border-white/40 bg-white/15 text-white'
                      : 'border-white/75 text-white hover:bg-white/15'
                  }`}
                >
                  {isFollowingAuthor ? 'Following' : 'Follow'}
                </button>
              )}
            </div>

            {reel.caption && <p className="text-[13px] text-white/95 line-clamp-2 leading-snug">{reel.caption}</p>}
          </div>
        </div>

        {/* Desktop Up/Down Navigation Controls */}
        {activeList.length > 1 && (
          <div className="hidden md:flex absolute right-3 top-1/2 -translate-y-1/2 flex-col gap-2 z-10" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={handlePrev}
              className="w-8 h-8 rounded-full bg-black/45 hover:bg-black/75 text-white flex items-center justify-center"
              aria-label="Previous reel"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="w-8 h-8 rounded-full bg-black/45 hover:bg-black/75 text-white flex items-center justify-center"
              aria-label="Next reel"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Instagram-Style Comments Drawer */}
        {showComments && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-x-0 bottom-0 h-[72%] bg-white dark:bg-neutral-900 rounded-t-2xl p-4 flex flex-col z-20 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-neutral-200 dark:border-neutral-800">
              <div className="w-7" />
              <div className="text-center">
                <span className="text-sm font-bold text-neutral-950 dark:text-white block">Comments</span>
                <span className="text-[11px] text-neutral-500 tabular-nums">
                  {formatInstagramCount(reel.viewsCount || 0)} views · {reel.commentsCount.toLocaleString()} comments
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowComments(false)}
                className="w-7 h-7 rounded-full flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-3 space-y-3.5">
              {reel.comments.length === 0 ? (
                <div className="text-center py-12 space-y-1">
                  <p className="text-sm font-bold text-neutral-950 dark:text-white">No comments yet</p>
                  <p className="text-xs text-neutral-500">Be the first to comment on this Reel.</p>
                </div>
              ) : (
                reel.comments.map((c) => (
                  <div key={c.id} className="flex items-start gap-2.5 text-xs text-neutral-900 dark:text-neutral-100">
                    <Avatar
                      src={c.authorAvatar}
                      username={c.authorUsername}
                      size="sm"
                      onClick={() => {
                        setShowComments(false);
                        onOpenProfile(c.authorUsername);
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setShowComments(false);
                            onOpenProfile(c.authorUsername);
                          }}
                          className="font-semibold inline-flex items-center gap-1 hover:underline"
                        >
                          <span>{c.authorUsername}</span>
                          {c.authorVerified && <BlueTick size={11} />}
                        </button>
                        <span className="text-[11px] text-neutral-400">{formatRelativeTime(c.createdAt)}</span>
                      </div>
                      <p className="mt-0.5 break-words">{c.text}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={submitComment} className="flex items-center gap-2.5 pt-2.5 border-t border-neutral-200 dark:border-neutral-800">
              <Avatar src={currentUser.avatarUrl} username={currentUser.username} size="sm" />
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                maxLength={500}
                placeholder={`Add a comment as ${currentUser.username}…`}
                className="flex-1 text-xs bg-neutral-100 dark:bg-neutral-800 rounded-full px-3.5 py-2 text-neutral-950 dark:text-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={!commentText.trim() || postingComment}
                className="text-xs font-semibold text-[#0095F6] disabled:opacity-40 px-2"
              >
                Post
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
