import React, { useEffect, useState } from 'react';
import { RotateCw, Headphones, AlertTriangle, CheckCircle2 } from 'lucide-react';

/** Crisp sharp interactive reload-diff lab right on the entry page. */
export const InteractiveMiniLab: React.FC = () => {
  const [seconds, setSeconds] = useState(299);
  const [stock, setStock] = useState(2);
  const [reloads, setReloads] = useState(0);
  const [addonChecked, setAddonChecked] = useState(true);
  const [caught, setCaught] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setSeconds((s) => (s > 0 ? s - 1 : 299));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');

  const simulateReload = () => {
    setSeconds(299);
    setStock((prev) => (prev === 2 ? 4 : prev === 4 ? 1 : 2));
    setReloads((r) => r + 1);
    setCaught(true);
  };

  return (
    <div className="relative rounded-sm joy-card sticker-shadow p-5 overflow-hidden card-pop">
      <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-[var(--border)]">
        <span className="text-[11px] font-mono-data text-[var(--ink-muted)] truncate">
          flashcart-demo.local · interactive check
        </span>
        <button
          type="button"
          onClick={simulateReload}
          className="inline-flex items-center gap-1.5 rounded-sm bg-[var(--ink)] px-3 py-1 text-[11px] font-semibold text-[#faf9f6] btn-bouncy-soft cursor-pointer"
        >
          <RotateCw size={11} />
          Simulate Reload
        </button>
      </div>

      <div className="flex items-center gap-4">
        <div className="h-14 w-14 shrink-0 rounded-sm bg-[#34495e] text-[#faf9f6] grid place-items-center">
          <Headphones size={24} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-bold text-[var(--ink)] truncate">
            SoundPulse Pro ANC Headphones
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <span className="rounded-sm bg-[var(--danger-soft)] border border-[#d6b3b3] px-2 py-0.5 text-xs font-semibold font-mono-data text-[var(--danger)]">
              Ends in {mm}:{ss}
            </span>
            <span className="rounded-sm bg-[var(--warn-soft)] border border-[#d8c3ab] px-2 py-0.5 text-xs font-semibold font-mono-data text-[var(--warn)]">
              Only {stock} left
            </span>
          </div>
        </div>
      </div>

      <label className="mt-3.5 flex items-center justify-between gap-2 rounded-sm bg-[var(--sun-soft)] border border-[#d4c8ae] px-3 py-2 text-xs font-medium text-[#4d3f22] cursor-pointer">
        <span className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={addonChecked}
            onChange={(e) => setAddonChecked(e.target.checked)}
            className="h-3.5 w-3.5 accent-[#942929]"
          />
          2-yr Extended Warranty (+₹499) pre-checked
        </span>
        {addonChecked ? (
          <AlertTriangle size={14} className="text-[var(--danger)] shrink-0" />
        ) : (
          <CheckCircle2 size={14} className="text-[var(--safe)] shrink-0" />
        )}
      </label>

      {caught && (
        <div
          key={reloads}
          className="absolute top-12 right-4 rounded-sm border border-[var(--danger)] bg-[var(--danger-soft)] px-2.5 py-1 text-[11px] font-bold font-mono-data text-[var(--danger)] anim-stamp"
        >
          FLAGGED · RESET #{reloads}
        </div>
      )}

      <p className="mt-2.5 text-[11px] text-[var(--ink-muted)]">
        {caught
          ? `Fresh reload reset timer to 04:59 and changed stock to "${stock} left".`
          : 'Click "Simulate Reload" to watch a fake timer reset in real time.'}
      </p>
    </div>
  );
};
