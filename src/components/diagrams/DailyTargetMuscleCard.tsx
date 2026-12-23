import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { Exercise, MuscleGroup, RecoveryEntry, RoutineDay, WorkoutSession, WorkoutSet } from '../../types';
import {
  computeMuscleHeatmap,
  DailyTargetMuscleSummary,
  getTargetMusclesForDay,
  MUSCLE_LABELS,
} from '../../services/calculations';
import { MuscleMapSVG } from './MuscleMapSVG';

interface DailyTargetMuscleCardProps {
  title?: string;
  subtitle?: string;
  targetSummary: DailyTargetMuscleSummary;
  nextTrainingRoutine?: RoutineDay;
  exercises: Exercise[];
  workouts: WorkoutSession[];
  sets: WorkoutSet[];
  latestRecovery?: RecoveryEntry;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  setsLabel?: 'Planned' | 'Completed';
}

export const DailyTargetMuscleCard: React.FC<DailyTargetMuscleCardProps> = ({
  title,
  subtitle,
  targetSummary,
  nextTrainingRoutine,
  exercises,
  workouts,
  sets,
  latestRecovery,
  collapsible = false,
  defaultCollapsed = false,
  setsLabel = 'Planned',
}) => {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [showNextPreview, setShowNextPreview] = useState(false);
  const [inspectedMuscle, setInspectedMuscle] = useState<MuscleGroup | null>(null);

  const recoveryHeatmap = useMemo(
    () => computeMuscleHeatmap('recovery', workouts, sets, exercises, latestRecovery),
    [exercises, latestRecovery, sets, workouts]
  );

  const nextSummary = useMemo(
    () => (nextTrainingRoutine ? getTargetMusclesForDay(nextTrainingRoutine, exercises) : undefined),
    [exercises, nextTrainingRoutine]
  );

  const isRest = targetSummary.isRecoveryDay;
  const activeSummary = isRest && showNextPreview && nextSummary ? nextSummary : targetSummary;
  const displayMode = isRest && !showNextPreview ? 'recovery' : 'daily-target';

  const resolvedTitle =
    title || (isRest ? 'Recovery Status & Next Session' : "Today's Target Muscles");

  const resolvedSubtitle =
    subtitle ||
    (isRest
      ? showNextPreview && nextTrainingRoutine
        ? `Previewing ${nextTrainingRoutine.code}: ${nextTrainingRoutine.title}`
        : 'Tissue readiness heatmap — tap any region to inspect'
      : 'Tap any highlighted muscle to inspect exercises & sets');

  const inspectedRole: 'Primary' | 'Secondary' | 'Recovery' = inspectedMuscle
    ? activeSummary.primary.includes(inspectedMuscle)
      ? 'Primary'
      : activeSummary.secondary.includes(inspectedMuscle)
      ? 'Secondary'
      : 'Recovery'
    : 'Recovery';

  const inspectedHits = inspectedMuscle ? activeSummary.exercisesByMuscle[inspectedMuscle] || [] : [];
  const inspectedSets = inspectedMuscle ? activeSummary.setsByMuscle[inspectedMuscle] || 0 : 0;
  const inspectedTelemetry = inspectedMuscle ? recoveryHeatmap[inspectedMuscle] : undefined;

  const formatLastTrained = (hours: number | null | undefined) => {
    if (hours === null || hours === undefined) return 'Not logged yet';
    if (hours < 24) return `${hours}h ago`;
    const days = Math.round(hours / 24);
    const d = new Date(Date.now() - hours * 3600000);
    return `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} (${days}d ago)`;
  };

  return (
    <>
      <div className="arc-panel rounded-[26px] p-4 space-y-3">
        {/* Card Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-asgard-gold">
              {isRest ? 'RECOVERY TELEMETRY' : 'TARGET ANATOMY'}
            </div>
            <h3 className="font-display font-semibold text-xl text-white leading-tight mt-0.5">
              {resolvedTitle}
            </h3>
            <p className="text-[11px] text-titanium mt-0.5">{resolvedSubtitle}</p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isRest && nextTrainingRoutine && !collapsible && (
              <button
                type="button"
                onClick={() => setShowNextPreview((v) => !v)}
                className={`min-h-[34px] px-2.5 rounded-full text-[11px] font-mono border transition ${
                  showNextPreview
                    ? 'bg-mint-glow/20 border-mint-glow text-mint-glow'
                    : 'bg-obsidian/70 border-mint-glow/20 text-titanium'
                }`}
              >
                {showNextPreview ? 'Recovery Map' : `Next ${nextTrainingRoutine.code}`}
              </button>
            )}

            {collapsible && (
              <button
                type="button"
                onClick={() => setCollapsed((c) => !c)}
                aria-expanded={!collapsed}
                className="min-h-[38px] px-3 rounded-full bg-obsidian/70 border border-mint-glow/20 text-xs font-mono text-mint-glow flex items-center gap-1 active:scale-95 transition"
              >
                {collapsed ? 'Show' : 'Hide'}
                {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        </div>

        {/* Muscle Tag Pills (always visible even when collapsed for instant glanceability) */}
        {!activeSummary.isRecoveryDay && (activeSummary.primary.length > 0 || activeSummary.secondary.length > 0) && (
          <div className="flex flex-wrap gap-1.5">
            {activeSummary.primary.map((m) => (
              <button
                key={`p-${m}`}
                type="button"
                onClick={() => setInspectedMuscle(m)}
                className="px-2.5 py-1 rounded-full bg-mint-deep/15 border border-mint-deep/50 text-[11px] font-medium text-mint-glow active:scale-95 transition"
              >
                {MUSCLE_LABELS[m]}
                {activeSummary.setsByMuscle[m] ? ` · ${activeSummary.setsByMuscle[m]}` : ''}
              </button>
            ))}
            {activeSummary.secondary.map((m) => (
              <button
                key={`s-${m}`}
                type="button"
                onClick={() => setInspectedMuscle(m)}
                className="px-2.5 py-1 rounded-full bg-asgard-gold/12 border border-asgard-gold/40 text-[11px] font-medium text-asgard-gold active:scale-95 transition"
              >
                {MUSCLE_LABELS[m]}
              </button>
            ))}
          </div>
        )}

        {/* Compact Front & Rear SVG Silhouettes */}
        {!collapsed && (
          <div className="pt-1">
            <MuscleMapSVG
              mode={displayMode}
              heatmap={recoveryHeatmap}
              dailyTarget={activeSummary}
              selectedMuscle={inspectedMuscle}
              onSelectMuscle={(m) => setInspectedMuscle(m)}
              compact
            />
          </div>
        )}
      </div>

      {/* Tap-to-Inspect Frosted Glass Bottom Sheet */}
      {inspectedMuscle && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end justify-center p-0 sm:p-4"
          onClick={() => setInspectedMuscle(null)}
        >
          <div
            role="dialog"
            aria-label={`${MUSCLE_LABELS[inspectedMuscle]} Details`}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[28px] sm:rounded-[28px] bg-obsidian-light/95 backdrop-blur-2xl border-t sm:border border-mint-glow/20 p-5 pb-safe space-y-4 view-transition"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase border ${
                      inspectedRole === 'Primary'
                        ? 'bg-mint-deep/20 border-mint-deep text-mint-glow'
                        : inspectedRole === 'Secondary'
                        ? 'bg-asgard-gold/20 border-asgard-gold text-asgard-gold'
                        : 'bg-obsidian/80 border-mint-glow/20 text-titanium'
                    }`}
                  >
                    {inspectedRole}
                  </span>
                  {inspectedSets > 0 && (
                    <span className="font-mono text-xs text-titanium">
                      {inspectedSets} {setsLabel.toLowerCase()} sets
                    </span>
                  )}
                </div>
                <h4 className="font-display font-semibold text-2xl text-white mt-1">
                  {MUSCLE_LABELS[inspectedMuscle]}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setInspectedMuscle(null)}
                className="w-10 h-10 rounded-full bg-obsidian/80 border border-mint-glow/15 flex items-center justify-center text-titanium"
                aria-label="Close muscle inspector"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Last Trained & Recovery Telemetry */}
            {inspectedTelemetry && (
              <div className="grid grid-cols-2 gap-2.5 font-mono">
                <div className="rounded-2xl bg-obsidian/70 border border-mint-glow/12 p-3">
                  <div className="text-[10px] text-titanium uppercase">Last Trained</div>
                  <div className="text-xs font-semibold text-white mt-1">
                    {formatLastTrained(inspectedTelemetry.hoursSinceLastTrained)}
                  </div>
                </div>
                <div className="rounded-2xl bg-obsidian/70 border border-mint-glow/12 p-3">
                  <div className="text-[10px] text-titanium uppercase">Est. Recovery</div>
                  <div
                    className={`text-sm font-bold mt-0.5 ${
                      inspectedTelemetry.recoveryPct >= 80
                        ? 'text-arc-cyan'
                        : inspectedTelemetry.recoveryPct >= 50
                        ? 'text-asgard-gold'
                        : 'text-rose-300'
                    }`}
                  >
                    {inspectedTelemetry.recoveryPct}%
                  </div>
                </div>
              </div>
            )}

            {/* Exercises Hitting This Muscle */}
            <div className="space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-titanium">
                {inspectedHits.length > 0
                  ? `Exercises (${setsLabel})`
                  : 'Not Directly Scheduled This Session'}
              </div>
              {inspectedHits.length > 0 ? (
                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {inspectedHits.map((hit) => (
                    <div
                      key={`${hit.exerciseId}-${hit.role}`}
                      className="rounded-xl bg-obsidian/70 border border-mint-glow/12 px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="text-white font-medium truncate">{hit.exerciseName}</span>
                      <div className="flex items-center gap-2 shrink-0 font-mono">
                        <span
                          className={
                            hit.role === 'primary' ? 'text-mint-glow text-[10px]' : 'text-asgard-gold text-[10px]'
                          }
                        >
                          {hit.role === 'primary' ? 'PRI' : 'SEC'}
                        </span>
                        <span className="text-white font-semibold">{hit.sets} sets</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-titanium leading-relaxed">
                  {inspectedTelemetry && inspectedTelemetry.recoveryPct >= 80
                    ? 'Fully recovered and ready for its next ARC 616 microcycle stimulus.'
                    : 'Currently recovering from recent training load.'}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
