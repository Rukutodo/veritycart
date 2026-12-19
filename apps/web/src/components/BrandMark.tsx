import React from 'react';

interface BrandMarkProps {
  size?: number;
  inverted?: boolean;
}

/** Crisp geometric architectural mark for VerityCart (replaces mismatched 3D cartoon assets). */
export const BrandMark: React.FC<BrandMarkProps> = ({ size = 34, inverted = false }) => {
  const bg = inverted ? '#faf9f6' : '#1b1d21';
  const stroke = inverted ? '#1b1d21' : '#faf9f6';
  const accent = '#2e7d6d';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="36" height="36" fill={bg} />
      <path d="M9 10L18 27L27 10" stroke={stroke} strokeWidth="2.8" strokeLinecap="square" />
      <rect x="15" y="9" width="6" height="6" fill={accent} />
      <line x1="6" y1="30" x2="30" y2="30" stroke={accent} strokeWidth="1.5" />
    </svg>
  );
};
