import React, { useRef, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';
import {
  ArrowRight,
  ShieldAlert,
  ShieldCheck,
  Activity,
  Layers,
  Play,
  Globe,
  ImageUp,
  Loader2,
} from 'lucide-react';
import { api } from '../lib/api';
import type { DashboardSummary, ScanReport } from '../../../../packages/shared-types';
import { formatCategory, formatDate, riskTone } from '../lib/format';

interface OverviewViewProps {
  summary: DashboardSummary | null;
  loading: boolean;
  onOpenScan: (id: number) => void;
  onReportReady: (report: ScanReport) => void;
  onGoScanConsole: () => void;
  onSeedSample?: () => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  summary,
  loading,
  onOpenScan,
  onReportReady,
  onGoScanConsole,
  onSeedSample,
}) => {
  const [quickUrl, setQuickUrl] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleQuickUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickUrl.trim()) return;
    setScanError(null);
    setScanning(true);
    try {
      const report = await api.analyzeUrl({ url: quickUrl.trim(), reload_diff: true });
      setQuickUrl('');
      onReportReady(report);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'URL scan failed.');
    } finally {
      setScanning(false);
    }
  };

  const handleQuickFile = async (file: File | undefined) => {
    if (!file) return;
    setScanError(null);
    setScanning(true);
    try {
      const report = await api.analyzeScreenshot(file);
      onReportReady(report);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Screenshot upload failed.');
    } finally {
      setScanning(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  if (loading || !summary) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-10 w-60 rounded-sm bg-[var(--surface-subtle)]" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-sm bg-[var(--surface-subtle)]" />
          ))}
        </div>
      </div>
    );
  }

  const chartData = summary.by_category.map((row) => ({
    name: formatCategory(row.category),
    count: row.count,
  }));

  const stats = [
    { label: 'Total scans', value: summary.total_scans, icon: Layers, bg: 'var(--surface)', fg: 'var(--sky)', border: 'var(--border)' },
    { label: 'Avg risk score', value: `${summary.avg_risk_score}`, icon: Activity, bg: 'var(--surface)', fg: 'var(--warn)', border: 'var(--border)' },
    { label: 'High-risk pages', value: summary.high_risk_scans, icon: ShieldAlert, bg: 'var(--danger-soft)', fg: 'var(--danger)', border: '#d6b3b3' },
    { label: 'Patterns flagged', value: summary.total_findings, icon: ShieldCheck, bg: 'var(--safe-soft)', fg: 'var(--safe)', border: '#b3c9c4' },
  ];

  const barColors = ['#942929', '#8f5319', '#34495e', '#1f4b43', '#433c59'];

  return (
    <div className="space-y-6 page-enter">
      {/* Always-visible Quick Scan Strip: Paste URL OR Upload Screenshot right on Home */}
      <section className="rounded-sm joy-card sticker-shadow p-5 lg:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--ink)]">
            Scan a Link or Screenshot
          </h1>
          <button
            type="button"
            onClick={onGoScanConsole}
            className="text-xs font-semibold font-mono-data text-[var(--safe)] hover:underline cursor-pointer"
          >
            Open full Scan Console →
          </button>
        </div>

        <form onSubmit={handleQuickUrl} className="grid md:grid-cols-[1fr_auto_auto] gap-2.5 items-stretch">
          <div className="relative flex items-center">
            <Globe size={16} className="absolute left-3 text-[var(--ink-muted)] pointer-events-none" />
            <input
              type="url"
              value={quickUrl}
              onChange={(e) => setQuickUrl(e.target.value)}
              placeholder="Paste product link (e.g. https://www.amazon.in/... or http://127.0.0.1:7002)"
              className="w-full rounded-sm border border-[var(--border-strong)] bg-[var(--canvas)] pl-9 pr-3.5 py-2.5 text-sm font-mono-data text-[var(--ink)] focus:border-[var(--safe)]"
            />
          </div>

          <button
            type="submit"
            disabled={scanning || !quickUrl.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-sm bg-[var(--safe)] px-5 py-2.5 text-sm font-bold text-[#faf9f6] btn-bouncy disabled:opacity-55 cursor-pointer whitespace-nowrap"
          >
            {scanning ? <Loader2 size={15} className="animate-spin" /> : <Globe size={15} />}
            {scanning ? 'Scanning…' : 'Scan Link'}
          </button>

          <button
            type="button"
            disabled={scanning}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 rounded-sm bg-[var(--ink)] px-5 py-2.5 text-sm font-bold text-[#faf9f6] btn-bouncy disabled:opacity-55 cursor-pointer whitespace-nowrap"
          >
            <ImageUp size={15} />
            Upload Screenshot
          </button>

          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => handleQuickFile(e.target.files?.[0])}
          />
        </form>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--ink-muted)]">
          <span>Quick links:</span>
          <button
            type="button"
            onClick={() => setQuickUrl('http://127.0.0.1:7002')}
            className="font-mono-data font-semibold text-[var(--danger)] hover:underline cursor-pointer"
          >
            Dark Demo Store (:7002)
          </button>
          <button
            type="button"
            onClick={() => setQuickUrl('http://127.0.0.1:7002/clean.html')}
            className="font-mono-data font-semibold text-[var(--safe)] hover:underline cursor-pointer"
          >
            Honest Store (:7002/clean.html)
          </button>
          <span className="ml-auto font-mono-data hidden sm:inline">PNG / JPG / WebP · Max 10 MB</span>
        </div>

        {scanError && (
          <p className="mt-2.5 text-xs font-semibold text-[var(--danger)]" role="alert">
            {scanError}
          </p>
        )}
      </section>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s, idx) => {
          const Icon = s.icon;
          return (
            <div
              key={s.label}
              className="group rounded-sm p-5 border card-pop anim-bounce-in"
              style={{
                background: s.bg,
                borderColor: s.border,
                animationDelay: `${idx * 60}ms`,
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide font-mono-data" style={{ color: s.fg }}>
                  {s.label}
                </span>
                <Icon size={16} style={{ color: s.fg }} className="hover-wiggle" />
              </div>
              <div className="mt-3 text-4xl font-bold tracking-tight font-mono-data text-[var(--ink)]">
                {s.value}
              </div>
            </div>
          );
        })}
      </div>

      {summary.total_scans === 0 ? (
        <section className="rounded-sm joy-card p-8 lg:p-10 text-center anim-bounce-in">
          <h2 className="text-lg font-bold text-[var(--ink)]">No scans recorded yet</h2>
          <p className="mt-2 text-sm text-[var(--ink-secondary)] max-w-md mx-auto">
            Paste a product URL or upload a screenshot above — or load 3 sample scans to inspect charts and domain metrics.
          </p>
          <div className="mt-5 flex flex-wrap gap-3 justify-center">
            {onSeedSample && (
              <button
                type="button"
                onClick={onSeedSample}
                className="inline-flex items-center gap-2 rounded-sm bg-[var(--safe)] px-5 py-2.5 text-sm font-bold text-[#faf9f6] btn-bouncy cursor-pointer"
              >
                <Play size={14} fill="currentColor" />
                Load 3 Sample Scans
              </button>
            )}
            <button
              type="button"
              onClick={onGoScanConsole}
              className="inline-flex items-center gap-2 rounded-sm bg-[var(--ink)] px-5 py-2.5 text-sm font-bold text-[#faf9f6] btn-bouncy cursor-pointer"
            >
              Open Scan Console
              <ArrowRight size={14} />
            </button>
          </div>
        </section>
      ) : (
        <div className="grid lg:grid-cols-[1.25fr_0.75fr] gap-6">
          <section className="rounded-sm joy-card sticker-shadow p-6 card-pop">
            <h2 className="text-base font-bold tracking-tight text-[var(--ink)] mb-4">
              Dark Patterns by Category
            </h2>
            <div className="h-[270px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical" margin={{ left: 10, right: 20 }}>
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#6e727a' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={155}
                    tick={{ fontSize: 12, fill: '#1b1d21', fontWeight: 500 }}
                  />
                  <Tooltip
                    contentStyle={{
                      background: '#faf9f6',
                      borderRadius: '2px',
                      border: '1px solid #9f9a90',
                      color: '#1b1d21',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" radius={[0, 2, 2, 0]}>
                    {chartData.map((entry, idx) => (
                      <Cell key={entry.name} fill={barColors[idx % barColors.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="rounded-sm joy-card sticker-shadow p-6 card-pop">
            <h2 className="text-base font-bold tracking-tight text-[var(--ink)] mb-4">
              Most Flagged Domains
            </h2>
            <div className="divide-y divide-[var(--border)]">
              {summary.top_domains.map((d) => {
                const tone = riskTone(d.avg_risk);
                return (
                  <div key={d.domain} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--ink)] truncate">{d.domain}</div>
                      <div className="text-xs text-[var(--ink-muted)] font-mono-data">
                        {d.scan_count} scan{d.scan_count === 1 ? '' : 's'}
                      </div>
                    </div>
                    <span
                      className="rounded-sm border px-2.5 py-0.5 text-xs font-bold font-mono-data"
                      style={{ background: tone.bg, color: tone.text, borderColor: `${tone.stroke}55` }}
                    >
                      {d.avg_risk}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {summary.recent_scans.length > 0 && (
        <section className="rounded-sm joy-card sticker-shadow overflow-hidden card-pop">
          <div className="px-6 py-4 border-b border-[var(--border)] flex items-center justify-between">
            <h2 className="text-base font-bold tracking-tight text-[var(--ink)]">Recent Scans</h2>
            <span className="text-xs font-mono-data text-[var(--ink-muted)]">Click any row for report</span>
          </div>
          <div className="divide-y divide-[var(--border)]">
            {summary.recent_scans.map((s) => {
              const tone = riskTone(s.risk_score);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onOpenScan(s.id)}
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
        </section>
      )}
    </div>
  );
};
