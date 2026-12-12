import React, { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { RaxifyUser } from '../types/raxify';
import { Avatar, BlueTick } from './BlueTick';

interface ConnectionUser extends RaxifyUser {
  isFollowedByMe: boolean;
}

export function ConnectionsModal({
  username,
  initialTab,
  currentUser,
  token,
  onClose,
  onOpenProfile,
  onFollowChanged,
}: {
  username: string;
  initialTab: 'followers' | 'following';
  currentUser: RaxifyUser;
  token: string;
  onClose: () => void;
  onOpenProfile: (username: string) => void;
  onFollowChanged: () => void;
}) {
  const [tab, setTab] = useState<'followers' | 'following'>(initialTab);
  const [users, setUsers] = useState<ConnectionUser[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const loadList = async (activeTab: 'followers' | 'following') => {
    setLoading(true);
    try {
      const resp = await fetch(`/api/profiles/${encodeURIComponent(username)}/connections?type=${activeTab}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await resp.json();
      if (resp.ok) {
        setUsers(data.users || []);
        setTotalCount(data.totalCount || 0);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadList(tab);
  }, [tab, username]);

  const handleToggleFollow = async (targetUsername: string) => {
    const resp = await fetch(`/api/profiles/${encodeURIComponent(targetUsername)}/follow`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await resp.json();
    if (resp.ok) {
      setUsers((prev) =>
        prev.map((u) => (u.username === targetUsername ? { ...u, isFollowedByMe: data.following } : u))
      );
      onFollowChanged();
    }
  };

  const filtered = users.filter(
    (u) =>
      !filter.trim() ||
      u.username.toLowerCase().includes(filter.trim().toLowerCase()) ||
      u.displayName.toLowerCase().includes(filter.trim().toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 overflow-hidden shadow-2xl flex flex-col max-h-[82vh]">
        <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-200 dark:border-neutral-800">
          <div className="w-8" />
          <h3 className="text-sm font-bold text-neutral-950 dark:text-white flex items-center gap-1">
            <span>@{username}</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 border-b border-neutral-200 dark:border-neutral-800">
          <button
            type="button"
            onClick={() => setTab('followers')}
            className={`py-3 text-xs font-semibold border-b-2 transition-colors ${
              tab === 'followers'
                ? 'border-neutral-950 dark:border-white text-neutral-950 dark:text-white'
                : 'border-transparent text-neutral-500'
            }`}
          >
            Followers
          </button>
          <button
            type="button"
            onClick={() => setTab('following')}
            className={`py-3 text-xs font-semibold border-b-2 transition-colors ${
              tab === 'following'
                ? 'border-neutral-950 dark:border-white text-neutral-950 dark:text-white'
                : 'border-transparent text-neutral-500'
            }`}
          >
            Following
          </button>
        </div>

        <div className="p-3 border-b border-neutral-100 dark:border-neutral-800">
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Search"
              className="w-full rounded-xl bg-neutral-100 dark:bg-neutral-800 pl-9 pr-3 py-2 text-xs text-neutral-950 dark:text-white focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800/60">
          {loading ? (
            <p className="p-6 text-center text-xs text-neutral-500">Loading {tab}…</p>
          ) : filtered.length === 0 ? (
            <div className="p-6 text-center space-y-1">
              <p className="text-sm font-semibold text-neutral-950 dark:text-white">
                {totalCount > 0 ? `${totalCount.toLocaleString()} ${tab}` : `No ${tab} listed yet`}
              </p>
              {totalCount > users.length && (
                <p className="text-xs text-neutral-500">
                  Showing verified/registered Raxifygram accounts ({users.length} active profiles).
                </p>
              )}
            </div>
          ) : (
            filtered.map((u) => (
              <div key={u.uid} className="px-4 py-3 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenProfile(u.username);
                  }}
                  className="flex items-center gap-3 min-w-0 text-left"
                >
                  <Avatar src={u.avatarUrl} username={u.username} size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="text-sm font-semibold text-neutral-950 dark:text-white truncate">{u.username}</span>
                      {u.isVerified && <BlueTick size={14} />}
                    </div>
                    <p className="text-xs text-neutral-500 truncate">{u.displayName}</p>
                  </div>
                </button>
                {u.uid !== currentUser.uid && (
                  <button
                    type="button"
                    onClick={() => handleToggleFollow(u.username)}
                    className={`px-4 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                      u.isFollowedByMe
                        ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-950 dark:text-white'
                        : 'bg-sky-500 hover:bg-sky-600 text-white'
                    }`}
                  >
                    {u.isFollowedByMe ? 'Following' : 'Follow'}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
