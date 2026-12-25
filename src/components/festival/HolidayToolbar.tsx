import React, { useState } from 'react';
import {
  getStoredSnowEnabled,
  HOLIDAY_CHEER_MESSAGES,
  setStoredSnowEnabled,
} from '../../utils/holidayFestival';
import { CheerConfettiBurst } from './HolidaySnow';

/**
 * Sleek bottom interactive festival toolbar:
 * - "❄️ Let It Snow: On / Off" toggle persisted in localStorage (`arc616_festival_snow`)
 * - "🎁 Holiday Gift: Tap Cheer" button firing confetti/sparkle burst + uplifting greeting
 */
export const HolidayToolbar: React.FC = () => {
  const [snowOn, setSnowOn] = useState(() => getStoredSnowEnabled());
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [cheerMessage, setCheerMessage] = useState<string | null>(null);
  const [msgIdx, setMsgIdx] = useState(0);

  const toggleSnow = () => {
    const next = !snowOn;
    setSnowOn(next);
    setStoredSnowEnabled(next);
  };

  const handleTapCheer = () => {
    setBurstTrigger((n) => n + 1);
    const nextMsg = HOLIDAY_CHEER_MESSAGES[msgIdx % HOLIDAY_CHEER_MESSAGES.length];
    setMsgIdx((i) => i + 1);
    setCheerMessage(nextMsg);
  };

  return (
    <>
      <CheerConfettiBurst burstTrigger={burstTrigger} />

      <div data-testid="holiday-festival-toolbar" className="space-y-2.5 pt-1">
        {cheerMessage && (
          <div
            data-testid="holiday-cheer-toast"
            className="rounded-2xl px-4 py-2.5 text-center text-xs font-medium text-[#FFF6DC] border border-[#FFD700]/35 view-transition"
            style={{
              background:
                'linear-gradient(135deg, rgba(168,32,32,0.55) 0%, rgba(20,24,27,0.92) 60%, rgba(46,125,50,0.45) 100%)',
            }}
          >
            {cheerMessage}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={toggleSnow}
            data-testid="holiday-snow-toggle"
            className={`min-h-[44px] px-3 rounded-full text-xs font-medium flex items-center justify-center gap-1.5 border arc-press transition ${
              snowOn
                ? 'bg-[#14181B] border-[#FFD700]/40 text-[#F2F4F5] shadow-[0_0_16px_-6px_rgba(255,215,0,0.35)]'
                : 'bg-[#14181B] border-white/[0.08] text-[#838D96]'
            }`}
          >
            <span>❄️ Let It Snow: {snowOn ? 'On' : 'Off'}</span>
          </button>

          <button
            type="button"
            onClick={handleTapCheer}
            data-testid="holiday-tap-cheer-btn"
            className="min-h-[44px] px-3 rounded-full text-xs font-semibold text-black bg-gradient-to-r from-[#F5B041] via-[#FFD700] to-[#F5B041] shadow-[0_0_20px_-5px_rgba(255,215,0,0.55)] flex items-center justify-center gap-1.5 arc-press"
          >
            <span>🎁 Holiday Gift: Tap Cheer</span>
          </button>
        </div>
      </div>
    </>
  );
};
