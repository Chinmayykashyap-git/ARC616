import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw, Timer, Wind, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

function formatSec(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function getQuietStatusCue(remainingSeconds: number, running: boolean): string {
  if (!running && remainingSeconds === 0) return 'Go.';
  if (remainingSeconds <= 3) return 'Go.';
  if (remainingSeconds <= 15) return 'Eyes up. Next set.';
  return 'Breathe slow. Recover.';
}

export const StickyRestTimer: React.FC = () => {
  const {
    restTimer,
    focusMode,
    startRestTimer,
    adjustRestTimer,
    toggleRestTimerPause,
    stopRestTimer,
    setRestTimerExpanded,
  } = useApp();

  const [breathingOn, setBreathingOn] = useState(true);

  if (restTimer.remainingSeconds === 0 && !restTimer.expanded) {
    return null;
  }

  const pct =
    restTimer.totalSeconds > 0
      ? Math.min(100, Math.max(0, Math.round((restTimer.remainingSeconds / restTimer.totalSeconds) * 100)))
      : 0;

  const quietCue = getQuietStatusCue(restTimer.remainingSeconds, restTimer.running);
  const bottomOffsetClass = focusMode ? 'bottom-4' : 'bottom-[4.9rem]';

  // 4s inhale / 4s exhale phase indicator
  const breathCycleSec = restTimer.remainingSeconds % 8;
  const breathPhase = breathCycleSec >= 4 ? 'Inhale · 4s' : 'Exhale · 4s';

  return (
    <div
      className={`fixed left-1/2 -translate-x-1/2 ${bottomOffsetClass} z-40 w-[calc(100%-1.5rem)] max-w-md`}
      style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      {!restTimer.expanded ? (
        <div className="rounded-full bg-obsidian-light/95 backdrop-blur-2xl border border-mint-glow/35 shadow-arc-glow px-3 py-2 flex items-center justify-between gap-2">
          <button
            onClick={() => setRestTimerExpanded(true)}
            className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
          >
            <div className="relative w-10 h-10 rounded-full bg-obsidian/80 border border-mint-glow/35 flex items-center justify-center shrink-0">
              {breathingOn && restTimer.running && (
                <span className="breathe-ring absolute inset-0 rounded-full border border-mint-glow/60 pointer-events-none" />
              )}
              <Timer className="w-4 h-4 text-mint-glow relative z-10" />
            </div>
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="font-mono font-bold text-lg text-white leading-none tabular-nums">
                  {formatSec(restTimer.remainingSeconds)}
                </span>
                <span className="text-[11px] text-asgard-gold font-medium truncate">{quietCue}</span>
              </div>
              <div className="text-[10px] text-titanium truncate mt-0.5">{restTimer.label}</div>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => adjustRestTimer(15)}
              className="min-w-[44px] min-h-[40px] px-2 rounded-full bg-obsidian/80 border border-mint-glow/20 text-xs font-mono font-semibold text-asgard-gold active:scale-95"
            >
              +15s
            </button>
            <button
              onClick={toggleRestTimerPause}
              className="w-10 h-10 rounded-full bg-obsidian/80 border border-mint-glow/35 flex items-center justify-center text-mint-glow active:scale-95"
              aria-label={restTimer.running ? 'Pause Rest Timer' : 'Resume Rest Timer'}
            >
              {restTimer.running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              onClick={stopRestTimer}
              className="w-9 h-9 rounded-full bg-obsidian/80 border border-stark-crimson/40 flex items-center justify-center text-rose-300 active:scale-95"
              aria-label="Stop Rest Timer"
            >
              <X className="w-4 h-4" />
            </button>
            <button
              onClick={() => setRestTimerExpanded(true)}
              className="w-7 h-9 flex items-center justify-center text-titanium"
              aria-label="Expand Timer"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-[28px] bg-obsidian-light/96 backdrop-blur-2xl border border-mint-glow/30 shadow-arc-glow p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase text-asgard-gold tracking-[0.2em]">
                RECOVERY CADENCE
              </div>
              <div className="text-xs text-titanium truncate">{restTimer.label}</div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setBreathingOn((v) => !v)}
                className={`min-h-[36px] px-2.5 rounded-full border text-[11px] font-mono flex items-center gap-1 transition ${
                  breathingOn
                    ? 'bg-mint-glow/15 border-mint-glow/50 text-mint-glow'
                    : 'bg-obsidian/80 border-mint-glow/15 text-titanium'
                }`}
              >
                <Wind className="w-3.5 h-3.5" />
                {breathingOn ? 'Breathe' : 'Quiet'}
              </button>
              <button
                onClick={() => setRestTimerExpanded(false)}
                className="w-9 h-9 rounded-full bg-obsidian border border-mint-glow/15 flex items-center justify-center text-titanium"
                aria-label="Collapse Timer"
              >
                <ChevronDown className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Center Breathing Pulse Ring + Monospace Timer */}
          <div className="relative flex flex-col items-center justify-center py-4">
            <div className="relative w-36 h-36 flex items-center justify-center">
              {breathingOn && restTimer.running && (
                <div className="breathe-ring absolute inset-0 rounded-full bg-mint-glow/10 border-2 border-mint-glow/55 pointer-events-none" />
              )}
              <div className="relative z-10 w-28 h-28 rounded-full bg-obsidian/90 border border-mint-glow/25 flex flex-col items-center justify-center">
                <div className="font-mono font-bold text-3xl text-white tabular-nums tracking-tight">
                  {formatSec(restTimer.remainingSeconds)}
                </div>
                {breathingOn && restTimer.running && (
                  <div className="text-[10px] font-mono text-mint-glow mt-1">{breathPhase}</div>
                )}
              </div>
            </div>

            <div className="font-display italic text-lg text-asgard-gold mt-2">{quietCue}</div>

            <div className="mt-3 h-1.5 w-full rounded-full bg-obsidian overflow-hidden border border-mint-glow/12">
              <div
                className="h-full bg-gradient-to-r from-mint-glow to-asgard-gold transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {[60, 90, 120, 180].map((sec) => (
              <button
                key={sec}
                onClick={() => startRestTimer(sec, `Quick ${sec}s Rest`)}
                className="min-h-[42px] rounded-xl bg-obsidian/80 border border-mint-glow/15 font-mono text-xs font-semibold text-titanium-bright active:scale-95"
              >
                {sec}s
              </button>
            ))}
          </div>

          <div className="grid grid-cols-4 gap-2">
            <button
              onClick={() => adjustRestTimer(-15)}
              className="min-h-[48px] rounded-2xl bg-doom-emerald/60 border border-mint-glow/15 font-mono text-sm font-bold text-white"
            >
              -15s
            </button>
            <button
              onClick={toggleRestTimerPause}
              className="min-h-[48px] rounded-2xl bg-gradient-to-r from-mint-glow to-mint-deep text-ink-dark font-semibold text-xs flex items-center justify-center gap-1"
            >
              {restTimer.running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {restTimer.running ? 'Pause' : 'Go'}
            </button>
            <button
              onClick={() => adjustRestTimer(15)}
              className="min-h-[48px] rounded-2xl bg-doom-emerald/60 border border-mint-glow/15 font-mono text-sm font-bold text-asgard-gold"
            >
              +15s
            </button>
            <button
              onClick={() => startRestTimer(restTimer.totalSeconds || 90, restTimer.label)}
              className="min-h-[48px] rounded-2xl bg-obsidian/80 border border-mint-glow/15 flex items-center justify-center text-titanium"
              aria-label="Restart Timer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
