import React, { useState } from 'react';
import { CheckCircle2, ChevronRight, X } from 'lucide-react';
import { INSTAGRAM_REPORT_REASONS } from '../types/raxify';

export function ReportModal({
  targetType,
  targetId,
  targetUsername,
  token,
  onClose,
}: {
  targetType: 'user' | 'post' | 'reel';
  targetId: string;
  targetUsername: string;
  token: string;
  onClose: () => void;
}) {
  const [selectedReason, setSelectedReason] = useState<string | null>(null);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (reasonToSend: string) => {
    setSubmitting(true);
    setError('');
    try {
      const resp = await fetch('/api/reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          targetType,
          targetId,
          targetUsername,
          reason: reasonToSend,
          details,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not submit report.');
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Report failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-neutral-200 dark:border-neutral-800">
          <div className="w-8" />
          <h3 className="text-base font-semibold text-neutral-950 dark:text-white">Report</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
            aria-label="Close report dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submitted ? (
          <div className="p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h4 className="text-base font-semibold text-neutral-950 dark:text-white">Thanks for letting us know</h4>
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                Your report on <span className="font-medium text-neutral-900 dark:text-white">@{targetUsername}</span> has been sent to Raxifygram Administration for final decision review.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-semibold transition-colors"
            >
              Done
            </button>
          </div>
        ) : !selectedReason ? (
          <div className="divide-y divide-neutral-100 dark:divide-neutral-800 max-h-[70vh] overflow-y-auto">
            <div className="px-4 py-3 bg-neutral-50 dark:bg-neutral-950/40">
              <p className="text-sm font-semibold text-neutral-950 dark:text-white">
                Why are you reporting this {targetType}?
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                Your report is anonymous. Administration reviews every submission.
              </p>
            </div>
            {INSTAGRAM_REPORT_REASONS.map((reason) => (
              <button
                key={reason}
                type="button"
                onClick={() => setSelectedReason(reason)}
                className="w-full flex items-center justify-between px-4 py-3.5 text-left text-sm text-neutral-900 dark:text-neutral-100 hover:bg-neutral-50 dark:hover:bg-neutral-800/60 transition-colors"
              >
                <span>{reason}</span>
                <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
              </button>
            ))}
          </div>
        ) : (
          <div className="p-4 space-y-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-sky-600 dark:text-sky-400">Selected Reason</p>
              <p className="text-sm font-semibold text-neutral-950 dark:text-white">{selectedReason}</p>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400">
                Additional context (optional)
              </label>
              <textarea
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                maxLength={500}
                placeholder="Help our moderation team understand what happened..."
                className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 px-3 py-2 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>
            {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedReason(null)}
                className="flex-1 py-2.5 px-4 rounded-xl border border-neutral-200 dark:border-neutral-700 text-sm font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800"
              >
                Back
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmit(selectedReason)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
              >
                {submitting ? 'Submitting…' : 'Submit Report'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
