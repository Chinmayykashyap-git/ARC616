import React, { useMemo } from 'react';
import { Award, Check, Clock, Download, Flame, Layers, Sparkles, TrendingUp } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  getPreviousExerciseDelta,
  getRealWorldTonnageEquivalents,
  getTrainedMusclesForSession,
  toDisplayWeight,
} from '../../services/calculations';
import { SessionComparisonBadge } from '../comparisons/SessionComparisonBadge';
import { DailyTargetMuscleCard } from '../diagrams/DailyTargetMuscleCard';
import { generateAndShareSessionPoster } from '../../utils/sessionPoster';
import { WorkoutSet } from '../../types';

const HEADLINE_POOL = [
  (name: string) => `Forged and Finished, ${name}.`,
  (name: string) => `Another Brick Laid, ${name}.`,
  (name: string) => `Stronger Than Yesterday, ${name}.`,
  (name: string) => `Session Commanded, ${name}.`,
  (name: string) => `Discipline Honoured, ${name}.`,
];

const SPARKLE_POSITIONS = [
  { left: '12%', delay: '0s', size: 6, color: '#A7F3D0' },
  { left: '26%', delay: '0.6s', size: 5, color: '#D8B27C' },
  { left: '44%', delay: '1.1s', size: 7, color: '#6EE7B7' },
  { left: '62%', delay: '0.3s', size: 5, color: '#D8B27C' },
  { left: '78%', delay: '0.9s', size: 6, color: '#A7F3D0' },
  { left: '89%', delay: '1.5s', size: 4, color: '#34D399' },
];

export const SessionCompleteOverlay: React.FC = () => {
  const {
    completedSummary,
    clearCompletedSummary,
    profile,
    routines,
    exercises,
    sets,
    workouts,
    latestRecovery,
    activeStreak,
    setActiveTab,
    setSecondaryView,
    showToast,
  } = useApp();

  const [equivIdx, setEquivIdx] = React.useState(0);
  const [savingPoster, setSavingPoster] = React.useState(false);

  const trainedMuscles = useMemo(
    () =>
      completedSummary
        ? getTrainedMusclesForSession(completedSummary.savedSets, exercises)
        : getTrainedMusclesForSession([], exercises),
    [completedSummary, exercises]
  );

  const groupedByEx = useMemo(() => {
    const map = new Map<string, WorkoutSet[]>();
    if (!completedSummary) return map;
    completedSummary.savedSets.forEach((s) => {
      const arr = map.get(s.exerciseId) || [];
      arr.push(s);
      map.set(s.exerciseId, arr);
    });
    return map;
  }, [completedSummary]);

  if (!completedSummary) return null;

  const { session, newPRs, nextDayNumber, nextCycleNumber } = completedSummary;
  const firstName = (profile.athleteName || 'Athlete').trim().split(/\s+/)[0];
  const headlineIdx =
    (session.dayNumber + session.cycleNumber + workouts.length) % HEADLINE_POOL.length;
  const headline = HEADLINE_POOL[headlineIdx](firstName);
  const nextRoutine = routines.find((r) => r.dayNumber === nextDayNumber);
  const unit = profile.defaultUnit || 'kg';
  const displayTonnage = Math.round(toDisplayWeight(session.totalVolumeKg, unit));
  const equivalents = getRealWorldTonnageEquivalents(session.totalVolumeKg);
  const currentEquivalent = equivalents[equivIdx % equivalents.length];

  const handleSavePoster = async () => {
    setSavingPoster(true);
    try {
      const outcome = await generateAndShareSessionPoster({
        headline,
        routineTitle: session.routineTitle,
        cycleNumber: session.cycleNumber,
        dayNumber: session.dayNumber,
        dateLabel: new Date(session.completedAt || session.startedAt).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        tonnageText: `${displayTonnage.toLocaleString()} ${unit}`,
        tonnageEquivalent: currentEquivalent,
        durationMinutes: session.durationMinutes,
        setsCompleted: session.totalHardSets,
        prCount: newPRs.length,
        activeStreak,
        trainedMuscles,
      });
      showToast(outcome === 'shared' ? 'Session card shared' : '9:16 Session card saved as PNG');
    } catch {
      showToast('Could not generate poster card');
    } finally {
      setSavingPoster(false);
    }
  };

  const handleDone = () => {
    clearCompletedSummary();
    setSecondaryView(null);
    setActiveTab('home');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Workout Complete Celebration"
      className="fixed inset-0 z-50 bg-obsidian/92 backdrop-blur-xl flex flex-col justify-between overflow-y-auto px-4 py-6 pt-safe pb-safe"
    >
      {/* Subtle Ambient Emerald & Champagne Particles */}
      <div className="pointer-events-none fixed inset-x-0 top-12 h-56 overflow-hidden">
        <div className="mx-auto w-72 h-40 rounded-full bg-mint-glow/12 blur-3xl" />
        {SPARKLE_POSITIONS.map((p, i) => (
          <span
            key={i}
            className="celebration-particle absolute bottom-6 rounded-full"
            style={{
              left: p.left,
              width: p.size,
              height: p.size,
              backgroundColor: p.color,
              animationDelay: p.delay,
            }}
          />
        ))}
      </div>

      <div className="relative w-full max-w-md mx-auto my-auto space-y-5 view-transition">
        {/* Editorial Celebration Emblem & Personalized Headline */}
        <div className="text-center space-y-3 pt-2">
          <div className="w-16 h-16 mx-auto rounded-full bg-gradient-to-br from-mint-glow to-mint-deep text-ink-dark flex items-center justify-center shadow-mint-glow">
            <Sparkles className="w-7 h-7" />
          </div>
          <div className="text-[11px] font-mono uppercase tracking-[0.22em] text-asgard-gold">
            ARC 616 • Cycle {session.cycleNumber} Day {session.dayNumber} Complete
          </div>
          <h1 className="font-display font-semibold text-3xl text-white leading-tight px-2">
            {headline}
          </h1>
          <p className="text-xs text-titanium">{session.routineTitle}</p>
        </div>

        {/* Hero Mint-Emerald Primary Stat Strip + Toggleable Real-World Tonnage Equivalent */}
        <div className="arc-hero-card rounded-[26px] p-4 space-y-2.5">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div>
              <div className="text-[10px] font-mono uppercase opacity-75 flex items-center justify-center gap-1">
                <TrendingUp className="w-3 h-3" /> Tonnage
              </div>
              <div className="font-mono font-bold text-lg mt-0.5 tabular-nums">
                {displayTonnage.toLocaleString()}
                <span className="text-[11px] ml-0.5">{unit}</span>
              </div>
            </div>
            <div className="border-x border-ink-dark/15">
              <div className="text-[10px] font-mono uppercase opacity-75 flex items-center justify-center gap-1">
                <Clock className="w-3 h-3" /> Duration
              </div>
              <div className="font-mono font-bold text-lg mt-0.5 tabular-nums">{session.durationMinutes}m</div>
            </div>
            <div>
              <div className="text-[10px] font-mono uppercase opacity-75 flex items-center justify-center gap-1">
                <Layers className="w-3 h-3" /> Sets
              </div>
              <div className="font-mono font-bold text-lg mt-0.5 tabular-nums">{session.totalHardSets}</div>
            </div>
          </div>

          {session.totalVolumeKg > 0 && (
            <button
              type="button"
              onClick={() => setEquivIdx((i) => i + 1)}
              className="w-full pt-2 border-t border-ink-dark/15 text-center text-[11px] font-mono font-medium opacity-80 hover:opacity-100 transition"
              title="Tap to cycle real-world weight equivalents"
            >
              {currentEquivalent} <span className="opacity-60">· tap to switch</span>
            </button>
          )}
        </div>

        {/* Secondary Metrics: PRs + Active Streak */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="arc-panel-gold rounded-2xl p-3.5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-asgard-gold/15 border border-asgard-gold/40 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5 text-asgard-gold" />
            </div>
            <div>
              <div className="text-[10px] font-mono uppercase text-titanium">New PRs</div>
              <div className="font-mono font-bold text-xl text-asgard-gold tabular-nums">{newPRs.length}</div>
            </div>
          </div>

          <div className="arc-panel rounded-2xl p-3.5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-arc-cyan/15 border border-arc-cyan/40 flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5 text-arc-cyan" />
            </div>
            <div>
              <div className="text-[10px] font-mono uppercase text-titanium">Active Streak</div>
              <div className="font-mono font-bold text-xl text-white tabular-nums">
                {Math.max(1, activeStreak)}d
              </div>
            </div>
          </div>
        </div>

        {/* Muscles Trained Visual Recap (Actual Completed Working Sets) */}
        {!trainedMuscles.isRecoveryDay && (
          <DailyTargetMuscleCard
            title="Muscles Trained"
            subtitle="Based on your completed working sets — tap any region"
            targetSummary={trainedMuscles}
            exercises={exercises}
            workouts={workouts}
            sets={sets}
            latestRecovery={latestRecovery}
            setsLabel="Completed"
          />
        )}

        {/* PR Breakdown */}
        {newPRs.length > 0 && (
          <div className="arc-panel-gold rounded-2xl p-3.5 space-y-2">
            <div className="text-[10px] font-mono uppercase tracking-widest text-asgard-gold">
              Personal Records Earned
            </div>
            <div className="space-y-1.5">
              {newPRs.map((pr) => (
                <div key={pr.id} className="flex items-center justify-between text-xs font-mono">
                  <span className="font-sans text-white truncate pr-2">{pr.exerciseName}</span>
                  <span className="text-asgard-gold font-semibold shrink-0">
                    {toDisplayWeight(pr.weightKg, unit)}{unit} × {pr.reps}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Session-over-Session Deltas */}
        {Array.from(groupedByEx.entries()).length > 0 && (
          <div className="arc-panel rounded-2xl p-3.5 space-y-2 max-h-44 overflow-y-auto">
            <div className="text-[10px] font-mono uppercase tracking-widest text-titanium">
              Session Comparison
            </div>
            {Array.from(groupedByEx.entries()).map(([exId, exSets]) => {
              const delta = getPreviousExerciseDelta(exId, exSets, sets, workouts, session.id);
              return (
                <div key={exId} className="rounded-xl bg-obsidian/65 border border-mint-glow/10 p-2.5 space-y-1">
                  <div className="text-xs font-medium text-white">{exSets[0]?.exerciseName}</div>
                  <SessionComparisonBadge delta={delta} />
                </div>
              );
            })}
          </div>
        )}

        {/* Next ARC 616 Day Preview */}
        {nextRoutine && (
          <div className="arc-panel rounded-2xl p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase tracking-wider text-mint-glow">
                Up Next • Cycle {nextCycleNumber} Day {nextRoutine.dayNumber}
              </div>
              <div className="font-display font-semibold text-base text-white truncate">
                {nextRoutine.title}
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-obsidian/80 border border-mint-glow/20 font-mono text-xs text-asgard-gold shrink-0">
              {nextRoutine.code}
            </span>
          </div>
        )}

        {/* Action Buttons: Save 9:16 Poster Card + Done */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={savingPoster}
            onClick={handleSavePoster}
            data-testid="save-poster-btn"
            className="min-h-[54px] rounded-2xl arc-panel border border-asgard-gold/45 text-asgard-gold font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            {savingPoster ? 'Rendering…' : 'Save Card'}
          </button>

          <button
            onClick={handleDone}
            data-testid="celebration-done-btn"
            className="min-h-[54px] rounded-2xl bg-gradient-to-r from-mint-glow to-mint-deep text-ink-dark font-semibold text-base flex items-center justify-center gap-2 shadow-mint-glow active:scale-[0.98] transition"
          >
            <Check className="w-5 h-5 stroke-[2.6]" /> Done
          </button>
        </div>
      </div>
    </div>
  );
};
