import { useState, type FormEvent } from 'react';
import { X, Loader2 } from 'lucide-react';
import { apiRequest, setSessionToken } from '../lib/api.ts';
import type { PublicUser } from '../lib/types.ts';
import { InfinityMark } from './InfinityEmblem.tsx';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'register';
  onClose: () => void;
  onAuthenticated: (user: PublicUser) => void;
}

export function AuthModal({
  isOpen,
  initialMode = 'login',
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const body =
        mode === 'register'
          ? { name: name.trim(), email: email.trim(), password }
          : { email: email.trim(), password };
      const res = await apiRequest<{ token: string; user: PublicUser }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setSessionToken(res.token);
      onAuthenticated(res.user);
      onClose();
      setName('');
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'register' ? 'Create Account' : 'Sign In'}
    >
      <div className="bk-glass-elevated relative w-full max-w-md rounded-2xl p-6 sm:p-8 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-2 text-zinc-400 transition-colors hover:bg-white/5 hover:text-white"
          aria-label="Close modal"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-6">
          <div className="mb-4 flex items-center gap-2.5">
            <InfinityMark className="h-6 w-10" />
            <span className="font-display text-sm font-semibold tracking-wide text-zinc-200">
              BK INFINITY AI
            </span>
          </div>
          <h2 className="font-display text-2xl font-semibold text-white">
            {mode === 'register' ? 'Create your studio account' : 'Welcome back'}
          </h2>
          <p className="mt-1.5 text-sm text-zinc-400">
            {mode === 'register'
              ? 'New creators receive 120 starter credits to explore all studios.'
              : 'Sign in to access your gallery, credit wallet, and AI generators.'}
          </p>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-black/40 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`rounded-lg py-2 text-sm font-medium transition-colors ${
              mode === 'login'
                ? 'bg-violet-600/25 text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`rounded-lg py-2 text-sm font-medium transition-colors ${
              mode === 'register'
                ? 'bg-violet-600/25 text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="mb-1.5 block text-xs font-medium text-zinc-300">
                Display Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Rivera"
                className="w-full rounded-xl border border-violet-300/15 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 transition-colors focus:border-violet-400 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium text-zinc-300">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@studio.com"
              className="w-full rounded-xl border border-violet-300/15 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 transition-colors focus:border-violet-400 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="mb-1.5 block text-xs font-medium text-zinc-300">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={mode === 'register' ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter password'}
              className="w-full rounded-xl border border-violet-300/15 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 transition-colors focus:border-violet-400 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition-all hover:bg-violet-500 disabled:opacity-60 bk-violet-glow"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'register' ? 'Create Account & Claim 120 Credits' : 'Sign In'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-zinc-500">
          Passwords are salted and hashed with scrypt on the server. Session tokens remain in memory only.
        </p>
      </div>
    </div>
  );
}
