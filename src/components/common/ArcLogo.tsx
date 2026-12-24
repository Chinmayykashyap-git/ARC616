import React from 'react';

interface ArcLogoProps {
  className?: string;
  height?: number;
}

/**
 * Geometric ΛRC 616 wordmark:
 * - Clean inverted-V chevron (Λ, no crossbar) with rounded stroke caps/joins
 * - Wide geometric sans-serif "RC 616" with balanced tracking
 */
export const ArcLogo: React.FC<ArcLogoProps> = ({ className = '', height = 20 }) => {
  const width = Math.round((height / 24) * 144);

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 144 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="ARC 616"
      className={`inline-block shrink-0 select-none text-[#F2F4F5] ${className}`}
    >
      {/* Geometric Λ (inverted-V chevron, no crossbar) */}
      <path
        d="M3 20.5L11.5 3.5L20 20.5"
        stroke="currentColor"
        strokeWidth="2.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Bold wide geometric sans-serif RC 616 */}
      <text
        x="26.5"
        y="20.2"
        fill="currentColor"
        fontFamily="Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
        fontSize="19.5"
        fontWeight="700"
        letterSpacing="2.4"
      >
        RC 616
      </text>
    </svg>
  );
};
