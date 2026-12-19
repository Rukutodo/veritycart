import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { ScanReport } from '../../../../packages/shared-types';
import { fetchProtectedImageUrl, api } from '../lib/api';
import { formatCategory, formatDate, severityStyle } from '../lib/format';
import { RiskGauge } from './RiskGauge';

interface ReportViewProps {
  report: ScanReport;
  onBack: () => void;
  onDeleted: (id: number) => void;
}

export const ReportView: React.FC<ReportViewProps> = ({ report, onBack, onDeleted }) => {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [watchSaved, setWatchSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const target = report.annotated_image_url || report.original_image_url;
    if (!target) {
      setImageSrc(null);
      return;
    }
    fetchProtectedImageUrl(target)
      .then((src) => {
        if (active) setImageSrc(src);
      })
      .catch(() => {
        if (active) setImageSrc(null);
      });
    return () => {
      active = false;
    };
  }, [report.annotated_image_url, report.original_image_url]);

  const handleWatch = async () => {
    if (!report.url) return;
    setBusy(true);
    try {
      await api.addWatchItem({ url: report.url });
      setWatchSaved(true);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await api.deleteScan(report.id);
      onDeleted(report.id);
    } finally {
      setBusy(false);
    }
  };

  const diff = report.reload_diff;

  return (
    <div className="space-y-6 page-enter">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-sm joy-card px-3.5 py-1.5 text-sm font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink)] btn-bouncy-soft cursor-pointer"
        >
          <ArrowLeft size={15} />
          Back
        </button>
        <div className="flex items-center gap-2">
          {report.url && report.source_type === 'url' && (
            <button
              type="button"
              disabled={busy || watchSaved}
              onClick={handleWatch}
              className="inline-flex items-center gap-1.5 rounded-sm bg-[var(--sun-soft)] border border-[#d4c8ae] px-3.5 py-1.5 text-sm font-semibold text-[#4d3f22] btn-bouncy-soft disabled:opacity-60 cursor-pointer"
            >
              {watchSaved ? <CheckCircle2 size={14} className="text-[var(--safe)]" /> : <BookmarkPlus size={14} />}
              {watchSaved ? 'Watchlisted' : 'Watch URL'}
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={handleDelete}
            aria-label="Delete report"
            className="inline-flex items-center gap-1.5 rounded-sm bg-[var(--danger-soft)] border border-[#d6b3b3] px-3.5 py-1.5 text-sm font-semibold text-[var(--danger)] btn-bouncy-soft cursor-pointer"
          >
            <Trash2 size={14} />
            Delete
          </button>
        </div>
      </div>

      <section className="relative rounded-sm joy-card sticker-shadow p-6 lg:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 overflow-visible">
        <div className="space-y-2.5 max-w-2xl relative z-10">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--ink)]">
            {report.verdict}
          </h1>
          <p className="text-sm text-[var(--ink-secondary)] break-all">
            {report.url || report.domain}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 text-xs text-[var(--ink-muted)] font-mono-data">
            <span className="rounded-sm bg-[var(--surface-subtle)] border border-[var(--border)] px-2 py-0.5 font-semibold text-[var(--ink)]">
              {report.source_type.toUpperCase()}
            </span>
            <span>FINDINGS: {report.findings.length}</span>
            <span>{formatDate(report.created_at)}</span>
            {report.ml_enabled === false && (
              <span className="text-[var(--warn)]">ML pending — Layer 1 active</span>
            )}
          </div>
        </div>
        <div className="relative shrink-0 z-10">
          <RiskGauge score={report.risk_score} size={200} />
        </div>
      </section>

      {diff && (diff.timer_reset_detected || diff.stock_randomized_detected || diff.timers_load_1.length > 0) && (
        <section className="rounded-sm joy-card sticker-shadow p-6 card-pop anim-bounce-in">
          <div className="flex items-center gap-2 mb-4">
            <RefreshCw size={17} className="text-[var(--safe)]" />
            <h2 className="text-base font-bold tracking-tight text-[var(--ink)]">Before vs. After Reload Proof</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-strong)] text-left text-xs font-mono-data font-semibold text-[var(--ink-muted)] uppercase">
                  <th className="py-2 pr-4">Signal</th>
                  <th className="py-2 pr-4">Session 1</th>
                  <th className="py-2 pr-4">Fresh Session 2</th>
                  <th className="py-2">Verification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[var(--ink)]">Countdown Timer</td>
                  <td className="py-3 pr-4 font-mono-data">{diff.timers_load_1[0] || 'None'}</td>
                  <td className="py-3 pr-4 font-mono-data">{diff.timers_load_2[0] || 'None'}</td>
                  <td className="py-3">
                    {diff.timer_reset_detected ? (
                      <span className="inline-flex rounded-sm border border-[#d6b3b3] px-2.5 py-0.5 text-xs font-bold font-mono-data bg-[var(--danger-soft)] text-[var(--danger)] anim-pop-badge">
                        RESET DETECTED
                      </span>
                    ) : (
                      <span className="inline-flex rounded-sm border border-[#b3c9c4] px-2.5 py-0.5 text-xs font-bold font-mono-data bg-[var(--safe-soft)] text-[var(--safe)]">
                        NO RESET
                      </span>
                    )}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[var(--ink)]">Stock Counter</td>
                  <td className="py-3 pr-4 font-mono-data">
                    {diff.stocks_load_1[0] ? `Only ${diff.stocks_load_1[0]} left` : 'None'}
                  </td>
                  <td className="py-3 pr-4 font-mono-data">
                    {diff.stocks_load_2[0] ? `Only ${diff.stocks_load_2[0]} left` : 'None'}
                  </td>
                  <td className="py-3">
                    {diff.stock_randomized_detected ? (
                      <span className="inline-flex rounded-sm border border-[#d6b3b3] px-2.5 py-0.5 text-xs font-bold font-mono-data bg-[var(--danger-soft)] text-[var(--danger)] anim-pop-badge">
                        CHANGED ON RELOAD
                      </span>
                    ) : (
                      <span className="inline-flex rounded-sm border border-[#b3c9c4] px-2.5 py-0.5 text-xs font-bold font-mono-data bg-[var(--safe-soft)] text-[var(--safe)]">
                        CONSISTENT
                      </span>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {imageSrc && (
        <section className="rounded-sm joy-card sticker-shadow p-6 card-pop">
          <h2 className="text-base font-bold tracking-tight text-[var(--ink)] mb-4">
            {report.annotated_image_url ? 'Annotated Screenshot Evidence' : 'Uploaded Screenshot'}
          </h2>
          <img
            src={imageSrc}
            alt="Analyzed e-commerce screenshot"
            className="w-full max-h-[520px] object-contain rounded-sm border border-[var(--border)] bg-[var(--canvas)]"
          />
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-base font-bold tracking-tight text-[var(--ink)]">
          Detected Evidence ({report.findings.length})
        </h2>

        {report.findings.length === 0 ? (
          <div className="rounded-sm joy-card sticker-shadow p-10 text-center anim-bounce-in">
            <CheckCircle2 size={32} className="mx-auto text-[var(--safe)] mb-2" />
            <p className="font-bold text-[var(--ink)] text-base">No manipulative patterns flagged</p>
            <p className="mt-1 text-sm text-[var(--ink-secondary)]">
              This content reads like standard, transparent e-commerce copy.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {report.findings.map((f, idx) => {
              const sev = severityStyle(f.severity);
              return (
                <article
                  key={f.id}
                  className="group rounded-sm joy-card p-5 lg:p-6 space-y-2.5 card-pop anim-bounce-in"
                  style={{ animationDelay: `${Math.min(idx * 65, 360)}ms` }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <AlertTriangle size={15} className="hover-wiggle" style={{ color: sev.text }} />
                      <h3 className="text-sm font-bold text-[var(--ink)]">
                        {formatCategory(f.category)}
                      </h3>
                      <span
                        className="rounded-sm border px-2 py-0.5 text-[11px] font-bold uppercase font-mono-data anim-pop-badge"
                        style={{
                          background: sev.bg,
                          color: sev.text,
                          borderColor: `${sev.text}44`,
                          animationDelay: `${Math.min(idx * 65 + 120, 460)}ms`,
                        }}
                      >
                        {sev.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)] font-mono-data">
                      <span className="rounded-sm bg-[var(--sky-soft)] border border-[var(--border)] px-2 py-0.5 font-semibold text-[var(--sky)]">
                        {f.source_layer.toUpperCase()}
                      </span>
                      <span>{Math.round(f.confidence * 100)}% conf</span>
                    </div>
                  </div>

                  <blockquote className="rounded-sm bg-[var(--canvas)] border border-[var(--border)] px-4 py-2.5 text-sm text-[var(--ink)] font-mono-data">
                    “{f.evidence_text}”
                  </blockquote>

                  <p className="text-sm text-[var(--ink-secondary)] leading-relaxed max-w-[72ch]">
                    {f.explanation}
                  </p>
                  <p className="text-sm font-semibold text-[var(--safe)]">
                    Action: <span className="font-normal text-[var(--ink)]">{f.advice}</span>
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
