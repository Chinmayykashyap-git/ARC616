import React, { useMemo, useRef, useState } from 'react';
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
  Play,
  Plus,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SetType, WorkoutSet } from '../types';
import {
  calculateEstimated1RM,
  getPreviousExerciseDelta,
  getTargetMusclesForDay,
} from '../services/calculations';
import { SessionComparisonBadge } from '../components/comparisons/SessionComparisonBadge';
import { PlateLoaderSVG } from '../components/diagrams/PlateLoaderSVG';
import { DailyTargetMuscleCard } from '../components/diagrams/DailyTargetMuscleCard';
import { MuscleMapSVG } from '../components/diagrams/MuscleMapSVG';

function triggerHaptic(pattern: number | number[]) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Safe-guarded for unsupported browsers
  }
}

interface SwipeSetRowProps {
  setItem: WorkoutSet;
  pulseBadge?: string | null;
  onUpdate: (patch: Partial<Pick<WorkoutSet, 'weightKg' | 'reps' | 'rpe' | 'setType' | 'completed'>>) => void;
  onDelete: () => void;
}

const SET_TYPES: { id: SetType; label: string; style: string }[] = [
  { id: 'working', label: 'W', style: 'border-armour-green text-arc-cyan bg-doom-emerald/40' },
  { id: 'warmup', label: 'WU', style: 'border-slate-600 text-slate-300 bg-slate-800/60' },
  { id: 'dropset', label: 'D', style: 'border-asgard-gold/60 text-asgard-gold bg-asgard-gold/15' },
  { id: 'failure', label: 'F', style: 'border-stark-crimson text-rose-300 bg-stark-crimson/25' },
];

const SwipeSetRow: React.FC<SwipeSetRowProps> = ({ setItem, pulseBadge, onUpdate, onDelete }) => {
  const startX = useRef<number | null>(null);
  const [offsetX, setOffsetX] = useState(0);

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

  return (
    <div className="relative overflow-hidden rounded-2xl">
      {/* Swipe Hint Underlays */}
      <div className="absolute inset-0 flex items-center justify-between px-4 text-xs font-mono font-bold pointer-events-none">
        <span className="text-emerald-400">COMPLETE →</span>
        <span className="text-rose-400">← DELETE</span>
      </div>

      <div
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        style={{ transform: `translateX(${offsetX}px)` }}
        className={`relative rounded-2xl border p-2.5 space-y-2 transition-transform duration-150 ${
          pulseBadge
            ? 'champagne-pulse bg-doom-emerald/55 border-asgard-gold'
            : setItem.completed
            ? 'bg-doom-emerald/45 border-arc-cyan/60'
            : setItem.setType === 'failure'
            ? 'bg-stark-crimson/15 border-stark-crimson/60'
            : 'bg-obsidian/92 border-armour-green/60'
        }`}
      >
        {/* Top Row: Set # + Type + RPE + Complete/Delete */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono font-bold text-xs text-titanium">SET {setItem.setNumber}</span>
            {pulseBadge && (
              <span className="px-2 py-0.5 rounded-full bg-asgard-gold/20 border border-asgard-gold/60 font-mono text-[10px] font-bold text-asgard-gold">
                {pulseBadge}
              </span>
            )}
            <button
              onClick={cycleSetType}
              className={`min-h-[30px] px-2 rounded-lg border text-[10px] font-mono font-bold ${typeMeta.style}`}
              title="Tap to cycle set type (Working / Warmup / Drop / Failure)"
            >
              {typeMeta.label}
            </button>
            <button
              onClick={() => {
                const nextRpe = setItem.rpe >= 10 ? 7 : Math.round((setItem.rpe + 0.5) * 10) / 10;
                onUpdate({ rpe: nextRpe });
              }}
              className="min-h-[30px] px-2 rounded-lg bg-obsidian border border-armour-green/60 text-[10px] font-mono text-asgard-gold"
            >
              RPE {setItem.rpe}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-mono text-titanium">e1RM {setItem.estimated1RM}</span>
            <button
              onClick={onDelete}
              className="w-9 h-9 rounded-xl bg-obsidian border border-stark-crimson/50 flex items-center justify-center text-rose-400 active:scale-95"
              aria-label={`Delete set ${setItem.setNumber}`}
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => onUpdate({ completed: !setItem.completed })}
              data-testid={`complete-set-${setItem.setNumber}`}
              className={`min-w-[48px] min-h-[48px] rounded-xl border flex items-center justify-center transition active:scale-95 ${
                setItem.completed
                  ? 'bg-arc-cyan border-arc-cyan text-obsidian shadow-arc-glow'
                  : 'bg-obsidian border-armour-green text-titanium'
              }`}
              aria-label={setItem.completed ? 'Mark set incomplete' : 'Complete set'}
            >
              <Check className="w-5 h-5 stroke-[2.8]" />
            </button>
          </div>
        </div>

        {/* Thumb-Ergonomic Oversized Steppers: Weight (-2.5 / +2.5) & Reps (-1 / +1) */}
        <div className="grid grid-cols-2 gap-2">
          {/* Weight Control */}
          <div className="rounded-xl bg-obsidian border border-armour-green/60 p-1.5 flex items-center justify-between gap-1">
            <button
              onClick={() => onUpdate({ weightKg: Math.max(0, setItem.weightKg - 2.5) })}
              className="min-w-[44px] min-h-[48px] rounded-lg bg-doom-emerald/55 border border-armour-green font-mono font-bold text-xs text-white active:scale-95"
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
                className="w-full bg-transparent text-center font-mono font-bold text-base text-white focus:outline-none tabular-nums"
                aria-label="Weight in kg"
              />
              <div className="text-[9px] font-mono text-titanium -mt-1">KG</div>
            </div>
            <button
              onClick={() => onUpdate({ weightKg: setItem.weightKg + 2.5 })}
              className="min-w-[44px] min-h-[48px] rounded-lg bg-doom-emerald/55 border border-arc-cyan/50 font-mono font-bold text-xs text-arc-cyan active:scale-95"
              aria-label="Increase weight by 2.5 kg"
            >
              +2.5
            </button>
          </div>

          {/* Reps Control */}
          <div className="rounded-xl bg-obsidian border border-armour-green/60 p-1.5 flex items-center justify-between gap-1">
            <button
              onClick={() => onUpdate({ reps: Math.max(0, setItem.reps - 1) })}
              className="min-w-[44px] min-h-[48px] rounded-lg bg-doom-emerald/55 border border-armour-green font-mono font-bold text-sm text-white active:scale-95"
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
                className="w-full bg-transparent text-center font-mono font-bold text-base text-white focus:outline-none tabular-nums"
                aria-label="Reps"
              />
              <div className="text-[9px] font-mono text-titanium -mt-1">REPS</div>
            </div>
            <button
              onClick={() => onUpdate({ reps: setItem.reps + 1 })}
              className="min-w-[44px] min-h-[48px] rounded-lg bg-doom-emerald/55 border border-asgard-gold/50 font-mono font-bold text-sm text-asgard-gold active:scale-95"
              aria-label="Increase reps by 1"
            >
              +1
            </button>
          </div>
        </div>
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
    startWorkoutForDay,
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

  const triggerSetUpdateWithFeedback = (
    exIdx: number,
    setObj: WorkoutSet,
    patch: Partial<Pick<WorkoutSet, 'weightKg' | 'reps' | 'rpe' | 'rir' | 'setType' | 'completed' | 'notes'>>
  ) => {
    const completingNow = patch.completed === true && !setObj.completed;
    updateSetField(exIdx, setObj.id, patch);

    if (!completingNow || !activeWorkout) return;

    const ex = activeWorkout.exercises[exIdx];
    const nextW = patch.weightKg ?? setObj.weightKg;
    const nextR = patch.reps ?? setObj.reps;
    const e1rm = calculateEstimated1RM(nextW, nextR);

    const existingBestPR = personalRecords
      .filter((p) => p.exerciseId === ex.exerciseId)
      .reduce((max, p) => Math.max(max, p.estimated1RM), 0);

    const prevDelta = getPreviousExerciseDelta(ex.exerciseId, [{ ...setObj, weightKg: nextW, reps: nextR, completed: true }], sets, workouts, activeWorkout.workoutId);

    let badge: string | null = null;
    let isPRBeat = false;
    if (setObj.setType !== 'warmup' && existingBestPR > 0 && e1rm > existingBestPR) {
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
        }, 2200);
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

  const activeTargetMuscles = useMemo(() => {
    if (!activeWorkout) return scheduledTargetMuscles;
    const baseRoutine = routines.find((r) => r.dayNumber === activeWorkout.dayNumber);
    if (!baseRoutine || activeWorkout.exercises.length === 0) {
      return getTargetMusclesForDay(undefined, exercises);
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
      exercises
    );
  }, [activeWorkout, exercises, routines, scheduledTargetMuscles]);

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

        <div className="arc-panel rounded-3xl p-4 space-y-3">
          <div>
            <div className="text-[10px] font-mono uppercase text-arc-cyan tracking-widest">
              CYCLE {profile.currentCycleNumber} • NEXT UP DAY {profile.currentCycleDay}
            </div>
            <h2 className="font-display font-bold text-2xl text-white">Launch ARC 616 Session</h2>
            <p className="text-xs text-titanium">
              Select any day in the 8-day microcycle. Weights & reps pre-fill automatically from your previous session.
            </p>
          </div>

          <div className="space-y-2">
            {routines.map((day) => {
              const isScheduled = day.dayNumber === profile.currentCycleDay;
              return (
                <button
                  key={day.id}
                  onClick={() => startWorkoutForDay(day.dayNumber)}
                  data-testid={`launch-day-${day.dayNumber}`}
                  className={`w-full min-h-[60px] p-3 rounded-2xl border flex items-center justify-between gap-3 text-left active:scale-[0.98] transition ${
                    isScheduled
                      ? 'bg-doom-emerald/65 border-arc-cyan shadow-arc-glow'
                      : day.category === 'arm_priority'
                      ? 'bg-obsidian/85 border-asgard-gold/45'
                      : 'bg-obsidian/80 border-armour-green/60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-11 h-11 rounded-xl font-mono font-bold text-sm flex items-center justify-center shrink-0 border"
                      style={{
                        borderColor: day.colorHex,
                        color: day.colorHex,
                        backgroundColor: 'rgba(8,11,13,0.9)',
                      }}
                    >
                      {day.code}
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-base text-white truncate flex items-center gap-1.5">
                        {day.title}
                        {isScheduled && (
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-arc-cyan text-obsidian">
                            TODAY
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-titanium truncate">
                        {day.exercises.length > 0
                          ? `${day.exercises.length} exercises • ${day.exercises.reduce((a, b) => a + b.targetSets, 0)} sets`
                          : 'Mobility, walking & readiness check-in'}
                      </div>
                    </div>
                  </div>
                  <Play className="w-5 h-5 text-arc-cyan shrink-0" />
                </button>
              );
            })}
          </div>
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

  // Gym Flow Focus Mode: Distraction-free sanctuary with giant JetBrains Mono steppers & compact muscle silhouette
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
      <div className="min-h-[82vh] flex flex-col justify-between gap-4 touch-pan-y overscroll-none view-transition">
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

        {/* Giant JetBrains Mono Steppers */}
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
    <div className="space-y-3.5 pb-6 touch-pan-y overscroll-none">
      {/* Live Session Telemetry Header */}
      <div className="arc-panel rounded-2xl p-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase text-arc-cyan tracking-widest">
              LIVE SESSION • C{activeWorkout.cycleNumber} D{activeWorkout.dayNumber}
            </div>
            <h2 className="font-display font-bold text-xl text-white truncate">{activeWorkout.routineTitle}</h2>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setFocusMode(true)}
              className="w-11 h-11 rounded-xl bg-obsidian border border-asgard-gold/50 flex items-center justify-center text-asgard-gold active:scale-95"
              aria-label="Enter Gym Flow Focus Mode"
              title="Gym Flow Focus Mode"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => startRestTimer(90, 'Manual Rest')}
              className="min-h-[44px] px-3 rounded-xl bg-obsidian border border-arc-cyan/60 text-arc-cyan text-xs font-mono font-bold flex items-center gap-1.5"
            >
              <Timer className="w-4 h-4" /> Rest
            </button>
            <button
              onClick={() => setConfirmDiscard(true)}
              className="w-11 h-11 rounded-xl bg-stark-crimson/20 border border-stark-crimson/60 flex items-center justify-center text-rose-300"
              aria-label="Discard Workout"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 font-mono text-center">
          <div className="rounded-xl bg-obsidian/80 border border-armour-green/50 py-1.5">
            <div className="text-[9px] text-titanium">SETS DONE</div>
            <div className="text-sm font-bold text-white">
              {completedSetCount}/{totalSetCount}
            </div>
          </div>
          <div className="rounded-xl bg-obsidian/80 border border-armour-green/50 py-1.5">
            <div className="text-[9px] text-titanium">LIVE VOLUME</div>
            <div className="text-sm font-bold text-arc-cyan">{liveVolumeKg.toLocaleString()} kg</div>
          </div>
          <div className="rounded-xl bg-obsidian/80 border border-armour-green/50 py-1.5">
            <div className="text-[9px] text-titanium">SWIPE HINT</div>
            <div className="text-[10px] font-bold text-asgard-gold">→ Done / ← Del</div>
          </div>
        </div>
      </div>

      {/* Collapsible Mid-Session Target Muscles Toggle */}
      <DailyTargetMuscleCard
        title="Target Muscles"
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

      {/* Exercise Logging Cards */}
      {activeWorkout.exercises.map((ex, exIdx) => {
        const delta = getPreviousExerciseDelta(ex.exerciseId, ex.sets, sets, workouts, activeWorkout.workoutId);
        const topWeight = ex.sets[0]?.weightKg || 20;

        return (
          <div key={ex.configId} className="arc-panel rounded-3xl p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-mono text-asgard-gold uppercase">
                  TARGET: {ex.targetSets} × {ex.repRangeMin}–{ex.repRangeMax} • RPE {ex.rpeTarget} • REST {ex.restSeconds}s
                </div>
                <h3 className="font-display font-bold text-lg text-white leading-tight">{ex.exerciseName}</h3>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => setPlateWeight(topWeight)}
                  className="w-10 h-10 rounded-xl bg-obsidian border border-armour-green/70 flex items-center justify-center text-asgard-gold active:scale-95"
                  aria-label="Open Barbell Plate Loader"
                >
                  <Disc className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setSwapModalExIdx(exIdx)}
                  className="w-10 h-10 rounded-xl bg-obsidian border border-arc-cyan/50 flex items-center justify-center text-arc-cyan active:scale-95"
                  aria-label="Substitute Exercise"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Inline Previous vs Current Comparison Delta */}
            <SessionComparisonBadge delta={delta} />

            {/* Set Rows */}
            <div className="space-y-2">
              {ex.sets.map((s) => (
                <SwipeSetRow
                  key={s.id}
                  setItem={s}
                  pulseBadge={pulseBadges[s.id]}
                  onUpdate={(patch) => triggerSetUpdateWithFeedback(exIdx, s, patch)}
                  onDelete={() => removeSetFromExercise(exIdx, s.id)}
                />
              ))}
            </div>

            {/* Add Set Thumb Button */}
            <button
              onClick={() => addSetToExercise(exIdx)}
              data-testid={`add-set-${exIdx}`}
              className="w-full min-h-[48px] rounded-2xl bg-obsidian/80 border border-dashed border-armour-green text-xs font-mono font-bold text-arc-cyan flex items-center justify-center gap-1.5 active:scale-[0.98]"
            >
              <Plus className="w-4 h-4" /> ADD SET
            </button>
          </div>
        );
      })}

      {/* Session Notes */}
      <div className="arc-panel rounded-2xl p-3">
        <label className="block space-y-1">
          <span className="text-[10px] font-mono uppercase text-titanium">Session Notes / Joint Feedback</span>
          <textarea
            rows={2}
            value={activeWorkout.notes}
            onChange={(e) => updateActiveWorkout((prev) => ({ ...prev, notes: e.target.value }))}
            placeholder="Pump quality, elbow comfort, cues for next cycle…"
            className="w-full rounded-xl bg-obsidian border border-armour-green/60 p-2.5 text-xs text-white focus:outline-none focus:border-arc-cyan"
          />
        </label>
      </div>

      {/* Primary Thumb Finish CTA */}
      <button
        onClick={() => finishActiveWorkout()}
        data-testid="finish-workout-btn"
        className="w-full min-h-[56px] rounded-2xl bg-gradient-to-r from-arc-cyan to-asgard-gold text-obsidian font-display font-bold text-xl tracking-wider shadow-arc-glow active:scale-[0.98] transition"
      >
        COMPLETE & COMMIT WORKOUT ({completedSetCount} SETS)
      </button>

      {/* Substitution Modal */}
      {swapModalExIdx !== null && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end justify-center">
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
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end justify-center">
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
