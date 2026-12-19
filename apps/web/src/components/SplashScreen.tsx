import React, { useEffect, useState } from 'react';
import { BrandMark } from './BrandMark';

interface SplashScreenProps {
  onDone: () => void;
}

/** Crisp architectural splash screen with geometric emblem & hairline scan progress. */
export const SplashScreen: React.FC<SplashScreenProps> = ({ onDone }) => {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const exitTimer = window.setTimeout(() => setExiting(true), 1200);
    const doneTimer = window.setTimeout(onDone, 1500);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onDone]);

  const handleSkip = () => {
    if (exiting) return;
    setExiting(true);
    window.setTimeout(onDone, 240);
  };

  return (
    <div
      onClick={handleSkip}
      role="status"
      aria-label="Loading VerityCart"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#f2f0ec] text-[#1b1d21] cursor-pointer select-none ${
        exiting ? 'anim-splash-exit' : ''
      }`}
    >
      <div className="relative h-24 w-24 grid place-items-center">
        <span className="absolute inset-0 border border-[#1f4b43]/35 anim-ripple" />
        <div className="relative anim-bounce-in">
          <BrandMark size={64} />
        </div>
      </div>

      <h1
        className="mt-5 text-3xl font-bold tracking-[-0.03em] anim-bounce-in"
        style={{ animationDelay: '100ms' }}
      >
        Verity<span className="text-[#1f4b43]">Cart</span>
      </h1>

      <p
        className="mt-1.5 text-xs font-mono-data uppercase tracking-widest text-[#6c7078] anim-bounce-in"
        style={{ animationDelay: '180ms' }}
      >
        Dark pattern & scarcity verification
      </p>

      <div className="mt-6 h-[2px] w-44 bg-[#d0ccc3] overflow-hidden">
        <div
          className="h-full origin-left bg-[#1f4b43]"
          style={{ animation: 'vc-line-draw 1150ms cubic-bezier(0.22, 1, 0.36, 1) forwards' }}
        />
      </div>
    </div>
  );
};
