import React, { useState } from 'react';
import { Sparkles, Play, ArrowRight } from 'lucide-react';
import { api, setStoredToken } from '../lib/api';
import { launchDemoWorkspace } from '../lib/demoSeed';
import { AmbientBackdrop } from './AmbientBackdrop';
import { InteractiveMiniLab } from './InteractiveMiniLab';
import { BrandMark } from './BrandMark';
import type { User } from '../../../../packages/shared-types';

interface AuthScreenProps {
  onAuthenticated: (user: User) => void;
  onReplaySplash?: () => void;
}

const TICKER_ITEMS = [
  { label: 'TIMER RESET 04:59 → 04:59', color: '#872121' },
  { label: 'PRE-CHECKED WARRANTY +₹499', color: '#7d4714' },
  { label: 'ONLY 2 LEFT → ONLY 4 LEFT', color: '#872121' },
  { label: 'FIXED SALE DATE · GENUINE', color: '#1f4b43' },
  { label: 'HIDDEN FEE +₹49 AT CHECKOUT', color: '#433c59' },
  { label: 'CONFIRMSHAMING OPT-OUT', color: '#34495e' },
];

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated, onReplaySplash }) => {
  const [mode, setMode] = useState<'login' | 'signup'>('signup');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        mode === 'signup'
          ? await api.signup({ full_name: fullName.trim(), email: email.trim(), password })
          : await api.login({ email: email.trim(), password });
      setStoredToken(res.access_token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to authenticate.');
    } finally {
      setLoading(false);
    }
  };

  const handleTryDemo = async () => {
    setError(null);
    setDemoLoading(true);
    try {
      const user = await launchDemoWorkspace();
      onAuthenticated(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not launch demo workspace.');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[var(--canvas)] text-[var(--ink)] overflow-hidden flex flex-col">
      <AmbientBackdrop />

      {/* Restrained editorial ticker strip */}
      <div className="relative z-10 border-b border-[var(--border)] bg-[var(--surface)]/90 py-2 overflow-hidden">
        <div className="anim-marquee gap-6 text-[11px] font-mono-data font-semibold tracking-wider">
          {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, idx) => (
            <span
              key={idx}
              className="inline-flex items-center gap-2 whitespace-nowrap px-2"
              style={{ color: item.color }}
            >
              <span className="h-1.5 w-1.5" style={{ background: item.color }} />
              {item.label}
            </span>
          ))}
        </div>
      </div>

      <header className="relative z-10 max-w-7xl w-full mx-auto px-6 lg:px-10 pt-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BrandMark size={34} />
          <span className="font-display text-lg font-bold tracking-tight">
            Verity<span className="text-[var(--safe)]">Cart</span>
          </span>
        </div>

        {onReplaySplash && (
          <button
            type="button"
            onClick={onReplaySplash}
            className="inline-flex items-center gap-1.5 rounded-sm border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink)] btn-bouncy-soft cursor-pointer"
          >
            <Sparkles size={13} />
            Replay splash
          </button>
        )}
      </header>

      <div className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-6 lg:px-10 py-8 lg:py-10 grid lg:grid-cols-[1.2fr_0.8fr] gap-8 lg:gap-12 items-center">
        <div className="space-y-6">
          <div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-[-0.03em] leading-[1.04] text-[var(--ink)] anim-bounce-in">
              Verify urgency before you buy.
            </h1>
            <p
              className="mt-4 text-base text-[var(--ink-secondary)] max-w-[54ch] anim-bounce-in"
              style={{ animationDelay: '80ms' }}
            >
              Detect resetting countdown timers, randomized scarcity, basket sneaking, and drip
              pricing across product pages, screenshots, and live copy — 100% locally with zero
              paid LLM APIs.
            </p>
          </div>

          <div className="anim-bounce-in" style={{ animationDelay: '160ms' }}>
            <InteractiveMiniLab />
          </div>

          <div className="flex flex-wrap gap-2 anim-bounce-in" style={{ animationDelay: '260ms' }}>
            {[
              { label: 'Resetting Timers', bg: 'var(--danger-soft)', fg: 'var(--danger)' },
              { label: 'Fake Low Stock', bg: 'var(--warn-soft)', fg: 'var(--warn)' },
              { label: 'Basket Sneaking', bg: 'var(--grape-soft)', fg: 'var(--grape)' },
              { label: 'Drip Pricing', bg: 'var(--sky-soft)', fg: 'var(--sky)' },
              { label: '13 CCPA Categories', bg: 'var(--safe-soft)', fg: 'var(--safe)' },
            ].map((tag) => (
              <span
                key={tag.label}
                className="rounded-sm border border-[var(--border)] px-3 py-1 text-xs font-semibold font-mono-data"
                style={{ background: tag.bg, color: tag.fg }}
              >
                {tag.label}
              </span>
            ))}
          </div>
        </div>

        <div
          className="w-full max-w-md mx-auto rounded-sm joy-card sticker-shadow p-7 sm:p-8 anim-bounce-in"
          style={{ animationDelay: '150ms' }}
        >
          <button
            type="button"
            disabled={demoLoading}
            onClick={handleTryDemo}
            className="w-full mb-5 rounded-sm bg-[var(--safe)] px-5 py-3 text-sm font-bold text-[#faf9f6] flex items-center justify-center gap-2 btn-bouncy cursor-pointer disabled:opacity-70"
          >
            <Play size={15} fill="currentColor" />
            {demoLoading ? 'Loading sample scans…' : 'Explore Live Demo (3 Scans)'}
            <ArrowRight size={15} />
          </button>

          <div className="flex items-center gap-3 my-4">
            <span className="h-px flex-1 bg-[var(--border)]" />
            <span className="text-[11px] font-mono-data font-semibold text-[var(--ink-muted)]">
              OR SIGN IN
            </span>
            <span className="h-px flex-1 bg-[var(--border)]" />
          </div>

          <h2 className="text-xl font-bold tracking-tight text-[var(--ink)]">
            {mode === 'signup' ? 'Create local account' : 'Sign in'}
          </h2>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            {mode === 'signup' && (
              <div>
                <label htmlFor="full-name" className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                  Full name
                </label>
                <input
                  id="full-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Aarav Mehta"
                  className="w-full rounded-sm border border-[var(--border-strong)] bg-[var(--canvas)] px-3.5 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--safe)]"
                />
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                Email address
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-sm border border-[var(--border-strong)] bg-[var(--canvas)] px-3.5 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--safe)]"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-sm border border-[var(--border-strong)] bg-[var(--canvas)] px-3.5 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--safe)]"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-sm bg-[var(--danger-soft)] border border-[#d6b3b3] px-3.5 py-2.5 text-xs font-semibold text-[var(--danger)] anim-pop-badge"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-sm bg-[var(--ink)] px-4 py-3 text-sm font-bold text-[#faf9f6] btn-bouncy disabled:opacity-60 cursor-pointer"
            >
              {loading ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Sign in'}
            </button>
          </form>

          <div className="mt-4 text-center text-xs font-medium text-[var(--ink-secondary)]">
            {mode === 'signup' ? (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className="text-[var(--safe)] font-bold hover:underline cursor-pointer"
                >
                  Sign in
                </button>
              </>
            ) : (
              <>
                Need an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                  }}
                  className="text-[var(--safe)] font-bold hover:underline cursor-pointer"
                >
                  Sign up
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
