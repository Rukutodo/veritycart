import React, { useEffect, useState } from 'react';
import { riskTone } from '../lib/format';

interface RiskGaugeProps {
  score: number;
  size?: number;
}

/** Crisp architectural risk gauge with muted tones & animated count-up. */
export const RiskGauge: React.FC<RiskGaugeProps> = ({ score, size = 200 }) => {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const [displayScore, setDisplayScore] = useState(0);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(false);
    const raf1 = requestAnimationFrame(() => setMounted(true));

    const start = performance.now();
    const duration = 760;
    let rafId = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayScore(Math.round(clamped * eased));
      if (t < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(rafId);
    };
  }, [clamped]);

  const tone = riskTone(clamped);
  const r = 70;
  const cx = 90;
  const cy = 86;
  const circumference = Math.PI * r;
  const dashOffset = mounted ? circumference * (1 - clamped / 100) : circumference;

  return (
    <div className="flex flex-col items-center">
      <svg
        width={size}
        height={Math.round(size * 0.6)}
        viewBox="0 0 180 108"
        aria-label={`Risk score ${clamped} out of 100, ${tone.label}`}
      >
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="#dcd7ce"
          strokeWidth="12"
          strokeLinecap="butt"
        />
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke={tone.stroke}
          strokeWidth="12"
          strokeLinecap="butt"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 820ms cubic-bezier(0.34, 1.38, 0.64, 1)' }}
        />
        <text
          x={cx}
          y={cy - 14}
          textAnchor="middle"
          fill="#1b1d21"
          className="font-mono-data"
          style={{ fontSize: '36px', fontWeight: 600 }}
        >
          {displayScore}
        </text>
        <text
          x={cx}
          y={cy + 6}
          textAnchor="middle"
          fill="#6e727a"
          style={{ fontSize: '11px', fontWeight: 500 }}
        >
          out of 100
        </text>
      </svg>
      <span
        className={`mt-1 inline-flex items-center rounded-sm px-3 py-1 text-xs font-bold uppercase tracking-wider font-mono-data anim-pop-badge ${
          tone.kind === 'danger' ? 'anim-pulse-danger' : tone.kind === 'safe' ? 'anim-pulse-safe' : ''
        }`}
        style={{
          background: tone.bg,
          color: tone.text,
          border: `1px solid ${tone.stroke}66`,
          animationDelay: '300ms',
        }}
      >
        {tone.label}
      </span>
    </div>
  );
};
