import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Disc,
  Flame,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SetType, WorkoutSet } from '../types';
import {
  calculateEpley1RM,
  getPreviousExerciseDelta,
  getTargetMusclesForDay,
} from '../services/calculations';
import { evaluateDeloadNudge } from '../utils/deloadNudge';
import { SessionComparisonBadge } from '../components/comparisons/SessionComparisonBadge';
import { PlateLoaderSVG } from '../components/diagrams/PlateLoaderSVG';
import { DailyTargetMuscleCard } from '../components/diagrams/DailyTargetMuscleCard';
import { MuscleMapSVG } from '../components/diagrams/MuscleMapSVG';
import {
  FEMALE_LIGHT_TONE_DAYS,
  getLightToneExerciseByConfigId,
  LIGHT_TONE_EXERCISE_DESCRIPTORS,
  LIGHT_TONE_PACING_REMINDER,
} from '../data/femaleWorkouts';

function triggerHaptic(pattern: number | number[]) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Safe-guarded for unsupported browsers
  }
}

function formatStopwatch(startedAtIso: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(startedAtIso).getTime()) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function formatRestCompact(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

interface SwipeSetRowProps {
  setItem: WorkoutSet;
  isActiveRow: boolean;
  pulseBadge?: string | null;
  onUpdate: (patch: Partial<Pick<WorkoutSet, 'weightKg' | 'reps' | 'rpe' | 'setType' | 'completed'>>) => void;
  onDelete: () => void;
}

const SET_TYPES: { id: SetType; label: string; style: string }[] = [
  { id: 'working', label: 'W', style: 'border-[#1E2328] text-[#9CC8BA] bg-[#1E2328]' },
  { id: 'warmup', label: 'WU', style: 'border-[#1E2328] text-[#838D96] bg-[#0B0D0F]' },
  { id: 'dropset', label: 'D', style: 'border-[#9CC8BA]/35 text-[#9CC8BA] bg-[#1E2328]' },
  { id: 'failure', label: 'F', style: 'border-[#D95F5F]/50 text-[#D95F5F] bg-[#1B1415]' },
];

const SwipeSetRow: React.FC<SwipeSetRowProps> = ({ setItem, isActiveRow, pulseBadge, onUpdate, onDelete }) => {
  const startX = useRef<number | null>(null);
  const [offsetX, setOffsetX] = useState(0);
  const [expandedCompleted, setExpandedCompleted] = useState(false);

  const onTouchStart = (e: React.TouchEvent) => {
    startX.current = e.touches[0].clientX;
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (startX.current === null) return;
    const dx = e.touches[0].clientX - startX.current;
    if (Math.abs(dx) > 10) {
      setOffsetX(Math.max(-96, Math.min(96, dx)));
    }
  };

  const onTouchEnd = () => {
    if (offsetX > 62) {
      onUpdate({ completed: !setItem.completed });
    } else if (offsetX < -62) {
      onDelete();
    }
    startX.current = null;
    setOffsetX(0);
  };

  const cycleSetType = () => {
    const idx = SET_TYPES.findIndex((t) => t.id === setItem.setType);
    const next = SET_TYPES[(idx + 1) % SET_TYPES.length].id;
    onUpdate({ setType: next });
  };

  const typeMeta = SET_TYPES.find((t) => t.id === setItem.setType) || SET_TYPES[0];
  const showSteppers = !setItem.completed || expandedCompleted;

  return (
    <div className="relative overflow-hidden border-t border-[#1E2328] first:border-t-0">
      <div className="absolute inset-0 flex items-center justify-between px-3 text-[11px] font-medium pointer-events-none">
        <span className="text-[#9CC8BA]">Complete →</span>
        <span className="text-[#D95F5F]">← Delete</span>
      </div>

      <div
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        style={{ transform: `translateX(${offsetX}px)` }}
        className={`relative bg-[#14181B] py-2.5 transition-transform duration-150 ${
          pulseBadge ? 'champagne-pulse' : ''
        }`}
      >
        {/* Clean 3-Column Table Row: Set | Working Set | Status */}
        <div className="grid grid-cols-[54px_1fr_auto] items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-medium text-[#838D96] tabular-nums">Set {setItem.setNumber}</span>
            {setItem.setType !== 'working' && (
              <button
                type="button"
                onClick={cycleSetType}
                className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border ${typeMeta.style}`}
              >
                {typeMeta.label}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setItem.completed && setExpandedCompleted((v) => !v)}
            className="text-left flex flex-wrap items-center gap-1.5 min-w-0"
          >
            <span
              className={`text-sm tabular-nums ${
                setItem.completed ? 'text-white font-medium' : isActiveRow ? 'text-white font-semibold' : 'text-[#838D96]'
              }`}
            >
              {setItem.weightKg} kg × {setItem.reps} reps
            </span>
            {(pulseBadge || setItem.isPR) && (
              <span
                data-testid={`set-pr-badge-${setItem.setNumber}`}
                className="px-2 py-0.5 rounded-full bg-[#9CC8BA]/15 border border-[#9CC8BA]/35 text-[#9CC8BA] text-[10px] font-semibold tabular-nums"
              >
                {pulseBadge || 'NEW PR'}
              </span>
            )}
          </button>

          <div className="flex items-center gap-1.5">
            {showSteppers && (
              <>
                <button
                  type="button"
                  onClick={cycleSetType}
                  className={`min-h-[30px] px-2 rounded-lg border text-[10px] font-medium ${typeMeta.style}`}
                  title="Set type"
                >
                  {typeMeta.label}
                </button>
                <button
                  type="button"
                  onClick={onDelete}
                  className="w-8 h-8 rounded-lg bg-[#1E2328] flex items-center justify-center text-[#838D96] hover:text-[#D95F5F] active:scale-[0.98]"
                  aria-label={`Delete set ${setItem.setNumber}`}
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => onUpdate({ completed: !setItem.completed })}
              data-testid={`complete-set-${setItem.setNumber}`}
              className={`min-w-[38px] min-h-[38px] rounded-full flex items-center justify-center transition active:scale-[0.98] ${
                setItem.completed
                  ? 'bg-[#9CC8BA]/15 text-[#9CC8BA]'
                  : 'bg-[#1E2328] text-[#838D96] border border-white/[0.06]'
              }`}
              aria-label={setItem.completed ? 'Mark set incomplete' : 'Complete set'}
            >
              <Check className="w-4 h-4" strokeWidth={2.2} />
            </button>
          </div>
        </div>

        {/* Tactile Input Steppers inside #1E2328 for Active / Incomplete or Expanded Sets */}
        {showSteppers && (
          <div className="grid grid-cols-2 gap-2 mt-2.5">
            <div className="rounded-xl bg-[#1E2328] p-1 flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={() => onUpdate({ weightKg: Math.max(0, setItem.weightKg - 2.5) })}
                className="min-w-[44px] min-h-[44px] rounded-lg bg-[#14181B] text-xs font-medium text-white tabular-nums active:scale-[0.98]"
                aria-label="Decrease weight by 2.5 kg"
              >
                -2.5
              </button>
              <div className="text-center min-w-0 flex-1">
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={setItem.weightKg}
                  onChange={(e) => onUpdate({ weightKg: parseFloat(e.target.value) || 0 })}
                  className="w-full bg-transparent text-center font-semibold text-sm text-white focus:outline-none tabular-nums"
                  aria-label="Weight in kg"
                />
                <div className="text-[9px] text-[#838D96] -mt-0.5">kg</div>
              </div>
              <button
                type="button"
                onClick={() => onUpdate({ weightKg: setItem.weightKg + 2.5 })}
                className="min-w-[44px] min-h-[44px] rounded-lg bg-[#14181B] text-xs font-medium text-[#9CC8BA] tabular-nums active:scale-[0.98]"
                aria-label="Increase weight by 2.5 kg"
              >
                +2.5
              </button>
            </div>

            <div className="rounded-xl bg-[#1E2328] p-1 flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={() => onUpdate({ reps: Math.max(0, setItem.reps - 1) })}
                className="min-w-[44px] min-h-[44px] rounded-lg bg-[#14181B] text-xs font-medium text-white tabular-nums active:scale-[0.98]"
                aria-label="Decrease reps by 1"
              >
                -1
              </button>
              <div className="text-center min-w-0 flex-1">
                <input
                  type="number"
                  min="0"
                  value={setItem.reps}
                  onChange={(e) => onUpdate({ reps: parseInt(e.target.value, 10) || 0 })}
                  className="w-full bg-transparent text-center font-semibold text-sm text-white focus:outline-none tabular-nums"
                  aria-label="Reps"
                />
                <div className="text-[9px] text-[#838D96] -mt-0.5">reps</div>
              </div>
              <button
                type="button"
                onClick={() => onUpdate({ reps: setItem.reps + 1 })}
                className="min-w-[44px] min-h-[44px] rounded-lg bg-[#14181B] text-xs font-medium text-[#9CC8BA] tabular-nums active:scale-[0.98]"
                aria-label="Increase reps by 1"
              >
                +1
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const TrainPage: React.FC = () => {
  const {
    profile,
    routines,
    exercises,
    workouts,
    sets,
    personalRecords,
    latestRecovery,
    activeWorkout,
    focusMode,
    setFocusMode,
    restTimer,
    setRestTimerExpanded,
    setActiveTab,
    showToast,
    startWorkoutForDay,
    startLightToneWorkout,
    toggleExerciseBodyweightSwap,
    updateActiveWorkout,
    updateSetField,
    addSetToExercise,
    removeSetFromExercise,
    substituteActiveExercise,
    discardActiveWorkout,
    finishActiveWorkout,
    startRestTimer,
    removeWorkoutFromHistory,
  } = useApp();

  const [swapModalExIdx, setSwapModalExIdx] = useState<number | null>(null);
  const [plateWeight, setPlateWeight] = useState<number | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [recoverySteps, setRecoverySteps] = useState(profile.weekdayStepTarget || 8000);
  const [focusExIdx, setFocusExIdx] = useState(0);
  const [pulseBadges, setPulseBadges] = useState<Record<string, string>>({});
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [launchTrack, setLaunchTrack] = useState<'arc616' | 'light_tone'>(() =>
    profile.sex === 'Female' ? 'light_tone' : 'arc616'
  );

  // Automatic 5+ Strong Weeks Deload Nudge
  const deloadNudge = useMemo(() => evaluateDeloadNudge(workouts), [workouts]);
  const deloadDismissKey = `arc616_deload_nudge_dismissed_${deloadNudge.currentWeekKey}`;
  const [deloadDismissed, setDeloadDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(deloadDismissKey) === '1';
    } catch {
      return false;
    }
  });
  const dismissDeloadNudge = () => {
    setDeloadDismissed(true);
    try {
      localStorage.setItem(deloadDismissKey, '1');
    } catch {
      // ignore
    }
  };

  // Live 1-second workout stopwatch
  useEffect(() => {
    if (!activeWorkout) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [activeWorkout]);

  const triggerSetUpdateWithFeedback = (
    exIdx: number,
    setObj: WorkoutSet,
    patch: Partial<Pick<WorkoutSet, 'weightKg' | 'reps' | 'rpe' | 'rir' | 'setType' | 'completed' | 'isPR' | 'notes'>>
  ) => {
    const completingNow = patch.completed === true && !setObj.completed;

    if (!completingNow || !activeWorkout) {
      updateSetField(exIdx, setObj.id, patch);
      return;
    }

    const ex = activeWorkout.exercises[exIdx];
    const nextW = patch.weightKg ?? setObj.weightKg;
    const nextR = patch.reps ?? setObj.reps;
    // Epley 1RM formula: weight * (1 + reps / 30)
    const e1rm = calculateEpley1RM(nextW, nextR);

    // Historical best Epley 1RM across PersonalRecords, completed historical WorkoutSets, and earlier sets in this workout
    const prRecordBest = personalRecords
      .filter((p) => !p.deleted && p.exerciseId === ex.exerciseId)
      .reduce((max, p) => Math.max(max, calculateEpley1RM(p.weightKg, p.reps), p.estimated1RM), 0);

    const historicalSetBest = sets
      .filter(
        (s) =>
          !s.deleted &&
          s.completed &&
          s.setType !== 'warmup' &&
          s.exerciseId === ex.exerciseId &&
          s.workoutId !== activeWorkout.workoutId
      )
      .reduce((max, s) => Math.max(max, calculateEpley1RM(s.weightKg, s.reps)), 0);

    const earlierActiveSetBest = ex.sets
      .filter((s) => s.id !== setObj.id && s.completed && s.setType !== 'warmup')
      .reduce((max, s) => Math.max(max, calculateEpley1RM(s.weightKg, s.reps)), 0);

    const historicalBestE1RM = Math.max(prRecordBest, historicalSetBest, earlierActiveSetBest);
    const isWorkingSet = setObj.setType !== 'warmup' && nextW > 0 && nextR > 0;
    const isNewPR = isWorkingSet && historicalBestE1RM > 0 && e1rm > historicalBestE1RM;

    updateSetField(exIdx, setObj.id, { ...patch, isPR: isNewPR });

    const prevDelta = getPreviousExerciseDelta(
      ex.exerciseId,
      [{ ...setObj, weightKg: nextW, reps: nextR, completed: true }],
      sets,
      workouts,
      activeWorkout.workoutId
    );

    let badge: string | null = null;
    let isPRBeat = false;
    if (isNewPR) {
      badge = 'NEW PR';
      isPRBeat = true;
    } else if (prevDelta.hasPrevious && prevDelta.weightDelta > 0) {
      badge = `+${prevDelta.weightDelta} kg`;
      isPRBeat = true;
    } else if (prevDelta.hasPrevious && prevDelta.repDelta > 0) {
      badge = `+${prevDelta.repDelta} rep`;
      isPRBeat = true;
    }

    if (isPRBeat) {
      triggerHaptic([15, 40, 25]);
      if (badge) {
        setPulseBadges((prev) => ({ ...prev, [setObj.id]: badge! }));
        setTimeout(() => {
          setPulseBadges((prev) => {
            const copy = { ...prev };
            delete copy[setObj.id];
            return copy;
          });
        }, 2800);
      }
    } else {
      triggerHaptic(10);
    }
  };

  const exMap = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);

  const scheduledRoutine = useMemo(
    () => routines.find((r) => r.dayNumber === profile.currentCycleDay) || routines[0],
    [profile.currentCycleDay, routines]
  );

  const scheduledTargetMuscles = useMemo(
    () => getTargetMusclesForDay(scheduledRoutine, exercises),
    [exercises, scheduledRoutine]
  );

  const allExercisesForMap = useMemo(() => {
    const existingIds = new Set(exercises.map((e) => e.id));
    const extras = LIGHT_TONE_EXERCISE_DESCRIPTORS.filter((d) => !existingIds.has(d.id));
    return [...exercises, ...extras];
  }, [exercises]);

  const activeTargetMuscles = useMemo(() => {
    if (!activeWorkout) return scheduledTargetMuscles;
    const baseRoutine = routines.find((r) => r.dayNumber === activeWorkout.dayNumber) || routines[0];
    if (!baseRoutine || activeWorkout.exercises.length === 0) {
      return getTargetMusclesForDay(undefined, allExercisesForMap);
    }
    return getTargetMusclesForDay(
      {
        ...baseRoutine,
        exercises: activeWorkout.exercises.map((ex) => ({
          id: ex.configId,
          exerciseId: ex.exerciseId,
          targetSets: ex.sets.length,
          repRangeMin: ex.repRangeMin,
          repRangeMax: ex.repRangeMax,
          restSeconds: ex.restSeconds,
          rpeTarget: ex.rpeTarget,
          rirTarget: ex.rirTarget,
          progressionRule: ex.progressionRule,
        })),
      },
      allExercisesForMap
    );
  }, [activeWorkout, allExercisesForMap, routines, scheduledTargetMuscles]);

  const nextTrainingRoutine = useMemo(() => {
    const refDay = activeWorkout?.dayNumber || profile.currentCycleDay;
    for (let offset = 1; offset <= 8; offset++) {
      const candidateDay = ((refDay - 1 + offset) % 8) + 1;
      const found = routines.find((r) => r.dayNumber === candidateDay && r.exercises.length > 0);
      if (found) return found;
    }
    return undefined;
  }, [activeWorkout?.dayNumber, profile.currentCycleDay, routines]);

  // Launch Screen (No Active Workout; completion triggers global SessionCompleteOverlay)
  if (!activeWorkout) {
    return (
      <div className="space-y-4">
        {/* Automatic 5+ Strong Weeks Deload Nudge */}
        {deloadNudge.shouldNudge && !deloadDismissed && (
          <div
            data-testid="train-deload-nudge-banner"
            className="rounded-2xl bg-[#14181B] border border-[#9CC8BA]/25 px-4 py-3 flex items-start justify-between gap-3"
          >
            <div className="space-y-0.5 min-w-0">
              <div className="text-[10px] tracking-[0.18em] uppercase text-[#9CC8BA]">
                DELOAD NUDGE · {deloadNudge.consecutiveStrongWeeks} WEEKS
              </div>
              <p className="text-xs text-[#F2F4F5]/90 leading-relaxed">{deloadNudge.message}</p>
            </div>
            <button
              type="button"
              onClick={dismissDeloadNudge}
              aria-label="Dismiss Deload Nudge"
              className="w-8 h-8 rounded-full bg-[#1E2328] flex items-center justify-center text-[#838D96] shrink-0"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>
        )}

        {/* Collapsible Target Muscles Preview for Today's Scheduled Session */}
        <DailyTargetMuscleCard
          title="Target Muscles"
          subtitle={
            scheduledRoutine
              ? `Today's ${scheduledRoutine.code}: ${scheduledRoutine.title}`
              : undefined
          }
          targetSummary={scheduledTargetMuscles}
          nextTrainingRoutine={nextTrainingRoutine}
          exercises={exercises}
          workouts={workouts}
          sets={sets}
          latestRecovery={latestRecovery}
          collapsible
          defaultCollapsed={false}
        />

        <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] tracking-[0.18em] uppercase text-[#838D96]">
                {launchTrack === 'light_tone'
                  ? '4-DAY LOW-IMPACT ROTATION · ~25–30 MIN'
                  : `CYCLE ${profile.currentCycleNumber} · NEXT UP DAY ${profile.currentCycleDay}`}
              </div>
              <h2 className="text-lg font-semibold text-white mt-0.5">
                {launchTrack === 'light_tone' ? 'Light Tone & Burn' : 'Launch ARC 616 Session'}
              </h2>
            </div>
          </div>

          {/* Track Switcher: ARC 616 vs Light Tone & Burn */}
          <div className="grid grid-cols-2 p-1 rounded-full bg-[#1E2328]">
            <button
              type="button"
              onClick={() => setLaunchTrack('arc616')}
              className={`min-h-[36px] rounded-full text-xs font-medium transition ${
                launchTrack === 'arc616'
                  ? 'bg-[#14181B] text-[#9CC8BA] font-semibold border border-white/[0.06]'
                  : 'text-[#838D96] hover:text-white'
              }`}
            >
              ARC 616 (8-Day)
            </button>
            <button
              type="button"
              onClick={() => setLaunchTrack('light_tone')}
              data-testid="track-light-tone"
              className={`min-h-[36px] rounded-full text-xs font-medium transition ${
                launchTrack === 'light_tone'
                  ? 'bg-[#14181B] text-[#9CC8BA] font-semibold border border-white/[0.06]'
                  : 'text-[#838D96] hover:text-white'
              }`}
            >
              Light Tone & Burn
            </button>
          </div>

          {launchTrack === 'light_tone' ? (
            <div className="space-y-2.5">
              <div className="rounded-xl bg-[#0B0D0F] border border-[#1E2328] px-3.5 py-2.5 text-xs text-[#838D96] leading-relaxed">
                {LIGHT_TONE_PACING_REMINDER} Every machine includes a 1-tap bodyweight swap.
              </div>

              {FEMALE_LIGHT_TONE_DAYS.map((day) => {
                const machineCount = day.exercises.filter((e) => e.isMachine).length;
                const nextLightDay = ((profile.currentCycleDay - 1) % 4) + 1;
                const isUpNext = day.dayNumber === nextLightDay;
                return (
                  <button
                    key={day.code}
                    type="button"
                    onClick={() => startLightToneWorkout(day.dayNumber)}
                    data-testid={`launch-light-tone-${day.dayNumber}`}
                    className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between gap-3 active:scale-[0.98] transition-transform duration-100 ease-out ${
                      isUpNext
                        ? 'bg-[#1E2328] border-[#9CC8BA]/40'
                        : 'bg-[#0B0D0F] border-[#1E2328]'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#14181B] border border-[#1E2328] text-xs font-semibold text-[#9CC8BA] flex items-center justify-center shrink-0 tabular-nums">
                        D{day.dayNumber}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-semibold text-white">{day.title}</span>
                          {isUpNext && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#9CC8BA]/15 text-[#9CC8BA] text-[10px] font-medium">
                              Up Next
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#838D96] tabular-nums">
                          ~{day.estimatedMinutes} min · {day.estimatedMet} MET · {machineCount} Light Machines · 45–60s rest
                        </div>
                      </div>
                    </div>
                    <Play className="w-4 h-4 text-[#9CC8BA] shrink-0" strokeWidth={1.75} />
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2">
              {routines.map((day) => {
                const isScheduled = day.dayNumber === profile.currentCycleDay;
                return (
                  <button
                    key={day.id}
                    onClick={() => startWorkoutForDay(day.dayNumber)}
                    data-testid={`launch-day-${day.dayNumber}`}
                    className={`w-full min-h-[60px] p-3 rounded-2xl border flex items-center justify-between gap-3 text-left active:scale-[0.98] transition-transform duration-100 ease-out ${
                      isScheduled
                        ? 'bg-[#1E2328] border-[#9CC8BA]/40'
                        : 'bg-[#0B0D0F] border-[#1E2328]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#14181B] border border-[#1E2328] text-xs font-semibold text-[#9CC8BA] flex items-center justify-center shrink-0 tabular-nums">
                        {day.code}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate flex items-center gap-1.5">
                          {day.title}
                          {isScheduled && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#9CC8BA]/15 text-[#9CC8BA] font-medium">
                              Today
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#838D96] truncate tabular-nums">
                          {day.exercises.length > 0
                            ? `${day.exercises.length} exercises · ${day.exercises.reduce((a, b) => a + b.targetSets, 0)} sets`
                            : 'Mobility, walking & readiness check-in'}
                        </div>
                      </div>
                    </div>
                    <Play className="w-4 h-4 text-[#9CC8BA] shrink-0" strokeWidth={1.75} />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Workout History CRUD Management */}
        {workouts.length > 0 && (
          <div className="arc-panel rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-white flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-asgard-gold" /> LOGGED WORKOUT HISTORY
              </h3>
              <span className="text-[10px] font-mono text-titanium">{workouts.length} SESSIONS</span>
            </div>
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {workouts.slice(0, 10).map((w) => (
                <div
                  key={w.id}
                  className="rounded-xl bg-obsidian/75 border border-armour-green/50 px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">
                      C{w.cycleNumber} D{w.dayNumber} — {w.routineTitle}
                    </div>
                    <div className="text-[10px] font-mono text-titanium">
                      {(w.completedAt || w.startedAt).slice(0, 10)} • {w.totalVolumeKg.toLocaleString()} kg • {w.totalHardSets} sets
                    </div>
                  </div>
                  <button
                    onClick={() => removeWorkoutFromHistory(w.id)}
                    className="w-9 h-9 rounded-lg bg-obsidian border border-stark-crimson/50 flex items-center justify-center text-rose-400 shrink-0"
                    aria-label={`Delete workout ${w.routineTitle}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Active Recovery / Complete Recovery Logger (Days 4 & 8)
  if (activeWorkout.isRecoverySession) {
    const routine = routines.find((r) => r.dayNumber === activeWorkout.dayNumber);
    const checklist = routine?.recoveryChecklist || [];

    const toggleCheck = (item: string) => {
      updateActiveWorkout((prev) => {
        const exists = prev.recoveryChecksDone.includes(item);
        return {
          ...prev,
          recoveryChecksDone: exists
            ? prev.recoveryChecksDone.filter((x) => x !== item)
            : [...prev.recoveryChecksDone, item],
        };
      });
    };

    return (
      <div className="space-y-4">
        <div className="arc-panel rounded-3xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[10px] font-mono uppercase text-arc-cyan">
                CYCLE {activeWorkout.cycleNumber} • DAY {activeWorkout.dayNumber}
              </div>
              <h2 className="font-display font-bold text-2xl text-white">{activeWorkout.routineTitle}</h2>
            </div>
            <button
              onClick={() => discardActiveWorkout()}
              className="min-h-[40px] px-3 rounded-xl bg-stark-crimson/20 border border-stark-crimson text-xs font-mono text-rose-300"
            >
              Cancel
            </button>
          </div>

          <div className="space-y-2">
            {checklist.map((item) => {
              const done = activeWorkout.recoveryChecksDone.includes(item);
              return (
                <button
                  key={item}
                  onClick={() => toggleCheck(item)}
                  className={`w-full min-h-[52px] p-3 rounded-2xl border flex items-center gap-3 text-left transition ${
                    done ? 'bg-doom-emerald/60 border-arc-cyan text-white' : 'bg-obsidian/80 border-armour-green/60 text-titanium'
                  }`}
                >
                  <CheckCircle2 className={`w-5 h-5 shrink-0 ${done ? 'text-arc-cyan' : 'text-armour-green'}`} />
                  <span className="text-xs leading-snug">{item}</span>
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl bg-obsidian/80 border border-armour-green/60 p-3 space-y-2">
            <div className="text-[10px] font-mono uppercase text-titanium">Steps Completed Today</div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setRecoverySteps((s) => Math.max(0, s - 1000))}
                className="min-w-[48px] min-h-[48px] rounded-xl bg-doom-emerald/50 border border-armour-green font-mono font-bold text-sm"
              >
                -1k
              </button>
              <input
                type="number"
                value={recoverySteps}
                onChange={(e) => setRecoverySteps(parseInt(e.target.value, 10) || 0)}
                className="flex-1 min-h-[48px] rounded-xl bg-obsidian border border-armour-green/70 text-center font-mono font-bold text-lg text-arc-cyan"
              />
              <button
                onClick={() => setRecoverySteps((s) => s + 1000)}
                className="min-w-[48px] min-h-[48px] rounded-xl bg-doom-emerald/50 border border-arc-cyan/60 font-mono font-bold text-sm text-arc-cyan"
              >
                +1k
              </button>
            </div>
          </div>

          <button
            onClick={() => finishActiveWorkout(recoverySteps)}
            className="w-full min-h-[54px] rounded-2xl bg-arc-cyan text-obsidian font-display font-bold text-lg tracking-wider shadow-arc-glow"
          >
            COMPLETE DAY {activeWorkout.dayNumber} RECOVERY
          </button>
        </div>
      </div>
    );
  }

  // Active Strength Workout Logger
  const completedSetCount = activeWorkout.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => s.completed).length,
    0
  );
  const totalSetCount = activeWorkout.exercises.reduce((sum, ex) => sum + ex.sets.length, 0);
  const liveVolumeKg = Math.round(
    activeWorkout.exercises.reduce(
      (sum, ex) =>
        sum +
        ex.sets
          .filter((s) => s.completed && s.setType !== 'warmup')
          .reduce((a, b) => a + b.volumeKg, 0),
      0
    )
  );

  const swapTargetEx =
    swapModalExIdx !== null ? exMap.get(activeWorkout.exercises[swapModalExIdx]?.exerciseId) : undefined;

  // Gym Flow Focus Mode: Distraction-free sanctuary with oversized tabular steppers & compact muscle silhouette
  if (focusMode && activeWorkout.exercises.length > 0) {
    const safeExIdx = Math.min(focusExIdx, activeWorkout.exercises.length - 1);
    const curEx = activeWorkout.exercises[safeExIdx];
    const nextIncomplete = curEx.sets.find((s) => !s.completed) || curEx.sets[curEx.sets.length - 1];
    const singleExTarget = getTargetMusclesForDay(
      {
        id: 'focus-temp',
        version: 1,
        updatedAt: '',
        dayNumber: activeWorkout.dayNumber,
        code: `D${activeWorkout.dayNumber}`,
        title: curEx.exerciseName,
        shortTitle: curEx.exerciseName,
        category: 'strength',
        focusSummary: '',
        colorHex: '#6EE7B7',
        estimatedMinutes: 0,
        exercises: [
          {
            id: curEx.configId,
            exerciseId: curEx.exerciseId,
            targetSets: curEx.sets.length,
            repRangeMin: curEx.repRangeMin,
            repRangeMax: curEx.repRangeMax,
            restSeconds: curEx.restSeconds,
            rpeTarget: curEx.rpeTarget,
            rirTarget: curEx.rirTarget,
            progressionRule: curEx.progressionRule,
          },
        ],
      },
      exercises
    );

    const curBadge = nextIncomplete ? pulseBadges[nextIncomplete.id] : null;

    return (
      <div className="min-h-[82dvh] flex flex-col justify-between gap-4 view-transition">
        {/* Minimal Focus Bar */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safeExIdx === 0}
              onClick={() => setFocusExIdx((i) => Math.max(0, i - 1))}
              className="w-10 h-10 rounded-full arc-panel flex items-center justify-center text-white disabled:opacity-30"
              aria-label="Previous exercise"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <span className="font-mono text-xs text-asgard-gold px-2">
              {safeExIdx + 1} / {activeWorkout.exercises.length}
            </span>
            <button
              type="button"
              disabled={safeExIdx >= activeWorkout.exercises.length - 1}
              onClick={() => setFocusExIdx((i) => Math.min(activeWorkout.exercises.length - 1, i + 1))}
              className="w-10 h-10 rounded-full arc-panel flex items-center justify-center text-white disabled:opacity-30"
              aria-label="Next exercise"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setFocusMode(false)}
            className="min-h-[40px] px-3.5 rounded-full arc-panel border border-mint-glow/30 text-xs font-mono text-mint-glow flex items-center gap-1.5"
          >
            <Minimize2 className="w-3.5 h-3.5" /> Exit Focus
          </button>
        </div>

        {/* Focused Exercise Title + Compact Muscle Silhouette */}
        <div className="arc-panel rounded-[28px] p-4 space-y-3">
          <div className="text-center space-y-1">
            <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-asgard-gold">
              SET {nextIncomplete?.setNumber ?? 1} OF {curEx.sets.length} · TARGET {curEx.repRangeMin}–{curEx.repRangeMax} REPS
            </div>
            <h2 className="font-display font-semibold text-2xl text-white leading-tight">
              {curEx.exerciseName}
            </h2>
          </div>

          <div className="max-w-[230px] mx-auto">
            <MuscleMapSVG mode="daily-target" dailyTarget={singleExTarget} compact />
          </div>
        </div>

        {/* Giant Tabular Steppers */}
        {nextIncomplete && (
          <div className={`arc-panel rounded-[28px] p-4 space-y-4 ${curBadge ? 'champagne-pulse' : ''}`}>
            {curBadge && (
              <div className="text-center">
                <span className="px-3 py-1 rounded-full bg-asgard-gold/20 border border-asgard-gold text-asgard-gold font-mono text-xs font-bold">
                  {curBadge}
                </span>
              </div>
            )}

            <div className="space-y-3">
              {/* Giant Weight Stepper */}
              <div className="rounded-2xl bg-obsidian/80 border border-mint-glow/18 p-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    triggerSetUpdateWithFeedback(safeExIdx, nextIncomplete, {
                      weightKg: Math.max(0, nextIncomplete.weightKg - 2.5),
                    })
                  }
                  className="min-w-[64px] min-h-[60px] rounded-xl bg-doom-emerald/65 border border-mint-glow/20 font-mono font-bold text-base text-white active:scale-95"
                >
                  -2.5
                </button>
                <div className="text-center flex-1">
                  <div className="font-mono font-bold text-4xl text-white tabular-nums">
                    {nextIncomplete.weightKg}
                  </div>
                  <div className="text-[10px] font-mono text-titanium tracking-widest uppercase">KG</div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    triggerSetUpdateWithFeedback(safeExIdx, nextIncomplete, {
                      weightKg: nextIncomplete.weightKg + 2.5,
                    })
                  }
                  className="min-w-[64px] min-h-[60px] rounded-xl bg-doom-emerald/65 border border-mint-glow/40 font-mono font-bold text-base text-mint-glow active:scale-95"
                >
                  +2.5
                </button>
              </div>

              {/* Giant Reps Stepper */}
              <div className="rounded-2xl bg-obsidian/80 border border-mint-glow/18 p-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    triggerSetUpdateWithFeedback(safeExIdx, nextIncomplete, {
                      reps: Math.max(0, nextIncomplete.reps - 1),
                    })
                  }
                  className="min-w-[64px] min-h-[60px] rounded-xl bg-doom-emerald/65 border border-mint-glow/20 font-mono font-bold text-lg text-white active:scale-95"
                >
                  -1
                </button>
                <div className="text-center flex-1">
                  <div className="font-mono font-bold text-4xl text-asgard-gold tabular-nums">
                    {nextIncomplete.reps}
                  </div>
                  <div className="text-[10px] font-mono text-titanium tracking-widest uppercase">REPS</div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    triggerSetUpdateWithFeedback(safeExIdx, nextIncomplete, {
                      reps: nextIncomplete.reps + 1,
                    })
                  }
                  className="min-w-[64px] min-h-[60px] rounded-xl bg-doom-emerald/65 border border-asgard-gold/40 font-mono font-bold text-lg text-asgard-gold active:scale-95"
                >
                  +1
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                triggerSetUpdateWithFeedback(safeExIdx, nextIncomplete, {
                  completed: !nextIncomplete.completed,
                })
              }
              className="w-full min-h-[58px] rounded-2xl bg-gradient-to-r from-mint-glow to-mint-deep text-ink-dark font-semibold text-base flex items-center justify-center gap-2 shadow-mint-glow active:scale-[0.98] transition"
            >
              <Check className="w-5 h-5 stroke-[2.8]" />
              {nextIncomplete.completed
                ? `Set ${nextIncomplete.setNumber} Completed`
                : `Complete Set ${nextIncomplete.setNumber}`}
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-8">
      {/* Biometric Luxury Active Header: Title + Prominent Stopwatch + Subtle Rest Badge */}
      <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] tracking-[0.18em] uppercase text-[#838D96]">
              CYCLE {activeWorkout.cycleNumber} · ACTIVE SESSION
            </div>
            <h2 className="text-lg font-semibold text-white truncate mt-0.5">
              Day {activeWorkout.dayNumber} · {activeWorkout.routineTitle}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setFocusMode(true)}
              className="w-9 h-9 rounded-full bg-[#1E2328] flex items-center justify-center text-[#9CC8BA] active:scale-[0.98]"
              aria-label="Enter Focus Mode"
              title="Focus Mode"
            >
              <Maximize2 className="w-4 h-4" strokeWidth={1.75} />
            </button>
            <button
              onClick={() => setConfirmDiscard(true)}
              className="w-9 h-9 rounded-full bg-[#1E2328] flex items-center justify-center text-[#838D96] hover:text-[#D95F5F] active:scale-[0.98]"
              aria-label="Discard Workout"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Prominent Stopwatch + Rest Timer Badge */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1E2328]">
          <div className="flex items-baseline gap-2.5">
            <span className="text-2xl font-semibold text-white tabular-nums tracking-[-0.02em]">
              {formatStopwatch(activeWorkout.startedAt, nowMs)}
            </span>
            <span className="text-xs text-[#838D96] tabular-nums">
              {completedSetCount}/{totalSetCount} sets · {liveVolumeKg.toLocaleString()} kg
            </span>
          </div>

          <button
            type="button"
            onClick={() =>
              restTimer.remainingSeconds > 0
                ? setRestTimerExpanded(true)
                : startRestTimer(
                    activeWorkout.programMode === 'light_tone' ? 45 : restTimer.defaultDuration || 90,
                    activeWorkout.programMode === 'light_tone' ? 'Steady Rest' : 'Rest Period'
                  )
            }
            className={`min-h-[34px] px-3 rounded-full text-xs font-medium tabular-nums flex items-center gap-1.5 active:scale-[0.98] transition ${
              restTimer.remainingSeconds > 0
                ? 'bg-[#1E2328] text-[#9CC8BA] border border-[#9CC8BA]/30 arc-pulse'
                : 'bg-[#1E2328] text-[#838D96]'
            }`}
          >
            <Timer className="w-3.5 h-3.5" strokeWidth={1.75} />
            {restTimer.remainingSeconds > 0
              ? `Rest: ${formatRestCompact(restTimer.remainingSeconds)}`
              : activeWorkout.programMode === 'light_tone'
              ? 'Rest 45s'
              : `Rest ${restTimer.defaultDuration || 90}s`}
          </button>
        </div>

        {/* Calm Pacing Reminder for Light Tone & Burn */}
        {activeWorkout.programMode === 'light_tone' && (
          <div className="rounded-xl bg-[#0B0D0F] border border-[#1E2328] px-3 py-2 text-[11px] text-[#838D96] leading-relaxed">
            {activeWorkout.pacingReminder || LIGHT_TONE_PACING_REMINDER}
          </div>
        )}
      </div>

      {/* Collapsible Mid-Session Target Muscles Toggle */}
      <DailyTargetMuscleCard
        title="TARGET MUSCLES"
        subtitle={`Live anatomy for ${activeWorkout.routineTitle}`}
        targetSummary={activeTargetMuscles}
        nextTrainingRoutine={nextTrainingRoutine}
        exercises={exercises}
        workouts={workouts}
        sets={sets}
        latestRecovery={latestRecovery}
        collapsible
        defaultCollapsed
      />

      {/* Compact Exercise Cards with Clean 1px Hairline Working Sets Table */}
      {activeWorkout.exercises.map((ex, exIdx) => {
        const delta = getPreviousExerciseDelta(ex.exerciseId, ex.sets, sets, workouts, activeWorkout.workoutId);
        const topWeight = ex.sets[0]?.weightKg || 20;
        const firstIncompleteId = ex.sets.find((s) => !s.completed)?.id;
        const lightMeta = getLightToneExerciseByConfigId(ex.configId);
        const isLightMachine = Boolean(ex.isLightMachine ?? lightMeta?.isMachine);
        const fallbackOption = ex.bodyweightFallback || lightMeta?.bodyweightFallback;
        const isSwappedToBodyweight = Boolean(ex.usingBodyweightFallback);

        return (
          <div key={ex.configId} className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h3 className="text-[15px] font-semibold text-white leading-snug">{ex.exerciseName}</h3>
                  {isLightMachine && !isSwappedToBodyweight && (
                    <span className="bg-[#1E2328] text-[#9CC8BA] text-[10px] px-2 py-0.5 rounded-full font-medium shrink-0">
                      Light Machine
                    </span>
                  )}
                  {isSwappedToBodyweight && (
                    <span className="bg-[#1E2328] text-[#838D96] text-[10px] px-2 py-0.5 rounded-full font-medium shrink-0">
                      Bodyweight Swap
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[#838D96] tabular-nums">
                  {ex.prescription
                    ? `${ex.prescription} · Rest ${ex.restSeconds}s`
                    : `Target ${ex.targetSets} × ${ex.repRangeMin}–${ex.repRangeMax} · RPE ${ex.rpeTarget} · Rest ${ex.restSeconds}s`}
                </div>
                {activeWorkout.programMode === 'light_tone' && ex.progressionRule && (
                  <p className="text-[11px] text-[#838D96]/90 leading-snug">{ex.progressionRule}</p>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {activeWorkout.programMode !== 'light_tone' && (
                  <button
                    onClick={() => setPlateWeight(topWeight)}
                    className="w-9 h-9 rounded-full bg-[#1E2328] flex items-center justify-center text-[#838D96] hover:text-white active:scale-[0.98]"
                    aria-label="Open Barbell Plate Loader"
                  >
                    <Disc className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                )}
                <button
                  onClick={() => setSwapModalExIdx(exIdx)}
                  className="w-9 h-9 rounded-full bg-[#1E2328] flex items-center justify-center text-[#9CC8BA] active:scale-[0.98]"
                  aria-label="Substitute Exercise"
                >
                  <ArrowLeftRight className="w-4 h-4" strokeWidth={1.75} />
                </button>
              </div>
            </div>

            {/* 1-Tap Bodyweight Fallback Toggle for Light Machine Moves */}
            {fallbackOption && (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0B0D0F] border border-[#1E2328] px-3 py-2">
                <span className="text-[11px] text-[#838D96] truncate">
                  {isSwappedToBodyweight
                    ? `Machine option: ${ex.originalMachineName || lightMeta?.name}`
                    : `Swap: ${fallbackOption.name}`}
                </span>
                <button
                  type="button"
                  onClick={() => toggleExerciseBodyweightSwap(exIdx)}
                  data-testid={`toggle-bodyweight-swap-${exIdx}`}
                  className="px-2.5 py-1 rounded-full bg-[#1E2328] text-[11px] font-medium text-[#9CC8BA] shrink-0 active:scale-[0.98] transition-transform duration-100 ease-out"
                >
                  {isSwappedToBodyweight ? 'Use Light Machine' : 'No machine today?'}
                </button>
              </div>
            )}

            <SessionComparisonBadge delta={delta} />

            {/* Hairline Table Header */}
            <div className="grid grid-cols-[54px_1fr_auto] items-center gap-2 pt-1 pb-1 border-b border-[#1E2328] text-[10px] tracking-[0.14em] uppercase text-[#838D96]">
              <span>Set</span>
              <span>Working Set</span>
              <span>Status</span>
            </div>

            {/* Clean Hairline Set Rows */}
            <div>
              {ex.sets.map((s) => (
                <SwipeSetRow
                  key={s.id}
                  setItem={s}
                  isActiveRow={s.id === firstIncompleteId}
                  pulseBadge={pulseBadges[s.id]}
                  onUpdate={(patch) => triggerSetUpdateWithFeedback(exIdx, s, patch)}
                  onDelete={() => removeSetFromExercise(exIdx, s.id)}
                />
              ))}
            </div>

            <button
              onClick={() => addSetToExercise(exIdx)}
              data-testid={`add-set-${exIdx}`}
              className="w-full min-h-[42px] rounded-xl bg-[#1E2328] text-xs font-medium text-[#838D96] hover:text-white flex items-center justify-center gap-1.5 active:scale-[0.98]"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.75} /> Add Set
            </button>
          </div>
        );
      })}

      {/* Session Notes */}
      <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-3.5">
        <label className="block space-y-1.5">
          <span className="text-[11px] font-medium text-[#838D96]">Session Notes</span>
          <textarea
            rows={2}
            value={activeWorkout.notes}
            onChange={(e) => updateActiveWorkout((prev) => ({ ...prev, notes: e.target.value }))}
            placeholder="Joint comfort, pacing, or cues for next cycle…"
            className="w-full rounded-xl bg-[#1E2328] p-2.5 text-xs text-white placeholder:text-[#838D96]/60 focus:outline-none"
          />
        </label>
      </div>

      {/* Bottom Sticky Action Bar: Pause Workout + Finish Session */}
      <div className="sticky bottom-[72px] z-20 pt-2">
        <div className="grid grid-cols-2 gap-2.5 rounded-2xl bg-[#0B0D0F]/95 border border-[#1E2328] p-2">
          <button
            type="button"
            onClick={() => {
              showToast('Workout paused — saved locally');
              setActiveTab('home');
            }}
            className="min-h-[48px] rounded-xl bg-[#1E2328] text-white font-medium text-sm flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform duration-100 ease-out"
          >
            <Pause className="w-4 h-4 text-[#838D96]" strokeWidth={1.75} />
            Pause Workout
          </button>
          <button
            type="button"
            onClick={() => finishActiveWorkout()}
            data-testid="finish-workout-btn"
            className="min-h-[48px] rounded-xl bg-[#1E2328] text-[#9CC8BA] border border-[#9CC8BA]/25 font-semibold text-sm flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform duration-100 ease-out"
          >
            <Check className="w-4 h-4" strokeWidth={2} />
            Finish Session
          </button>
        </div>
      </div>

      {/* Substitution Modal */}
      {swapModalExIdx !== null && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center">
          <div className="w-full max-w-2xl max-h-[80vh] overflow-y-auto rounded-t-3xl bg-obsidian-light border-t border-armour-green p-4 pb-safe space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono uppercase text-arc-cyan">SUBSTITUTION ENGINE</div>
                <h3 className="font-display font-bold text-lg text-white">
                  Replace {activeWorkout.exercises[swapModalExIdx]?.exerciseName}
                </h3>
              </div>
              <button
                onClick={() => setSwapModalExIdx(null)}
                className="touch-target rounded-xl bg-obsidian border border-armour-green/60 flex items-center justify-center text-titanium"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {swapTargetEx && swapTargetEx.substitutions.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10px] font-mono uppercase text-asgard-gold">Recommended Smart Swaps</div>
                {swapTargetEx.substitutions.map((subId) => {
                  const sub = exMap.get(subId);
                  if (!sub) return null;
                  return (
                    <button
                      key={sub.id}
                      onClick={() => {
                        substituteActiveExercise(swapModalExIdx, sub.id);
                        setSwapModalExIdx(null);
                      }}
                      className="w-full min-h-[52px] px-3 py-2 rounded-xl bg-doom-emerald/55 border border-asgard-gold/50 text-left flex items-center justify-between"
                    >
                      <div>
                        <div className="text-sm font-semibold text-white">{sub.name}</div>
                        <div className="text-[10px] font-mono text-titanium">
                          {sub.equipment} {sub.elbowFriendly ? '• Elbow-Friendly' : ''}
                        </div>
                      </div>
                      <span className="text-xs font-mono text-asgard-gold font-bold">SWAP</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="text-[10px] font-mono uppercase text-titanium">All Exercises</div>
              {exercises.map((e) => (
                <button
                  key={e.id}
                  onClick={() => {
                    substituteActiveExercise(swapModalExIdx, e.id);
                    setSwapModalExIdx(null);
                  }}
                  className="w-full min-h-[48px] px-3 py-2 rounded-xl bg-obsidian border border-armour-green/50 text-left flex items-center justify-between"
                >
                  <span className="text-xs font-medium text-white">{e.name}</span>
                  <span className="text-[10px] font-mono text-titanium">{e.equipment}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Inline Plate Loader Modal */}
      {plateWeight !== null && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center">
          <div className="w-full max-w-2xl rounded-t-3xl bg-obsidian-light border-t border-armour-green p-4 pb-safe space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-white">BARBELL LOADING CALCULATOR</h3>
              <button
                onClick={() => setPlateWeight(null)}
                className="touch-target rounded-xl bg-obsidian border border-armour-green/60 flex items-center justify-center text-titanium"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <PlateLoaderSVG
              targetWeightKg={plateWeight}
              barbellWeightKg={profile.barbellWeightKg}
              onChangeWeight={(next) => setPlateWeight(next)}
            />
          </div>
        </div>
      )}

      {/* Discard Confirmation Modal (Stark Crimson) */}
      {confirmDiscard && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm arc-panel-crimson rounded-3xl p-5 space-y-4">
            <h3 className="font-display font-bold text-xl text-rose-300">DISCARD ACTIVE SESSION?</h3>
            <p className="text-xs text-titanium-bright">
              All logged sets in this active session will be cleared without saving to workout history.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => setConfirmDiscard(false)}
                className="min-h-[48px] rounded-xl bg-obsidian border border-armour-green text-xs font-bold text-white"
              >
                Keep Training
              </button>
              <button
                onClick={async () => {
                  setConfirmDiscard(false);
                  await discardActiveWorkout();
                }}
                className="min-h-[48px] rounded-xl bg-stark-crimson text-white text-xs font-bold"
              >
                Discard
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
