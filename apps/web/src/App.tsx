import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  ScanSearch,
  History,
  Bookmark,
  Bell,
  Cpu,
  LogOut,
  Trash2,
  Check,
  ArrowRight,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { api, getStoredToken, setStoredToken } from './lib/api';
import { launchDemoWorkspace } from './lib/demoSeed';
import { formatDate, riskTone } from './lib/format';
import { AuthScreen } from './components/AuthScreen';
import { OverviewView } from './components/OverviewView';
import { ScanConsole } from './components/ScanConsole';
import { ReportView } from './components/ReportView';
import { SplashScreen } from './components/SplashScreen';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { BrandMark } from './components/BrandMark';
import type {
  AppNotification,
  DashboardSummary,
  ModelMetrics,
  ScanReport,
  User,
  WatchItem,
} from '../../../packages/shared-types';

type Route = 'overview' | 'scan' | 'history' | 'watchlist' | 'notifications' | 'model' | 'report';

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(true);
  const [showSplash, setShowSplash] = useState(true);
  const [route, setRoute] = useState<Route>('overview');

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [scans, setScans] = useState<ScanReport[]>([]);
  const [activeReport, setActiveReport] = useState<ScanReport | null>(null);
  const [watchlist, setWatchlist] = useState<WatchItem[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [metrics, setMetrics] = useState<ModelMetrics | null>(null);
  const [watchUrl, setWatchUrl] = useState('');
  const [loading, setLoading] = useState(false);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const [sum, list, wl, notif, mm] = await Promise.all([
        api.dashboardSummary(),
        api.listScans(),
        api.listWatchlist(),
        api.listNotifications(),
        api.modelMetrics(),
      ]);
      setSummary(sum);
      setScans(list);
      setWatchlist(wl);
      setNotifications(notif);
      setMetrics(mm);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setBooting(false);
      return;
    }
    api
      .me()
      .then((u) => {
        setUser(u);
        return loadWorkspace();
      })
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => setBooting(false));
  }, [loadWorkspace]);

  const handleAuthenticated = async (u: User) => {
    setUser(u);
    await loadWorkspace();
  };

  const handleLogout = () => {
    setStoredToken(null);
    setUser(null);
    setSummary(null);
    setActiveReport(null);
    setRoute('overview');
  };

  const openReport = async (id: number) => {
    const rep = await api.getScan(id);
    setActiveReport(rep);
    setRoute('report');
  };

  const handleReportReady = async (rep: ScanReport) => {
    setActiveReport(rep);
    setRoute('report');
    await loadWorkspace();
  };

  const handleSeedSample = async () => {
    await launchDemoWorkspace();
    await loadWorkspace();
  };

  const handleAddWatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!watchUrl.trim()) return;
    await api.addWatchItem({ url: watchUrl.trim() });
    setWatchUrl('');
    await loadWorkspace();
  };

  if (showSplash) {
    return <SplashScreen onDone={() => setShowSplash(false)} />;
  }

  if (booting) {
    return (
      <div className="min-h-screen grid place-items-center bg-[var(--canvas)] text-sm font-medium text-[var(--ink-secondary)]">
        Loading VerityCart…
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        onAuthenticated={handleAuthenticated}
        onReplaySplash={() => setShowSplash(true)}
      />
    );
  }

  const unreadCount = notifications.filter((n) => n.is_read === 0).length;

  const navItems: { id: Route; label: string; icon: LucideIcon; badge?: number }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'scan', label: 'Scan Console', icon: ScanSearch },
    { id: 'history', label: 'History', icon: History },
    { id: 'watchlist', label: 'Watchlist', icon: Bookmark },
    { id: 'notifications', label: 'Alerts', icon: Bell, badge: unreadCount || undefined },
    { id: 'model', label: 'ML Metrics', icon: Cpu },
  ];

  return (
    <div className="relative min-h-screen bg-[var(--canvas)] text-[var(--ink)] flex flex-col lg:flex-row">
      <AmbientBackdrop />

      <aside className="relative z-10 lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-[var(--border)] bg-[var(--surface)] flex flex-col">
        <div className="p-5 flex items-center gap-3 border-b border-[var(--border)]">
          <BrandMark size={32} />
          <span className="font-display font-bold tracking-tight text-base text-[var(--ink)]">
            Verity<span className="text-[var(--safe)]">Cart</span>
          </span>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = route === item.id || (route === 'report' && item.id === 'history');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoute(item.id)}
                className={`group inline-flex items-center justify-between gap-2 rounded-sm px-3.5 py-2.5 text-sm font-semibold whitespace-nowrap btn-bouncy-soft cursor-pointer ${
                  active
                    ? 'bg-[var(--ink)] text-[#faf9f6]'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon size={16} />
                  {item.label}
                </span>
                {item.badge && (
                  <span className="rounded-sm bg-[var(--danger)] px-1.5 py-0.5 text-[10px] font-bold text-[#faf9f6] font-mono-data anim-pop-badge">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto block p-4 border-t border-[var(--border)]">
          <div className="text-xs font-bold text-[var(--ink)] truncate">{user.full_name}</div>
          <div className="text-xs text-[var(--ink-muted)] truncate">{user.email}</div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--danger)] cursor-pointer"
            >
              <LogOut size={14} />
              Sign out
            </button>
            <button
              type="button"
              onClick={() => setShowSplash(true)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--safe)] hover:underline btn-bouncy-soft cursor-pointer"
            >
              <Sparkles size={13} />
              Splash
            </button>
          </div>
        </div>
      </aside>

      <main className="relative z-10 flex-1 p-6 lg:p-10 max-w-6xl w-full mx-auto">
        {route === 'overview' && (
          <OverviewView
            summary={summary}
            loading={loading}
            onOpenScan={openReport}
            onReportReady={handleReportReady}
            onGoScanConsole={() => setRoute('scan')}
            onSeedSample={handleSeedSample}
          />
        )}

        {route === 'scan' && <ScanConsole onReportReady={handleReportReady} />}

        {route === 'report' && activeReport && (
          <ReportView
            report={activeReport}
            onBack={() => setRoute('history')}
            onDeleted={async () => {
              setActiveReport(null);
              setRoute('history');
              await loadWorkspace();
            }}
          />
        )}

        {route === 'history' && (
          <div className="space-y-6 page-enter">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-[var(--ink)]">Scan History</h1>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                Every URL, live DOM, and screenshot scan saved locally to SQLite3.
              </p>
            </div>
            <div className="rounded-sm joy-card sticker-shadow overflow-hidden">
              {scans.length === 0 ? (
                <p className="p-10 text-sm text-[var(--ink-secondary)] text-center">
                  No scans recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border)]">
                  {scans.map((s) => {
                    const tone = riskTone(s.risk_score);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => openReport(s.id)}
                        className="w-full px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-[var(--surface-subtle)] transition cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[var(--ink)] truncate">{s.domain}</div>
                          <div className="text-xs text-[var(--ink-muted)] font-mono-data">
                            {s.source_type.toUpperCase()} · {s.finding_count ?? 0} findings · {formatDate(s.created_at)}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span
                            className="rounded-sm border px-2.5 py-0.5 text-xs font-bold font-mono-data"
                            style={{ background: tone.bg, color: tone.text, borderColor: `${tone.stroke}55` }}
                          >
                            {s.risk_score}/100
                          </span>
                          <ArrowRight size={15} className="text-[var(--ink-muted)]" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {route === 'watchlist' && (
          <div className="space-y-6 max-w-3xl page-enter">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-[var(--ink)]">Watchlist</h1>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                Track products showing "Only X left" claims to verify whether scarcity persists unchanged.
              </p>
            </div>
            <form onSubmit={handleAddWatch} className="flex gap-2">
              <input
                type="url"
                required
                value={watchUrl}
                onChange={(e) => setWatchUrl(e.target.value)}
                placeholder="http://127.0.0.1:7002"
                className="flex-1 rounded-sm border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2.5 text-sm text-[var(--ink)] font-mono-data focus:border-[var(--safe)]"
              />
              <button
                type="submit"
                className="rounded-sm bg-[var(--safe)] px-5 py-2.5 text-sm font-bold text-[#faf9f6] btn-bouncy cursor-pointer"
              >
                Track URL
              </button>
            </form>
            <div className="rounded-sm joy-card sticker-shadow divide-y divide-[var(--border)]">
              {watchlist.length === 0 ? (
                <p className="p-10 text-sm text-[var(--ink-secondary)] text-center">
                  Your watchlist is empty.
                </p>
              ) : (
                watchlist.map((w) => (
                  <div key={w.id} className="px-5 py-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[var(--ink)] truncate">{w.domain}</div>
                      <div className="text-xs text-[var(--ink-muted)] truncate font-mono-data">{w.url}</div>
                    </div>
                    <button
                      type="button"
                      aria-label="Remove watch item"
                      onClick={async () => {
                        await api.deleteWatchItem(w.id);
                        await loadWorkspace();
                      }}
                      className="text-[var(--ink-muted)] hover:text-[var(--danger)] btn-bouncy-soft cursor-pointer"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {route === 'notifications' && (
          <div className="space-y-6 max-w-3xl page-enter">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-[var(--ink)]">Alerts</h1>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                High-risk scan notifications stored locally.
              </p>
            </div>
            <div className="rounded-sm joy-card sticker-shadow divide-y divide-[var(--border)]">
              {notifications.length === 0 ? (
                <p className="p-10 text-sm text-[var(--ink-secondary)] text-center">
                  No alerts triggered yet.
                </p>
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="px-5 py-4 flex items-start justify-between gap-4">
                    <div>
                      <div className={`text-sm text-[var(--ink)] ${n.is_read ? 'font-medium' : 'font-bold'}`}>
                        {n.title}
                      </div>
                      <div className="text-sm text-[var(--ink-secondary)] mt-0.5">{n.message}</div>
                      <div className="text-xs text-[var(--ink-muted)] mt-1 font-mono-data">
                        {formatDate(n.created_at)}
                      </div>
                    </div>
                    {!n.is_read && (
                      <button
                        type="button"
                        onClick={async () => {
                          await api.markRead(n.id);
                          await loadWorkspace();
                        }}
                        className="inline-flex items-center gap-1 rounded-sm bg-[var(--safe-soft)] border border-[#b3c9c4] px-3 py-1 text-xs font-bold text-[var(--safe)] btn-bouncy-soft cursor-pointer"
                      >
                        <Check size={13} />
                        Mark read
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {route === 'model' && (
          <div className="space-y-6 max-w-3xl page-enter">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-[var(--ink)]">ML Model Metrics</h1>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                Zero-LLM classifier benchmarks on a stratified holdout and the 48-row Golden Eval Set.
              </p>
            </div>
            {!metrics?.available ? (
              <div className="rounded-sm joy-card p-8 text-sm text-[var(--ink-secondary)]">
                {metrics?.message || 'Run train_tfidf.py to populate model metrics.'}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-sm joy-card sticker-shadow p-6 card-pop">
                  <div className="text-base font-bold text-[var(--ink)]">{metrics.model_name}</div>
                  <div className="text-xs text-[var(--safe)] font-mono-data font-semibold mt-1">
                    {metrics.dataset_version} · trained in {metrics.train_seconds}s · {metrics.avg_inference_ms} ms/text
                  </div>
                  <div className="mt-5 overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-[var(--border-strong)] text-left text-xs font-mono-data font-semibold text-[var(--ink-muted)] uppercase">
                          <th className="py-2 pr-4">Split</th>
                          <th className="py-2 pr-4">Accuracy</th>
                          <th className="py-2 pr-4">Precision</th>
                          <th className="py-2 pr-4">Recall</th>
                          <th className="py-2">F1</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border)] font-mono-data">
                        <tr>
                          <td className="py-2.5 pr-4 font-sans font-semibold">Validation (20%)</td>
                          <td className="py-2.5 pr-4">{metrics.binary?.val.accuracy}</td>
                          <td className="py-2.5 pr-4">{metrics.binary?.val.precision}</td>
                          <td className="py-2.5 pr-4">{metrics.binary?.val.recall}</td>
                          <td className="py-2.5 text-[var(--safe)] font-bold">{metrics.binary?.val.f1}</td>
                        </tr>
                        <tr>
                          <td className="py-2.5 pr-4 font-sans font-semibold">Golden Eval (48)</td>
                          <td className="py-2.5 pr-4">{metrics.binary?.golden_eval.accuracy}</td>
                          <td className="py-2.5 pr-4">{metrics.binary?.golden_eval.precision}</td>
                          <td className="py-2.5 pr-4">{metrics.binary?.golden_eval.recall}</td>
                          <td className="py-2.5 text-[var(--warn)] font-bold">{metrics.binary?.golden_eval.f1}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
                {metrics.multiclass && (
                  <div className="rounded-sm joy-card sticker-shadow p-6 card-pop">
                    <div className="text-sm font-bold text-[var(--ink)] mb-2">
                      Multi-class CCPA Categories ({metrics.multiclass.supported_classes.length})
                    </div>
                    <div className="text-xs text-[var(--ink-secondary)] font-mono-data mb-3">
                      Val Macro-F1: {metrics.multiclass.val.macro_f1} · Golden Macro-F1:{' '}
                      {metrics.multiclass.golden_eval.macro_f1}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {metrics.multiclass.supported_classes.map((c) => (
                        <span
                          key={c}
                          className="rounded-sm bg-[var(--sky-soft)] border border-[var(--border)] px-2.5 py-0.5 text-xs font-mono-data font-semibold text-[var(--sky)]"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
