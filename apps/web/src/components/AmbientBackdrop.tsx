import React, { useEffect, useState } from 'react';

/**
 * Restrained architectural warm-stone ambient wash:
 *  - Muted sage / warm linen / slate-fog slow drifting light fields
 *  - Subtle cursor illumination (no bright colors, no cluttered shapes)
 */
export const AmbientBackdrop: React.FC = () => {
  const [cursor, setCursor] = useState({ x: 50, y: 30 });

  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;
    let raf = 0;
    const onMove = (e: MouseEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        setCursor({
          x: Math.round((e.clientX / window.innerWidth) * 1000) / 10,
          y: Math.round((e.clientY / window.innerHeight) * 1000) / 10,
        });
      });
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('mousemove', onMove);
    };
  }, []);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
      style={{
        background: 'linear-gradient(145deg, #f3f1ed 0%, #eae7e1 52%, #e6e9eb 100%)',
      }}
    >
      <div
        className="absolute -top-44 -left-36 h-[640px] w-[640px] opacity-45 blur-[130px] anim-orb-a"
        style={{ background: 'radial-gradient(circle, #c9d6d1 0%, transparent 72%)' }}
      />
      <div
        className="absolute top-1/4 -right-40 h-[620px] w-[620px] opacity-40 blur-[130px] anim-orb-b"
        style={{ background: 'radial-gradient(circle, #dfd6c7 0%, transparent 72%)' }}
      />
      <div
        className="absolute -bottom-44 left-1/3 h-[580px] w-[580px] opacity-40 blur-[130px] anim-orb-c"
        style={{ background: 'radial-gradient(circle, #cfd7de 0%, transparent 72%)' }}
      />
      <div
        className="absolute inset-0 transition-[background] duration-300 ease-out"
        style={{
          background: `radial-gradient(560px circle at ${cursor.x}% ${cursor.y}%, rgba(255, 254, 250, 0.52), transparent 65%)`,
        }}
      />
    </div>
  );
};
