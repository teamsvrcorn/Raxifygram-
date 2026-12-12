import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Headphones,
  KeyRound,
  Lock,
  ShieldAlert,
} from 'lucide-react';
import { RaxifyUser } from '../types/raxify';
import { signInWithGooglePopup } from '../lib/firebase';
import { GestureVerifier } from './GestureVerifier';

type AuthMode = 'login' | 'signup' | 'reset_password';

interface RestrictedState {
  status: string;
  statusReason: string;
  username: string;
}

const LANGUAGES = ['English (India)', 'English (US)', 'हिन्दी (India)'] as const;

function RaxifyCameraMark() {
  return (
    <svg width="68" height="68" viewBox="0 0 64 64" fill="none" aria-label="Raxifygram" className="mx-auto">
      <defs>
        <linearGradient id="rx_grad" x1="6" y1="58" x2="58" y2="6" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FED576" />
          <stop offset="25%" stopColor="#F47133" />
          <stop offset="55%" stopColor="#BC3081" />
          <stop offset="100%" stopColor="#4C63D2" />
        </linearGradient>
      </defs>
      <rect x="7" y="7" width="50" height="50" rx="15" stroke="url(#rx_grad)" strokeWidth="5.2" />
      <circle cx="32" cy="32" r="11.5" stroke="url(#rx_grad)" strokeWidth="5.2" />
      <circle cx="46.5" cy="17.5" r="3.2" fill="url(#rx_grad)" />
    </svg>
  );
}

export function AuthView({
  onAuthenticated,
  onOpenSupport,
}: {
  onAuthenticated: (token: string, user: RaxifyUser, linkedAccounts?: RaxifyUser[]) => void;
  onOpenSupport: (defaultUsername?: string) => void;
}) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [languageIdx, setLanguageIdx] = useState(0);
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [recoveryKeyInput, setRecoveryKeyInput] = useState('');
  const [gestureVerified, setGestureVerified] = useState(false);
  const [usernameCheck, setUsernameCheck] = useState<{ checked: boolean; available: boolean; reason: string }>({
    checked: false,
    available: false,
    reason: '',
  });
  const [restricted, setRestricted] = useState<RestrictedState | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    if (mode !== 'signup') return;
    const clean = username.trim().replace(/^@+/, '');
    if (!clean) {
      setUsernameCheck({ checked: false, available: false, reason: '' });
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const resp = await fetch(`/api/auth/check-username?username=${encodeURIComponent(clean)}`);
        const data = await resp.json();
        setUsernameCheck({ checked: true, available: Boolean(data.available), reason: data.reason || '' });
      } catch {
        // ignore transient network
      }
    }, 220);
    return () => window.clearTimeout(timer);
  }, [username, mode]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setRestricted(null);
    setLoading(true);
    try {
      const resp = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim().replace(/^@+/, ''), password }),
      });
      const data = await resp.json();
      if (resp.status === 403 && data.code === 'ACCOUNT_RESTRICTED') {
        setRestricted({
          status: data.status,
          statusReason: data.statusReason,
          username: data.username || username.trim(),
        });
        return;
      }
      if (!resp.ok) throw new Error(data.error || 'Login failed.');
      onAuthenticated(data.token, data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const cleanHandle = username.trim().replace(/^@+/, '');
      const resp = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: cleanHandle,
          displayName: displayName.trim() || cleanHandle,
          password,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Sign up failed.');
      onAuthenticated(data.token, data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign up failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      const resp = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: username.trim().replace(/^@+/, ''),
          recoveryKey: recoveryKeyInput.trim(),
          newPassword,
          gestureVerified,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Reset failed.');
      setInfoMsg(data.message || 'Password updated. You can now log in.');
      setMode('login');
      setPassword('');
      setNewPassword('');
      setGestureVerified(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setRestricted(null);
    if (mode === 'reset_password' && (!newPassword || newPassword.length < 6)) {
      setError('Enter your new password (6+ characters) above first, then tap Verify with Google & Reset.');
      return;
    }
    setLoading(true);
    try {
      const { idToken } = await signInWithGooglePopup();
      if (mode === 'reset_password') {
        const resp = await fetch('/api/auth/reset-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: username.trim().replace(/^@+/, '') || 'aman',
            newPassword,
            idToken,
            gestureVerified: true,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Google reset failed.');
        setInfoMsg(data.message);
        setMode('login');
        return;
      }

      const resp = await fetch('/api/auth/google-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const data = await resp.json();
      if (resp.status === 403 && data.code === 'ACCOUNT_RESTRICTED') {
        setRestricted({
          status: data.status,
          statusReason: data.statusReason,
          username: data.username,
        });
        return;
      }
      if (!resp.ok) throw new Error(data.error || 'Google sign-in failed.');
      onAuthenticated(data.token, data.user, data.linkedAccounts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In cancelled or failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-black text-neutral-950 dark:text-white flex flex-col justify-between px-5 py-5">
      {/* Top Bar */}
      <header className="w-full max-w-md mx-auto flex items-center justify-between h-10">
        <button
          type="button"
          onClick={() => {
            if (mode !== 'login') {
              setMode('login');
              setError('');
              setInfoMsg('');
            } else {
              setError('');
              setRestricted(null);
            }
          }}
          className="w-9 h-9 -ml-2 flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-900 text-neutral-900 dark:text-white"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => setLanguageIdx((i) => (i + 1) % LANGUAGES.length)}
          className="inline-flex items-center gap-1 text-[13px] text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
        >
          <span>{LANGUAGES[languageIdx]}</span>
          <ChevronDown className="w-3.5 h-3.5" />
        </button>

        <div className="w-9" />
      </header>

      {/* Center Unboxed Full-Screen Login / Signup / Reset */}
      <main className="w-full max-w-[380px] mx-auto flex-1 flex flex-col justify-center py-6 space-y-6">
        <div className="space-y-3 text-center">
          <RaxifyCameraMark />
          {mode !== 'login' && (
            <div className="pt-2">
              <h1 className="text-lg font-bold text-neutral-950 dark:text-white">
                {mode === 'signup' ? 'Create new account' : 'Forgotten password'}
              </h1>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                {mode === 'signup'
                  ? 'All letters & 1–30 character usernames available'
                  : 'Reset via recovery key or Google Sign-In with gesture verification'}
              </p>
            </div>
          )}
        </div>

        {restricted && (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-rose-800 dark:text-rose-200 capitalize">
                  Account {restricted.status}: @{restricted.username}
                </p>
                <p className="text-xs text-rose-700 dark:text-rose-300">{restricted.statusReason}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenSupport(restricted.username)}
              className="w-full py-2.5 px-3 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>Connect with Support Agent</span>
            </button>
          </div>
        )}

        {infoMsg && (
          <p className="text-xs text-center text-sky-600 dark:text-sky-400 font-medium px-2">{infoMsg}</p>
        )}

        {mode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-3 pt-2">
            <input
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username, email address or mobile number"
              className="w-full rounded-2xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-4 py-3.5 text-[15px] text-neutral-950 dark:text-white placeholder:text-neutral-500 focus:outline-none focus:border-neutral-500 dark:focus:border-neutral-400"
            />

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full rounded-2xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 pl-4 pr-11 py-3.5 text-[15px] text-neutral-950 dark:text-white placeholder:text-neutral-500 focus:outline-none focus:border-neutral-500 dark:focus:border-neutral-400"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 p-1"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {error && <p className="text-xs text-rose-600 dark:text-rose-400 px-1">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-full bg-[#0064E0] hover:bg-[#0056c2] disabled:opacity-50 text-white text-[15px] font-semibold transition-colors mt-1"
            >
              {loading ? 'Logging in…' : 'Log in'}
            </button>

            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={() => {
                  setMode('reset_password');
                  setError('');
                  setInfoMsg('');
                }}
                className="text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:opacity-75"
              >
                Forgotten password?
              </button>
            </div>

            <div className="pt-2 text-center">
              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleLogin}
                className="inline-flex items-center justify-center gap-2 text-xs font-semibold text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white py-2"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>
            </div>
          </form>
        )}

        {mode === 'signup' && (
          <form onSubmit={handleSignup} className="space-y-3">
            <div>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username (all letters & 1–30 chars)"
                className="w-full rounded-2xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-4 py-3.5 text-[15px] text-neutral-950 dark:text-white placeholder:text-neutral-500 focus:outline-none focus:border-neutral-500"
              />
              {usernameCheck.checked && (
                <p
                  className={`text-xs mt-1.5 px-1 flex items-center gap-1 ${
                    usernameCheck.available ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {usernameCheck.available ? <Check className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                  <span>{usernameCheck.reason}</span>
                </p>
              )}
            </div>

            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Full name"
              className="w-full rounded-2xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-4 py-3.5 text-[15px] text-neutral-950 dark:text-white placeholder:text-neutral-500 focus:outline-none focus:border-neutral-500"
            />

            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 characters)"
              className="w-full rounded-2xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-4 py-3.5 text-[15px] text-neutral-950 dark:text-white placeholder:text-neutral-500 focus:outline-none focus:border-neutral-500"
            />

            {error && <p className="text-xs text-rose-600 dark:text-rose-400 px-1">{error}</p>}

            <button
              type="submit"
              disabled={loading || (usernameCheck.checked && !usernameCheck.available)}
              className="w-full py-3 rounded-full bg-[#0064E0] hover:bg-[#0056c2] disabled:opacity-50 text-white text-[15px] font-semibold transition-colors"
            >
              {loading ? 'Creating account…' : 'Sign up'}
            </button>
          </form>
        )}

        {mode === 'reset_password' && (
          <form onSubmit={handleResetPassword} className="space-y-3">
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username (e.g. aman)"
              className="w-full rounded-2xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-4 py-3.5 text-[15px] text-neutral-950 dark:text-white placeholder:text-neutral-500 focus:outline-none focus:border-neutral-500"
            />

            <div className="relative">
              <KeyRound className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={recoveryKeyInput}
                onChange={(e) => setRecoveryKeyInput(e.target.value)}
                placeholder="Recovery Key (or use Google below)"
                className="w-full rounded-2xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 pl-10 pr-4 py-3.5 text-[15px] text-neutral-950 dark:text-white placeholder:text-neutral-500 focus:outline-none focus:border-neutral-500 font-mono"
              />
            </div>

            <div className="relative">
              <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password"
                className="w-full rounded-2xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 pl-10 pr-4 py-3.5 text-[15px] text-neutral-950 dark:text-white placeholder:text-neutral-500 focus:outline-none focus:border-neutral-500"
              />
            </div>

            <GestureVerifier verified={gestureVerified} onVerify={() => setGestureVerified(true)} />

            {error && <p className="text-xs text-rose-600 dark:text-rose-400 px-1">{error}</p>}

            <button
              type="submit"
              disabled={loading || !gestureVerified}
              className="w-full py-3 rounded-full bg-[#0064E0] hover:bg-[#0056c2] disabled:opacity-50 text-white text-[15px] font-semibold transition-colors"
            >
              {loading ? 'Updating…' : 'Reset password'}
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleLogin}
              className="w-full py-2.5 rounded-full border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-200"
            >
              Verify with Google & Reset
            </button>
          </form>
        )}
      </main>

      {/* Bottom Anchored Create New Account + Brand Mark */}
      <footer className="w-full max-w-[380px] mx-auto pb-2 space-y-4 text-center">
        {mode === 'login' ? (
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError('');
              setInfoMsg('');
            }}
            className="w-full py-2.5 rounded-full border border-[#0064E0] dark:border-sky-500 text-[#0064E0] dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/30 text-[15px] font-semibold transition-colors"
          >
            Create new account
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
              setInfoMsg('');
            }}
            className="w-full py-2.5 rounded-full border border-[#0064E0] dark:border-sky-500 text-[#0064E0] dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/30 text-[15px] font-semibold transition-colors"
          >
            Already have an account? Log in
          </button>
        )}

        <div className="flex flex-col items-center gap-1.5">
          <div className="inline-flex items-center gap-1.5 text-neutral-600 dark:text-neutral-400">
            <svg width="20" height="14" viewBox="0 0 28 18" fill="none" aria-hidden="true">
              <path
                d="M7.5 15C4.5 15 2.5 12.6 2.5 9C2.5 5.4 4.7 3 7.7 3C10.5 3 12.4 5.4 14 9C15.6 12.6 17.5 15 20.3 15C23.3 15 25.5 12.6 25.5 9C25.5 5.4 23.5 3 20.5 3C17.6 3 15.8 5.2 14.2 8.7"
                stroke="#0064E0"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
            <span className="text-[13px] font-semibold tracking-tight text-neutral-700 dark:text-neutral-300">Raxify</span>
          </div>

          <button
            type="button"
            onClick={() => onOpenSupport(username.trim())}
            className="text-[11px] text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 inline-flex items-center gap-1"
          >
            <Headphones className="w-3 h-3" />
            <span>Account recovery support</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
