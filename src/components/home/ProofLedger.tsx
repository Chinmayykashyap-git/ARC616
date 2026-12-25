import React, { useMemo, useState } from 'react';
import { BodyMetric, RecoveryEntry, WorkoutSession } from '../../types';
import { toDisplayWeight } from '../../services/calculations';
import { Flame, Trophy } from 'lucide-react';

interface ProofLedgerProps {
  workouts: WorkoutSession[];
  bodyMetrics: BodyMetric[];
  recoveryLog: RecoveryEntry[];
  unit?: 'kg' | 'lb';
  dailyStepGoal?: number;
  expanded?: boolean;
}

interface DayCell {
  iso: string;
  label: string;
  workout?: WorkoutSession;
  metric?: BodyMetric;
  recovery?: RecoveryEntry;
  hasWorkout: boolean;
  hasMeals: boolean;
  hasStepsGoal: boolean;
  hasStepsPartial: boolean;
  hasStepsOrCheckIn: boolean;
  hasPR: boolean;
  level: 0 | 1 | 2 | 3; // 0..3 consistency pillars hit
  isToday: boolean;
  isFuture: boolean;
}

function toLocalIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export const ProofLedger: React.FC<ProofLedgerProps> = ({
  workouts,
  bodyMetrics,
  recoveryLog,
  unit = 'kg',
  dailyStepGoal = 10000,
  expanded = false,
}) => {
  const stepGoal = dailyStepGoal > 0 ? dailyStepGoal : 10000;
  const partialStepThreshold = Math.round(stepGoal * 0.75);
  const todayIso = toLocalIso(new Date());
  const [selectedIso, setSelectedIso] = useState<string | null>(todayIso);

  const { weeks, currentStreak, bestStreak, totalWorkoutDays, totalMealDays, totalPRDays } =
    useMemo(() => {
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

      // Compute all-time active dates for accurate Current Streak & Best Streak
      const allActiveDates = new Set<string>();
      workoutByDate.forEach((_w, iso) => allActiveDates.add(iso));
      metricByDate.forEach((m, iso) => {
        const hasMeal = Boolean((m.meals && m.meals.length > 0) || (m.caloriesConsumed ?? 0) > 0);
        const hasCheckIn = Boolean(
          m.weightKg > 0 || (m.steps ?? 0) > 0 || Boolean(m.nightLoggedAt) || Boolean(m.verdict)
        );
        if (hasMeal || hasCheckIn) allActiveDates.add(iso);
      });
      recByDate.forEach((_r, iso) => allActiveDates.add(iso));

      // Current streak (ending today or yesterday if today hasn't been logged yet)
      let curStreak = 0;
      const cursor = new Date(`${todayIso}T12:00:00`);
      if (!allActiveDates.has(todayIso)) {
        cursor.setDate(cursor.getDate() - 1);
      }
      while (allActiveDates.has(toLocalIso(cursor))) {
        curStreak++;
        cursor.setDate(cursor.getDate() - 1);
      }

      // Best streak across all logged dates
      const sortedDates = Array.from(allActiveDates).sort();
      let maxStreak = 0;
      let runStreak = 0;
      let prevDateMs: number | null = null;
      for (const iso of sortedDates) {
        const ms = new Date(`${iso}T12:00:00`).getTime();
        if (prevDateMs !== null && Math.round((ms - prevDateMs) / 86400000) === 1) {
          runStreak++;
        } else {
          runStreak = 1;
        }
        if (runStreak > maxStreak) maxStreak = runStreak;
        prevDateMs = ms;
      }

      // Build 12 full weeks ending on the current week's Sunday (84 dots)
      const now = new Date(`${todayIso}T12:00:00`);
      const dayOfWeekMon0 = (now.getDay() + 6) % 7; // Mon=0 .. Sun=6
      const endSunday = new Date(now);
      endSunday.setDate(now.getDate() + (6 - dayOfWeekMon0));

      const startMonday = new Date(endSunday);
      startMonday.setDate(endSunday.getDate() - (12 * 7 - 1));

      const gridWeeks: DayCell[][] = [];
      let workoutCount = 0;
      let mealCount = 0;
      let prCount = 0;

      for (let w = 0; w < 12; w++) {
        const col: DayCell[] = [];
        for (let d = 0; d < 7; d++) {
          const cur = new Date(startMonday);
          cur.setDate(startMonday.getDate() + w * 7 + d);
          const iso = toLocalIso(cur);
          const wk = workoutByDate.get(iso);
          const met = metricByDate.get(iso);
          const rec = recByDate.get(iso);

          const hasWorkout = Boolean(wk);
          const hasMeals = Boolean(
            met && ((met.meals && met.meals.length > 0) || (met.caloriesConsumed ?? 0) > 0)
          );
          const daySteps = met?.steps ?? 0;
          const hasStepsGoal = daySteps >= stepGoal;
          const hasStepsPartial = !hasStepsGoal && daySteps >= partialStepThreshold;
          const hasStepsOrCheckIn = Boolean(
            hasStepsGoal || (met && (Boolean(met.nightLoggedAt) || met.weightKg > 0)) || rec
          );
          const hasPR = Boolean(wk && wk.prCount > 0);

          const level = ((hasWorkout ? 1 : 0) +
            (hasMeals ? 1 : 0) +
            (hasStepsOrCheckIn ? 1 : 0)) as 0 | 1 | 2 | 3;

          if (hasWorkout) workoutCount++;
          if (hasMeals) mealCount++;
          if (hasPR) prCount++;

          col.push({
            iso,
            label: cur.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            workout: wk,
            metric: met,
            recovery: rec,
            hasWorkout,
            hasMeals,
            hasStepsGoal,
            hasStepsPartial,
            hasStepsOrCheckIn,
            hasPR,
            level,
            isToday: iso === todayIso,
            isFuture: iso > todayIso,
          });
        }
        gridWeeks.push(col);
      }

      return {
        weeks: gridWeeks,
        currentStreak: curStreak,
        bestStreak: maxStreak,
        totalWorkoutDays: workoutCount,
        totalMealDays: mealCount,
        totalPRDays: prCount,
      };
    }, [bodyMetrics, partialStepThreshold, recoveryLog, stepGoal, todayIso, workouts]);

  const selectedCell = useMemo(() => {
    if (!selectedIso) return null;
    for (const w of weeks) {
      const found = w.find((c) => c.iso === selectedIso);
      if (found) return found;
    }
    return null;
  }, [selectedIso, weeks]);

  const dotStyleForCell = (cell: DayCell): string => {
    if (cell.isFuture) return 'bg-[#1E2328]/35 opacity-30 cursor-default';
    if (cell.level === 3) return 'bg-[#9CC8BA] border border-[#9CC8BA]';
    if (cell.level === 2) return 'bg-[#9CC8BA]/60 border border-[#9CC8BA]/50';
    if (cell.level === 1) return 'bg-[#9CC8BA]/25 border border-[#9CC8BA]/30';
    if (cell.hasStepsPartial) return 'bg-[#9CC8BA]/15 border border-[#9CC8BA]/25';
    return 'bg-[#1E2328] border border-white/[0.03]';
  };

  return (
    <div
      data-testid="consistency-heatmap"
      className="rounded-[20px] arc-card p-4 space-y-3.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="arc-eyebrow">CONSISTENCY · 12 WEEKS</div>
          <h3 className="text-base font-semibold text-[#F2F4F5] leading-tight mt-0.5">
            Streak Heatmap
          </h3>
        </div>

        {/* Current & Best Streak Telemetry */}
        <div className="flex items-center gap-2 shrink-0 tabular-nums">
          <div className="rounded-xl bg-[#0B0D0F] border border-white/[0.05] px-2.5 py-1.5 text-right">
            <div className="text-[9px] uppercase tracking-[0.14em] text-[#838D96] flex items-center justify-end gap-1">
              <Flame className="w-2.5 h-2.5 text-[#9CC8BA]" strokeWidth={1.5} /> Current
            </div>
            <div className="text-xs font-semibold text-[#9CC8BA]">{currentStreak}d</div>
          </div>
          <div className="rounded-xl bg-[#0B0D0F] border border-white/[0.05] px-2.5 py-1.5 text-right">
            <div className="text-[9px] uppercase tracking-[0.14em] text-[#838D96]">Best</div>
            <div className="text-xs font-semibold text-[#F2F4F5]">{bestStreak}d</div>
          </div>
        </div>
      </div>

      {/* 12-Week Dot-Grid Contribution Heatmap (7 rows x 12 columns) */}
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
                  aria-label={`${cell.label} — ${cell.level} of 3 consistency pillars`}
                  className={`relative aspect-square w-full rounded-[6px] flex items-center justify-center transition active:scale-95 ${dotStyleForCell(
                    cell
                  )} ${
                    isSelected ? 'ring-1.5 ring-white ring-offset-1 ring-offset-[#14181B]' : ''
                  }`}
                >
                  {cell.hasPR && (
                    <span className="w-1.5 h-1.5 rounded-full bg-white" />
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* Minimal Shade Scale & Pillars Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#838D96] tabular-nums">
        <div className="flex items-center gap-1.5">
          <span>Less</span>
          <span className="w-2.5 h-2.5 rounded-[3px] bg-[#1E2328]" />
          <span className="w-2.5 h-2.5 rounded-[3px] bg-[#9CC8BA]/25" />
          <span className="w-2.5 h-2.5 rounded-[3px] bg-[#9CC8BA]/60" />
          <span className="w-2.5 h-2.5 rounded-[3px] bg-[#9CC8BA]" />
          <span>More</span>
        </div>
        <div>
          {expanded
            ? `${totalWorkoutDays} workouts · ${totalMealDays} meal days · ${totalPRDays} PRs`
            : 'Workouts · Meals · 10k Steps'}
        </div>
      </div>

      {/* Tap-to-Inspect Day Summary */}
      {selectedCell && !selectedCell.isFuture && (
        <div className="rounded-xl bg-[#0B0D0F] border border-[#1E2328] px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
          <div className="min-w-0 space-y-0.5">
            <div className="text-[10px] uppercase tracking-[0.14em] text-[#838D96]">
              {selectedCell.isToday ? `Today · ${selectedCell.label}` : selectedCell.label}
            </div>
            <div className="text-white font-medium truncate">
              {selectedCell.workout
                ? `D${selectedCell.workout.dayNumber} · ${selectedCell.workout.routineTitle}`
                : selectedCell.hasMeals
                ? 'Meals & check-in logged'
                : selectedCell.hasStepsOrCheckIn
                ? 'Check-in / steps logged'
                : 'No entries logged'}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {selectedCell.hasWorkout && (
                <span className="px-1.5 py-0.5 rounded bg-[#1E2328] text-[10px] text-[#9CC8BA]">
                  Workout
                </span>
              )}
              {selectedCell.hasMeals && (
                <span className="px-1.5 py-0.5 rounded bg-[#1E2328] text-[10px] text-[#9CC8BA]">
                  Meals
                </span>
              )}
              {(selectedCell.hasStepsGoal || selectedCell.hasStepsPartial || selectedCell.hasStepsOrCheckIn) && (
                <span className="px-1.5 py-0.5 rounded bg-[#1E2328] text-[10px] text-[#9CC8BA]">
                  {selectedCell.hasStepsGoal
                    ? `${Math.round(stepGoal / 1000)}k+ Steps`
                    : selectedCell.hasStepsPartial
                    ? '75%+ Steps'
                    : 'Check-In'}
                </span>
              )}
            </div>
          </div>

          <div className="text-right text-[11px] shrink-0 space-y-0.5 tabular-nums">
            {selectedCell.workout && !selectedCell.workout.isRecoverySession && (
              <div className="text-[#9CC8BA] font-semibold flex items-center justify-end gap-1">
                {selectedCell.hasPR && <Trophy className="w-3 h-3 text-[#F2F4F5]" strokeWidth={1.5} />}
                {Math.round(toDisplayWeight(selectedCell.workout.totalVolumeKg, unit)).toLocaleString()}{' '}
                {unit}
              </div>
            )}
            <div className="text-[#838D96] text-[10px]">
              {selectedCell.metric?.weightKg
                ? `${toDisplayWeight(selectedCell.metric.weightKg, unit)} ${unit}`
                : ''}
              {selectedCell.metric?.weightKg && selectedCell.metric?.steps ? ' · ' : ''}
              {selectedCell.metric?.steps
                ? `${selectedCell.metric.steps.toLocaleString()} steps`
                : ''}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
