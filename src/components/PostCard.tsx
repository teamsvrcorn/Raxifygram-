import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Flag,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Music,
  Repeat2,
  Send,
  Trash2,
  User as UserIcon,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { RaxifyPost, RaxifyUser } from '../types/raxify';
import { Avatar, BlueTick, formatInstagramCount, InstagramReelsIcon } from './BlueTick';
import { audioEngine } from '../lib/audio';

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

export function PostCard({
  post,
  currentUser,
  playingSongTitle,
  onToggleSong,
  onLike,
  onSave,
  onComment,
  onOpenProfile,
  onReport,
  onDelete,
  onViewed,
  isFollowing,
  onFollowToggle,
}: {
  post: RaxifyPost;
  currentUser: RaxifyUser;
  playingSongTitle: string | null;
  onToggleSong: (songTitle: string, audioUrl?: string) => void;
  onLike: (postId: string) => void;
  onSave: (postId: string) => void;
  onComment: (postId: string, text: string) => Promise<void>;
  onOpenProfile: (username: string) => void;
  onReport: (targetType: 'user' | 'post' | 'reel', targetId: string, targetUsername: string) => void;
  onDelete: (postId: string) => void;
  onViewed?: (postId: string, viewsCount: number) => void;
  isFollowing?: boolean;
  onFollowToggle?: (username: string) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [commentsSheetOpen, setCommentsSheetOpen] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const [copied, setCopied] = useState(false);
  const [reposted, setReposted] = useState(false);
  const [videoMuted, setVideoMuted] = useState(true);
  const lastTapRef = useRef<number>(0);
  const articleRef = useRef<HTMLElement | null>(null);
  const viewRecordedRef = useRef(false);

  const isVideo = post.mediaType === 'video' || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(post.mediaUrl);
  const isPlayingThis = isVideo
    ? !videoMuted
    : Boolean(post.songTitle && playingSongTitle === post.songTitle);

  useEffect(() => {
    if (viewRecordedRef.current || !articleRef.current) return;
    const node = articleRef.current;
    const observer = new IntersectionObserver(
      (entries) => {
        if (viewRecordedRef.current) return;
        const entry = entries[0];
        if (entry && entry.isIntersecting && entry.intersectionRatio >= 0.45) {
          viewRecordedRef.current = true;
          observer.disconnect();
          fetch(`/api/posts/${post.id}/view`, { method: 'POST' })
            .then((r) => r.json())
            .then((d) => {
              if (typeof d.viewsCount === 'number' && onViewed) {
                onViewed(post.id, d.viewsCount);
              }
            })
            .catch(() => {});
        }
      },
      { threshold: 0.45 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [post.id]);

  const triggerDoubleTapLike = () => {
    setBurstKey((k) => k + 1);
    if (!post.likedByMe) {
      onLike(post.id);
    }
  };

  const handleTouchTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 320) {
      triggerDoubleTapLike();
    }
    lastTapRef.current = now;
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || postingComment) return;
    const text = commentText.trim();
    setCommentText('');
    setPostingComment(true);
    try {
      await onComment(post.id, text);
    } finally {
      setPostingComment(false);
    }
  };

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(`${window.location.origin}/?post=${post.id}`).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <article
      ref={articleRef}
      className="bg-white dark:bg-black border-b md:border md:rounded-xl border-neutral-100 dark:border-neutral-900 overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar
            src={post.authorAvatar}
            username={post.authorUsername}
            size="sm"
            hasStory
            onClick={() => onOpenProfile(post.authorUsername)}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onOpenProfile(post.authorUsername)}
                className="text-[13.5px] font-semibold text-neutral-950 dark:text-white hover:opacity-75 truncate"
              >
                {post.authorUsername}
              </button>
              {post.authorVerified && <BlueTick size={14} />}
            </div>
            {(post.location || post.songTitle) && (
              <div className="flex items-center gap-1.5 text-[11.5px] text-neutral-600 dark:text-neutral-400 truncate">
                {post.songTitle ? (
                  <button
                    type="button"
                    onClick={() => onToggleSong(post.songTitle, post.audioUrl)}
                    className="inline-flex items-center gap-1 text-neutral-700 dark:text-neutral-300 hover:text-sky-500 truncate"
                  >
                    <Music className={`w-3 h-3 shrink-0 ${isPlayingThis ? 'text-sky-500 animate-spin-slow' : ''}`} />
                    <span className="truncate">
                      {post.songArtist ? `${post.songArtist} · ` : ''}
                      {post.songTitle}
                    </span>
                  </button>
                ) : (
                  <span className="truncate">{post.location}</span>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {post.authorUid !== currentUser.uid && onFollowToggle && (
            <button
              type="button"
              onClick={() => onFollowToggle(post.authorUsername)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                isFollowing
                  ? 'border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-900 text-neutral-900 dark:text-white'
                  : 'border-neutral-300 dark:border-neutral-700 text-neutral-950 dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900'
              }`}
            >
              {isFollowing ? 'Following' : 'Follow'}
            </button>
          )}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-900 text-neutral-700 dark:text-neutral-300"
              aria-label="More options"
            >
              <MoreHorizontal className="w-5 h-5" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-1 w-48 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xl py-1 z-20">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenProfile(post.authorUsername);
                  }}
                  className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 flex items-center gap-2"
                >
                  <UserIcon className="w-4 h-4" />
                  <span>Go to @{post.authorUsername}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onReport(post.type, post.id, post.authorUsername);
                  }}
                  className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 flex items-center gap-2"
                >
                  <Flag className="w-4 h-4" />
                  <span>Report {post.type}</span>
                </button>
                {(post.authorUid === currentUser.uid || currentUser.role === 'admin') && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onDelete(post.id);
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 flex items-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Delete</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Media Viewport with Double-Tap Heart Gesture */}
      <div
        onDoubleClick={triggerDoubleTapLike}
        onTouchEnd={handleTouchTap}
        className={`relative bg-neutral-100 dark:bg-neutral-950 select-none cursor-pointer overflow-hidden ${
          post.type === 'reel' ? 'aspect-[4/5]' : 'aspect-square'
        }`}
      >
        {isVideo ? (
          <video
            src={post.mediaUrl}
            autoPlay
            loop
            playsInline
            muted={videoMuted}
            className="w-full h-full object-cover bg-black"
          />
        ) : (
          <img
            src={post.mediaUrl}
            alt={post.caption || `Post by ${post.authorUsername}`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        )}

        {post.type === 'reel' && (
          <div className="absolute top-3 left-3 px-2 py-1 rounded-full bg-black/55 backdrop-blur-xs text-white text-[11px] font-medium flex items-center gap-1">
            <InstagramReelsIcon className="w-3.5 h-3.5" />
            <span>Reel</span>
          </div>
        )}

        {(post.songTitle || post.audioUrl || isVideo) && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (isVideo) {
                const nextMuted = !videoMuted;
                setVideoMuted(nextMuted);
                if (post.audioUrl) {
                  if (nextMuted) {
                    audioEngine.stop();
                    onToggleSong('');
                  } else {
                    onToggleSong(post.songTitle || 'Original Audio', post.audioUrl);
                  }
                }
              } else if (isPlayingThis) {
                audioEngine.stop();
                onToggleSong('');
              } else {
                onToggleSong(post.songTitle || 'Original Audio', post.audioUrl);
              }
            }}
            className="absolute bottom-3 right-3 w-8 h-8 rounded-full bg-black/60 backdrop-blur-xs text-white flex items-center justify-center hover:bg-black/80 transition-colors"
            aria-label={isPlayingThis ? 'Mute audio' : 'Play music'}
          >
            {isPlayingThis ? <Volume2 className="w-4 h-4 text-sky-400" /> : <VolumeX className="w-4 h-4" />}
          </button>
        )}

        {burstKey > 0 && (
          <div key={burstKey} className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <Heart className="w-24 h-24 text-white fill-white drop-shadow-xl animate-heart-burst" />
          </div>
        )}
      </div>

      {/* Action Bar */}
      <div className="px-3.5 pt-2.5 pb-3.5 space-y-1.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => onLike(post.id)}
              className="flex items-center gap-1.5 py-1 -ml-1 hover:opacity-70 transition-transform active:scale-90"
              aria-label={post.likedByMe ? 'Unlike' : 'Like'}
            >
              <Heart
                className={`w-6 h-6 ${
                  post.likedByMe ? 'text-rose-500 fill-rose-500' : 'text-neutral-950 dark:text-white'
                }`}
              />
              {post.likesCount > 0 && (
                <span className="text-[13px] font-semibold text-neutral-950 dark:text-white tabular-nums">
                  {formatInstagramCount(post.likesCount)}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setCommentsSheetOpen(true)}
              className="flex items-center gap-1.5 py-1 hover:opacity-70 transition-transform active:scale-90 text-neutral-950 dark:text-white"
              aria-label="Comment"
            >
              <MessageCircle className="w-6 h-6" />
              {post.commentsCount > 0 && (
                <span className="text-[13px] font-semibold tabular-nums">{formatInstagramCount(post.commentsCount)}</span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setReposted((r) => !r)}
              className="flex items-center gap-1 py-1 hover:opacity-70 transition-transform active:scale-90 text-neutral-950 dark:text-white"
              aria-label="Repost"
            >
              <Repeat2 className={`w-5 h-5 ${reposted ? 'text-emerald-500' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="py-1 hover:opacity-70 transition-transform active:scale-90 text-neutral-950 dark:text-white"
              aria-label="Share"
            >
              <Send className="w-5 h-5" />
            </button>
            {copied && <span className="text-xs text-sky-600 dark:text-sky-400 font-medium">Link copied</span>}
          </div>

          <button
            type="button"
            onClick={() => onSave(post.id)}
            className="p-1 -mr-1 hover:opacity-70 transition-transform active:scale-90 text-neutral-950 dark:text-white"
            aria-label={post.savedByMe ? 'Remove from saved' : 'Save post'}
          >
            <Bookmark className={`w-6 h-6 ${post.savedByMe ? 'fill-current' : ''}`} />
          </button>
        </div>

        <p className="text-[13.5px] font-semibold text-neutral-950 dark:text-white tabular-nums">
          {post.likesCount.toLocaleString()} {post.likesCount === 1 ? 'like' : 'likes'}
          <span className="font-normal text-neutral-500 dark:text-neutral-400">
            {' '}· {formatInstagramCount(post.viewsCount || 0)} views
          </span>
        </p>

        {post.caption && (
          <p className="text-[13.5px] text-neutral-900 dark:text-neutral-100 leading-snug">
            <button
              type="button"
              onClick={() => onOpenProfile(post.authorUsername)}
              className="font-semibold mr-1.5 hover:underline inline-flex items-center gap-1"
            >
              <span>{post.authorUsername}</span>
              {post.authorVerified && <BlueTick size={12} />}
            </button>
            <span>{post.caption}</span>
          </p>
        )}

        {post.commentsCount > 0 && (
          <button
            type="button"
            onClick={() => setCommentsSheetOpen(true)}
            className="text-[13px] text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 block"
          >
            View all {post.commentsCount.toLocaleString()} comments
          </button>
        )}

        {post.comments.slice(-2).map((c) => (
          <div key={c.id} className="text-[13px] text-neutral-800 dark:text-neutral-200 flex items-start gap-1.5">
            <button
              type="button"
              onClick={() => onOpenProfile(c.authorUsername)}
              className="font-semibold shrink-0 inline-flex items-center gap-0.5 hover:underline"
            >
              <span>{c.authorUsername}</span>
              {c.authorVerified && <BlueTick size={11} />}
            </button>
            <span className="break-words line-clamp-1">{c.text}</span>
          </div>
        ))}

        <p className="text-[11px] text-neutral-400 uppercase tracking-tight">
          {formatRelativeTime(post.createdAt)} ago
        </p>

        <form onSubmit={handleCommentSubmit} className="flex items-center gap-2 pt-1.5 border-t border-neutral-100 dark:border-neutral-900">
          <Avatar src={currentUser.avatarUrl} username={currentUser.username} size="xs" />
          <input
            type="text"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            maxLength={500}
            placeholder="Add a comment…"
            className="flex-1 bg-transparent text-xs text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none py-1"
          />
          {commentText.trim() && (
            <button
              type="submit"
              disabled={postingComment}
              className="text-xs font-semibold text-[#0095F6] hover:text-[#0084DB] disabled:opacity-50"
            >
              Post
            </button>
          )}
        </form>
      </div>

      {/* Instagram-style Comments Modal / Sheet */}
      {commentsSheetOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setCommentsSheetOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md h-[78vh] sm:h-[600px] bg-white dark:bg-neutral-900 rounded-t-2xl sm:rounded-2xl border border-neutral-200 dark:border-neutral-800 flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-200 dark:border-neutral-800">
              <div className="w-8" />
              <div className="text-center">
                <h4 className="text-sm font-bold text-neutral-950 dark:text-white">Comments</h4>
                <p className="text-[11px] text-neutral-500 tabular-nums">
                  {formatInstagramCount(post.viewsCount || 0)} views · {post.commentsCount.toLocaleString()} comments
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCommentsSheetOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
              {post.caption && (
                <div className="flex items-start gap-2.5 pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <Avatar
                    src={post.authorAvatar}
                    username={post.authorUsername}
                    size="sm"
                    onClick={() => {
                      setCommentsSheetOpen(false);
                      onOpenProfile(post.authorUsername);
                    }}
                  />
                  <div className="min-w-0 text-xs leading-relaxed">
                    <button
                      type="button"
                      onClick={() => {
                        setCommentsSheetOpen(false);
                        onOpenProfile(post.authorUsername);
                      }}
                      className="font-semibold text-neutral-950 dark:text-white mr-1.5 inline-flex items-center gap-1"
                    >
                      <span>{post.authorUsername}</span>
                      {post.authorVerified && <BlueTick size={12} />}
                    </button>
                    <span className="text-neutral-800 dark:text-neutral-200">{post.caption}</span>
                    <p className="text-[11px] text-neutral-400 mt-1">{formatRelativeTime(post.createdAt)}</p>
                  </div>
                </div>
              )}

              {post.comments.length === 0 ? (
                <div className="py-16 text-center space-y-1">
                  <p className="text-sm font-bold text-neutral-950 dark:text-white">No comments yet</p>
                  <p className="text-xs text-neutral-500">Start the conversation.</p>
                </div>
              ) : (
                post.comments.map((c) => (
                  <div key={c.id} className="flex items-start gap-2.5">
                    <Avatar
                      src={c.authorAvatar}
                      username={c.authorUsername}
                      size="sm"
                      onClick={() => {
                        setCommentsSheetOpen(false);
                        onOpenProfile(c.authorUsername);
                      }}
                    />
                    <div className="min-w-0 flex-1 text-xs leading-snug">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setCommentsSheetOpen(false);
                            onOpenProfile(c.authorUsername);
                          }}
                          className="font-semibold text-neutral-950 dark:text-white inline-flex items-center gap-1 hover:underline"
                        >
                          <span>{c.authorUsername}</span>
                          {c.authorVerified && <BlueTick size={11} />}
                        </button>
                        <span className="text-[11px] text-neutral-400">{formatRelativeTime(c.createdAt)}</span>
                      </div>
                      <p className="text-neutral-800 dark:text-neutral-200 mt-0.5 break-words">{c.text}</p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleCommentSubmit}
              className="px-4 py-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center gap-2.5 bg-white dark:bg-neutral-900"
            >
              <Avatar src={currentUser.avatarUrl} username={currentUser.username} size="sm" />
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                maxLength={500}
                placeholder={`Comment as ${currentUser.username}…`}
                className="flex-1 text-xs bg-neutral-100 dark:bg-neutral-800 rounded-full px-3.5 py-2 text-neutral-950 dark:text-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={!commentText.trim() || postingComment}
                className="text-xs font-semibold text-[#0095F6] disabled:opacity-40 px-1"
              >
                Post
              </button>
            </form>
          </div>
        </div>
      )}
    </article>
  );
}
