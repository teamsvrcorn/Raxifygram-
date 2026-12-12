import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  AtSign,
  BadgeCheck,
  Bell,
  Bookmark,
  Check,
  ChevronRight,
  Clock,
  Headphones,
  HelpCircle,
  Info,
  KeyRound,
  Lock,
  MessageSquare,
  Moon,
  Plus,
  Search,
  Share2,
  Shield,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingUp,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { RaxifyUser, VerificationRequest } from '../types/raxify';
import { Avatar, BlueTick } from './BlueTick';
import { GestureVerifier } from './GestureVerifier';

type SettingsSection = 'menu' | 'edit_profile' | 'accounts' | 'password' | 'privacy' | 'verification' | 'about';

export function SettingsModal({
  currentUser,
  token,
  accounts,
  theme,
  initialSection = 'menu',
  onToggleTheme,
  onUserUpdated,
  onSwitchAccount,
  onAddAccount,
  onOpenAdminPanel,
  onOpenNotifications,
  onOpenSaved,
  onOpenSupport,
  onLogout,
  onClose,
}: {
  currentUser: RaxifyUser;
  token: string;
  accounts: Array<{ token: string; user: RaxifyUser }>;
  theme: 'light' | 'dark';
  initialSection?: SettingsSection;
  onToggleTheme: () => void;
  onUserUpdated: (user: RaxifyUser) => void;
  onSwitchAccount: (uid: string) => void;
  onAddAccount: (token: string, user: RaxifyUser) => void;
  onOpenAdminPanel: (initialTab?: 'users' | 'svrsmm' | 'verifications') => void;
  onOpenNotifications: () => void;
  onOpenSaved?: () => void;
  onOpenSupport: () => void;
  onLogout: () => void;
  onClose: () => void;
}) {
  const [section, setSection] = useState<SettingsSection>(initialSection);
  const [settingsSearch, setSettingsSearch] = useState('');
  const [isPrivateProfile, setIsPrivateProfile] = useState(false);

  // Edit profile state
  const [displayName, setDisplayName] = useState(currentUser.displayName);
  const [username, setUsername] = useState(currentUser.username);
  const [bio, setBio] = useState(currentUser.bio);
  const [website, setWebsite] = useState(currentUser.website);
  const [avatarUrl, setAvatarUrl] = useState(currentUser.avatarUrl);

  // Create another ID state
  const [newHandle, setNewHandle] = useState('');
  const [newName, setNewName] = useState('');
  const [newPass, setNewPass] = useState('');

  // Reset password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [nextPassword, setNextPassword] = useState('');
  const [gestureOk, setGestureOk] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Blue Tick Verification application state
  const [verificationReq, setVerificationReq] = useState<VerificationRequest | null>(null);
  const [verLoading, setVerLoading] = useState(false);
  const [verFullName, setVerFullName] = useState(currentUser.displayName || '');
  const [verCategory, setVerCategory] = useState('Creator / Influencer');
  const [verCountry, setVerCountry] = useState('India');
  const [verReason, setVerReason] = useState('');
  const [verLinks, setVerLinks] = useState(currentUser.website || '');

  const isAmanAdmin = currentUser.role === 'admin' && currentUser.username.toLowerCase() === 'aman';

  useEffect(() => {
    if (section !== 'verification') return;
    setVerLoading(true);
    fetch('/api/verification/my-status', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.request) setVerificationReq(d.request);
      })
      .catch(() => {})
      .finally(() => setVerLoading(false));
  }, [section, token]);

  const handleApplyVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const resp = await fetch('/api/verification/apply', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fullName: verFullName,
          category: verCategory,
          country: verCountry,
          reason: verReason,
          links: verLinks,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not submit application.');
      setVerificationReq(data.request);
      setSuccess('Verification request submitted! @aman admin will review it soon.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const resp = await fetch('/api/profiles/me', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ displayName, username, bio, website, avatarUrl }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not update profile.');
      onUserUpdated(data.user);
      setSuccess('Profile saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image.'));
        reader.readAsDataURL(file);
      });
      const resp = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ dataUrl }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Upload failed.');
      setAvatarUrl(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Avatar upload failed.');
    }
  };

  const handleCreateExtraId = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const resp = await fetch('/api/accounts/create-subprofile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          username: newHandle.trim(),
          displayName: newName.trim() || newHandle.trim(),
          password: newPass,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not create ID.');
      onAddAccount(data.token, data.user);
      setNewHandle('');
      setNewName('');
      setNewPass('');
      setSuccess(`Created and switched to @${data.user.username}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create ID.');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const resp = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          username: currentUser.username,
          currentPassword,
          newPassword: nextPassword,
          gestureVerified: gestureOk,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Password update failed.');
      setCurrentPassword('');
      setNextPassword('');
      setGestureOk(false);
      setSuccess(data.message || 'Password updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed.');
    } finally {
      setSaving(false);
    }
  };

  const matchesSearch = (label: string) =>
    !settingsSearch.trim() || label.toLowerCase().includes(settingsSearch.trim().toLowerCase());

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true">
      <div className="w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-lg sm:rounded-2xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 overflow-hidden shadow-2xl flex flex-col">
        {/* Instagram-Style Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-neutral-200 dark:border-neutral-800 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (section !== 'menu') {
                setSection('menu');
                setError('');
                setSuccess('');
              } else {
                onClose();
              }
            }}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-900 text-neutral-950 dark:text-white"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h3 className="text-base font-bold text-neutral-950 dark:text-white">
            {section === 'menu' && 'Settings and activity'}
            {section === 'edit_profile' && 'Edit profile'}
            {section === 'accounts' && 'Accounts Center'}
            {section === 'password' && 'Password & Security'}
            {section === 'privacy' && 'Profile privacy'}
            {section === 'verification' && 'Request Verification'}
            {section === 'about' && 'Profile status & About'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-900 text-neutral-600 dark:text-neutral-300"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {section === 'menu' && (
            <div className="divide-y-4 divide-neutral-100 dark:divide-neutral-900">
              {/* Search Bar */}
              <div className="p-4 pb-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={settingsSearch}
                    onChange={(e) => setSettingsSearch(e.target.value)}
                    placeholder="Search"
                    className="w-full rounded-xl bg-neutral-100 dark:bg-neutral-900 pl-10 pr-4 py-2 text-sm text-neutral-950 dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              {/* EXCLUSIVE TO @aman ADMIN ID ONLY */}
              {isAmanAdmin && (matchesSearch('admin') || matchesSearch('svrsmmpanel') || matchesSearch('followers')) && (
                <div className="p-4 space-y-1">
                  <p className="text-xs font-semibold text-sky-600 dark:text-sky-400 pb-1">Administration (@aman only)</p>
                  {matchesSearch('admin control center') && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAdminPanel('users');
                      }}
                      className="w-full flex items-center justify-between py-2.5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/60 rounded-xl px-1"
                    >
                      <div className="flex items-center gap-3">
                        <Shield className="w-5 h-5 text-sky-500 shrink-0" />
                        <div>
                          <p className="text-sm font-semibold text-neutral-950 dark:text-white">Admin Control Center</p>
                          <p className="text-xs text-neutral-500">Users, reports, ban/unban/suspend/disable & support</p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-neutral-400" />
                    </button>
                  )}
                  {matchesSearch('svrsmmpanel') && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAdminPanel('svrsmm');
                      }}
                      className="w-full flex items-center justify-between py-2.5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/60 rounded-xl px-1"
                    >
                      <div className="flex items-center gap-3">
                        <TrendingUp className="w-5 h-5 text-emerald-500 shrink-0" />
                        <div>
                          <p className="text-sm font-semibold text-neutral-950 dark:text-white">SVR SMM Panel (svrsmmpanel)</p>
                          <p className="text-xs text-neutral-500">Send followers & real Blue Tick via Profile URL</p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-neutral-400" />
                    </button>
                  )}
                  {matchesSearch('verification blue tick requests') && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAdminPanel('verifications');
                      }}
                      className="w-full flex items-center justify-between py-2.5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/60 rounded-xl px-1"
                    >
                      <div className="flex items-center gap-3">
                        <BadgeCheck className="w-5 h-5 text-[#0095F6] shrink-0" />
                        <div>
                          <p className="text-sm font-semibold text-neutral-950 dark:text-white">Blue Tick Verification Requests</p>
                          <p className="text-xs text-neutral-500">Approve or reject user verification applications</p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-neutral-400" />
                    </button>
                  )}
                </div>
              )}

              {/* Your account */}
              {matchesSearch('account edit profile password') && (
                <div className="p-4 space-y-1">
                  <p className="text-xs font-semibold text-neutral-500 pb-1">Your account</p>
                  <button
                    type="button"
                    onClick={() => setSection('accounts')}
                    className="w-full flex items-center justify-between py-2.5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/60 rounded-xl px-1"
                  >
                    <div className="flex items-center gap-3">
                      <Users className="w-5 h-5 text-neutral-800 dark:text-neutral-200 shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-neutral-950 dark:text-white">Accounts Center</p>
                        <p className="text-xs text-neutral-500">Password, security, cross-profile switching & multiple IDs</p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('edit_profile')}
                    className="w-full flex items-center justify-between py-2.5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/60 rounded-xl px-1"
                  >
                    <div className="flex items-center gap-3">
                      <UserCog className="w-5 h-5 text-neutral-800 dark:text-neutral-200 shrink-0" />
                      <span className="text-sm text-neutral-950 dark:text-white">Edit profile</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('password')}
                    className="w-full flex items-center justify-between py-2.5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/60 rounded-xl px-1"
                  >
                    <div className="flex items-center gap-3">
                      <KeyRound className="w-5 h-5 text-neutral-800 dark:text-neutral-200 shrink-0" />
                      <span className="text-sm text-neutral-950 dark:text-white">Password & reset</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-400" />
                  </button>
                </div>
              )}

              {/* How you use Raxifygram */}
              {matchesSearch('saved notifications appearance dark light') && (
                <div className="p-4 space-y-1">
                  <p className="text-xs font-semibold text-neutral-500 pb-1">How you use Raxifygram</p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenNotifications();
                    }}
                    className="w-full flex items-center justify-between py-2.5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/60 rounded-xl px-1"
                  >
                    <div className="flex items-center gap-3">
                      <Bell className="w-5 h-5 text-neutral-800 dark:text-neutral-200" />
                      <span className="text-sm text-neutral-950 dark:text-white">Notifications</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSaved?.();
                    }}
                    className="w-full flex items-center justify-between py-2.5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/60 rounded-xl px-1"
                  >
                    <div className="flex items-center gap-3">
                      <Bookmark className="w-5 h-5 text-neutral-800 dark:text-neutral-200" />
                      <span className="text-sm text-neutral-950 dark:text-white">Saved</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-400" />
                  </button>
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    className="w-full flex items-center justify-between py-2.5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/60 rounded-xl px-1"
                  >
                    <div className="flex items-center gap-3">
                      {theme === 'dark' ? (
                        <Sun className="w-5 h-5 text-neutral-800 dark:text-neutral-200" />
                      ) : (
                        <Moon className="w-5 h-5 text-neutral-800 dark:text-neutral-200" />
                      )}
                      <span className="text-sm text-neutral-950 dark:text-white">Appearance ({theme === 'dark' ? 'Dark' : 'Light'})</span>
                    </div>
                    <span className="text-xs font-semibold text-sky-500">Switch</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('about')}
                    className="w-full flex items-center justify-between py-2.5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/60 rounded-xl px-1"
                  >
                    <div className="flex items-center gap-3">
                      <Clock className="w-5 h-5 text-neutral-800 dark:text-neutral-200" />
                      <span className="text-sm text-neutral-950 dark:text-white">Time management</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-400" />
                  </button>
                </div>
              )}

              {/* Subscriptions / Verified */}
              {matchesSearch('verified blue tick subscriptions apply') && (
                <div className="p-4 space-y-1">
                  <p className="text-xs font-semibold text-neutral-500 pb-1">Subscriptions & Verification</p>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setSuccess('');
                      setSection('verification');
                    }}
                    className="w-full flex items-center justify-between py-2.5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/60 rounded-xl px-1"
                  >
                    <div className="flex items-center gap-3">
                      <BadgeCheck className="w-5 h-5 text-[#0095F6] shrink-0" />
                      <div>
                        <span className="text-sm font-medium text-neutral-950 dark:text-white block">Raxifygram Verified</span>
                        <span className="text-xs text-neutral-500">
                          {currentUser.isVerified ? 'Blue Tick is active on your profile' : 'Apply for Blue Tick verification'}
                        </span>
                      </div>
                    </div>
                    <span className="text-xs text-neutral-500 flex items-center gap-1">
                      {currentUser.isVerified ? (
                        <>
                          <BlueTick size={14} />
                          <span className="text-[#0095F6] font-semibold">Verified</span>
                        </>
                      ) : (
                        <>
                          <span className="text-[#0095F6] font-semibold">Apply</span>
                          <ChevronRight className="w-4 h-4 text-neutral-400" />
                        </>
                      )}
                    </span>
                  </button>
                </div>
              )}

              {/* Who can see your content & How others interact */}
              {matchesSearch('privacy comments sharing tags') && (
                <div className="p-4 space-y-1">
                  <p className="text-xs font-semibold text-neutral-500 pb-1">Who can see your content</p>
                  <button
                    type="button"
                    onClick={() => setSection('privacy')}
                    className="w-full flex items-center justify-between py-2.5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/60 rounded-xl px-1"
                  >
                    <div className="flex items-center gap-3">
                      <Lock className="w-5 h-5 text-neutral-800 dark:text-neutral-200" />
                      <span className="text-sm text-neutral-950 dark:text-white">Profile privacy</span>
                    </div>
                    <span className="text-xs text-neutral-500 flex items-center gap-1">
                      <span>{isPrivateProfile ? 'Private' : 'Public'}</span>
                      <ChevronRight className="w-4 h-4 text-neutral-400" />
                    </span>
                  </button>
                  <div className="pt-2 space-y-1">
                    <p className="text-xs font-semibold text-neutral-500 pb-1">How others can interact with you</p>
                    <div className="flex items-center justify-between py-2 px-1 text-sm text-neutral-800 dark:text-neutral-200">
                      <span className="flex items-center gap-3"><MessageSquare className="w-5 h-5" /> Comments</span>
                      <span className="text-xs text-neutral-500">Everyone</span>
                    </div>
                    <div className="flex items-center justify-between py-2 px-1 text-sm text-neutral-800 dark:text-neutral-200">
                      <span className="flex items-center gap-3"><AtSign className="w-5 h-5" /> Tags and mentions</span>
                      <span className="text-xs text-neutral-500">Everyone</span>
                    </div>
                    <div className="flex items-center justify-between py-2 px-1 text-sm text-neutral-800 dark:text-neutral-200">
                      <span className="flex items-center gap-3"><Share2 className="w-5 h-5" /> Sharing</span>
                      <span className="text-xs text-neutral-500">Allowed</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('accounts')}
                      className="w-full flex items-center justify-between py-2 px-1 text-sm text-neutral-800 dark:text-neutral-200"
                    >
                      <span className="flex items-center gap-3"><UserPlus className="w-5 h-5" /> Follow and invite friends</span>
                      <ChevronRight className="w-4 h-4 text-neutral-400" />
                    </button>
                  </div>
                </div>
              )}

              {/* More info and support */}
              {matchesSearch('help support recovery status about') && (
                <div className="p-4 space-y-1">
                  <p className="text-xs font-semibold text-neutral-500 pb-1">More info and support</p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSupport();
                    }}
                    className="w-full flex items-center justify-between py-2.5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/60 rounded-xl px-1"
                  >
                    <div className="flex items-center gap-3">
                      <HelpCircle className="w-5 h-5 text-neutral-800 dark:text-neutral-200" />
                      <span className="text-sm text-neutral-950 dark:text-white">Help (Connect with Support Agent)</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('about')}
                    className="w-full flex items-center justify-between py-2.5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/60 rounded-xl px-1"
                  >
                    <div className="flex items-center gap-3">
                      <ShieldCheck className="w-5 h-5 text-neutral-800 dark:text-neutral-200" />
                      <span className="text-sm text-neutral-950 dark:text-white">Profile status</span>
                    </div>
                    <span className="text-xs text-emerald-600 font-medium capitalize">{currentUser.status}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('about')}
                    className="w-full flex items-center justify-between py-2.5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/60 rounded-xl px-1"
                  >
                    <div className="flex items-center gap-3">
                      <Info className="w-5 h-5 text-neutral-800 dark:text-neutral-200" />
                      <span className="text-sm text-neutral-950 dark:text-white">About</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-400" />
                  </button>
                </div>
              )}

              {/* Login section (exact Instagram Add profile & Log out) */}
              <div className="p-4 space-y-2">
                <p className="text-xs font-semibold text-neutral-500 pb-1">Login</p>
                <button
                  type="button"
                  onClick={() => setSection('accounts')}
                  className="w-full py-2 text-left text-sm font-medium text-sky-600 dark:text-sky-400 hover:underline"
                >
                  Add profile
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="w-full py-2 text-left text-sm font-medium text-rose-600 dark:text-rose-400 hover:underline"
                >
                  Log out @{currentUser.username}
                </button>
              </div>
            </div>
          )}

          {section === 'edit_profile' && (
            <form onSubmit={handleSaveProfile} className="p-4 space-y-3">
              <div className="flex items-center gap-4">
                <Avatar src={avatarUrl} username={username} size="lg" />
                <label className="px-3 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-xs font-semibold text-sky-600 dark:text-sky-400 cursor-pointer hover:bg-neutral-200 dark:hover:bg-neutral-700">
                  Change photo
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleAvatarUpload} />
                </label>
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Display Name</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm text-neutral-950 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Username</label>
                <input
                  type="text"
                  required
                  value={username}
                  disabled={isAmanAdmin}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm text-neutral-950 dark:text-white disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Bio</label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  maxLength={160}
                  className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm text-neutral-950 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Website</label>
                <input
                  type="text"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  maxLength={120}
                  className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm text-neutral-950 dark:text-white"
                />
              </div>
              {error && <p className="text-xs text-rose-600">{error}</p>}
              {success && <p className="text-xs text-emerald-600">{success}</p>}
              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-semibold"
              >
                {saving ? 'Saving…' : 'Save Profile'}
              </button>
            </form>
          )}

          {section === 'accounts' && (
            <div className="p-4 space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">Switch Active Profile</p>
                {accounts.map((acc) => {
                  const active = acc.user.uid === currentUser.uid;
                  return (
                    <button
                      key={acc.user.uid}
                      type="button"
                      onClick={() => onSwitchAccount(acc.user.uid)}
                      className={`w-full flex items-center justify-between p-3 rounded-xl border transition-colors ${
                        active
                          ? 'border-sky-500 bg-sky-500/5'
                          : 'border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-900'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Avatar src={acc.user.avatarUrl} username={acc.user.username} size="sm" />
                        <div className="text-left">
                          <div className="flex items-center gap-1">
                            <span className="text-sm font-semibold text-neutral-950 dark:text-white">{acc.user.username}</span>
                            {acc.user.isVerified && <BlueTick size={14} />}
                          </div>
                          <p className="text-xs text-neutral-500">{acc.user.displayName}</p>
                        </div>
                      </div>
                      {active && <Check className="w-4 h-4 text-sky-500" />}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleCreateExtraId} className="space-y-3 pt-4 border-t border-neutral-200 dark:border-neutral-800">
                <div className="flex items-center gap-2">
                  <Plus className="w-4 h-4 text-sky-500" />
                  <p className="text-sm font-semibold text-neutral-950 dark:text-white">Create Another Profile ID</p>
                </div>
                <input
                  type="text"
                  required
                  value={newHandle}
                  onChange={(e) => setNewHandle(e.target.value)}
                  placeholder="New username (all letters allowed)"
                  className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm text-neutral-950 dark:text-white"
                />
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Display name"
                  className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm text-neutral-950 dark:text-white"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder="Password (6+ chars)"
                  className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm text-neutral-950 dark:text-white"
                />
                {error && <p className="text-xs text-rose-600">{error}</p>}
                {success && <p className="text-xs text-emerald-600">{success}</p>}
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-semibold"
                >
                  {saving ? 'Creating…' : 'Create & Switch to New ID'}
                </button>
              </form>
            </div>
          )}

          {section === 'password' && (
            <form onSubmit={handleChangePassword} className="p-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                  Current Password (leave blank if Google-only)
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm text-neutral-950 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">New Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={nextPassword}
                  onChange={(e) => setNextPassword(e.target.value)}
                  className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm text-neutral-950 dark:text-white"
                />
              </div>
              <GestureVerifier verified={gestureOk} onVerify={() => setGestureOk(true)} />
              {error && <p className="text-xs text-rose-600">{error}</p>}
              {success && <p className="text-xs text-emerald-600">{success}</p>}
              <button
                type="submit"
                disabled={saving || !gestureOk}
                className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:opacity-50 text-white text-sm font-semibold"
              >
                {saving ? 'Updating…' : 'Update Password'}
              </button>
            </form>
          )}

          {section === 'privacy' && (
            <div className="p-4 space-y-4">
              <div className="flex items-center justify-between p-3 rounded-xl border border-neutral-200 dark:border-neutral-800">
                <div>
                  <p className="text-sm font-semibold text-neutral-950 dark:text-white">Private account</p>
                  <p className="text-xs text-neutral-500">Only approved followers can see your posts and stories.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPrivateProfile((p) => !p)}
                  className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                    isPrivateProfile ? 'bg-sky-500' : 'bg-neutral-300 dark:bg-neutral-700'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      isPrivateProfile ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          )}

          {section === 'verification' && (
            <div className="p-4 space-y-4">
              <div className="p-4 rounded-2xl bg-sky-500/5 border border-sky-500/20 flex items-center gap-3">
                <BlueTick size={28} />
                <div>
                  <p className="text-sm font-bold text-neutral-950 dark:text-white">
                    @{currentUser.username} Verification
                  </p>
                  <p className="text-xs text-neutral-500">
                    The verified Blue Tick confirms an authentic creator, brand, or public figure.
                  </p>
                </div>
              </div>

              {verLoading ? (
                <p className="text-xs text-neutral-500 text-center py-6">Checking verification status…</p>
              ) : currentUser.isVerified ? (
                <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 space-y-1">
                  <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                    <BlueTick size={16} />
                    <span>Your account is Verified!</span>
                  </p>
                  <p className="text-xs text-neutral-600 dark:text-neutral-300">
                    Your Blue Tick badge is live on your profile, posts, Reels, comments, and search results.
                  </p>
                </div>
              ) : verificationReq?.status === 'pending' ? (
                <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 space-y-2">
                  <p className="text-sm font-bold text-amber-700 dark:text-amber-300">Application Under Review</p>
                  <p className="text-xs text-neutral-700 dark:text-neutral-300">
                    Submitted for <span className="font-semibold">{verificationReq.fullName}</span> ({verificationReq.category}).
                  </p>
                  <p className="text-xs text-neutral-500">
                    Admin @aman will approve or reject your Blue Tick request and send you a notification.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleApplyVerification} className="space-y-3">
                  {verificationReq?.status === 'rejected' && (
                    <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 space-y-1">
                      <p className="text-xs font-bold text-rose-600 dark:text-rose-400">Previous Request Rejected</p>
                      {verificationReq.adminNote && (
                        <p className="text-xs text-neutral-700 dark:text-neutral-300">Reason: {verificationReq.adminNote}</p>
                      )}
                      <p className="text-[11px] text-neutral-500">You can update your details below and apply again.</p>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={verFullName}
                      onChange={(e) => setVerFullName(e.target.value)}
                      placeholder="Your real or brand name"
                      className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm text-neutral-950 dark:text-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Category</label>
                      <select
                        value={verCategory}
                        onChange={(e) => setVerCategory(e.target.value)}
                        className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm text-neutral-950 dark:text-white"
                      >
                        <option value="Creator / Influencer">Creator / Influencer</option>
                        <option value="Public Figure">Public Figure</option>
                        <option value="Brand / Business">Brand / Business</option>
                        <option value="Musician / Artist">Musician / Artist</option>
                        <option value="Media / News">Media / News</option>
                        <option value="Developer / Tech">Developer / Tech</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Country / Region</label>
                      <input
                        type="text"
                        required
                        value={verCountry}
                        onChange={(e) => setVerCountry(e.target.value)}
                        placeholder="India"
                        className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm text-neutral-950 dark:text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                      Why should your account be verified?
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={verReason}
                      onChange={(e) => setVerReason(e.target.value)}
                      maxLength={400}
                      placeholder="Describe your notability, content, or official presence…"
                      className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm text-neutral-950 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                      Reference Links (optional)
                    </label>
                    <input
                      type="text"
                      value={verLinks}
                      onChange={(e) => setVerLinks(e.target.value)}
                      maxLength={300}
                      placeholder="YouTube, Website, or social links"
                      className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm text-neutral-950 dark:text-white"
                    />
                  </div>

                  {error && <p className="text-xs text-rose-600">{error}</p>}
                  {success && <p className="text-xs text-emerald-600">{success}</p>}

                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-2.5 rounded-xl bg-[#0095F6] hover:bg-[#0084DB] disabled:opacity-50 text-white text-sm font-semibold"
                  >
                    {saving ? 'Submitting…' : 'Submit Verification Request'}
                  </button>
                </form>
              )}
            </div>
          )}

          {section === 'about' && (
            <div className="p-4 space-y-4">
              <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-2">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-emerald-500" />
                  <p className="text-sm font-semibold text-neutral-950 dark:text-white">Account Status: {currentUser.status}</p>
                </div>
                <p className="text-xs text-neutral-500">
                  Your account is in good standing and meets Raxifygram community guidelines.
                </p>
              </div>
              <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-1">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-sky-500" />
                  <p className="text-sm font-semibold text-neutral-950 dark:text-white">Raxifygram Platform</p>
                </div>
                <p className="text-xs text-neutral-500">Social photo, Reels & music sharing platform.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSupport();
                }}
                className="w-full py-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs font-semibold text-neutral-950 dark:text-white flex items-center justify-center gap-2"
              >
                <Headphones className="w-4 h-4" />
                <span>Connect with Support Agent</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
