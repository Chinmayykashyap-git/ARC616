import React from 'react';

interface ArcLogoProps {
  className?: string;
  height?: number;
}

/**
 * Standalone geometric ΛRC 616 wordmark:
 * - Clean inverted-V chevron (Λ, no crossbar) matching the bold stroke weight of RC 616
 * - Tight bounding box with zero trailing SVG padding for exact optical centering
 */
export const ArcLogo: React.FC<ArcLogoProps> = ({ className = '', height = 22 }) => {
  const capSize = Math.round(height * 0.82);

  return (
    <span
      role="img"
      aria-label="ARC 616"
      style={{ height }}
      className={`inline-flex items-center justify-center select-none text-[#F2F4F5] leading-none whitespace-nowrap ${className}`}
    >
      <svg
        width={capSize}
        height={capSize}
        viewBox="0 0 20 20"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M2.6 17.4L10 2.6L17.4 17.4"
          stroke="currentColor"
          strokeWidth="2.85"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span
        style={{
          fontSize: `${capSize}px`,
          letterSpacing: '0.1em',
          lineHeight: 1,
          marginLeft: '0.04em',
        }}
        className="font-bold tracking-[0.1em] uppercase"
      >
        RC 616
      </span>
    </span>
  );
};
