import React, { useEffect, useState } from 'react';
import {
  Compass,
  Headphones,
  Heart,
  Home,
  Menu,
  Plus,
  PlusSquare,
  Search,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType, signOutFirebase } from './lib/firebase';
import { audioEngine } from './lib/audio';
import { RaxifyPost, RaxifyStory, RaxifyUser } from './types/raxify';
import { AuthView } from './components/AuthView';
import { Avatar, BlueTick, InstagramReelsIcon } from './components/BlueTick';
import { PostCard } from './components/PostCard';
import { ReelsView } from './components/ReelsView';
import { ProfileView } from './components/ProfileView';
import { CreateModal } from './components/CreateModal';
import { ReportModal } from './components/ReportModal';
import { SettingsModal } from './components/SettingsModal';
import { AdminPanel } from './components/AdminPanel';
import { SupportChatModal } from './components/SupportChatModal';
import { StoryViewerModal } from './components/StoryViewerModal';
import { NotificationsView } from './components/NotificationsView';

type NavTab = 'home' | 'search' | 'explore' | 'reels' | 'notifications' | 'profile';

export default function App() {
  const [accounts, setAccounts] = useState<Array<{ token: string; user: RaxifyUser }>>([]);
  const [activeUid, setActiveUid] = useState<string | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  const [navTab, setNavTab] = useState<NavTab>('home');
  const [viewedUsername, setViewedUsername] = useState<string>('');
  const [profileInitialTab, setProfileInitialTab] = useState<'posts' | 'reels' | 'saved'>('posts');

  const [posts, setPosts] = useState<RaxifyPost[]>([]);
  const [reels, setReels] = useState<RaxifyPost[]>([]);
  const [stories, setStories] = useState<RaxifyStory[]>([]);
  const [suggestedUsers, setSuggestedUsers] = useState<RaxifyUser[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<RaxifyUser[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [playingSongTitle, setPlayingSongTitle] = useState<string | null>(null);
  const [followingMap, setFollowingMap] = useState<Record<string, boolean>>({});

  // Modals
  const [createMode, setCreateMode] = useState<'post' | 'reel' | 'story' | null>(null);
  const [reportTarget, setReportTarget] = useState<{
    targetType: 'user' | 'post' | 'reel';
    targetId: string;
    targetUsername: string;
  } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState<'menu' | 'edit_profile' | 'accounts' | 'password' | 'verification' | null>(null);
  const [adminTab, setAdminTab] = useState<'users' | 'svrsmm' | 'verifications' | null>(null);
  const [supportModal, setSupportModal] = useState<{ open: boolean; defaultUsername?: string }>({ open: false });
  const [storyViewerIndex, setStoryViewerIndex] = useState<number | null>(null);
  const [firebaseReady, setFirebaseReady] = useState(false);

  const activeSession = accounts.find((a) => a.user.uid === activeUid) || accounts[0] || null;
  const currentUser = activeSession?.user || null;
  const token = activeSession?.token || null;

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [theme]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, () => {
      setFirebaseReady(true);
    });
    return unsub;
  }, []);

  const syncFirestoreProfile = async (user: RaxifyUser) => {
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.emailVerified || !firebaseReady) return;
    const safeHandle = (user.username || '').replace(/[^a-zA-Z0-9._]/g, '').slice(0, 30) || 'user';
    const userRef = doc(db, 'users_private', fbUser.uid);
    try {
      const existingSnap = await getDoc(userRef);
      if (existingSnap.exists()) {
        const existingData = existingSnap.data();
        if (existingData.activeHandle === safeHandle && existingData.theme === theme) {
          return;
        }
        await updateDoc(userRef, {
          activeHandle: safeHandle,
          theme,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(userRef, {
          uid: fbUser.uid,
          email: (fbUser.email || '').slice(0, 120),
          activeHandle: safeHandle,
          theme,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, `users_private/${fbUser.uid}`);
      } catch {
        // Logged
      }
    }
  };

  const refreshMe = async (authToken: string) => {
    try {
      const resp = await fetch('/api/auth/me', { headers: { Authorization: `Bearer ${authToken}` } });
      const data = await resp.json();
      if (resp.ok && data.user) {
        setAccounts((prev) =>
          prev.map((a) => (a.user.uid === data.user.uid ? { ...a, user: data.user } : a))
        );
      }
    } catch {
      // ignore
    }
  };

  const loadAppData = async (authToken: string) => {
    try {
      const [feedResp, reelsResp, storiesResp, usersResp, notifResp] = await Promise.all([
        fetch('/api/feed?limit=120', { headers: { Authorization: `Bearer ${authToken}` }, cache: 'no-store' }),
        fetch('/api/feed?type=reel&limit=120', { headers: { Authorization: `Bearer ${authToken}` }, cache: 'no-store' }),
        fetch('/api/stories', { cache: 'no-store' }),
        fetch('/api/users/search?limit=12', { cache: 'no-store' }),
        fetch('/api/notifications', { headers: { Authorization: `Bearer ${authToken}` }, cache: 'no-store' }),
      ]);
      const [feedData, reelsData, storiesData, usersData, notifData] = await Promise.all([
        feedResp.json(),
        reelsResp.json(),
        storiesResp.json(),
        usersResp.json(),
        notifResp.json(),
      ]);
      if (feedResp.ok) setPosts(feedData.posts || []);
      if (reelsResp.ok) setReels(reelsData.posts || []);
      if (storiesResp.ok) setStories(storiesData.stories || []);
      if (usersResp.ok) setSuggestedUsers(usersData.users || []);
      if (notifResp.ok) setUnreadNotifications(notifData.unreadCount || 0);
      await refreshMe(authToken);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!token) return;
    loadAppData(token);
    const intervalId = window.setInterval(() => {
      loadAppData(token);
    }, 8000);
    return () => window.clearInterval(intervalId);
  }, [token, activeUid]);

  useEffect(() => {
    if (token && (navTab === 'home' || navTab === 'reels' || navTab === 'explore' || navTab === 'notifications')) {
      loadAppData(token);
    }
  }, [navTab]);

  useEffect(() => {
    if (!token || navTab !== 'search') return;
    const timer = window.setTimeout(async () => {
      try {
        const resp = await fetch(`/api/users/search?q=${encodeURIComponent(searchQuery)}&limit=30`);
        const data = await resp.json();
        if (resp.ok) setSearchResults(data.users || []);
      } catch {
        // ignore
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [searchQuery, navTab, token]);

  const handleAuthenticated = (newToken: string, user: RaxifyUser) => {
    setAccounts((prev) => {
      const filtered = prev.filter((a) => a.user.uid !== user.uid);
      return [{ token: newToken, user }, ...filtered];
    });
    setActiveUid(user.uid);
    const urlUser = new URLSearchParams(window.location.search).get('u');
    if (urlUser) {
      setViewedUsername(urlUser);
      setNavTab('profile');
    } else {
      setViewedUsername(user.username);
      setNavTab('home');
    }
    syncFirestoreProfile(user);
  };

  const handleLogout = async () => {
    audioEngine.stop();
    setPlayingSongTitle(null);
    setSettingsOpen(null);
    setAdminTab(null);
    if (!currentUser) return;
    const remaining = accounts.filter((a) => a.user.uid !== currentUser.uid);
    setAccounts(remaining);
    if (remaining.length > 0) {
      setActiveUid(remaining[0].user.uid);
      setViewedUsername(remaining[0].user.username);
    } else {
      setActiveUid(null);
      await signOutFirebase().catch(() => {});
    }
  };

  const handleToggleSong = (songTitle: string, audioUrl?: string) => {
    if (!songTitle || (playingSongTitle === songTitle && !audioUrl)) {
      audioEngine.stop();
      setPlayingSongTitle(null);
    } else {
      audioEngine.playTrack(songTitle, audioUrl);
      setPlayingSongTitle(songTitle);
    }
  };

  const handleLike = async (postId: string) => {
    if (!token) return;
    const resp = await fetch(`/api/posts/${postId}/like`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await resp.json();
    if (resp.ok) {
      const patch = (list: RaxifyPost[]) =>
        list.map((p) => (p.id === postId ? { ...p, likedByMe: data.liked, likesCount: data.likesCount } : p));
      setPosts(patch);
      setReels(patch);
    }
  };

  const handleSave = async (postId: string) => {
    if (!token) return;
    const resp = await fetch(`/api/posts/${postId}/save`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await resp.json();
    if (resp.ok) {
      const patch = (list: RaxifyPost[]) =>
        list.map((p) => (p.id === postId ? { ...p, savedByMe: data.saved } : p));
      setPosts(patch);
      setReels(patch);
    }
  };

  const handleComment = async (postId: string, text: string) => {
    if (!token) return;
    const resp = await fetch(`/api/posts/${postId}/comments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ text }),
    });
    const data = await resp.json();
    if (resp.ok) {
      const patch = (list: RaxifyPost[]) =>
        list.map((p) =>
          p.id === postId
            ? { ...p, comments: [...p.comments, data.comment], commentsCount: data.commentsCount }
            : p
        );
      setPosts(patch);
      setReels(patch);
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (!token) return;
    const resp = await fetch(`/api/posts/${postId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (resp.ok) {
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      setReels((prev) => prev.filter((p) => p.id !== postId));
    }
  };

  const handleFeedFollowToggle = async (targetUsername: string) => {
    if (!token) return;
    try {
      const resp = await fetch(`/api/profiles/${encodeURIComponent(targetUsername)}/follow`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await resp.json();
      if (resp.ok) {
        setFollowingMap((prev) => ({ ...prev, [targetUsername]: Boolean(data.following) }));
        refreshMe(token);
      }
    } catch {
      // ignore
    }
  };

  const handlePostViewed = (postId: string, viewsCount: number) => {
    const patch = (list: RaxifyPost[]) =>
      list.map((p) => (p.id === postId ? { ...p, viewsCount } : p));
    setPosts(patch);
    setReels(patch);
  };

  const openProfile = (username: string) => {
    setProfileInitialTab('posts');
    setViewedUsername(username);
    setNavTab('profile');
  };

  if (!currentUser || !token) {
    return (
      <>
        <AuthView
          onAuthenticated={handleAuthenticated}
          onOpenSupport={(defaultUsername) => setSupportModal({ open: true, defaultUsername })}
        />
        {supportModal.open && (
          <SupportChatModal
            token={null}
            defaultUsername={supportModal.defaultUsername}
            onClose={() => setSupportModal({ open: false })}
          />
        )}
      </>
    );
  }

  const filteredPosts = posts;
  const reelsList = reels.length > 0 ? reels : posts.filter((p) => p.type === 'reel' || p.mediaType === 'video');

  return (
    <div className="min-h-screen bg-white dark:bg-black text-neutral-950 dark:text-white flex flex-col md:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex flex-col justify-between w-20 xl:w-64 shrink-0 border-r border-neutral-200 dark:border-neutral-800 px-3 xl:px-4 py-6 sticky top-0 h-screen">
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => setNavTab('home')}
            className="px-3 py-2 flex items-center gap-2 text-left"
          >
            <Sparkles className="w-6 h-6 text-sky-500 xl:hidden" />
            <span className="hidden xl:inline font-wordmark text-[32px] leading-none">Raxifygram</span>
          </button>

          <nav className="space-y-1">
            {[
              { id: 'home', label: 'Home', icon: Home, isReels: false },
              { id: 'search', label: 'Search', icon: Search, isReels: false },
              { id: 'explore', label: 'Explore', icon: Compass, isReels: false },
              { id: 'reels', label: 'Reels', icon: InstagramReelsIcon, isReels: true },
              { id: 'notifications', label: 'Notifications', icon: Heart, badge: unreadNotifications, isReels: false },
            ].map((item) => {
              const Icon = item.icon;
              const active = navTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setNavTab(item.id as NavTab)}
                  className={`w-full flex items-center justify-between px-3 py-3 rounded-xl transition-colors ${
                    active
                      ? 'font-bold bg-neutral-100 dark:bg-neutral-900 text-neutral-950 dark:text-white'
                      : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/70 dark:hover:bg-neutral-900/60'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <Icon className={`w-6 h-6 shrink-0 ${active ? 'stroke-[2.5]' : ''}`} />
                      {item.badge ? (
                        <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-rose-500 border-2 border-white dark:border-black" />
                      ) : null}
                    </div>
                    <span className="hidden xl:inline text-sm">{item.label}</span>
                  </div>
                  {item.badge ? (
                    <span className="hidden xl:inline text-xs font-bold text-rose-500 tabular-nums">{item.badge}</span>
                  ) : null}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setCreateMode('post')}
              className="w-full flex items-center gap-4 px-3 py-3 rounded-xl text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/70 dark:hover:bg-neutral-900/60 transition-colors"
            >
              <PlusSquare className="w-6 h-6 shrink-0" />
              <span className="hidden xl:inline text-sm">Create</span>
            </button>

            <button
              type="button"
              onClick={() => openProfile(currentUser.username)}
              className={`w-full flex items-center gap-4 px-3 py-3 rounded-xl transition-colors ${
                navTab === 'profile' && viewedUsername.toLowerCase() === currentUser.username.toLowerCase()
                  ? 'font-bold bg-neutral-100 dark:bg-neutral-900'
                  : 'hover:bg-neutral-100/70 dark:hover:bg-neutral-900/60'
              }`}
            >
              <Avatar src={currentUser.avatarUrl} username={currentUser.username} size="xs" />
              <span className="hidden xl:flex items-center gap-1 text-sm truncate">
                <span className="truncate">{currentUser.username}</span>
                {currentUser.isVerified && <BlueTick size={13} />}
              </span>
            </button>
          </nav>
        </div>

        <div className="space-y-1">
          <button
            type="button"
            onClick={() => setSupportModal({ open: true, defaultUsername: currentUser.username })}
            className="w-full flex items-center gap-4 px-3 py-3 rounded-xl text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/70 dark:hover:bg-neutral-900/60 transition-colors"
          >
            <Headphones className="w-6 h-6 shrink-0" />
            <span className="hidden xl:inline text-sm">Support</span>
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen('menu')}
            className="w-full flex items-center gap-4 px-3 py-3 rounded-xl text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/70 dark:hover:bg-neutral-900/60 transition-colors"
          >
            <Menu className="w-6 h-6 shrink-0" />
            <span className="hidden xl:inline text-sm">Settings</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar (hidden on profile and full-bleed reels) */}
      {navTab !== 'profile' && navTab !== 'reels' && (
        <header className="md:hidden sticky top-0 z-30 h-13 px-4 bg-white/95 dark:bg-black/95 backdrop-blur-md flex items-center justify-between">
          <button
            type="button"
            onClick={() => setCreateMode('post')}
            className="w-10 h-10 -ml-2 flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-900"
            aria-label="Create"
          >
            <Plus className="w-6 h-6" />
          </button>
          <button
            type="button"
            onClick={() => setNavTab('home')}
            className="font-wordmark text-[30px] leading-none pt-1"
          >
            Raxifygram
          </button>
          <button
            type="button"
            onClick={() => setNavTab('notifications')}
            className="relative w-10 h-10 -mr-2 flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-900"
            aria-label="Notifications"
          >
            <Heart className="w-6 h-6" />
            {unreadNotifications > 0 && (
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-rose-500" />
            )}
          </button>
        </header>
      )}

      {/* Main Content Area */}
      <main className={`flex-1 min-w-0 ${navTab === 'reels' ? 'pb-14 md:pb-10 bg-black md:bg-transparent' : 'pb-20 md:pb-10'}`}>
        {navTab === 'home' && (
          <div className="max-w-5xl mx-auto px-0 md:px-6 py-1 md:py-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 max-w-xl w-full mx-auto space-y-2 md:space-y-4">
              {/* Stories Tray matching Screenshot 2 */}
              <div className="px-3 md:px-0">
                <div className="flex items-start gap-3.5 overflow-x-auto no-scrollbar py-2">
                  <div className="flex flex-col items-center gap-1 shrink-0 max-w-[74px]">
                    <Avatar
                      src={currentUser.avatarUrl}
                      username={currentUser.username}
                      size="lg"
                      showAddBadge
                      onClick={() => setCreateMode('story')}
                    />
                    <span className="text-[11.5px] text-neutral-700 dark:text-neutral-300 truncate w-full text-center">
                      Your story
                    </span>
                  </div>
                  {stories.map((s, idx) => (
                    <div key={s.id} className="flex flex-col items-center gap-1 shrink-0 max-w-[74px]">
                      <Avatar
                        src={s.authorAvatar}
                        username={s.authorUsername}
                        size="lg"
                        hasStory
                        onClick={() => setStoryViewerIndex(idx)}
                      />
                      <span className="text-[11.5px] text-neutral-800 dark:text-neutral-300 truncate w-full text-center">
                        {s.authorUsername}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {playingSongTitle && (
                <div className="px-3 md:px-0 flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleToggleSong('')}
                    className="text-xs font-medium text-sky-500 hover:underline truncate max-w-[200px]"
                  >
                    Playing: {playingSongTitle} (Stop)
                  </button>
                </div>
              )}

              {/* Posts Feed */}
              <div className="space-y-0 md:space-y-5">
                {filteredPosts.length === 0 ? (
                  <div className="mx-4 md:mx-0 py-14 px-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 text-center space-y-3 bg-neutral-50/50 dark:bg-neutral-950">
                    <p className="text-base font-bold text-neutral-950 dark:text-white">No posts or Reels yet</p>
                    <p className="text-xs text-neutral-500 max-w-xs mx-auto">
                      Upload a photo or record a Reel with your camera. Everything shared here appears for all real users.
                    </p>
                    <div className="flex items-center justify-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setCreateMode('post')}
                        className="px-4 py-2 rounded-xl bg-[#0095F6] hover:bg-[#0084DB] text-white text-xs font-semibold"
                      >
                        Share Photo
                      </button>
                      <button
                        type="button"
                        onClick={() => setCreateMode('reel')}
                        className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-neutral-900 dark:text-white"
                      >
                        Upload / Record Reel
                      </button>
                    </div>
                  </div>
                ) : (
                  filteredPosts.map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      currentUser={currentUser}
                      playingSongTitle={playingSongTitle}
                      onToggleSong={handleToggleSong}
                      onLike={handleLike}
                      onSave={handleSave}
                      onComment={handleComment}
                      onOpenProfile={openProfile}
                      onReport={(targetType, targetId, targetUsername) =>
                        setReportTarget({ targetType, targetId, targetUsername })
                      }
                      onDelete={handleDeletePost}
                      onViewed={handlePostViewed}
                      isFollowing={Boolean(followingMap[post.authorUsername])}
                      onFollowToggle={handleFeedFollowToggle}
                    />
                  ))
                )}
              </div>
            </div>

            {/* Right Desktop Rail */}
            <div className="hidden lg:block lg:col-span-4 space-y-6 pt-2">
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => openProfile(currentUser.username)}
                  className="flex items-center gap-3 min-w-0 text-left"
                >
                  <Avatar src={currentUser.avatarUrl} username={currentUser.username} size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="text-sm font-semibold truncate">{currentUser.username}</span>
                      {currentUser.isVerified && <BlueTick size={14} />}
                    </div>
                    <p className="text-xs text-neutral-500 truncate">{currentUser.displayName}</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsOpen('accounts')}
                  className="text-xs font-semibold text-sky-500 hover:text-sky-600 shrink-0"
                >
                  Switch
                </button>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-500">Suggested for you</span>
                  <button
                    type="button"
                    onClick={() => setNavTab('search')}
                    className="text-xs font-semibold text-neutral-900 dark:text-white hover:opacity-70"
                  >
                    See All
                  </button>
                </div>

                <div className="space-y-3">
                  {suggestedUsers
                    .filter((u) => u.uid !== currentUser.uid)
                    .slice(0, 5)
                    .map((u) => (
                      <div key={u.uid} className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => openProfile(u.username)}
                          className="flex items-center gap-2.5 min-w-0 text-left"
                        >
                          <Avatar src={u.avatarUrl} username={u.username} size="sm" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <span className="text-xs font-semibold truncate">{u.username}</span>
                              {u.isVerified && <BlueTick size={12} />}
                            </div>
                            <p className="text-[11px] text-neutral-500 truncate">{u.displayName}</p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => openProfile(u.username)}
                          className="text-xs font-semibold text-sky-500 hover:text-sky-600 shrink-0"
                        >
                          View
                        </button>
                      </div>
                    ))}
                </div>
              </div>

              <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-2 text-xs text-neutral-400">
                <button
                  type="button"
                  onClick={() => setSupportModal({ open: true, defaultUsername: currentUser.username })}
                  className="hover:underline block text-left"
                >
                  Support & Account Recovery Agent
                </button>
                <p>Raxifygram · Verified Community Platform</p>
              </div>
            </div>
          </div>
        )}

        {navTab === 'search' && (
          <div className="max-w-xl mx-auto px-4 py-6 space-y-4">
            <h2 className="text-lg font-bold">Search Accounts</h2>
            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any username or name…"
                className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-sky-500"
              />
            </div>
            <div className="divide-y divide-neutral-100 dark:divide-neutral-900">
              {searchResults.map((u) => (
                <button
                  key={u.uid}
                  type="button"
                  onClick={() => openProfile(u.username)}
                  className="w-full py-3 flex items-center justify-between text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/50 px-2 rounded-xl"
                >
                  <div className="flex items-center gap-3">
                    <Avatar src={u.avatarUrl} username={u.username} size="md" />
                    <div>
                      <div className="flex items-center gap-1">
                        <span className="text-sm font-semibold">{u.username}</span>
                        {u.isVerified && <BlueTick size={14} />}
                      </div>
                      <p className="text-xs text-neutral-500">{u.displayName}</p>
                    </div>
                  </div>
                  <span className="text-xs text-neutral-500 tabular-nums">{u.followersCount.toLocaleString()} followers</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {navTab === 'explore' && (
          <div className="max-w-4xl mx-auto px-2 md:px-4 py-6 space-y-4">
            <h2 className="text-lg font-bold px-2">Explore</h2>
            {posts.length === 0 ? (
              <div className="py-16 text-center text-sm text-neutral-500">
                No public posts or Reels yet. Upload the first one!
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-1 md:gap-2">
                {posts.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openProfile(item.authorUsername)}
                    className="relative aspect-[3/4] bg-neutral-100 dark:bg-neutral-900 overflow-hidden group"
                  >
                    {item.mediaType === 'video' || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(item.mediaUrl) ? (
                      <video src={item.mediaUrl} muted playsInline preload="metadata" className="w-full h-full object-cover bg-black" />
                    ) : (
                      <img src={item.mediaUrl} alt={item.caption} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    )}
                    {item.type === 'reel' && <InstagramReelsIcon className="w-4 h-4 text-white absolute top-2 right-2 drop-shadow" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {navTab === 'reels' && (
          <ReelsView
            reels={reelsList}
            currentUser={currentUser}
            token={token}
            playingSongTitle={playingSongTitle}
            onToggleSong={handleToggleSong}
            onLike={handleLike}
            onSave={handleSave}
            onComment={handleComment}
            onOpenProfile={openProfile}
            onOpenCreateReel={() => setCreateMode('reel')}
            onReport={(targetType, targetId, targetUsername) =>
              setReportTarget({ targetType, targetId, targetUsername })
            }
            onFollowChanged={() => loadAppData(token)}
            onViewed={handlePostViewed}
          />
        )}

        {navTab === 'notifications' && (
          <NotificationsView
            token={token}
            onOpenProfile={openProfile}
            onNotificationsRead={() => setUnreadNotifications(0)}
          />
        )}

        {navTab === 'profile' && (
          <ProfileView
            username={viewedUsername || currentUser.username}
            currentUser={currentUser}
            token={token}
            suggestedUsers={suggestedUsers}
            playingSongTitle={playingSongTitle}
            initialTab={profileInitialTab}
            onToggleSong={handleToggleSong}
            onOpenSettings={() => setSettingsOpen('menu')}
            onOpenEditProfile={() => setSettingsOpen('edit_profile')}
            onOpenSwitchAccounts={() => setSettingsOpen('accounts')}
            onOpenCreate={() => setCreateMode('post')}
            onOpenNotifications={() => setNavTab('notifications')}
            onOpenAdminPanel={(tab) => {
              if (currentUser.role === 'admin' && currentUser.username.toLowerCase() === 'aman') {
                setAdminTab(tab);
              }
            }}
            onReport={(targetType, targetId, targetUsername) =>
              setReportTarget({ targetType, targetId, targetUsername })
            }
            onLike={handleLike}
            onSave={handleSave}
            onComment={handleComment}
            onDeletePost={handleDeletePost}
            onViewed={handlePostViewed}
            onUserUpdated={(updatedUser) => {
              setAccounts((prev) =>
                prev.map((a) => (a.user.uid === updatedUser.uid ? { ...a, user: updatedUser } : a))
              );
            }}
            onOpenProfile={openProfile}
            onProfileCountsChanged={() => loadAppData(token)}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation (Dark full-width bar on Reels like Screenshot 3, Floating Pill elsewhere like Screenshot 1 & 2) */}
      {navTab === 'reels' ? (
        <div className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-black border-t border-neutral-900">
          <nav className="h-14 grid grid-cols-5 items-center px-2 text-white">
            <button type="button" onClick={() => setNavTab('home')} className="h-full flex items-center justify-center" aria-label="Home">
              <Home className="w-6 h-6 text-neutral-300" />
            </button>
            <button type="button" onClick={() => setNavTab('reels')} className="h-full flex items-center justify-center" aria-label="Reels">
              <span className="px-3.5 py-1.5 rounded-full bg-neutral-800/90 flex items-center justify-center">
                <InstagramReelsIcon active className="w-6 h-6 text-white" />
              </span>
            </button>
            <button type="button" onClick={() => setCreateMode('reel')} className="h-full flex items-center justify-center" aria-label="Create">
              <PlusSquare className="w-6 h-6 text-neutral-300" />
            </button>
            <button type="button" onClick={() => setNavTab('search')} className="h-full flex items-center justify-center" aria-label="Search">
              <Search className="w-6 h-6 text-neutral-300" />
            </button>
            <button type="button" onClick={() => openProfile(currentUser.username)} className="h-full flex items-center justify-center" aria-label="Profile">
              {currentUser.avatarUrl ? (
                <Avatar src={currentUser.avatarUrl} username={currentUser.username} size="xs" />
              ) : (
                <UserIcon className="w-6 h-6 text-neutral-300" />
              )}
            </button>
          </nav>
        </div>
      ) : (
        <div className="md:hidden fixed bottom-2.5 left-3 right-3 z-30">
          <nav className="h-13 rounded-full bg-white/95 dark:bg-neutral-900/95 backdrop-blur-md border border-neutral-200/80 dark:border-neutral-800 shadow-[0_6px_24px_rgba(0,0,0,0.12)] grid grid-cols-5 items-center px-2">
            <button
              type="button"
              onClick={() => setNavTab('home')}
              className="h-full flex items-center justify-center"
              aria-label="Home"
            >
              <span className={`px-3 py-1.5 rounded-full flex items-center justify-center ${navTab === 'home' ? 'bg-neutral-100 dark:bg-neutral-800' : ''}`}>
                <Home className={`w-6 h-6 ${navTab === 'home' ? 'stroke-[2.5] text-neutral-950 dark:text-white' : 'text-neutral-700 dark:text-neutral-300'}`} />
              </span>
            </button>
            <button
              type="button"
              onClick={() => setNavTab('reels')}
              className="h-full flex items-center justify-center"
              aria-label="Reels"
            >
              <InstagramReelsIcon className="w-6 h-6 text-neutral-700 dark:text-neutral-300" />
            </button>
            <button
              type="button"
              onClick={() => setCreateMode('post')}
              className="h-full flex items-center justify-center"
              aria-label="Create"
            >
              <PlusSquare className="w-6 h-6 text-neutral-700 dark:text-neutral-300" />
            </button>
            <button
              type="button"
              onClick={() => setNavTab('search')}
              className="h-full flex items-center justify-center"
              aria-label="Search"
            >
              <span className={`px-3 py-1.5 rounded-full flex items-center justify-center ${navTab === 'search' ? 'bg-neutral-100 dark:bg-neutral-800' : ''}`}>
                <Search className={`w-6 h-6 ${navTab === 'search' ? 'stroke-[2.5] text-neutral-950 dark:text-white' : 'text-neutral-700 dark:text-neutral-300'}`} />
              </span>
            </button>
            <button
              type="button"
              onClick={() => openProfile(currentUser.username)}
              className="h-full flex items-center justify-center relative"
              aria-label="Profile"
            >
              <span className={`px-3 py-1 rounded-full flex items-center justify-center relative ${navTab === 'profile' ? 'bg-neutral-100 dark:bg-neutral-800' : ''}`}>
                {currentUser.avatarUrl ? (
                  <Avatar src={currentUser.avatarUrl} username={currentUser.username} size="xs" />
                ) : (
                  <UserIcon className={`w-6 h-6 ${navTab === 'profile' ? 'stroke-[2.5]' : 'text-neutral-700 dark:text-neutral-300'}`} />
                )}
                {unreadNotifications > 0 && (
                  <span className="absolute bottom-1 right-2.5 w-2 h-2 rounded-full bg-rose-500 border border-white dark:border-neutral-900" />
                )}
              </span>
            </button>
          </nav>
        </div>
      )}

      {/* Modals */}
      {createMode && (
        <CreateModal
          token={token}
          defaultMode={createMode}
          onClose={() => setCreateMode(null)}
          onCreatedPost={(newPost) => {
            setPosts((prev) => [newPost, ...prev]);
            if (newPost.type === 'reel' || newPost.mediaType === 'video') {
              setReels((prev) => [newPost, ...prev]);
              setNavTab('reels');
            }
            loadAppData(token);
          }}
          onCreatedStory={(newStory) => {
            setStories((prev) => [newStory, ...prev]);
            loadAppData(token);
          }}
        />
      )}

      {reportTarget && (
        <ReportModal
          targetType={reportTarget.targetType}
          targetId={reportTarget.targetId}
          targetUsername={reportTarget.targetUsername}
          token={token}
          onClose={() => setReportTarget(null)}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          currentUser={currentUser}
          token={token}
          accounts={accounts}
          theme={theme}
          initialSection={settingsOpen}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onUserUpdated={(updatedUser) => {
            setAccounts((prev) =>
              prev.map((a) => (a.user.uid === updatedUser.uid ? { ...a, user: updatedUser } : a))
            );
            if (viewedUsername.toLowerCase() === currentUser.username.toLowerCase()) {
              setViewedUsername(updatedUser.username);
            }
          }}
          onSwitchAccount={(uid) => {
            const target = accounts.find((a) => a.user.uid === uid);
            if (target) {
              setActiveUid(target.user.uid);
              setViewedUsername(target.user.username);
              setSettingsOpen(null);
            }
          }}
          onAddAccount={(newTok, newUser) => {
            handleAuthenticated(newTok, newUser);
            setSettingsOpen(null);
          }}
          onOpenAdminPanel={(initial) => {
            if (currentUser.role === 'admin' && currentUser.username.toLowerCase() === 'aman') {
              setAdminTab(initial || 'users');
            }
          }}
          onOpenNotifications={() => setNavTab('notifications')}
          onOpenSaved={() => {
            setViewedUsername(currentUser.username);
            setProfileInitialTab('saved');
            setNavTab('profile');
          }}
          onOpenSupport={() => setSupportModal({ open: true, defaultUsername: currentUser.username })}
          onLogout={handleLogout}
          onClose={() => setSettingsOpen(null)}
        />
      )}

      {adminTab && currentUser.role === 'admin' && currentUser.username.toLowerCase() === 'aman' && (
        <AdminPanel
          token={token}
          initialTab={adminTab}
          onClose={() => setAdminTab(null)}
          onRefreshFeed={() => loadAppData(token)}
        />
      )}

      {supportModal.open && (
        <SupportChatModal
          token={token}
          defaultUsername={supportModal.defaultUsername || currentUser.username}
          onClose={() => setSupportModal({ open: false })}
        />
      )}

      {storyViewerIndex !== null && (
        <StoryViewerModal
          stories={stories}
          initialIndex={storyViewerIndex}
          onClose={() => setStoryViewerIndex(null)}
          onOpenProfile={openProfile}
        />
      )}
    </div>
  );
}
