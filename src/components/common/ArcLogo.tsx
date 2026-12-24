import React from 'react';

interface ArcLogoProps {
  className?: string;
  height?: number;
}

/**
 * Biometric Arc symbol (#9CC8BA open circular arc + #F2F4F5 top-right dot)
 * paired cleanly with the geometric ΛRC 616 wordmark.
 */
export const ArcLogo: React.FC<ArcLogoProps> = ({ className = '', height = 20 }) => {
  const width = Math.round((height / 24) * 168);

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 168 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="ARC 616"
      className={`inline-block shrink-0 select-none text-[#F2F4F5] ${className}`}
    >
      {/* Mini Biometric Arc Symbol (270deg clockwise arc + crisp top-right dot) */}
      <path
        d="M19.5 12 A 8.5 8.5 0 1 1 11 3.5"
        stroke="#9CC8BA"
        strokeWidth="2.6"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="17.0" cy="6.0" r="1.7" fill="#F2F4F5" />

      {/* Geometric Λ (open inverted-V chevron, no crossbar) */}
      <path
        d="M31 20L39 4L47 20"
        stroke="currentColor"
        strokeWidth="2.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Bold wide geometric sans-serif RC 616 */}
      <text
        x="53"
        y="19.8"
        fill="currentColor"
        fontFamily="Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
        fontSize="18.5"
        fontWeight="700"
        letterSpacing="2.2"
      >
        RC 616
      </text>
    </svg>
  );
};
