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
    title || (isRest ? 'RECOVERY STATUS & NEXT SESSION' : "TODAY'S TARGET MUSCLES");

  const totalPlannedSets = Object.values(activeSummary.setsByMuscle).reduce(
    (sum, n) => sum + (n || 0),
    0
  );
  const primaryText = activeSummary.primary.map((m) => MUSCLE_LABELS[m]).join(', ');
  const secondaryText = activeSummary.secondary.map((m) => MUSCLE_LABELS[m]).join(', ');

  const resolvedSubtitle =
    subtitle ||
    (isRest
      ? showNextPreview && nextTrainingRoutine
        ? `Previewing ${nextTrainingRoutine.code}: ${nextTrainingRoutine.title}`
        : 'Tissue readiness heatmap — tap any region'
      : `Primary: ${primaryText || '—'}${secondaryText ? ` • Secondary: ${secondaryText}` : ''}${
          totalPlannedSets > 0 ? ` • ${totalPlannedSets} Sets` : ''
        }`);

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
      <div className="rounded-2xl bg-[#14181B] border border-[#1E2328] p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-[10px] font-medium tracking-[0.18em] uppercase text-[#838D96]">
              {resolvedTitle}
            </h3>
            <p className="text-xs text-[#838D96] mt-1 leading-relaxed">{resolvedSubtitle}</p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isRest && nextTrainingRoutine && !collapsible && (
              <button
                type="button"
                onClick={() => setShowNextPreview((v) => !v)}
                className={`min-h-[32px] px-2.5 rounded-full text-xs font-medium transition ${
                  showNextPreview
                    ? 'bg-arc-cyan text-ink-dark font-semibold'
                    : 'bg-obsidian-elevated text-titanium'
                }`}
              >
                {showNextPreview ? 'Recovery' : `Next ${nextTrainingRoutine.code}`}
              </button>
            )}

            {collapsible && (
              <button
                type="button"
                onClick={() => setCollapsed((c) => !c)}
                aria-expanded={!collapsed}
                className="min-h-[34px] px-3 rounded-full bg-obsidian-elevated text-xs font-medium text-arc-cyan flex items-center gap-1 active:scale-95 transition"
              >
                {collapsed ? 'Show' : 'Hide'}
                {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        </div>

        {!activeSummary.isRecoveryDay && (activeSummary.primary.length > 0 || activeSummary.secondary.length > 0) && (
          <div className="flex flex-wrap gap-1.5">
            {activeSummary.primary.map((m) => (
              <button
                key={`p-${m}`}
                type="button"
                onClick={() => setInspectedMuscle(m)}
                className="px-2.5 py-1 rounded-full bg-obsidian-elevated text-xs font-medium text-arc-cyan tabular-nums active:scale-95 transition"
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
                className="px-2.5 py-1 rounded-full bg-obsidian-elevated text-xs font-medium text-titanium active:scale-95 transition"
              >
                {MUSCLE_LABELS[m]}
              </button>
            ))}
          </div>
        )}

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

      {/* Matte Bottom Sheet Inspector */}
      {inspectedMuscle && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center p-0 sm:p-4"
          onClick={() => setInspectedMuscle(null)}
        >
          <div
            role="dialog"
            aria-label={`${MUSCLE_LABELS[inspectedMuscle]} Details`}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-obsidian-light border-t sm:border border-white/[0.08] p-5 pb-safe space-y-4 view-transition"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      inspectedRole === 'Primary'
                        ? 'bg-arc-cyan text-ink-dark'
                        : 'bg-obsidian-elevated text-titanium-bright'
                    }`}
                  >
                    {inspectedRole}
                  </span>
                  {inspectedSets > 0 && (
                    <span className="text-xs text-titanium tabular-nums">
                      {inspectedSets} {setsLabel.toLowerCase()} sets
                    </span>
                  )}
                </div>
                <h4 className="text-lg font-semibold text-white mt-1.5">
                  {MUSCLE_LABELS[inspectedMuscle]}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setInspectedMuscle(null)}
                className="w-9 h-9 rounded-full bg-obsidian-elevated flex items-center justify-center text-titanium"
                aria-label="Close muscle inspector"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {inspectedTelemetry && (
              <div className="grid grid-cols-2 gap-2.5 tabular-nums">
                <div className="rounded-xl bg-obsidian-elevated p-3">
                  <div className="text-[11px] text-titanium">Last Trained</div>
                  <div className="text-xs font-semibold text-white mt-1">
                    {formatLastTrained(inspectedTelemetry.hoursSinceLastTrained)}
                  </div>
                </div>
                <div className="rounded-xl bg-obsidian-elevated p-3">
                  <div className="text-[11px] text-titanium">Est. Recovery</div>
                  <div
                    className={`text-sm font-bold mt-0.5 ${
                      inspectedTelemetry.recoveryPct >= 80
                        ? 'text-arc-cyan'
                        : inspectedTelemetry.recoveryPct >= 50
                        ? 'text-white'
                        : 'text-stark-crimson'
                    }`}
                  >
                    {inspectedTelemetry.recoveryPct}%
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="text-xs font-medium text-titanium">
                {inspectedHits.length > 0
                  ? `Exercises (${setsLabel})`
                  : 'Not directly scheduled this session'}
              </div>
              {inspectedHits.length > 0 ? (
                <div className="divide-y divide-white/[0.06] max-h-44 overflow-y-auto">
                  {inspectedHits.map((hit) => (
                    <div
                      key={`${hit.exerciseId}-${hit.role}`}
                      className="py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="text-white font-medium truncate">{hit.exerciseName}</span>
                      <div className="flex items-center gap-2 shrink-0 tabular-nums">
                        <span className={hit.role === 'primary' ? 'text-arc-cyan' : 'text-titanium'}>
                          {hit.role === 'primary' ? 'Primary' : 'Secondary'}
                        </span>
                        <span className="text-white font-semibold">{hit.sets} sets</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-titanium leading-relaxed">
                  {inspectedTelemetry && inspectedTelemetry.recoveryPct >= 80
                    ? 'Recovered and ready for its next ARC 616 stimulus.'
                    : 'Currently recovering from recent training volume.'}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
