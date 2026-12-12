import React, { useEffect, useState } from 'react';
import {
  BadgeCheck,
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flag,
  Headphones,
  Link2,
  PauseCircle,
  Search,
  Send,
  Shield,
  ShieldOff,
  Trash2,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { RaxifyReport, RaxifyUser, SupportTicket, SvrSmmOrder, VerificationRequest } from '../types/raxify';
import { Avatar, BlueTick, formatInstagramCount } from './BlueTick';

interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  verifiedUsers: number;
  restrictedUsers: number;
  totalPosts: number;
  openReports: number;
  openTickets: number;
  pendingVerifications?: number;
}

interface AuditLog {
  id: string;
  actor: string;
  action: string;
  target: string;
  reason: string;
  createdAt: string;
}

export function AdminPanel({
  token,
  initialTab = 'users',
  onClose,
  onRefreshFeed,
}: {
  token: string;
  initialTab?: 'overview' | 'users' | 'svrsmm' | 'verifications' | 'reports' | 'support';
  onClose: () => void;
  onRefreshFeed: () => void;
}) {
  const [tab, setTab] = useState<'overview' | 'users' | 'svrsmm' | 'verifications' | 'reports' | 'support'>(initialTab);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  // Users directory state (supports 50,000+ users via server pagination)
  const [users, setUsers] = useState<RaxifyUser[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalUsersCount, setTotalUsersCount] = useState(0);

  // SVR SMM Panel state
  const [smmUrl, setSmmUrl] = useState('');
  const [smmTarget, setSmmTarget] = useState<RaxifyUser | null>(null);
  const [smmQuantity, setSmmQuantity] = useState('1000');
  const [smmOrders, setSmmOrders] = useState<SvrSmmOrder[]>([]);
  const [smmError, setSmmError] = useState('');

  // Reports & Verification Requests state
  const [reports, setReports] = useState<RaxifyReport[]>([]);
  const [verifications, setVerifications] = useState<VerificationRequest[]>([]);
  const [decisionNote, setDecisionNote] = useState('');

  // Support tickets state
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [agentReply, setAgentReply] = useState('');

  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState('');

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  const loadOverview = async () => {
    const resp = await fetch('/api/admin/overview', { headers });
    const data = await resp.json();
    if (resp.ok) {
      setStats(data.stats);
      setAuditLogs(data.auditLogs || []);
    }
  };

  const loadUsers = async () => {
    const resp = await fetch(
      `/api/admin/users?search=${encodeURIComponent(search)}&status=${encodeURIComponent(statusFilter)}&page=${page}&limit=25`,
      { headers }
    );
    const data = await resp.json();
    if (resp.ok) {
      setUsers(data.items || []);
      setTotalPages(data.totalPages || 1);
      setTotalUsersCount(data.total || 0);
    }
  };

  const loadReports = async () => {
    const resp = await fetch('/api/admin/reports', { headers });
    const data = await resp.json();
    if (resp.ok) setReports(data.reports || []);
  };

  const loadTickets = async () => {
    const resp = await fetch('/api/support/tickets', { headers });
    const data = await resp.json();
    if (resp.ok) {
      setTickets(data.tickets || []);
      if (selectedTicket) {
        const updated = (data.tickets || []).find((t: SupportTicket) => t.id === selectedTicket.id);
        if (updated) setSelectedTicket(updated);
      }
    }
  };

  const loadSmmOrders = async () => {
    const resp = await fetch('/api/admin/svrsmm/orders', { headers });
    const data = await resp.json();
    if (resp.ok) setSmmOrders(data.orders || []);
  };

  const loadVerifications = async () => {
    const resp = await fetch('/api/admin/verifications', { headers });
    const data = await resp.json();
    if (resp.ok) setVerifications(data.requests || []);
  };

  useEffect(() => {
    loadOverview();
    loadReports();
    loadTickets();
    loadSmmOrders();
    loadVerifications();
  }, []);

  useEffect(() => {
    loadUsers();
  }, [search, statusFilter, page]);

  const handleSmmLookup = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSmmError('');
    if (!smmUrl.trim()) return;
    const resp = await fetch('/api/admin/svrsmm/lookup', {
      method: 'POST',
      headers,
      body: JSON.stringify({ profileUrl: smmUrl.trim() }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      setSmmTarget(null);
      setSmmError(data.error || 'Profile not found.');
      return;
    }
    setSmmTarget(data.user);
  };

  const handleSmmOrder = async (service: 'followers' | 'verify_bluetick' | 'remove_bluetick') => {
    if (!smmUrl.trim() && !smmTarget) return;
    setBusyId('smm_submit');
    setSmmError('');
    try {
      const resp = await fetch('/api/admin/svrsmm/order', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          profileUrl: smmUrl.trim() || smmTarget?.username,
          service,
          quantity: service === 'followers' ? Number(smmQuantity) : 1,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Order failed.');
      setSmmTarget(data.user);
      setBanner(
        service === 'followers'
          ? `SVR SMM Panel: Delivered +${Number(smmQuantity).toLocaleString()} followers to @${data.user.username}!`
          : service === 'verify_bluetick'
          ? `SVR SMM Panel: Granted real Blue Tick verification to @${data.user.username}!`
          : `SVR SMM Panel: Removed Blue Tick from @${data.user.username}.`
      );
      await Promise.all([loadSmmOrders(), loadUsers(), loadOverview()]);
      onRefreshFeed();
    } catch (err) {
      setSmmError(err instanceof Error ? err.message : 'Order failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleUserAction = async (
    uid: string,
    action: 'ban' | 'unban' | 'suspend' | 'disable' | 'activate' | 'verify' | 'unverify'
  ) => {
    setBusyId(uid);
    try {
      const resp = await fetch(`/api/admin/users/${uid}/decision`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ action, reason: decisionNote }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Action failed');
      setBanner(`Final decision "${action}" applied to @${data.user.username}.`);
      setDecisionNote('');
      await Promise.all([loadUsers(), loadOverview()]);
      onRefreshFeed();
    } catch (err) {
      setBanner(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReportDecision = async (
    reportId: string,
    decision: 'suspended' | 'banned' | 'disabled' | 'post_removed' | 'dismissed'
  ) => {
    setBusyId(reportId);
    try {
      const resp = await fetch(`/api/admin/reports/${reportId}/decision`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ decision, notes: decisionNote }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Decision failed');
      setBanner(`Report ${reportId} resolved with decision: ${decision}.`);
      setDecisionNote('');
      await Promise.all([loadReports(), loadUsers(), loadOverview()]);
      onRefreshFeed();
    } catch (err) {
      setBanner(err instanceof Error ? err.message : 'Failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleVerificationDecision = async (reqId: string, decision: 'approved' | 'rejected') => {
    setBusyId(reqId);
    try {
      const resp = await fetch(`/api/admin/verifications/${reqId}/decision`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ decision, adminNote: decisionNote }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to update verification request.');
      setBanner(
        decision === 'approved'
          ? `Approved Blue Tick verification for @${data.request.username}!`
          : `Rejected verification request for @${data.request.username}.`
      );
      setDecisionNote('');
      await Promise.all([loadVerifications(), loadUsers(), loadOverview()]);
      onRefreshFeed();
    } catch (err) {
      setBanner(err instanceof Error ? err.message : 'Failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSendAgentReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !agentReply.trim()) return;
    const resp = await fetch(`/api/support/tickets/${selectedTicket.id}/messages`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ text: agentReply.trim() }),
    });
    const data = await resp.json();
    if (resp.ok) {
      setAgentReply('');
      setSelectedTicket(data.ticket);
      loadTickets();
    }
  };

  const handleResolveSupport = async (ticketId: string, restoreAccount: boolean) => {
    setBusyId(ticketId);
    try {
      const resp = await fetch(`/api/admin/support/${ticketId}/resolve`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          restoreAccount,
          agentNote: restoreAccount
            ? 'Your appeal has been approved by Administration. Your account is now restored and active.'
            : 'Ticket marked as resolved by Administration.',
        }),
      });
      const data = await resp.json();
      if (resp.ok) {
        setSelectedTicket(data.ticket);
        setBanner(restoreAccount ? `Account @${data.ticket.username} unbanned and restored.` : 'Ticket resolved.');
        await Promise.all([loadTickets(), loadUsers(), loadOverview()]);
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-2 md:p-6" role="dialog" aria-modal="true">
      <div className="w-full max-w-6xl h-[92vh] rounded-2xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 flex flex-col overflow-hidden shadow-2xl">
        {/* Top Bar */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-neutral-950 dark:text-white">Raxifygram Admin Control Center</h2>
              <p className="text-xs text-neutral-500">Exclusive to @aman · SVR SMM Panel, user moderation, reports & recovery</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center text-neutral-600 dark:text-neutral-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 px-5 py-2.5 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/50 overflow-x-auto">
          {[
            { id: 'svrsmm', label: 'SVR SMM Panel', icon: TrendingUp },
            {
              id: 'verifications',
              label: `Verify Requests (${stats?.pendingVerifications ?? verifications.filter((v) => v.status === 'pending').length})`,
              icon: BadgeCheck,
            },
            { id: 'users', label: `Users (${stats?.totalUsers ?? totalUsersCount})`, icon: Users },
            { id: 'reports', label: `Reports (${stats?.openReports ?? reports.filter((r) => r.status === 'open').length})`, icon: Flag },
            { id: 'support', label: `Support & Recovery (${stats?.openTickets ?? tickets.filter((t) => t.status !== 'resolved').length})`, icon: Headphones },
            { id: 'overview', label: 'Overview & Audit Log', icon: Shield },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  tab === item.id
                    ? 'bg-white dark:bg-neutral-950 text-neutral-950 dark:text-white border border-neutral-200 dark:border-neutral-800 shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {banner && (
          <div className="px-5 py-2.5 bg-sky-500/10 border-b border-sky-500/20 flex items-center justify-between text-xs text-sky-800 dark:text-sky-200">
            <span>{banner}</span>
            <button type="button" onClick={() => setBanner('')} className="font-semibold hover:underline">
              Dismiss
            </button>
          </div>
        )}

        {/* Tab Viewport */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'svrsmm' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 space-y-4">
                <div className="p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/40 space-y-4">
                  <div className="flex items-center gap-2.5">
                    <TrendingUp className="w-5 h-5 text-emerald-500" />
                    <div>
                      <h3 className="text-sm font-bold text-neutral-950 dark:text-white">SVR SMM Panel (svrsmmpanel)</h3>
                      <p className="text-xs text-neutral-500">Deliver followers & real Blue Tick via Profile URL</p>
                    </div>
                  </div>

                  <form onSubmit={handleSmmLookup} className="space-y-2">
                    <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400">
                      Target Profile URL or @username
                    </label>
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Link2 className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={smmUrl}
                          onChange={(e) => setSmmUrl(e.target.value)}
                          placeholder="e.g. https://raxifygram.app/?u=aman or @maya.lens"
                          className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 pl-9 pr-3 py-2 text-xs text-neutral-950 dark:text-white"
                        />
                      </div>
                      <button
                        type="submit"
                        className="px-3.5 py-2 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-black text-xs font-semibold shrink-0"
                      >
                        Lookup
                      </button>
                    </div>
                  </form>

                  {smmError && <p className="text-xs text-rose-600 dark:text-rose-400">{smmError}</p>}

                  {smmTarget && (
                    <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar src={smmTarget.avatarUrl} username={smmTarget.username} size="md" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="text-sm font-bold text-neutral-950 dark:text-white truncate">@{smmTarget.username}</span>
                            {smmTarget.isVerified && <BlueTick size={15} />}
                          </div>
                          <p className="text-xs text-neutral-500 tabular-nums">
                            {smmTarget.followersCount.toLocaleString()} ({formatInstagramCount(smmTarget.followersCount)}) followers
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                    <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400">
                      Followers Quantity
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={5000000}
                      value={smmQuantity}
                      onChange={(e) => setSmmQuantity(e.target.value)}
                      className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-3 py-2 text-sm font-mono text-neutral-950 dark:text-white"
                    />
                    <div className="grid grid-cols-4 gap-1.5">
                      {[100, 1000, 10000, 50000].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setSmmQuantity(String(preset))}
                          className="py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 text-xs font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800 tabular-nums"
                        >
                          +{formatInstagramCount(preset)}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      disabled={busyId === 'smm_submit' || (!smmUrl.trim() && !smmTarget)}
                      onClick={() => handleSmmOrder('followers')}
                      className="w-full py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                    >
                      {busyId === 'smm_submit' ? 'Delivering…' : `Send +${Number(smmQuantity || 0).toLocaleString()} Followers`}
                    </button>
                  </div>

                  <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={busyId === 'smm_submit' || (!smmUrl.trim() && !smmTarget)}
                      onClick={() => handleSmmOrder('verify_bluetick')}
                      className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      <BadgeCheck className="w-4 h-4" />
                      <span>Give Blue Tick</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === 'smm_submit' || (!smmUrl.trim() && !smmTarget)}
                      onClick={() => handleSmmOrder('remove_bluetick')}
                      className="py-2.5 px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50 text-xs font-semibold"
                    >
                      Remove Blue Tick
                    </button>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 space-y-3">
                <h4 className="text-sm font-bold text-neutral-950 dark:text-white">SVR SMM Delivery History</h4>
                {smmOrders.length === 0 ? (
                  <div className="p-8 rounded-2xl border border-neutral-200 dark:border-neutral-800 text-center text-xs text-neutral-500">
                    Paste any user&apos;s Profile URL on the left to deliver followers or grant real Blue Tick verification.
                  </div>
                ) : (
                  <div className="border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-neutral-50 dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800 text-neutral-500">
                        <tr>
                          <th className="py-2.5 px-3 font-semibold">Order ID</th>
                          <th className="py-2.5 px-3 font-semibold">Target Profile</th>
                          <th className="py-2.5 px-3 font-semibold">Service</th>
                          <th className="py-2.5 px-3 font-semibold text-right">Quantity</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                        {smmOrders.map((o) => (
                          <tr key={o.id}>
                            <td className="py-2.5 px-3 font-mono text-[11px] text-neutral-500">{o.id}</td>
                            <td className="py-2.5 px-3 font-semibold text-neutral-950 dark:text-white">@{o.targetUsername}</td>
                            <td className="py-2.5 px-3 capitalize">{o.service.replace('_', ' ')}</td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                              {o.service === 'followers' ? `+${o.quantity.toLocaleString()}` : 'Applied'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'overview' && stats && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: 'Total Users (50k+ Capacity)', value: stats.totalUsers },
                  { label: 'Verified Blue Tick', value: stats.verifiedUsers },
                  { label: 'Restricted (Ban/Susp/Dis)', value: stats.restrictedUsers },
                  { label: 'Open Reports', value: stats.openReports },
                ].map((kpi) => (
                  <div key={kpi.label} className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/40">
                    <p className="text-xs text-neutral-500">{kpi.label}</p>
                    <p className="text-2xl font-bold text-neutral-950 dark:text-white mt-1 tabular-nums">{kpi.value.toLocaleString()}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">Administration Decision Audit Log</h3>
                {auditLogs.length === 0 ? (
                  <p className="text-xs text-neutral-500 py-4">No moderation actions recorded yet.</p>
                ) : (
                  <div className="border border-neutral-200 dark:border-neutral-800 rounded-xl divide-y divide-neutral-200 dark:divide-neutral-800">
                    {auditLogs.map((log) => (
                      <div key={log.id} className="px-4 py-3 flex items-center justify-between gap-4 text-xs">
                        <div>
                          <span className="font-semibold text-neutral-950 dark:text-white">@{log.actor}</span>{' '}
                          <span className="text-neutral-500">executed</span>{' '}
                          <span className="font-mono font-semibold text-sky-600 dark:text-sky-400">{log.action}</span>{' '}
                          <span className="text-neutral-500">on</span>{' '}
                          <span className="font-semibold text-neutral-950 dark:text-white">@{log.target}</span>
                          {log.reason && log.reason !== '-' && <p className="text-neutral-500 mt-0.5">{log.reason}</p>}
                        </div>
                        <span className="text-[11px] text-neutral-400 font-mono shrink-0">
                          {new Date(log.createdAt).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'users' && (
            <div className="space-y-4">
              <div className="flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search 50,000+ users by username, name, or UID…"
                    className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 pl-9 pr-3 py-2 text-sm text-neutral-950 dark:text-white"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm text-neutral-950 dark:text-white"
                >
                  <option value="all">All statuses</option>
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                  <option value="banned">Banned</option>
                  <option value="disabled">Disabled</option>
                </select>
                <input
                  type="text"
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  placeholder="Optional reason for action…"
                  className="md:w-64 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm text-neutral-950 dark:text-white"
                />
              </div>

              <div className="border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-50 dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800 text-neutral-500">
                    <tr>
                      <th className="py-3 px-4 font-semibold">User</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold">Stats</th>
                      <th className="py-3 px-4 font-semibold text-right">Final Decision Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                    {users.map((u) => (
                      <tr key={u.uid} className="hover:bg-neutral-50/60 dark:hover:bg-neutral-900/40">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <Avatar src={u.avatarUrl} username={u.username} size="sm" />
                            <div>
                              <div className="flex items-center gap-1">
                                <span className="font-semibold text-neutral-950 dark:text-white">@{u.username}</span>
                                {u.isVerified && <BlueTick size={13} />}
                              </div>
                              <p className="text-[11px] text-neutral-500">{u.displayName}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="space-y-0.5">
                            <span
                              className={`font-semibold capitalize ${
                                u.status === 'active'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : u.status === 'suspended'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {u.status}
                            </span>
                            {u.statusReason && <p className="text-[11px] text-neutral-500 max-w-[200px] truncate">{u.statusReason}</p>}
                          </div>
                        </td>
                        <td className="py-3 px-4 tabular-nums text-neutral-600 dark:text-neutral-400">
                          {u.postsCount} posts · {u.followersCount.toLocaleString()} followers
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => {
                                setSmmUrl(`@${u.username}`);
                                setSmmTarget(u);
                                setTab('svrsmm');
                              }}
                              className="px-2.5 py-1.5 rounded-lg border border-sky-500/30 text-sky-600 dark:text-sky-400 hover:bg-sky-500/10 font-medium inline-flex items-center gap-1"
                            >
                              <TrendingUp className="w-3.5 h-3.5" />
                              <span>Boost</span>
                            </button>
                            <button
                              type="button"
                              disabled={busyId === u.uid}
                              onClick={() => handleUserAction(u.uid, u.isVerified ? 'unverify' : 'verify')}
                              className="px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 font-medium inline-flex items-center gap-1"
                            >
                              <BadgeCheck className="w-3.5 h-3.5 text-sky-500" />
                              <span>{u.isVerified ? 'Unverify' : 'Blue Tick'}</span>
                            </button>
                            {u.username.toLowerCase() !== 'aman' && (
                              <>
                                {u.status !== 'active' ? (
                                  <button
                                    type="button"
                                    disabled={busyId === u.uid}
                                    onClick={() => handleUserAction(u.uid, 'unban')}
                                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold inline-flex items-center gap-1"
                                  >
                                    <UserCheck className="w-3.5 h-3.5" />
                                    <span>Unban / Restore</span>
                                  </button>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      disabled={busyId === u.uid}
                                      onClick={() => handleUserAction(u.uid, 'suspend')}
                                      className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 font-semibold inline-flex items-center gap-1"
                                    >
                                      <PauseCircle className="w-3.5 h-3.5" />
                                      <span>Suspend</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyId === u.uid}
                                      onClick={() => handleUserAction(u.uid, 'ban')}
                                      className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold inline-flex items-center gap-1"
                                    >
                                      <Ban className="w-3.5 h-3.5" />
                                      <span>Ban</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyId === u.uid}
                                      onClick={() => handleUserAction(u.uid, 'disable')}
                                      className="px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-900 text-white font-semibold inline-flex items-center gap-1"
                                    >
                                      <ShieldOff className="w-3.5 h-3.5" />
                                      <span>Disable</span>
                                    </button>
                                  </>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between text-xs text-neutral-500">
                <span className="tabular-nums">
                  Showing page {page} of {totalPages} ({totalUsersCount.toLocaleString()} users)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="p-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="p-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'verifications' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-neutral-500">
                  Review Blue Tick verification requests submitted by users. Approve to grant the Blue Tick or Reject with an optional reason.
                </p>
                <input
                  type="text"
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  placeholder="Approval/rejection note (optional)…"
                  className="sm:w-64 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-1.5 text-xs text-neutral-950 dark:text-white"
                />
              </div>

              {verifications.length === 0 ? (
                <div className="py-16 text-center text-sm text-neutral-500">
                  No verification applications submitted yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {verifications.map((v) => (
                    <div key={v.id} className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <Avatar src={v.avatarUrl} username={v.username} size="md" />
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-bold text-neutral-950 dark:text-white">@{v.username}</span>
                              {v.status === 'approved' && <BlueTick size={14} />}
                            </div>
                            <p className="text-xs text-neutral-700 dark:text-neutral-300">
                              <span className="font-semibold">{v.fullName}</span> · {v.category} · {v.country}
                            </p>
                            <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">{v.reason}</p>
                            {v.links && (
                              <p className="text-[11px] text-sky-600 dark:text-sky-400 break-all">{v.links}</p>
                            )}
                            {v.adminNote && (
                              <p className="text-[11px] text-neutral-500 mt-1">Admin Note: {v.adminNote}</p>
                            )}
                          </div>
                        </div>

                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize ${
                            v.status === 'approved'
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                              : v.status === 'rejected'
                              ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                              : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {v.status}
                        </span>
                      </div>

                      {v.status === 'pending' && (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={busyId === v.id}
                            onClick={() => handleVerificationDecision(v.id, 'approved')}
                            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <BadgeCheck className="w-3.5 h-3.5" />
                            <span>Approve & Give Blue Tick</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyId === v.id}
                            onClick={() => handleVerificationDecision(v.id, 'rejected')}
                            className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'reports' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-neutral-500">Review user & content reports and apply final administration decisions.</p>
                <input
                  type="text"
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  placeholder="Decision notes (optional)…"
                  className="w-64 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-1.5 text-xs text-neutral-950 dark:text-white"
                />
              </div>
              {reports.length === 0 ? (
                <div className="py-16 text-center text-sm text-neutral-500">No reports submitted yet.</div>
              ) : (
                <div className="space-y-3">
                  {reports.map((r) => (
                    <div key={r.id} className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-neutral-950 dark:text-white">
                            Report against @{r.targetUsername} ({r.targetType})
                          </p>
                          <p className="text-xs text-neutral-500">
                            Reason: <span className="font-medium text-neutral-800 dark:text-neutral-200">{r.reason}</span> · Reported by @{r.reporterUsername}
                          </p>
                          {r.details && <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">{r.details}</p>}
                        </div>
                        <span className="text-xs font-mono text-neutral-500">
                          {r.status} · {r.adminDecision}
                        </span>
                      </div>
                      {r.status === 'open' && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={busyId === r.id}
                            onClick={() => handleReportDecision(r.id, 'suspended')}
                            className="px-3 py-1.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-semibold"
                          >
                            Suspend Target
                          </button>
                          <button
                            type="button"
                            disabled={busyId === r.id}
                            onClick={() => handleReportDecision(r.id, 'banned')}
                            className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold"
                          >
                            Ban Target (Final)
                          </button>
                          <button
                            type="button"
                            disabled={busyId === r.id}
                            onClick={() => handleReportDecision(r.id, 'disabled')}
                            className="px-3 py-1.5 rounded-lg bg-neutral-800 text-white text-xs font-semibold"
                          >
                            Disable Account
                          </button>
                          {(r.targetType === 'post' || r.targetType === 'reel') && (
                            <button
                              type="button"
                              disabled={busyId === r.id}
                              onClick={() => handleReportDecision(r.id, 'post_removed')}
                              className="px-3 py-1.5 rounded-lg border border-rose-500/30 text-rose-600 text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove {r.targetType}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyId === r.id}
                            onClick={() => handleReportDecision(r.id, 'dismissed')}
                            className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-medium"
                          >
                            Dismiss
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'support' && (
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 h-full">
              <div className="md:col-span-2 space-y-2 border-r border-neutral-200 dark:border-neutral-800 pr-3">
                {tickets.length === 0 ? (
                  <p className="text-xs text-neutral-500 py-8 text-center">No recovery or support tickets yet.</p>
                ) : (
                  tickets.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTicket(t)}
                      className={`w-full text-left p-3 rounded-xl border transition-colors ${
                        selectedTicket?.id === t.id
                          ? 'border-sky-500 bg-sky-500/5'
                          : 'border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-900'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-neutral-950 dark:text-white truncate">{t.subject}</span>
                        <span className="text-[10px] font-mono text-neutral-500">{t.status}</span>
                      </div>
                      <p className="text-[11px] text-neutral-500 mt-0.5">@{t.username} · {t.category}</p>
                    </button>
                  ))
                )}
              </div>

              <div className="md:col-span-3 flex flex-col">
                {selectedTicket ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-neutral-200 dark:border-neutral-800">
                      <div>
                        <h4 className="text-sm font-semibold text-neutral-950 dark:text-white">{selectedTicket.subject}</h4>
                        <p className="text-xs text-neutral-500">User: @{selectedTicket.username} · {selectedTicket.id}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === selectedTicket.id}
                          onClick={() => handleResolveSupport(selectedTicket.id, true)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Restore & Unban User</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === selectedTicket.id}
                          onClick={() => handleResolveSupport(selectedTicket.id, false)}
                          className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-semibold"
                        >
                          Mark Resolved
                        </button>
                      </div>
                    </div>

                    <div className="flex-1 overflow-y-auto py-3 space-y-2.5 max-h-[340px]">
                      {selectedTicket.messages.map((m) => (
                        <div
                          key={m.id}
                          className={`p-3 rounded-xl text-xs ${
                            m.senderRole === 'agent'
                              ? 'bg-sky-500/10 border border-sky-500/20 ml-8'
                              : 'bg-neutral-100 dark:bg-neutral-900 mr-8'
                          }`}
                        >
                          <p className="font-semibold mb-1">{m.senderName}</p>
                          <p className="whitespace-pre-wrap">{m.text}</p>
                        </div>
                      ))}
                    </div>

                    <form onSubmit={handleSendAgentReply} className="pt-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center gap-2">
                      <input
                        type="text"
                        value={agentReply}
                        onChange={(e) => setAgentReply(e.target.value)}
                        placeholder="Reply as Support Agent…"
                        className="flex-1 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-xs text-neutral-950 dark:text-white"
                      />
                      <button type="submit" className="px-3.5 py-2 rounded-xl bg-sky-500 text-white text-xs font-semibold flex items-center gap-1">
                        <Send className="w-3.5 h-3.5" />
                        <span>Reply</span>
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="flex-1 flex items-center justify-center text-xs text-neutral-500">
                    Select a support ticket to reply or restore an account.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
