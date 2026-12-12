import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  Flag,
  Grid,
  Heart,
  Link as LinkIcon,
  Menu,
  MessageCircle,
  Play,
  Plus,
  ShieldAlert,
  TrendingUp,
  UserPlus,
  X,
} from 'lucide-react';
import { RaxifyPost, RaxifyUser } from '../types/raxify';
import { Avatar, BlueTick, formatInstagramCount, InstagramReelsIcon } from './BlueTick';
import { PostCard } from './PostCard';
import { ConnectionsModal } from './ConnectionsModal';

function renderBioWithMentions(bio: string, onOpenProfile: (u: string) => void) {
  const parts = bio.split(/(@[a-zA-Z0-9._]{1,30})/g);
  return parts.map((part, idx) => {
    if (part.startsWith('@') && part.length > 1) {
      const handle = part.slice(1);
      return (
        <button
          key={idx}
          type="button"
          onClick={() => onOpenProfile(handle)}
          className="text-[#00376B] dark:text-sky-400 font-medium hover:underline"
        >
          {part}
        </button>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function ProfileView({
  username,
  currentUser,
  token,
  suggestedUsers,
  playingSongTitle,
  initialTab = 'posts',
  onToggleSong,
  onOpenSettings,
  onOpenEditProfile,
  onOpenSwitchAccounts,
  onOpenCreate,
  onOpenNotifications,
  onOpenAdminPanel,
  onReport,
  onLike,
  onSave,
  onComment,
  onDeletePost,
  onViewed,
  onUserUpdated,
  onOpenProfile,
  onProfileCountsChanged,
}: {
  username: string;
  currentUser: RaxifyUser;
  token: string;
  suggestedUsers: RaxifyUser[];
  playingSongTitle: string | null;
  initialTab?: 'posts' | 'reels' | 'saved';
  onToggleSong: (songTitle: string, audioUrl?: string) => void;
  onOpenSettings: () => void;
  onOpenEditProfile: () => void;
  onOpenSwitchAccounts: () => void;
  onOpenCreate: () => void;
  onOpenNotifications: () => void;
  onOpenAdminPanel?: (tab: 'users' | 'svrsmm') => void;
  onReport: (targetType: 'user' | 'post' | 'reel', targetId: string, targetUsername: string) => void;
  onLike: (postId: string) => void;
  onSave: (postId: string) => void;
  onComment: (postId: string, text: string) => Promise<void>;
  onDeletePost: (postId: string) => void;
  onViewed?: (postId: string, viewsCount: number) => void;
  onUserUpdated?: (user: RaxifyUser) => void;
  onOpenProfile: (username: string) => void;
  onProfileCountsChanged: () => void;
}) {
  const [profile, setProfile] = useState<RaxifyUser | null>(null);
  const [posts, setPosts] = useState<RaxifyPost[]>([]);
  const [savedPosts, setSavedPosts] = useState<RaxifyPost[]>([]);
  const [totalViews, setTotalViews] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);
  const [activeTab, setActiveTab] = useState<'posts' | 'reels' | 'saved'>(initialTab);
  const [selectedPost, setSelectedPost] = useState<RaxifyPost | null>(null);
  const [connectionsTab, setConnectionsTab] = useState<'followers' | 'following' | null>(null);
  const [showSuggested, setShowSuggested] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [noteEditorOpen, setNoteEditorOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const isMe = profile?.uid === currentUser.uid;

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, username]);

  const fetchProfile = async () => {
    setLoading(true);
    setError('');
    try {
      const resp = await fetch(`/api/profiles/${encodeURIComponent(username)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not load profile.');
      setProfile(data.profile);
      setPosts(data.posts || []);
      setSavedPosts(data.savedPosts || []);
      setTotalViews(typeof data.totalViews === 'number' ? data.totalViews : 0);
      setIsFollowing(Boolean(data.isFollowing));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Profile unavailable.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, [username, currentUser.updatedAt, currentUser.followersCount, currentUser.followingCount]);

  const handleFollowToggle = async () => {
    if (!profile) return;
    try {
      const resp = await fetch(`/api/profiles/${encodeURIComponent(profile.username)}/follow`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await resp.json();
      if (resp.ok) {
        setIsFollowing(Boolean(data.following));
        setProfile((prev) => (prev ? { ...prev, followersCount: data.followersCount } : prev));
        onProfileCountsChanged();
      }
    } catch {
      // ignore
    }
  };

  const handleSaveNote = async (e: React.FormEvent, clear = false) => {
    e.preventDefault();
    if (!isMe || savingNote) return;
    setSavingNote(true);
    try {
      const nextNote = clear ? '' : noteDraft.trim().slice(0, 40);
      const resp = await fetch('/api/profiles/me', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ note: nextNote }),
      });
      const data = await resp.json();
      if (resp.ok && data.user) {
        setProfile(data.user);
        onUserUpdated?.(data.user);
        setNoteEditorOpen(false);
      }
    } finally {
      setSavingNote(false);
    }
  };

  const handleShareProfile = () => {
    if (!profile) return;
    const shareUrl = `${window.location.origin}/?u=${encodeURIComponent(profile.username)}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 2000);
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto p-6 space-y-6 animate-pulse">
        <div className="flex items-center gap-6">
          <div className="w-20 h-20 md:w-36 md:h-36 rounded-full bg-neutral-200 dark:bg-neutral-800" />
          <div className="flex-1 space-y-3">
            <div className="h-5 w-40 rounded bg-neutral-200 dark:bg-neutral-800" />
            <div className="h-4 w-64 rounded bg-neutral-200 dark:bg-neutral-800" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="max-w-md mx-auto py-20 px-4 text-center space-y-3">
        <ShieldAlert className="w-10 h-10 text-neutral-400 mx-auto" />
        <h3 className="text-base font-semibold text-neutral-950 dark:text-white">Profile Unavailable</h3>
        <p className="text-sm text-neutral-500">{error || 'This account may have been suspended or removed.'}</p>
      </div>
    );
  }

  const displayedItems =
    activeTab === 'reels'
      ? posts.filter((p) => p.type === 'reel')
      : activeTab === 'saved'
      ? savedPosts
      : posts;

  const suggestedList = suggestedUsers.filter((u) => u.uid !== profile.uid && u.uid !== currentUser.uid);

  return (
    <div className="max-w-3xl mx-auto pb-8">
      {/* Instagram-Exact Top Profile Bar */}
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          {isMe && (
            <button
              type="button"
              onClick={onOpenCreate}
              className="p-1 -ml-1 text-neutral-950 dark:text-white hover:opacity-70"
              aria-label="Create post"
            >
              <Plus className="w-6 h-6" />
            </button>
          )}
          <button
            type="button"
            onClick={isMe ? onOpenSwitchAccounts : undefined}
            className="flex items-center gap-1.5 min-w-0 text-left"
          >
            <span className="text-[20px] font-bold tracking-tight text-neutral-950 dark:text-white truncate">
              {profile.username}
            </span>
            {profile.isVerified && <BlueTick size={18} />}
            {isMe && <ChevronDown className="w-4 h-4 text-neutral-800 dark:text-neutral-200 shrink-0" />}
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenNotifications}
            className="p-2 text-neutral-950 dark:text-white hover:opacity-70"
            aria-label="Notifications"
          >
            <Heart className="w-5 h-5" />
          </button>
          {isMe ? (
            <button
              type="button"
              onClick={onOpenSettings}
              className="p-2 -mr-1 text-neutral-950 dark:text-white hover:opacity-70"
              aria-label="Settings and activity"
            >
              <Menu className="w-6 h-6" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onReport('user', profile.uid, profile.username)}
              className="p-2 -mr-1 text-rose-600 dark:text-rose-400 hover:opacity-70"
              aria-label="Report user"
            >
              <Flag className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Profile Header (Exact Instagram Mobile/Desktop Structure with Note Bubble) */}
      <div className="px-4 pt-3 space-y-3.5">
        <div className="flex items-center gap-6 md:gap-10">
          <div className="relative shrink-0 pt-2">
            {(profile.note || isMe) && (
              <button
                type="button"
                onClick={() => {
                  if (!isMe) return;
                  setNoteDraft(profile.note || '');
                  setNoteEditorOpen(true);
                }}
                className={`absolute -top-3 left-1/2 -translate-x-1/2 z-10 max-w-[96px] px-2.5 py-1 rounded-2xl bg-white dark:bg-neutral-800 border border-neutral-200/90 dark:border-neutral-700 shadow-md text-[11px] leading-tight text-center transition-transform ${
                  isMe ? 'hover:scale-105 cursor-pointer' : 'cursor-default'
                } ${profile.note ? 'text-neutral-950 dark:text-white font-medium' : 'text-neutral-400 dark:text-neutral-400'}`}
              >
                <span className="line-clamp-2 break-words">{profile.note || 'Note...'}</span>
                <span className="absolute -bottom-1 left-4 w-2 h-2 rounded-full bg-white dark:bg-neutral-800 border-b border-r border-neutral-200/80 dark:border-neutral-700" />
              </button>
            )}
            <Avatar
              src={profile.avatarUrl}
              username={profile.username}
              size="xl"
              hasStory={!isMe}
              showAddBadge={isMe}
              onClick={isMe ? onOpenEditProfile : undefined}
            />
          </div>

          <div className="flex-1 space-y-2 min-w-0">
            <p className="text-[14px] font-bold text-neutral-950 dark:text-white truncate">{profile.displayName}</p>
            <div className="grid grid-cols-3 gap-2 max-w-xs">
              <div className="text-left">
                <p className="text-[17px] font-bold leading-tight text-neutral-950 dark:text-white tabular-nums">{posts.length}</p>
                <p className="text-[13px] text-neutral-900 dark:text-neutral-200">posts</p>
              </div>
              <button
                type="button"
                onClick={() => setConnectionsTab('followers')}
                className="text-left hover:opacity-75 transition-opacity"
              >
                <p className="text-[17px] font-bold leading-tight text-neutral-950 dark:text-white tabular-nums">
                  {formatInstagramCount(profile.followersCount)}
                </p>
                <p className="text-[13px] text-neutral-900 dark:text-neutral-200">followers</p>
              </button>
              <button
                type="button"
                onClick={() => setConnectionsTab('following')}
                className="text-left hover:opacity-75 transition-opacity"
              >
                <p className="text-[17px] font-bold leading-tight text-neutral-950 dark:text-white tabular-nums">
                  {formatInstagramCount(profile.followingCount)}
                </p>
                <p className="text-[13px] text-neutral-900 dark:text-neutral-200">following</p>
              </button>
            </div>
          </div>
        </div>

        {/* Bio & Link */}
        <div className="space-y-1 text-[13.5px]">
          {profile.bio && (
            <p className="text-neutral-900 dark:text-neutral-200 whitespace-pre-line leading-snug">
              {renderBioWithMentions(profile.bio, onOpenProfile)}
            </p>
          )}
          {profile.website && (
            <a
              href={profile.website.startsWith('http') ? profile.website : `https://${profile.website}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[#00376B] dark:text-sky-400 font-medium hover:underline break-all"
            >
              <LinkIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{profile.website.replace(/^https?:\/\//, '')}</span>
            </a>
          )}
        </div>

        {/* Creator / Admin Dashboard Strip (matching Screenshot 1 with real 30-day views) */}
        {isMe && (
          <button
            type="button"
            onClick={() => {
              if (currentUser.role === 'admin' && currentUser.username.toLowerCase() === 'aman' && onOpenAdminPanel) {
                onOpenAdminPanel('svrsmm');
              } else {
                onOpenEditProfile();
              }
            }}
            className="w-full text-left rounded-xl bg-[#F2F3F5] dark:bg-neutral-900 hover:bg-neutral-200/80 dark:hover:bg-neutral-800 px-3.5 py-2.5 transition-colors"
          >
            <p className="text-[13.5px] font-semibold text-neutral-950 dark:text-white">
              {currentUser.role === 'admin' && currentUser.username.toLowerCase() === 'aman'
                ? 'Your admin & SVR SMM dashboard'
                : 'Your dashboard'}
            </p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5 mt-0.5 tabular-nums">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span>
                {formatInstagramCount(totalViews)} views in the last 30 days
                {currentUser.role === 'admin' && currentUser.username.toLowerCase() === 'aman'
                  ? ' · Tap for SVR SMM & Verify Requests'
                  : '.'}
              </span>
            </p>
          </button>
        )}

        {/* Action Buttons Row (Edit profile + Share profile + Suggested toggle) */}
        <div className="flex items-center gap-1.5 pt-0.5">
          {isMe ? (
            <>
              <button
                type="button"
                onClick={onOpenEditProfile}
                className="flex-1 h-9 px-3 rounded-lg bg-[#EFEFEF] dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-[13.5px] font-semibold text-neutral-950 dark:text-white transition-colors"
              >
                Edit profile
              </button>
              <button
                type="button"
                onClick={handleShareProfile}
                className="flex-1 h-9 px-3 rounded-lg bg-[#EFEFEF] dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-[13.5px] font-semibold text-neutral-950 dark:text-white transition-colors flex items-center justify-center gap-1"
              >
                {copiedUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Link copied</span>
                  </>
                ) : (
                  <span>Share profile</span>
                )}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleFollowToggle}
                className={`flex-1 h-9 px-3 rounded-lg text-[13.5px] font-semibold transition-colors ${
                  isFollowing
                    ? 'bg-[#EFEFEF] dark:bg-neutral-800 text-neutral-950 dark:text-white'
                    : 'bg-[#0095F6] hover:bg-[#0084DB] text-white'
                }`}
              >
                {isFollowing ? 'Following' : 'Follow'}
              </button>
              <button
                type="button"
                onClick={handleShareProfile}
                className="flex-1 h-9 px-3 rounded-lg bg-[#EFEFEF] dark:bg-neutral-800 text-[13.5px] font-semibold text-neutral-950 dark:text-white"
              >
                {copiedUrl ? 'Link copied' : 'Share profile'}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setShowSuggested((s) => !s)}
            className="w-9 h-9 rounded-lg bg-[#EFEFEF] dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 flex items-center justify-center text-neutral-950 dark:text-white shrink-0"
            aria-label="Toggle suggested users"
          >
            <UserPlus className="w-4 h-4" />
          </button>
        </div>

        {/* Suggested for you Strip */}
        {showSuggested && suggestedList.length > 0 && (
          <div className="pt-2 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-neutral-950 dark:text-white">Suggested for you</span>
              <button
                type="button"
                onClick={() => setConnectionsTab('following')}
                className="text-xs font-semibold text-sky-500 hover:underline"
              >
                See all
              </button>
            </div>
            <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
              {suggestedList.slice(0, 6).map((u) => (
                <div
                  key={u.uid}
                  className="w-36 shrink-0 rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 flex flex-col items-center text-center gap-2 bg-white dark:bg-neutral-950"
                >
                  <Avatar src={u.avatarUrl} username={u.username} size="lg" onClick={() => onOpenProfile(u.username)} />
                  <div className="min-w-0 w-full">
                    <button
                      type="button"
                      onClick={() => onOpenProfile(u.username)}
                      className="text-xs font-semibold text-neutral-950 dark:text-white inline-flex items-center justify-center gap-1 max-w-full truncate"
                    >
                      <span className="truncate">{u.username}</span>
                      {u.isVerified && <BlueTick size={12} />}
                    </button>
                    <p className="text-[11px] text-neutral-500 truncate">{u.displayName}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenProfile(u.username)}
                    className="w-full py-1.5 rounded-lg bg-[#0095F6] hover:bg-[#0084DB] text-white text-xs font-semibold"
                  >
                    View
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 3-Icon Profile Content Tabs (matching Screenshot 1) */}
      <div className="mt-4 border-t border-neutral-100 dark:border-neutral-900 grid grid-cols-3">
        <button
          type="button"
          onClick={() => setActiveTab('posts')}
          className={`py-2.5 flex items-center justify-center border-b-2 transition-colors ${
            activeTab === 'posts'
              ? 'border-neutral-950 dark:border-white text-neutral-950 dark:text-white'
              : 'border-transparent text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'
          }`}
          aria-label="Posts"
        >
          <Grid className="w-6 h-6" />
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('reels')}
          className={`py-2.5 flex items-center justify-center border-b-2 transition-colors ${
            activeTab === 'reels'
              ? 'border-neutral-950 dark:border-white text-neutral-950 dark:text-white'
              : 'border-transparent text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'
          }`}
          aria-label="Reels"
        >
          <InstagramReelsIcon className="w-6 h-6" />
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('saved')}
          className={`py-2.5 flex items-center justify-center border-b-2 transition-colors ${
            activeTab === 'saved'
              ? 'border-neutral-950 dark:border-white text-neutral-950 dark:text-white'
              : 'border-transparent text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'
          }`}
          aria-label={isMe ? 'Saved' : 'Tagged'}
        >
          <Bookmark className="w-6 h-6" />
        </button>
      </div>

      {/* 3-Column Profile Grid (aspect-[3/4] with view count badge on Reels) */}
      {displayedItems.length === 0 ? (
        <div className="py-16 text-center text-sm text-neutral-500">No items in this tab yet.</div>
      ) : (
        <div className="grid grid-cols-3 gap-[2px]">
          {displayedItems.map((item) => {
            const isVid = item.mediaType === 'video' || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(item.mediaUrl);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedPost(item)}
                className="group relative aspect-[3/4] bg-neutral-100 dark:bg-neutral-900 overflow-hidden"
              >
                {isVid ? (
                  <video
                    src={item.mediaUrl}
                    muted
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-cover bg-black"
                  />
                ) : (
                  <img
                    src={item.mediaUrl}
                    alt={item.caption || 'Post'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                )}
                {item.type === 'reel' && (
                  <>
                    <InstagramReelsIcon className="w-4 h-4 text-white absolute top-2 right-2 drop-shadow" />
                    <span className="absolute bottom-1.5 left-1.5 flex items-center gap-1 text-white text-[11px] font-semibold drop-shadow tabular-nums">
                      <Play className="w-3 h-3 fill-white" />
                      <span>{formatInstagramCount(item.viewsCount || 0)}</span>
                    </span>
                  </>
                )}
                <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3 text-white text-xs font-semibold">
                  <span className="flex items-center gap-1 tabular-nums">
                    <Heart className="w-4 h-4 fill-white" /> {formatInstagramCount(item.likesCount)}
                  </span>
                  <span className="flex items-center gap-1 tabular-nums">
                    <MessageCircle className="w-4 h-4 fill-white" /> {formatInstagramCount(item.commentsCount)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Note Editor Modal */}
      {noteEditorOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setNoteEditorOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => handleSaveNote(e, false)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-neutral-950 dark:text-white">Share a Note</h4>
              <button
                type="button"
                onClick={() => setNoteEditorOpen(false)}
                className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              maxLength={40}
              placeholder="e.g. Just curious..."
              autoFocus
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 px-3.5 py-2.5 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-[#0095F6]"
            />
            <div className="flex items-center gap-2">
              {profile.note && (
                <button
                  type="button"
                  disabled={savingNote}
                  onClick={(e) => handleSaveNote(e, true)}
                  className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs font-semibold text-rose-600"
                >
                  Clear
                </button>
              )}
              <button
                type="submit"
                disabled={savingNote}
                className="flex-1 py-2 rounded-xl bg-[#0095F6] hover:bg-[#0084DB] text-white text-xs font-semibold"
              >
                {savingNote ? 'Saving…' : 'Share Note'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Selected Post Detail Modal */}
      {selectedPost && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedPost(null)}
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <PostCard
              post={selectedPost}
              currentUser={currentUser}
              playingSongTitle={playingSongTitle}
              onToggleSong={onToggleSong}
              onLike={(id) => {
                onLike(id);
                setSelectedPost((prev) =>
                  prev
                    ? {
                        ...prev,
                        likedByMe: !prev.likedByMe,
                        likesCount: prev.likedByMe ? prev.likesCount - 1 : prev.likesCount + 1,
                      }
                    : null
                );
              }}
              onSave={onSave}
              onComment={async (id, text) => {
                await onComment(id, text);
                await fetchProfile();
              }}
              onViewed={(id, nextViews) => {
                onViewed?.(id, nextViews);
                setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, viewsCount: nextViews } : p)));
                setSelectedPost((prev) => (prev && prev.id === id ? { ...prev, viewsCount: nextViews } : prev));
              }}
              onOpenProfile={(u) => {
                setSelectedPost(null);
                onOpenProfile(u);
              }}
              onReport={(t, id, u) => {
                setSelectedPost(null);
                onReport(t, id, u);
              }}
              onDelete={(id) => {
                setSelectedPost(null);
                onDeletePost(id);
                setPosts((prev) => prev.filter((p) => p.id !== id));
              }}
            />
          </div>
        </div>
      )}

      {/* Public Followers & Following Connections Modal */}
      {connectionsTab && (
        <ConnectionsModal
          username={profile.username}
          initialTab={connectionsTab}
          currentUser={currentUser}
          token={token}
          onClose={() => setConnectionsTab(null)}
          onOpenProfile={onOpenProfile}
          onFollowChanged={() => {
            fetchProfile();
            onProfileCountsChanged();
          }}
        />
      )}
    </div>
  );
}
