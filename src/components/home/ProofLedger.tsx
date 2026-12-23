import React, { useMemo, useState } from 'react';
import { BodyMetric, RecoveryEntry, WorkoutSession } from '../../types';
import { toDisplayWeight } from '../../services/calculations';
import { Trophy } from 'lucide-react';

interface ProofLedgerProps {
  workouts: WorkoutSession[];
  bodyMetrics: BodyMetric[];
  recoveryLog: RecoveryEntry[];
  unit?: 'kg' | 'lb';
  expanded?: boolean;
}

interface DayCell {
  iso: string;
  label: string;
  workout?: WorkoutSession;
  metric?: BodyMetric;
  recovery?: RecoveryEntry;
  hasWorkout: boolean;
  hasPR: boolean;
  hasCheckInOnly: boolean;
  isToday: boolean;
  isFuture: boolean;
}

export const ProofLedger: React.FC<ProofLedgerProps> = ({
  workouts,
  bodyMetrics,
  recoveryLog,
  unit = 'kg',
  expanded = false,
}) => {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [selectedIso, setSelectedIso] = useState<string | null>(todayIso);

  const { weeks, totalWorkoutDays, totalPRDays, totalCheckInDays } = useMemo(() => {
    const workoutByDate = new Map<string, WorkoutSession>();
    workouts.forEach((w) => {
      if (w.deleted) return;
      const d = (w.completedAt || w.startedAt).slice(0, 10);
      const existing = workoutByDate.get(d);
      if (!existing || w.totalVolumeKg > existing.totalVolumeKg || w.prCount > existing.prCount) {
        workoutByDate.set(d, w);
      }
    });

    const metricByDate = new Map<string, BodyMetric>();
    bodyMetrics.forEach((m) => {
      if (!m.deleted) metricByDate.set(m.date, m);
    });

    const recByDate = new Map<string, RecoveryEntry>();
    recoveryLog.forEach((r) => {
      if (!r.deleted) recByDate.set(r.date, r);
    });

    // Build 12 full weeks ending on the current week's Sunday (84 tiles)
    const now = new Date(`${todayIso}T12:00:00`);
    const dayOfWeekMon0 = (now.getDay() + 6) % 7; // Mon=0 .. Sun=6
    const endSunday = new Date(now);
    endSunday.setDate(now.getDate() + (6 - dayOfWeekMon0));

    const startMonday = new Date(endSunday);
    startMonday.setDate(endSunday.getDate() - (12 * 7 - 1));

    const gridWeeks: DayCell[][] = [];
    let workoutCount = 0;
    let prCount = 0;
    let checkInCount = 0;

    for (let w = 0; w < 12; w++) {
      const col: DayCell[] = [];
      for (let d = 0; d < 7; d++) {
        const cur = new Date(startMonday);
        cur.setDate(startMonday.getDate() + w * 7 + d);
        const iso = cur.toISOString().slice(0, 10);
        const wk = workoutByDate.get(iso);
        const met = metricByDate.get(iso);
        const rec = recByDate.get(iso);

        const hasWorkout = Boolean(wk);
        const hasPR = Boolean(wk && wk.prCount > 0);
        const hasCheckIn = Boolean(
          (met && (met.weightKg > 0 || (met.steps ?? 0) > 0 || (met.caloriesConsumed ?? 0) > 0)) || rec
        );
        const hasCheckInOnly = !hasWorkout && hasCheckIn;

        if (hasWorkout) workoutCount++;
        if (hasPR) prCount++;
        if (hasCheckIn) checkInCount++;

        col.push({
          iso,
          label: cur.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
          workout: wk,
          metric: met,
          recovery: rec,
          hasWorkout,
          hasPR,
          hasCheckInOnly,
          isToday: iso === todayIso,
          isFuture: iso > todayIso,
        });
      }
      gridWeeks.push(col);
    }

    return {
      weeks: gridWeeks,
      totalWorkoutDays: workoutCount,
      totalPRDays: prCount,
      totalCheckInDays: checkInCount,
    };
  }, [bodyMetrics, recoveryLog, todayIso, workouts]);

  const selectedCell = useMemo(() => {
    if (!selectedIso) return null;
    for (const w of weeks) {
      const found = w.find((c) => c.iso === selectedIso);
      if (found) return found;
    }
    return null;
  }, [selectedIso, weeks]);

  return (
    <div className="arc-panel rounded-[26px] p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-asgard-gold">
            PROOF LEDGER · 12 WEEKS
          </div>
          <h3 className="font-display font-semibold text-xl text-white leading-tight mt-0.5">
            Consistency Record
          </h3>
        </div>
        <div className="text-right font-mono text-[11px] shrink-0">
          <div className="text-mint-glow font-semibold">{totalWorkoutDays} sessions</div>
          {expanded && <div className="text-[10px] text-titanium">{totalCheckInDays} check-ins</div>}
        </div>
      </div>

      {/* 12-Week Grid (7 rows x 12 columns, zero horizontal overflow on 375px) */}
      <div className="grid grid-cols-12 gap-1.5 pt-0.5">
        {weeks.map((week, wIdx) => (
          <div key={wIdx} className="flex flex-col gap-1.5">
            {week.map((cell) => {
              const isSelected = selectedIso === cell.iso;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={cell.isFuture}
                  onClick={() => setSelectedIso(cell.iso)}
                  aria-label={`${cell.label}${cell.hasWorkout ? ' — Workout logged' : cell.hasCheckInOnly ? ' — Check-in logged' : ''}`}
                  className={`relative aspect-square w-full rounded-[5px] flex items-center justify-center transition ${
                    cell.isFuture
                      ? 'bg-obsidian/25 opacity-30 cursor-default'
                      : cell.hasWorkout
                      ? cell.workout?.isRecoverySession
                        ? 'bg-arc-cyan/55 border border-mint-glow/40'
                        : 'bg-gradient-to-br from-mint-glow to-arc-cyan border border-mint-glow/60'
                      : cell.hasCheckInOnly
                      ? 'bg-doom-emerald/45 border border-mint-glow/60'
                      : 'bg-obsidian/65 border border-mint-glow/10'
                  } ${isSelected ? 'ring-2 ring-asgard-gold ring-offset-1 ring-offset-obsidian' : ''}`}
                >
                  {cell.hasPR && (
                    <span className="w-1.5 h-1.5 rounded-full bg-asgard-gold shadow-gold-glow" />
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* Minimal Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-titanium">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-[3px] bg-gradient-to-br from-mint-glow to-arc-cyan" />
            Workout
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-[3px] bg-doom-emerald/45 border border-mint-glow/60" />
            Check-In
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-asgard-gold" />
            PR ({totalPRDays})
          </span>
        </div>
        <span>Tap any tile</span>
      </div>

      {/* Tap-to-Inspect Date Summary Strip */}
      {selectedCell && !selectedCell.isFuture && (
        <div className="rounded-2xl bg-obsidian/70 border border-mint-glow/14 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
          <div className="min-w-0">
            <div className="font-mono text-[10px] uppercase text-asgard-gold">
              {selectedCell.isToday ? `Today · ${selectedCell.label}` : selectedCell.label}
            </div>
            <div className="text-white font-medium truncate mt-0.5">
              {selectedCell.workout
                ? `D${selectedCell.workout.dayNumber} ${selectedCell.workout.routineTitle}`
                : selectedCell.hasCheckInOnly
                ? 'Daily Check-In Logged'
                : 'No entries logged'}
            </div>
          </div>

          <div className="text-right font-mono text-[11px] shrink-0 space-y-0.5">
            {selectedCell.workout && !selectedCell.workout.isRecoverySession && (
              <div className="text-mint-glow font-semibold flex items-center justify-end gap-1">
                {selectedCell.hasPR && <Trophy className="w-3 h-3 text-asgard-gold" />}
                {Math.round(toDisplayWeight(selectedCell.workout.totalVolumeKg, unit)).toLocaleString()} {unit}
              </div>
            )}
            <div className="text-titanium text-[10px]">
              {selectedCell.metric?.weightKg
                ? `${toDisplayWeight(selectedCell.metric.weightKg, unit)}${unit}`
                : ''}
              {selectedCell.metric?.weightKg && selectedCell.metric?.steps ? ' · ' : ''}
              {selectedCell.metric?.steps ? `${selectedCell.metric.steps.toLocaleString()} stp` : ''}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
