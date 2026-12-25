import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { getHolidayCountdown } from '../../utils/holidayFestival';

/**
 * Evergreen pine garland with glowing fairy lights, crimson bows, baubles, and golden bells
 * weaving right beneath the status bar.
 */
export const HolidayTopGarland: React.FC = () => (
  <div
    aria-hidden="true"
    data-testid="holiday-top-garland"
    className="pointer-events-none -mx-4 -mt-1 mb-1 overflow-hidden select-none"
  >
    <svg
      viewBox="0 0 420 42"
      className="w-full h-[36px] block"
      preserveAspectRatio="none"
    >
      <defs>
        <filter id="fairyGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Lush scalloped pine boughs */}
      <path
        d="M0,4 Q52,26 105,8 Q158,28 210,8 Q262,28 315,8 Q368,26 420,4"
        fill="none"
        stroke="#1B5E20"
        strokeWidth="9"
        strokeLinecap="round"
      />
      <path
        d="M0,3 Q52,23 105,6 Q158,25 210,6 Q262,25 315,6 Q368,23 420,3"
        fill="none"
        stroke="#2E7D32"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeDasharray="6 3"
      />
      {/* Warm gold fairy wire */}
      <path
        d="M0,6 Q52,27 105,9 Q158,29 210,9 Q262,29 315,9 Q368,27 420,6"
        fill="none"
        stroke="#F5B041"
        strokeWidth="1"
        opacity="0.7"
      />

      {/* Glowing multi-colored fairy lights (warm gold, crimson, emerald) */}
      {[
        { cx: 26, cy: 13, fill: '#FFD700', delay: '0s' },
        { cx: 52, cy: 18, fill: '#D32F2F', delay: '0.4s' },
        { cx: 78, cy: 14, fill: '#43A047', delay: '0.8s' },
        { cx: 132, cy: 15, fill: '#FFD700', delay: '0.2s' },
        { cx: 158, cy: 20, fill: '#D32F2F', delay: '0.6s' },
        { cx: 184, cy: 14, fill: '#FFD700', delay: '1.0s' },
        { cx: 236, cy: 14, fill: '#43A047', delay: '0.3s' },
        { cx: 262, cy: 20, fill: '#FFD700', delay: '0.7s' },
        { cx: 288, cy: 15, fill: '#D32F2F', delay: '0.1s' },
        { cx: 342, cy: 14, fill: '#FFD700', delay: '0.5s' },
        { cx: 368, cy: 18, fill: '#43A047', delay: '0.9s' },
        { cx: 394, cy: 13, fill: '#D32F2F', delay: '0.25s' },
      ].map((light, i) => (
        <circle
          key={i}
          cx={light.cx}
          cy={light.cy}
          r="3.2"
          fill={light.fill}
          filter="url(#fairyGlow)"
          className="holiday-twinkle"
          style={{ animationDelay: light.delay }}
        />
      ))}

      {/* Crimson ribbon bows at the garland crests */}
      {[105, 315].map((bx) => (
        <g key={bx} transform={`translate(${bx}, 8)`}>
          <path d="M0,0 L-9,-5 L-7,4 Z" fill="#D32F2F" />
          <path d="M0,0 L9,-5 L7,4 Z" fill="#D32F2F" />
          <path d="M-2,2 L-5,11" stroke="#B71C1C" strokeWidth="2" strokeLinecap="round" />
          <path d="M2,2 L5,11" stroke="#B71C1C" strokeWidth="2" strokeLinecap="round" />
          <circle cx="0" cy="0" r="2.6" fill="#FFD700" />
        </g>
      ))}

      {/* Hanging golden bells at center crest */}
      <g transform="translate(210, 9)">
        <path d="M-5,2 Q-9,8 -10,14 L-1,14 Q-1,8 -5,2 Z" fill="#F5B041" stroke="#FFD700" strokeWidth="0.7" />
        <path d="M5,2 Q9,8 10,14 L1,14 Q1,8 5,2 Z" fill="#FFD700" stroke="#F5B041" strokeWidth="0.7" />
        <circle cx="-5.5" cy="15" r="1.5" fill="#FFF8DC" />
        <circle cx="5.5" cy="15" r="1.5" fill="#FFF8DC" />
        <circle cx="0" cy="1" r="2.5" fill="#D32F2F" />
      </g>

      {/* Tiny glossy baubles hanging along dips */}
      {[52, 158, 262, 368].map((x, idx) => (
        <g key={x} transform={`translate(${x}, ${idx === 1 || idx === 2 ? 27 : 25})`}>
          <line x1="0" y1="-6" x2="0" y2="-2" stroke="#FFD700" strokeWidth="0.8" />
          <circle cx="0" cy="1" r="3.4" fill={idx % 2 === 0 ? '#D32F2F' : '#F5B041'} />
          <circle cx="-1" cy="0" r="1" fill="#FFFFFF" opacity="0.6" />
        </g>
      ))}
    </svg>
  </div>
);

/**
 * Twinkling champagne-gold star placed right above the centered ARC 616 wordmark.
 */
export const HolidayHeaderStar: React.FC = () => (
  <svg
    viewBox="0 0 24 24"
    className="w-3.5 h-3.5 text-[#FFD700] holiday-twinkle drop-shadow-[0_0_6px_rgba(255,215,0,0.75)] mb-0.5"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M12 1.5l2.6 6.2 6.7.6-5.1 4.4 1.6 6.6L12 15.8l-5.8 3.5 1.6-6.6-5.1-4.4 6.7-.6L12 1.5z" />
  </svg>
);

/**
 * Tiny red-and-white Santa hat perched on top of the user's profile avatar.
 */
export const SantaHatOverlay: React.FC = () => (
  <svg
    viewBox="0 0 36 28"
    className="w-7 h-5 absolute -top-3 -right-1 pointer-events-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]"
    aria-hidden="true"
  >
    <path
      d="M5,21 C8,7 19,2 28,9 C30,11 31,13 32,15 L25,16 C22,12 16,13 13,20 Z"
      fill="#D32F2F"
    />
    <rect x="3" y="18" width="23" height="5.5" rx="2.75" fill="#F2F4F5" />
    <circle cx="31.5" cy="14.5" r="3.2" fill="#FFFFFF" />
  </svg>
);

/**
 * Layered crimson-and-gold Holiday Festival & 2027 Countdown Ribbon Banner.
 */
export const HolidayCountdownBanner: React.FC = () => {
  const [countdown, setCountdown] = useState(() => getHolidayCountdown());

  useEffect(() => {
    const id = setInterval(() => {
      setCountdown(getHolidayCountdown());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <div
      data-testid="holiday-countdown-banner"
      className="relative overflow-hidden rounded-[22px] px-4 py-3.5 text-center border border-[#FFD700]/45 shadow-[0_10px_32px_-12px_rgba(211,47,47,0.55),inset_0_1px_0_rgba(255,215,0,0.35)]"
      style={{
        background:
          'linear-gradient(135deg, rgba(142,24,24,0.96) 0%, rgba(198,40,40,0.92) 48%, rgba(122,18,18,0.96) 100%)',
      }}
    >
      {/* Subtle golden ribbon edge accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#FFD700] to-transparent opacity-80"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-transparent via-[#F5B041] to-transparent opacity-70"
      />

      {/* Decorative holly sprigs & berries on left and right */}
      <svg
        viewBox="0 0 42 42"
        className="w-8 h-8 absolute top-1.5 left-1.5 opacity-85 pointer-events-none"
        aria-hidden="true"
      >
        <path d="M10,20 Q4,10 14,8 Q16,14 22,14 Q16,22 10,20 Z" fill="#2E7D32" />
        <path d="M18,24 Q24,32 14,34 Q12,28 6,28 Q12,20 18,24 Z" fill="#1B5E20" />
        <circle cx="14" cy="21" r="2.8" fill="#FFD700" />
        <circle cx="18" cy="18" r="2.5" fill="#FF5252" />
        <circle cx="19" cy="23" r="2.5" fill="#FF5252" />
      </svg>

      <svg
        viewBox="0 0 42 42"
        className="w-8 h-8 absolute top-1.5 right-1.5 opacity-85 pointer-events-none -scale-x-100"
        aria-hidden="true"
      >
        <path d="M10,20 Q4,10 14,8 Q16,14 22,14 Q16,22 10,20 Z" fill="#2E7D32" />
        <path d="M18,24 Q24,32 14,34 Q12,28 6,28 Q12,20 18,24 Z" fill="#1B5E20" />
        <circle cx="14" cy="21" r="2.8" fill="#FFD700" />
        <circle cx="18" cy="18" r="2.5" fill="#FF5252" />
        <circle cx="19" cy="23" r="2.5" fill="#FF5252" />
      </svg>

      <div className="relative z-10 space-y-1.5">
        <div className="text-[10px] font-semibold tracking-[0.18em] uppercase text-[#FFD700]">
          ★ HOLIDAY FESTIVAL • 2027 COUNTDOWN ★
        </div>

        {/* Live Countdown Ticker */}
        <div className="flex items-center justify-center gap-2">
          <Sparkles
            className="w-4 h-4 text-[#FFD700] holiday-twinkle shrink-0"
            strokeWidth={1.75}
          />
          <div className="font-semibold text-lg sm:text-xl tracking-[-0.02em] text-white tabular-nums drop-shadow-[0_1px_8px_rgba(255,215,0,0.3)]">
            {countdown.days}d : {pad(countdown.hours)}h : {pad(countdown.minutes)}m :{' '}
            {pad(countdown.seconds)}s
          </div>
          <Sparkles
            className="w-4 h-4 text-[#FFD700] holiday-twinkle shrink-0"
            strokeWidth={1.75}
            style={{ animationDelay: '0.6s' }}
          />
        </div>

        <div className="text-[11px] font-medium text-[#FFF3D6]/90">
          {countdown.isNewYearReached
            ? 'Happy 2027! Festival Finale • New Year Cheer! 🎄✨'
            : 'Dec 25 – Jan 2 • New Year Cheer! 🎄✨'}
        </div>
      </div>
    </div>
  );
};
