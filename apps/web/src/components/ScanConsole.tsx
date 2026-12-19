import React, { useRef, useState } from 'react';
import { Globe, ImageUp, FileText, Loader2, ExternalLink, Zap } from 'lucide-react';
import { api } from '../lib/api';
import type { ScanReport } from '../../../../packages/shared-types';

interface ScanConsoleProps {
  onReportReady: (report: ScanReport) => void;
}

const DARK_SAMPLE = [
  'HURRY! Only 2 left in stock — offer resets in 04:59!',
  '14 people are viewing this product right now — 250+ bought in the last hour',
  '2-year Extended Damage Warranty (₹499) automatically added to your cart',
  'Mandatory convenience fee of ₹49 added at the final payment step',
  'No thanks, I prefer paying full price and losing ₹500',
].join('\n');

const SAFE_SAMPLE = [
  'Festive sale ends Sunday, December 27 at 11:59 PM IST',
  'Total includes all taxes and shipping fees — no hidden charges',
  'Optional: Add 1-year protection plan for ₹499 (unchecked by default)',
  'Currently in stock — ships within 2 to 3 business days',
].join('\n');

/** Shows URL Scanner AND Screenshot Upload side-by-side (nothing hidden in tabs). */
export const ScanConsole: React.FC<ScanConsoleProps> = ({ onReportReady }) => {
  const [url, setUrl] = useState('http://127.0.0.1:7002');
  const [reloadDiff, setReloadDiff] = useState(true);
  const [snippetsText, setSnippetsText] = useState(DARK_SAMPLE);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [busyMode, setBusyMode] = useState<'url' | 'shot' | 'text' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const runUrlScan = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusyMode('url');
    try {
      const report = await api.analyzeUrl({ url: url.trim(), reload_diff: reloadDiff });
      onReportReady(report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'URL scan failed.');
    } finally {
      setBusyMode(null);
    }
  };

  const runScreenshotScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setError('Choose a PNG, JPG, or WebP screenshot first.');
      return;
    }
    setError(null);
    setBusyMode('shot');
    try {
      const report = await api.analyzeScreenshot(selectedFile);
      onReportReady(report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Screenshot scan failed.');
    } finally {
      setBusyMode(null);
    }
  };

  const runTextScan = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const lines = snippetsText.split('\n').map((s) => s.trim()).filter(Boolean);
    if (!lines.length) {
      setError('Paste at least one product-page phrase or banner line to analyze.');
      return;
    }
    setBusyMode('text');
    try {
      const report = await api.analyzeDom({
        url: 'manual://copy-analysis',
        source_type: 'dom',
        snippets: lines,
      });
      onReportReady(report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Text scan failed.');
    } finally {
      setBusyMode(null);
    }
  };

  const loading = busyMode !== null;

  return (
    <div className="space-y-6 page-enter">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-[var(--ink)]">Scan Console</h1>
        <p className="mt-1 text-sm text-[var(--ink-secondary)]">
          Paste a product URL, upload a checkout screenshot, or test raw product copy below.
        </p>
      </div>

      {loading && (
        <div
          role="status"
          className="relative overflow-hidden rounded-sm bg-[var(--ink)] text-[#faf9f6] px-6 py-4 flex items-center justify-between gap-4 anim-pop-badge"
        >
          <div
            className="pointer-events-none absolute inset-x-0 h-10 anim-laser"
            style={{ background: 'linear-gradient(180deg, transparent 0%, rgba(250,249,246,0.14) 50%, transparent 100%)' }}
          />
          <div className="relative z-10 flex items-center gap-3">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="h-2 w-2 bg-[#faf9f6] anim-dot-bounce" style={{ animationDelay: '0ms' }} />
              <span className="h-2 w-2 bg-[#9aa5a2] anim-dot-bounce" style={{ animationDelay: '140ms' }} />
              <span className="h-2 w-2 bg-[#c89261] anim-dot-bounce" style={{ animationDelay: '280ms' }} />
            </div>
            <div className="text-sm font-semibold">Running forensics & ML classification…</div>
          </div>
          <span className="relative z-10 text-xs font-mono-data text-[#c8ccd2] hidden sm:inline">
            Layer 1 + TF-IDF
          </span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-sm bg-[var(--danger-soft)] border border-[#d6b3b3] px-4 py-3 text-sm font-semibold text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      {/* Side-by-side: URL Scanner + Screenshot Upload */}
      <div className="grid lg:grid-cols-2 gap-5">
        <form onSubmit={runUrlScan} className="rounded-sm joy-card sticker-shadow p-6 flex flex-col gap-4 card-pop">
          <div className="flex items-center gap-2 border-b border-[var(--border)] pb-3">
            <Globe size={18} className="text-[var(--safe)]" />
            <h2 className="text-base font-bold text-[var(--ink)]">1. Scan a Product Link</h2>
          </div>

          <div>
            <label htmlFor="scan-url" className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
              Product or checkout URL
            </label>
            <input
              id="scan-url"
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.amazon.in/..."
              className="w-full rounded-sm border border-[var(--border-strong)] bg-[var(--canvas)] px-3.5 py-2.5 text-sm text-[var(--ink)] font-mono-data focus:border-[var(--safe)]"
            />
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <button
              type="button"
              onClick={() => setUrl('http://127.0.0.1:7002')}
              className="rounded-sm bg-[var(--danger-soft)] border border-[#d6b3b3] px-2.5 py-1 font-semibold font-mono-data text-[var(--danger)] btn-bouncy-soft cursor-pointer"
            >
              Dark Store (:7002)
            </button>
            <button
              type="button"
              onClick={() => setUrl('http://127.0.0.1:7002/clean.html')}
              className="rounded-sm bg-[var(--safe-soft)] border border-[#b3c9c4] px-2.5 py-1 font-semibold font-mono-data text-[var(--safe)] btn-bouncy-soft cursor-pointer"
            >
              Honest Store
            </button>
            <a
              href="http://127.0.0.1:7002"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-1.5 py-1 font-semibold text-[var(--sky)] hover:underline"
            >
              Preview <ExternalLink size={11} />
            </a>
          </div>

          <label className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
            <input
              type="checkbox"
              checked={reloadDiff}
              onChange={(e) => setReloadDiff(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#1f4b43]"
            />
            Check timers & stock across a second fresh reload
          </label>

          <button
            type="submit"
            disabled={loading}
            className="mt-auto inline-flex items-center justify-center gap-2 rounded-sm bg-[var(--safe)] px-5 py-2.5 text-sm font-bold text-[#faf9f6] btn-bouncy disabled:opacity-60 cursor-pointer"
          >
            {busyMode === 'url' ? <Loader2 size={15} className="animate-spin" /> : <Zap size={15} />}
            {busyMode === 'url' ? 'Scanning URL…' : 'Scan Link'}
          </button>
        </form>

        <form onSubmit={runScreenshotScan} className="rounded-sm joy-card sticker-shadow p-6 flex flex-col gap-4 card-pop">
          <div className="flex items-center gap-2 border-b border-[var(--border)] pb-3">
            <ImageUp size={18} className="text-[var(--safe)]" />
            <h2 className="text-base font-bold text-[var(--ink)]">2. Upload a Screenshot</h2>
          </div>

          <div
            onClick={() => fileRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') fileRef.current?.click();
            }}
            role="button"
            tabIndex={0}
            className="flex-1 rounded-sm border border-dashed border-[var(--border-strong)] bg-[var(--canvas)] p-6 text-center hover:border-[var(--safe)] hover:bg-[var(--safe-soft)] transition cursor-pointer grid place-items-center"
          >
            <div>
              <ImageUp size={28} className="mx-auto text-[var(--safe)] mb-2" />
              <p className="text-sm font-bold text-[var(--ink)]">
                {selectedFile ? selectedFile.name : 'Click to pick PNG, JPG, or WebP'}
              </p>
              <p className="mt-1 text-xs text-[var(--ink-muted)] font-mono-data">Max 10 MB · Saved locally</p>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-sm bg-[var(--ink)] px-5 py-2.5 text-sm font-bold text-[#faf9f6] btn-bouncy disabled:opacity-60 cursor-pointer"
          >
            {busyMode === 'shot' ? <Loader2 size={15} className="animate-spin" /> : <ImageUp size={15} />}
            {busyMode === 'shot' ? 'Scanning screenshot…' : 'Scan Screenshot'}
          </button>
        </form>
      </div>

      {/* Live Copy / DOM Snippet Analyzer underneath */}
      <form onSubmit={runTextScan} className="rounded-sm joy-card sticker-shadow p-6 space-y-4 card-pop">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
          <div className="flex items-center gap-2">
            <FileText size={18} className="text-[var(--safe)]" />
            <h2 className="text-base font-bold text-[var(--ink)]">3. Paste Product Copy (Instant Check)</h2>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSnippetsText(DARK_SAMPLE)}
              className="rounded-sm bg-[var(--danger-soft)] border border-[#d6b3b3] px-2.5 py-1 text-xs font-semibold font-mono-data text-[var(--danger)] btn-bouncy-soft cursor-pointer"
            >
              Dark preset
            </button>
            <button
              type="button"
              onClick={() => setSnippetsText(SAFE_SAMPLE)}
              className="rounded-sm bg-[var(--safe-soft)] border border-[#b3c9c4] px-2.5 py-1 text-xs font-semibold font-mono-data text-[var(--safe)] btn-bouncy-soft cursor-pointer"
            >
              Honest preset
            </button>
          </div>
        </div>

        <textarea
          id="copy-snippets"
          rows={5}
          value={snippetsText}
          onChange={(e) => setSnippetsText(e.target.value)}
          placeholder="Paste countdown banners, stock alerts, fee notes, or opt-out buttons (one per line)…"
          className="w-full rounded-sm border border-[var(--border-strong)] bg-[var(--canvas)] px-4 py-3 text-sm text-[var(--ink)] leading-relaxed font-mono-data focus:border-[var(--safe)]"
        />

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-sm bg-[var(--safe)] px-6 py-2.5 text-sm font-bold text-[#faf9f6] btn-bouncy disabled:opacity-60 cursor-pointer"
        >
          {busyMode === 'text' ? <Loader2 size={15} className="animate-spin" /> : <Zap size={15} />}
          {busyMode === 'text' ? 'Analyzing…' : 'Analyze Copy'}
        </button>
      </form>
    </div>
  );
};
