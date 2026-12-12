import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Fingerprint } from 'lucide-react';

export function GestureVerifier({
  verified,
  onVerify,
  label = 'Press & hold 1.2s to verify with gesture',
}: {
  verified: boolean;
  onVerify: () => void;
  label?: string;
}) {
  const [progress, setProgress] = useState(verified ? 100 : 0);
  const [holding, setHolding] = useState(false);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);

  useEffect(() => {
    if (verified) setProgress(100);
  }, [verified]);

  useEffect(() => {
    if (!holding || verified) return;
    startRef.current = performance.now();
    const duration = 500;

    const tick = (now: number) => {
      const elapsed = now - startRef.current;
      const pct = Math.min(100, Math.round((elapsed / duration) * 100));
      setProgress(pct);
      if (pct >= 100) {
        setHolding(false);
        onVerify();
      } else {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [holding, verified, onVerify]);

  const stopHold = () => {
    if (!verified) {
      setHolding(false);
      setProgress(0);
    }
  };

  return (
    <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/60 p-3 select-none touch-none">
      <button
        type="button"
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={() => !verified && setHolding(true)}
        onPointerUp={stopHold}
        onPointerLeave={stopHold}
        onPointerCancel={stopHold}
        onKeyDown={(e) => {
          if ((e.key === ' ' || e.key === 'Enter') && !verified) {
            e.preventDefault();
            onVerify();
          }
        }}
        className={`relative w-full min-h-[46px] rounded-lg overflow-hidden flex items-center justify-center gap-2.5 px-4 text-sm font-medium transition-colors cursor-pointer touch-none select-none ${
          verified
            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
            : 'bg-white dark:bg-neutral-950 text-neutral-800 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-800 hover:border-sky-500'
        }`}
      >
        {!verified && (
          <span
            className="absolute inset-y-0 left-0 bg-sky-500/15 transition-none pointer-events-none"
            style={{ width: `${progress}%` }}
          />
        )}
        {verified ? (
          <>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Gesture Verified</span>
          </>
        ) : (
          <>
            <Fingerprint className={`w-4 h-4 text-sky-500 shrink-0 ${holding ? 'scale-110' : ''} transition-transform`} />
            <span>{holding ? `Verifying gesture… ${progress}%` : label}</span>
          </>
        )}
      </button>
    </div>
  );
}
