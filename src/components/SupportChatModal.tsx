import React, { useEffect, useState } from 'react';
import { Headphones, Send, ShieldCheck, X } from 'lucide-react';
import { SupportTicket } from '../types/raxify';

export function SupportChatModal({
  token,
  defaultUsername = '',
  defaultCategory = 'account_recovery',
  onClose,
}: {
  token: string | null;
  defaultUsername?: string;
  defaultCategory?: SupportTicket['category'];
  onClose: () => void;
}) {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [activeTicket, setActiveTicket] = useState<SupportTicket | null>(null);
  const [username, setUsername] = useState(defaultUsername);
  const [category, setCategory] = useState<SupportTicket['category']>(defaultCategory);
  const [subject, setSubject] = useState('');
  const [firstMessage, setFirstMessage] = useState('');
  const [replyText, setReplyText] = useState('');
  const [lookupId, setLookupId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    fetch('/api/support/tickets', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.tickets)) {
          setTickets(d.tickets);
          if (d.tickets.length > 0) setActiveTicket(d.tickets[0]);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [token]);

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      const resp = await fetch('/api/support/tickets', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          username: username.trim(),
          category,
          subject: subject.trim(),
          message: firstMessage.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not start support chat.');
      setTickets((prev) => [data.ticket, ...prev]);
      setActiveTicket(data.ticket);
      setSubject('');
      setFirstMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect with agent.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !replyText.trim()) return;
    setError('');
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      const resp = await fetch(`/api/support/tickets/${activeTicket.id}/messages`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ text: replyText.trim(), username: activeTicket.username }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Message failed.');
      setActiveTicket(data.ticket);
      setTickets((prev) => prev.map((t) => (t.id === data.ticket.id ? data.ticket : t)));
      setReplyText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send message.');
    }
  };

  const handleGuestLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupId.trim() || !username.trim()) return;
    setError('');
    try {
      const resp = await fetch(`/api/support/tickets?ticketId=${encodeURIComponent(lookupId.trim())}&username=${encodeURIComponent(username.trim())}`);
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Ticket lookup failed.');
      if (Array.isArray(data.tickets) && data.tickets.length > 0) {
        setTickets(data.tickets);
        setActiveTicket(data.tickets[0]);
      } else {
        setError('No matching ticket found for that ID and username.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lookup error.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 overflow-hidden shadow-2xl flex flex-col max-h-[88vh]">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <Headphones className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">Connect with Support Agent</h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">Account recovery, appeals & live agent assistance</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-5 gap-4">
          <div className="md:col-span-2 space-y-3 border-b md:border-b-0 md:border-r border-neutral-200 dark:border-neutral-800 pb-4 md:pb-0 md:pr-4">
            <button
              type="button"
              onClick={() => setActiveTicket(null)}
              className="w-full py-2 px-3 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold transition-colors"
            >
              + New Support / Recovery Request
            </button>

            {!token && (
              <form onSubmit={handleGuestLookup} className="space-y-2 p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800">
                <p className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-400">Resume existing ticket</p>
                <input
                  type="text"
                  value={lookupId}
                  onChange={(e) => setLookupId(e.target.value)}
                  placeholder="Ticket ID (e.g. tkt_...)"
                  className="w-full rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-xs text-neutral-950 dark:text-white"
                />
                <button
                  type="submit"
                  className="w-full py-1.5 rounded-lg bg-neutral-900 dark:bg-neutral-800 text-white text-xs font-medium"
                >
                  Check Ticket
                </button>
              </form>
            )}

            <div className="space-y-1.5">
              {tickets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTicket(t)}
                  className={`w-full text-left p-2.5 rounded-xl border transition-colors ${
                    activeTicket?.id === t.id
                      ? 'border-sky-500 bg-sky-500/5'
                      : 'border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-neutral-950 dark:text-white truncate">{t.subject}</span>
                    <span className="text-[10px] font-mono text-neutral-500 shrink-0">{t.status}</span>
                  </div>
                  <p className="text-[11px] text-neutral-500 mt-0.5 truncate">@{t.username} · {t.id}</p>
                </button>
              ))}
              {loading && <p className="text-xs text-neutral-500">Loading tickets…</p>}
            </div>
          </div>

          <div className="md:col-span-3 flex flex-col min-h-[300px]">
            {activeTicket ? (
              <>
                <div className="pb-2.5 mb-2.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-semibold text-neutral-950 dark:text-white">{activeTicket.subject}</h4>
                    <p className="text-xs text-neutral-500 font-mono">Ticket: {activeTicket.id} · Status: {activeTicket.status}</p>
                  </div>
                  {activeTicket.status === 'resolved' && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      <ShieldCheck className="w-4 h-4" /> Resolved
                    </span>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 max-h-[280px]">
                  {activeTicket.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3 rounded-xl text-sm ${
                        m.senderRole === 'agent'
                          ? 'bg-sky-500/10 border border-sky-500/20 text-neutral-900 dark:text-neutral-100 mr-6'
                          : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 ml-6'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-semibold">{m.senderName}</span>
                        <span className="text-[10px] text-neutral-500">{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <p className="text-xs leading-relaxed whitespace-pre-wrap">{m.text}</p>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleSendReply} className="pt-3 mt-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center gap-2">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Reply to Support Agent…"
                    className="flex-1 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 px-3 py-2 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-sky-500"
                  />
                  <button
                    type="submit"
                    className="h-9 px-3.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send</span>
                  </button>
                </form>
              </>
            ) : (
              <form onSubmit={handleCreateTicket} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Raxifygram Username</label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter username needing help"
                    className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 px-3 py-2 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Recovery / Support Topic</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as SupportTicket['category'])}
                    className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 px-3 py-2 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-sky-500"
                  >
                    <option value="ban_appeal">Banned / Suspended / Disabled Appeal</option>
                    <option value="account_recovery">Account Recovery</option>
                    <option value="password_reset">Password Reset Assistance</option>
                    <option value="verification">Blue Tick Verification Review</option>
                    <option value="other">Other Issue</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Subject</label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    maxLength={120}
                    placeholder="Brief summary of your issue"
                    className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 px-3 py-2 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Explain your request to the Agent</label>
                  <textarea
                    rows={3}
                    required
                    value={firstMessage}
                    onChange={(e) => setFirstMessage(e.target.value)}
                    maxLength={1000}
                    placeholder="Provide details so our administration team can review and restore your account…"
                    className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 px-3 py-2 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-sky-500"
                  />
                </div>
                {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
                >
                  {loading ? 'Connecting…' : 'Connect with Support Agent'}
                </button>
              </form>
            )}
            {error && activeTicket && <p className="text-xs text-rose-600 dark:text-rose-400 mt-2">{error}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
