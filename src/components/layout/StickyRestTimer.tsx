import React from 'react';
import {
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  SkipForward,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

const DURATION_PRESETS = [60, 90, 120, 180] as const;

function formatSec(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export const StickyRestTimer: React.FC = () => {
  const {
    restTimer,
    focusMode,
    adjustRestTimer,
    toggleRestTimerPause,
    stopRestTimer,
    setRestTimerExpanded,
    setRestTimerDefaultDuration,
    toggleRestTimerMute,
  } = useApp();

  if (restTimer.remainingSeconds === 0 && !restTimer.expanded && !restTimer.justFinished) {
    return null;
  }

  const pct =
    restTimer.totalSeconds > 0
      ? Math.min(100, Math.max(0, Math.round((restTimer.remainingSeconds / restTimer.totalSeconds) * 100)))
      : 0;

  const bottomPositionClass = focusMode
    ? 'bottom-[calc(16px+env(safe-area-inset-bottom,0px))]'
    : 'bottom-[calc(76px+env(safe-area-inset-bottom,0px))]';

  return (
    <div
      data-testid="floating-rest-timer"
      className={`fixed left-1/2 -translate-x-1/2 ${bottomPositionClass} z-40 w-[calc(100%-1.5rem)] max-w-md`}
    >
      <div
        className={`rounded-2xl bg-[#14181B] border overflow-hidden transition-all duration-200 ${
          restTimer.justFinished
            ? 'border-[#9CC8BA] arc-pulse'
            : 'border-[#1E2328]'
        }`}
      >
        {/* Thin #9CC8BA Progress Bar */}
        <div className="h-[2.5px] w-full bg-[#1E2328]">
          <div
            className="h-full bg-[#9CC8BA] transition-all duration-500 ease-linear"
            style={{ width: restTimer.justFinished ? '100%' : `${pct}%` }}
          />
        </div>

        {/* Compact Floating Row */}
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setRestTimerExpanded(!restTimer.expanded)}
            className="flex items-center gap-2.5 min-w-0 text-left flex-1"
          >
            <div className="w-8 h-8 rounded-full bg-[#1E2328] flex items-center justify-center shrink-0">
              <Timer
                className={`w-4 h-4 ${
                  restTimer.justFinished ? 'text-[#9CC8BA] animate-pulse' : 'text-[#9CC8BA]'
                }`}
                strokeWidth={1.75}
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="text-lg font-semibold text-white leading-none tabular-nums tracking-[-0.02em]">
                  {formatSec(restTimer.remainingSeconds)}
                </span>
                <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#9CC8BA]">
                  {restTimer.justFinished
                    ? 'Next Set'
                    : restTimer.running
                    ? 'Rest'
                    : 'Paused'}
                </span>
              </div>
              <div className="text-[11px] text-[#838D96] truncate mt-0.5">{restTimer.label}</div>
            </div>
          </button>

          {/* Compact -15s / +15s / Skip Pills */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => adjustRestTimer(-15)}
              className="min-h-[34px] px-2 rounded-full bg-[#1E2328] text-[11px] font-medium text-[#838D96] hover:text-white tabular-nums active:scale-95 transition"
            >
              -15s
            </button>
            <button
              type="button"
              onClick={() => adjustRestTimer(15)}
              className="min-h-[34px] px-2 rounded-full bg-[#1E2328] text-[11px] font-medium text-[#9CC8BA] tabular-nums active:scale-95 transition"
            >
              +15s
            </button>
            <button
              type="button"
              onClick={stopRestTimer}
              data-testid="rest-timer-skip"
              className="min-h-[34px] px-2.5 rounded-full bg-[#1E2328] text-[11px] font-medium text-white inline-flex items-center gap-1 active:scale-95 transition"
            >
              <SkipForward className="w-3 h-3 text-[#838D96]" strokeWidth={1.75} />
              Skip
            </button>
            <button
              type="button"
              onClick={() => setRestTimerExpanded(!restTimer.expanded)}
              className="w-7 h-8 flex items-center justify-center text-[#838D96]"
              aria-label={restTimer.expanded ? 'Collapse rest options' : 'Expand rest options'}
            >
              {restTimer.expanded ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronUp className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Expandable Presets (60s / 90s / 120s / 180s), Pause/Resume, and Mute Toggle */}
        {restTimer.expanded && (
          <div className="px-3.5 pb-3 pt-2 border-t border-white/[0.05] space-y-2.5">
            <div className="grid grid-cols-4 gap-1.5">
              {DURATION_PRESETS.map((sec) => {
                const active = restTimer.defaultDuration === sec;
                return (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setRestTimerDefaultDuration(sec)}
                    className={`min-h-[34px] rounded-xl text-xs font-medium tabular-nums transition active:scale-95 ${
                      active
                        ? 'bg-[#9CC8BA] text-[#0B0D0F] font-semibold'
                        : 'bg-[#1E2328] text-[#838D96] hover:text-white'
                    }`}
                  >
                    {sec}s
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={toggleRestTimerPause}
                className="flex-1 min-h-[36px] rounded-xl bg-[#1E2328] text-xs font-medium text-white flex items-center justify-center gap-1.5 active:scale-[0.98]"
              >
                {restTimer.running ? (
                  <>
                    <Pause className="w-3.5 h-3.5 text-[#9CC8BA]" strokeWidth={1.75} /> Pause
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 text-[#9CC8BA]" strokeWidth={1.75} /> Resume
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={toggleRestTimerMute}
                data-testid="rest-timer-mute-toggle"
                className={`min-h-[36px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 active:scale-[0.98] transition ${
                  restTimer.muted
                    ? 'bg-[#0B0D0F] border-[#1E2328] text-[#838D96]'
                    : 'bg-[#1E2328] border-[#9CC8BA]/30 text-[#9CC8BA]'
                }`}
              >
                {restTimer.muted ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5" strokeWidth={1.75} /> Muted
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5" strokeWidth={1.75} /> Chime On
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
