import React, { useMemo } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus, Sparkles } from 'lucide-react';
import { BodyMetric, PersonalRecord, UserProfile, WorkoutSession } from '../../types';
import { toDisplayWeight } from '../../services/calculations';

interface DayOneMirrorCardProps {
  profile: UserProfile;
  workouts: WorkoutSession[];
  bodyMetrics: BodyMetric[];
  personalRecords: PersonalRecord[];
}

export const DayOneMirrorCard: React.FC<DayOneMirrorCardProps> = ({
  profile,
  workouts,
  bodyMetrics,
  personalRecords,
}) => {
  const unit = profile.defaultUnit || 'kg';

  const summary = useMemo(() => {
    const validWeights = [...bodyMetrics]
      .filter((m) => !m.deleted && m.weightKg > 0)
      .sort((a, b) => a.date.localeCompare(b.date));

    const validSteps = [...bodyMetrics]
      .filter((m) => !m.deleted && (m.steps ?? 0) > 0)
      .sort((a, b) => a.date.localeCompare(b.date));

    const validWorkouts = [...workouts]
      .filter((w) => !w.deleted)
      .sort((a, b) => (a.completedAt || a.startedAt).localeCompare(b.completedAt || b.startedAt));

    const totalLogs = validWeights.length + validWorkouts.length;

    const firstWeight = validWeights[0];
    const latestWeight = validWeights[validWeights.length - 1];
    const weightDeltaKg =
      firstWeight && latestWeight && validWeights.length >= 2
        ? Math.round((latestWeight.weightKg - firstWeight.weightKg) * 10) / 10
        : null;

    const firstStepsSlice = validSteps.slice(0, Math.min(7, validSteps.length));
    const recentStepsSlice = validSteps.slice(-Math.min(7, validSteps.length));
    const avgStepsStart =
      firstStepsSlice.length > 0
        ? Math.round(firstStepsSlice.reduce((s, m) => s + (m.steps || 0), 0) / firstStepsSlice.length)
        : null;
    const avgStepsNow =
      recentStepsSlice.length > 0
        ? Math.round(recentStepsSlice.reduce((s, m) => s + (m.steps || 0), 0) / recentStepsSlice.length)
        : null;
    const stepDelta =
      avgStepsStart !== null && avgStepsNow !== null && validSteps.length >= 2
        ? avgStepsNow - avgStepsStart
        : null;

    const strengthWorkouts = validWorkouts.filter((w) => !w.isRecoverySession && w.totalVolumeKg > 0);
    const firstTonnage = strengthWorkouts[0]?.totalVolumeKg ?? null;
    const bestTonnage =
      strengthWorkouts.length > 0
        ? Math.max(...strengthWorkouts.map((w) => w.totalVolumeKg))
        : null;
    const tonnageDelta =
      firstTonnage !== null && bestTonnage !== null && strengthWorkouts.length >= 2
        ? bestTonnage - firstTonnage
        : null;

    const bestPR =
      personalRecords.length > 0
        ? personalRecords.reduce((best, pr) => (pr.estimated1RM > best.estimated1RM ? pr : best), personalRecords[0])
        : null;

    const earliestDate = [firstWeight?.date, validWorkouts[0]?.startedAt.slice(0, 10)]
      .filter((x): x is string => Boolean(x))
      .sort()[0];

    return {
      hasEnoughData: totalLogs >= 2,
      earliestDate,
      firstWeightKg: firstWeight?.weightKg ?? null,
      latestWeightKg: latestWeight?.weightKg ?? null,
      weightDeltaKg,
      avgStepsStart,
      avgStepsNow,
      stepDelta,
      totalSessions: validWorkouts.length,
      firstTonnage,
      bestTonnage,
      tonnageDelta,
      bestPR,
    };
  }, [bodyMetrics, personalRecords, workouts]);

  if (!summary.hasEnoughData) {
    return (
      <div className="arc-panel rounded-[26px] p-4 space-y-2">
        <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-asgard-gold flex items-center gap-1.5">
          <Sparkles className="w-3 h-3" /> DAY 1 VS. TODAY
        </div>
        <h3 className="font-display font-semibold text-xl text-white">Your Mirror Awaits</h3>
        <p className="text-xs text-titanium leading-relaxed">
          Log at least two check-ins or workouts to unlock your side-by-side Day 1 vs. Today evolution mirror.
        </p>
      </div>
    );
  }

  const isLossGoal = profile.targetWeightKg <= profile.startingWeightKg;

  const rows: {
    label: string;
    dayOne: string;
    today: string;
    deltaText: string;
    positive: boolean | null;
  }[] = [
    {
      label: 'Weight',
      dayOne: summary.firstWeightKg ? `${toDisplayWeight(summary.firstWeightKg, unit)} ${unit}` : '—',
      today: summary.latestWeightKg ? `${toDisplayWeight(summary.latestWeightKg, unit)} ${unit}` : '—',
      deltaText:
        summary.weightDeltaKg !== null
          ? `${summary.weightDeltaKg > 0 ? '+' : ''}${toDisplayWeight(summary.weightDeltaKg, unit)} ${unit}`
          : '—',
      positive:
        summary.weightDeltaKg === null || summary.weightDeltaKg === 0
          ? null
          : isLossGoal
          ? summary.weightDeltaKg < 0
          : summary.weightDeltaKg > 0,
    },
    {
      label: 'Avg Steps',
      dayOne: summary.avgStepsStart !== null ? `${(summary.avgStepsStart / 1000).toFixed(1)}k` : '—',
      today: summary.avgStepsNow !== null ? `${(summary.avgStepsNow / 1000).toFixed(1)}k` : '—',
      deltaText:
        summary.stepDelta !== null
          ? `${summary.stepDelta > 0 ? '+' : ''}${(summary.stepDelta / 1000).toFixed(1)}k`
          : '—',
      positive: summary.stepDelta === null || summary.stepDelta === 0 ? null : summary.stepDelta > 0,
    },
    {
      label: 'Sessions',
      dayOne: '0',
      today: `${summary.totalSessions}`,
      deltaText: `+${summary.totalSessions}`,
      positive: summary.totalSessions > 0 ? true : null,
    },
    {
      label: summary.bestPR ? 'Peak Tonnage' : 'Session Tonnage',
      dayOne:
        summary.firstTonnage !== null
          ? `${Math.round(toDisplayWeight(summary.firstTonnage, unit)).toLocaleString()} ${unit}`
          : '—',
      today:
        summary.bestTonnage !== null
          ? `${Math.round(toDisplayWeight(summary.bestTonnage, unit)).toLocaleString()} ${unit}`
          : '—',
      deltaText:
        summary.tonnageDelta !== null
          ? `${summary.tonnageDelta > 0 ? '+' : ''}${Math.round(toDisplayWeight(summary.tonnageDelta, unit)).toLocaleString()}`
          : summary.bestPR
          ? `1RM ${toDisplayWeight(summary.bestPR.estimated1RM, unit)}`
          : '—',
      positive:
        summary.tonnageDelta !== null ? summary.tonnageDelta >= 0 : summary.bestPR ? true : null,
    },
  ];

  return (
    <div className="arc-panel rounded-[26px] p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-asgard-gold">
            SPLIT-MIRROR EVOLUTION
          </div>
          <h3 className="font-display font-semibold text-xl text-white leading-tight mt-0.5">
            Day 1 vs. Today
          </h3>
        </div>
        {summary.earliestDate && (
          <span className="font-mono text-[10px] text-titanium px-2.5 py-1 rounded-full bg-obsidian/70 border border-mint-glow/12">
            Since {summary.earliestDate}
          </span>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="grid grid-cols-[1.05fr_0.85fr_0.85fr_0.9fr] text-[10px] font-mono uppercase text-titanium px-2.5">
          <span>Metric</span>
          <span className="text-right">Day 1</span>
          <span className="text-right">Today</span>
          <span className="text-right">Delta</span>
        </div>

        {rows.map((r) => (
          <div
            key={r.label}
            className="grid grid-cols-[1.05fr_0.85fr_0.85fr_0.9fr] items-center gap-1 rounded-2xl bg-obsidian/68 border border-mint-glow/12 px-2.5 py-2.5 text-xs font-mono"
          >
            <span className="font-sans font-medium text-titanium-bright truncate">{r.label}</span>
            <span className="text-right text-titanium truncate">{r.dayOne}</span>
            <span className="text-right text-white font-semibold truncate">{r.today}</span>
            <div className="flex justify-end">
              <span
                className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                  r.positive === true
                    ? 'bg-mint-deep/15 border-mint-deep/45 text-mint-glow'
                    : r.positive === false
                    ? 'bg-asgard-gold/12 border-asgard-gold/40 text-asgard-gold'
                    : 'bg-obsidian/80 border-mint-glow/15 text-titanium'
                }`}
              >
                {r.positive === true ? (
                  <ArrowUpRight className="w-3 h-3" />
                ) : r.positive === false ? (
                  <ArrowDownRight className="w-3 h-3" />
                ) : (
                  <Minus className="w-2.5 h-2.5" />
                )}
                {r.deltaText}
              </span>
            </div>
          </div>
        ))}
      </div>

      {summary.bestPR && (
        <div className="rounded-xl bg-asgard-gold/10 border border-asgard-gold/25 px-3 py-2 flex items-center justify-between text-[11px] font-mono">
          <span className="text-asgard-gold truncate pr-2">Top PR · {summary.bestPR.exerciseName}</span>
          <span className="text-white font-semibold shrink-0">
            {toDisplayWeight(summary.bestPR.weightKg, unit)}{unit} × {summary.bestPR.reps}
          </span>
        </div>
      )}
    </div>
  );
};
