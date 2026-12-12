import React, { useEffect, useState } from 'react';
import { BadgeCheck, Bell, Heart, MessageCircle, UserPlus, Users } from 'lucide-react';
import { RaxifyNotification } from '../types/raxify';
import { Avatar, BlueTick } from './BlueTick';

export function NotificationsView({
  token,
  onOpenProfile,
  onNotificationsRead,
}: {
  token: string;
  onOpenProfile: (username: string) => void;
  onNotificationsRead: () => void;
}) {
  const [notifications, setNotifications] = useState<RaxifyNotification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const resp = await fetch('/api/notifications', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await resp.json();
        if (mounted && resp.ok) {
          setNotifications(data.notifications || []);
          if ((data.unreadCount || 0) > 0) {
            await fetch('/api/notifications/read', {
              method: 'POST',
              headers: { Authorization: `Bearer ${token}` },
            });
            onNotificationsRead();
          }
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, [token]);

  const getIcon = (type: RaxifyNotification['type']) => {
    switch (type) {
      case 'follow':
      case 'following_action':
        return <UserPlus className="w-4 h-4 text-sky-500" />;
      case 'like':
        return <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />;
      case 'comment':
        return <MessageCircle className="w-4 h-4 text-sky-500" />;
      case 'smm_followers':
        return <Users className="w-4 h-4 text-emerald-500" />;
      case 'verified':
        return <BadgeCheck className="w-4 h-4 text-sky-500" />;
      default:
        return <Bell className="w-4 h-4 text-neutral-400" />;
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-neutral-950 dark:text-white">Notifications</h2>
        <span className="text-xs text-neutral-500 tabular-nums">{notifications.length} updates</span>
      </div>

      {loading ? (
        <p className="text-sm text-neutral-500 py-8 text-center">Loading activity…</p>
      ) : notifications.length === 0 ? (
        <div className="py-16 text-center space-y-2 border border-neutral-200 dark:border-neutral-800 rounded-2xl">
          <Bell className="w-8 h-8 text-neutral-400 mx-auto" />
          <p className="text-sm font-semibold text-neutral-950 dark:text-white">Activity On Your Posts & Follows</p>
          <p className="text-xs text-neutral-500">When you follow someone or receive followers, likes, or Blue Tick verification, it shows here.</p>
        </div>
      ) : (
        <div className="divide-y divide-neutral-100 dark:divide-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl overflow-hidden bg-white dark:bg-neutral-950">
          {notifications.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => onOpenProfile(n.actorUsername)}
              className={`w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/60 transition-colors ${
                !n.read ? 'bg-sky-500/5' : ''
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Avatar src={n.actorAvatar} username={n.actorUsername} size="md" />
                <div className="min-w-0">
                  <p className="text-sm text-neutral-900 dark:text-neutral-100 leading-snug">
                    <span className="font-semibold inline-flex items-center gap-1 mr-1.5">
                      <span>{n.actorUsername}</span>
                      {n.actorVerified && <BlueTick size={13} />}
                    </span>
                    <span className="text-neutral-700 dark:text-neutral-300">{n.text}</span>
                  </p>
                  <p className="text-[11px] text-neutral-400 mt-0.5">
                    {new Date(n.createdAt).toLocaleString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
              </div>
              <div className="shrink-0 flex items-center gap-2">
                {n.postMedia ? (
                  <img
                    src={n.postMedia}
                    alt="Post preview"
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-lg object-cover border border-neutral-200 dark:border-neutral-800"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-900 flex items-center justify-center">
                    {getIcon(n.type)}
                  </div>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
