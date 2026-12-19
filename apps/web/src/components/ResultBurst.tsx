import React, { useMemo } from 'react';

interface ResultBurstProps {
  tone: 'safe' | 'warn' | 'danger';
  triggerKey: number | string;
}

/** Subtle crisp geometric spark burst using muted editorial palette. */
export const ResultBurst: React.FC<ResultBurstProps> = ({ tone, triggerKey }) => {
  const palette =
    tone === 'safe'
      ? ['#1f4b43', '#496e67', '#8aa39d', '#34495e']
      : tone === 'danger'
        ? ['#942929', '#b55656', '#8f5319', '#4c5058']
        : ['#8f5319', '#b58450', '#4c5058', '#8c6b2f'];

  const particles = useMemo(() => {
    const count = 18;
    return Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 + ((i * 17) % 10) * 0.04;
      const dist = 62 + ((i * 31) % 85);
      return {
        id: `${triggerKey}-${i}`,
        tx: `${Math.round(Math.cos(angle) * dist)}px`,
        ty: `${Math.round(Math.sin(angle) * dist)}px`,
        rot: `${((i % 2 === 0 ? 1 : -1) * (90 + ((i * 37) % 160)))}deg`,
        size: 5 + (i % 3) * 2,
        color: palette[i % palette.length],
        delay: `${(i % 5) * 26}ms`,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [triggerKey, tone]);

  return (
    <div
      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible"
      aria-hidden="true"
    >
      {particles.map((p) => (
        <span
          key={p.id}
          className="absolute anim-confetti"
          style={
            {
              width: p.size,
              height: p.size,
              borderRadius: '1px',
              background: p.color,
              animationDelay: p.delay,
              '--tx': p.tx,
              '--ty': p.ty,
              '--rot': p.rot,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};
