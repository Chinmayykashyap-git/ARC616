import React from 'react';
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw, Timer, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

function formatSec(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const StickyRestTimer: React.FC = () => {
  const {
    restTimer,
    startRestTimer,
    adjustRestTimer,
    toggleRestTimerPause,
    stopRestTimer,
    setRestTimerExpanded,
  } = useApp();

  if (restTimer.remainingSeconds === 0 && !restTimer.expanded) {
    return null;
  }

  const pct =
    restTimer.totalSeconds > 0
      ? Math.min(100, Math.max(0, Math.round((restTimer.remainingSeconds / restTimer.totalSeconds) * 100)))
      : 0;

  return (
    <div
      className="fixed left-1/2 -translate-x-1/2 bottom-[4.6rem] z-30 w-[calc(100%-1.5rem)] max-w-md"
      style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      {!restTimer.expanded ? (
        <div className="rounded-2xl bg-doom-emerald/95 backdrop-blur-md border border-arc-cyan/60 shadow-arc-glow px-3 py-2 flex items-center justify-between gap-2">
          <button
            onClick={() => setRestTimerExpanded(true)}
            className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
          >
            <div className="w-9 h-9 rounded-xl bg-obsidian/80 border border-arc-cyan/50 flex items-center justify-center shrink-0">
              <Timer className="w-4 h-4 text-arc-cyan" />
            </div>
            <div className="min-w-0">
              <div className="font-mono font-bold text-lg text-white leading-none tabular-nums">
                {formatSec(restTimer.remainingSeconds)}
              </div>
              <div className="text-[10px] text-arc-cyan truncate mt-0.5">{restTimer.label}</div>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => adjustRestTimer(15)}
              className="min-w-[44px] min-h-[40px] px-2 rounded-xl bg-obsidian/80 border border-armour-green text-xs font-mono font-bold text-asgard-gold active:scale-95"
            >
              +15s
            </button>
            <button
              onClick={toggleRestTimerPause}
              className="w-10 h-10 rounded-xl bg-obsidian/80 border border-arc-cyan/50 flex items-center justify-center text-arc-cyan active:scale-95"
              aria-label={restTimer.running ? 'Pause Rest Timer' : 'Resume Rest Timer'}
            >
              {restTimer.running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              onClick={stopRestTimer}
              className="w-10 h-10 rounded-xl bg-obsidian/80 border border-stark-crimson/50 flex items-center justify-center text-rose-300 active:scale-95"
              aria-label="Stop Rest Timer"
            >
              <X className="w-4 h-4" />
            </button>
            <button
              onClick={() => setRestTimerExpanded(true)}
              className="w-8 h-10 flex items-center justify-center text-titanium"
              aria-label="Expand Timer"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-3xl bg-obsidian-light/98 backdrop-blur-xl border border-arc-cyan/70 shadow-arc-glow p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[10px] font-mono uppercase text-arc-cyan tracking-widest">ARC REST TIMER</div>
              <div className="text-xs text-titanium truncate max-w-[220px]">{restTimer.label}</div>
            </div>
            <button
              onClick={() => setRestTimerExpanded(false)}
              className="w-10 h-10 rounded-xl bg-obsidian border border-armour-green/70 flex items-center justify-center text-titanium"
              aria-label="Collapse Timer"
            >
              <ChevronDown className="w-5 h-5" />
            </button>
          </div>

          <div className="text-center py-1">
            <div className="font-mono font-bold text-5xl text-white tabular-nums tracking-tight">
              {formatSec(restTimer.remainingSeconds)}
            </div>
            <div className="mt-2 h-2 w-full rounded-full bg-obsidian overflow-hidden border border-armour-green/50">
              <div
                className="h-full bg-gradient-to-r from-arc-cyan to-asgard-gold transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {[60, 90, 120, 180].map((sec) => (
              <button
                key={sec}
                onClick={() => startRestTimer(sec, `Quick ${sec}s Rest`)}
                className="min-h-[44px] rounded-xl bg-obsidian border border-armour-green/70 font-mono text-xs font-semibold text-titanium-bright active:scale-95"
              >
                {sec}s
              </button>
            ))}
          </div>

          <div className="grid grid-cols-4 gap-2">
            <button
              onClick={() => adjustRestTimer(-15)}
              className="min-h-[48px] rounded-xl bg-doom-emerald/60 border border-armour-green font-mono text-sm font-bold text-white"
            >
              -15s
            </button>
            <button
              onClick={toggleRestTimerPause}
              className="min-h-[48px] rounded-xl bg-arc-cyan text-obsidian font-display font-bold text-sm flex items-center justify-center gap-1"
            >
              {restTimer.running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {restTimer.running ? 'PAUSE' : 'GO'}
            </button>
            <button
              onClick={() => adjustRestTimer(15)}
              className="min-h-[48px] rounded-xl bg-doom-emerald/60 border border-armour-green font-mono text-sm font-bold text-asgard-gold"
            >
              +15s
            </button>
            <button
              onClick={() => {
                startRestTimer(restTimer.totalSeconds || 90, restTimer.label);
              }}
              className="min-h-[48px] rounded-xl bg-obsidian border border-armour-green/70 flex items-center justify-center text-titanium"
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
